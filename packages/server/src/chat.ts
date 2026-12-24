/**
 * Where a match's messages are kept: in the match's own database, in tables of their own. The server never writes
 * a message to its log, and a deleted one is erased here.
 */
import type { GameEvent } from '@strata/engine';
import {
  CHAT_PAGE,
  type ChatMessage,
  type ChatNews,
  type ChatRequest,
  EVERYONE,
  type Mark,
  topicOf,
  unread,
} from '@strata/match';

/** All matches share the day's allowance, so one player cannot use it up. Nobody writes this much. */
export const CHANGES_PER_MINUTE = 60;
export const CHANGES_PER_DAY = 2000;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export type ChatError = 'not-found' | 'not-started' | 'bad-request' | 'too-fast';
export interface Waiting {
  unread: boolean;
  /** When this player last read something here, or 0. */
  readAt: number;
}
type Done =
  | { ok: false; error: ChatError }
  | {
      ok: true;
      reply: ChatNews;
      /** What each player's open connections should hear, by seat. */
      tell: Map<number, ChatNews>;
      /** Seats that have a new message to be notified about. */
      notify: number[];
    };
type NewsOf = (seat: number) => readonly GameEvent[];

type Row = {
  n: number;
  id: string;
  sender: number;
  dest: number;
  at: number;
  text: string | null;
  marks: string;
};
const messageOf = (r: Row): ChatMessage => ({
  id: r.id,
  from: r.sender,
  to: r.dest,
  at: r.at,
  text: r.text,
  marks: JSON.parse(r.marks) as ChatMessage['marks'],
});
/** One number for each conversation: the same whichever of the two asks. */
const roomOf = (a: number, b: number): number =>
  a === EVERYONE || b === EVERYONE ? EVERYONE : Math.min(a, b) * 100 + Math.max(a, b);
const others = (seat: number, seats: number): number[] =>
  Array.from({ length: seats }, (_, i) => i).filter((s) => s !== seat);

const no = (error: ChatError): Done => ({ ok: false, error });

export class ChatLog {
  private ready: boolean;
  /** Nothing is set up until someone uses it, so looking at a match never writes anything. */
  constructor(private readonly storage: DurableObjectStorage) {
    this.ready =
      storage.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'chat'").toArray()
        .length > 0;
  }
  private setUp(): void {
    if (this.ready) return;
    // `n` orders the messages and is never sent, because gaps in it would show that others are writing in private.
    this.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS chat (
        n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, room INTEGER NOT NULL, sender INTEGER NOT NULL,
        dest INTEGER NOT NULL, at INTEGER NOT NULL, text TEXT, marks TEXT NOT NULL DEFAULT '{}'
      );
      CREATE INDEX IF NOT EXISTS chat_by_room ON chat (room, n);
      CREATE TABLE IF NOT EXISTS chat_cheers (
        topic TEXT NOT NULL, seat INTEGER NOT NULL, mark TEXT NOT NULL, PRIMARY KEY (topic, seat)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS chat_notes (
        seat INTEGER NOT NULL, other INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0,
        read_at INTEGER NOT NULL DEFAULT 0, muted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (seat, other)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS chat_pace (
        seat INTEGER PRIMARY KEY, minute INTEGER NOT NULL, in_minute INTEGER NOT NULL,
        day INTEGER NOT NULL, in_day INTEGER NOT NULL
      );
    `);
    this.ready = true;
  }

  private page(room: number, before = Number.MAX_SAFE_INTEGER): ChatMessage[] {
    return this.storage.sql
      .exec<Row>(
        `SELECT * FROM chat WHERE room = ? AND n < ? ORDER BY n DESC LIMIT ${CHAT_PAGE}`,
        room,
        before,
      )
      .toArray()
      .reverse()
      .map(messageOf);
  }
  /** A message this player may read. One that is not theirs looks exactly like one that does not exist. */
  private find(id: string, seat: number): Row | null {
    const row = this.storage.sql.exec<Row>('SELECT * FROM chat WHERE id = ?', id).toArray()[0];
    return row && (row.dest === EVERYONE || row.dest === seat || row.sender === seat) ? row : null;
  }
  private notes(seat: number): { muted: number[]; seen: Record<number, number>; readAt: number } {
    const rows = this.storage.sql
      .exec<{ other: number; seen: number; read_at: number; muted: number }>(
        'SELECT other, seen, read_at, muted FROM chat_notes WHERE seat = ?',
        seat,
      )
      .toArray();
    return {
      muted: rows.filter((r) => r.muted).map((r) => r.other),
      seen: Object.fromEntries(rows.map((r) => [r.other, r.seen])),
      readAt: Math.max(0, ...rows.map((r) => r.read_at)),
    };
  }
  private latest(seat: number, seats: number): ChatMessage[] {
    return [EVERYONE, ...others(seat, seats)].flatMap((other) => this.page(roomOf(seat, other)));
  }

  /** All that a player's app needs when it connects. */
  all(seat: number, seats: number, news: readonly GameEvent[]): ChatNews {
    if (!this.ready) return { all: true, messages: [], cheers: [], muted: [], seen: {} };
    const topics = new Set(news.flatMap((e) => topicOf(e, seat) ?? []));
    const cheers = [...topics].flatMap((topic) =>
      this.storage.sql
        .exec<{ topic: string; by: number; mark: Mark }>(
          'SELECT topic, seat AS "by", mark FROM chat_cheers WHERE topic = ?',
          topic,
        )
        .toArray(),
    );
    const { muted, seen } = this.notes(seat);
    return { all: true, messages: this.latest(seat, seats), cheers, muted, seen };
  }

  waiting(seat: number, seats: number): Waiting {
    if (!this.ready) return { unread: false, readAt: 0 };
    const { muted, seen, readAt } = this.notes(seat);
    return { unread: unread(this.latest(seat, seats), seat, muted, seen).size > 0, readAt };
  }

  /** `seats` is how many real players there are. They always have the first seats. */
  handle(seat: number, request: ChatRequest, seats: number, newsOf: NewsOf): Done {
    if (request.do === 'earlier') {
      const row = this.ready ? this.find(request.message, seat) : null;
      if (!row) return no('not-found');
      const messages = this.page(roomOf(row.sender, row.dest), row.n);
      return { ok: true, reply: { messages }, tell: new Map(), notify: [] };
    }
    this.setUp();
    return this.storage.transactionSync(() => this.change(seat, request, seats, newsOf));
  }

  private change(
    seat: number,
    r: Exclude<ChatRequest, { do: 'earlier' }>,
    seats: number,
    newsOf: NewsOf,
  ): Done {
    const { sql } = this.storage;
    const friend = (s: number) => s !== seat && s >= 0 && s < seats;
    /** Tells everyone who may read a message what it looks like now. */
    const share = (id: string, isNew = false): Done => {
      const message = messageOf(this.find(id, seat)!);
      const readers = message.to === EVERYONE ? [seat, ...others(seat, seats)] : [message.from, message.to];
      return {
        ok: true,
        reply: { messages: [message] },
        tell: new Map(readers.map((s) => [s, { messages: [message] }])),
        notify: isNew ? readers.filter((s) => s !== seat && !this.notes(s).muted.includes(seat)) : [],
      };
    };
    /** For what only this player should know. Their other phones hear it too. */
    const mine = (): Done => {
      const { muted, seen } = this.notes(seat);
      return { ok: true, reply: { muted, seen }, tell: new Map([[seat, { muted, seen }]]), notify: [] };
    };

    if (r.do === 'say') {
      if (r.to !== EVERYONE && !friend(r.to)) return no('bad-request');
      // Holds the author's seat, so nobody can take or guess at an id of someone else's.
      const id = `${seat}-${r.id}`;
      if (this.find(id, seat)) return share(id);
      if (!this.mayWrite(seat)) return no('too-fast');
      sql.exec(
        'INSERT INTO chat (id, room, sender, dest, at, text) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        roomOf(seat, r.to),
        seat,
        r.to,
        Date.now(),
        r.text,
      );
      return share(id, true);
    }
    if (r.do === 'cheer') {
      const heard = (s: number) => newsOf(s).some((e) => topicOf(e, s) === r.topic);
      if (!heard(seat)) return no('not-found');
      if (!this.mayWrite(seat)) return no('too-fast');
      if (r.mark) sql.exec('INSERT OR REPLACE INTO chat_cheers VALUES (?, ?, ?)', r.topic, seat, r.mark);
      else sql.exec('DELETE FROM chat_cheers WHERE topic = ? AND seat = ?', r.topic, seat);
      const news: ChatNews = { cheers: [{ topic: r.topic, by: seat, mark: r.mark }] };
      const readers = [seat, ...others(seat, seats).filter(heard)];
      return { ok: true, reply: news, tell: new Map(readers.map((s) => [s, news])), notify: [] };
    }
    if (r.do === 'mute') {
      if (!friend(r.seat)) return no('bad-request');
      if (!this.mayWrite(seat)) return no('too-fast');
      sql.exec(
        `INSERT INTO chat_notes (seat, other, muted) VALUES (?, ?, ?)
         ON CONFLICT (seat, other) DO UPDATE SET muted = excluded.muted`,
        seat,
        r.seat,
        Number(r.on),
      );
      return mine();
    }

    const row = this.find(r.message, seat);
    if (!row) return no('not-found');
    if (r.do === 'seen') {
      const other = row.dest === EVERYONE ? EVERYONE : row.sender === seat ? row.dest : row.sender;
      if ((this.notes(seat).seen[other] ?? 0) >= row.at) return mine();
      if (!this.mayWrite(seat)) return no('too-fast');
      sql.exec(
        `INSERT INTO chat_notes (seat, other, seen, read_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (seat, other) DO UPDATE SET seen = excluded.seen, read_at = excluded.read_at`,
        seat,
        other,
        row.at,
        Date.now(),
      );
      return mine();
    }
    if (r.do === 'delete') {
      if (row.sender !== seat) return no('not-found');
      if (row.text === null) return share(row.id);
      if (!this.mayWrite(seat)) return no('too-fast');
      sql.exec("UPDATE chat SET text = NULL, marks = '{}' WHERE n = ?", row.n);
      return share(row.id);
    }
    if (row.text === null) return no('not-found');
    if (!this.mayWrite(seat)) return no('too-fast');
    const marks = JSON.parse(row.marks) as Record<number, Mark>;
    if (r.mark) marks[seat] = r.mark;
    else delete marks[seat];
    sql.exec('UPDATE chat SET marks = ? WHERE n = ?', JSON.stringify(marks), row.n);
    return share(row.id);
  }

  /** Counts a change. Kept in the database, because Cloudflare clears our memory whenever a match goes quiet. */
  private mayWrite(seat: number): boolean {
    const { sql } = this.storage;
    const minute = Math.floor(Date.now() / MINUTE);
    const day = Math.floor(Date.now() / DAY);
    const row = sql
      .exec<{ minute: number; in_minute: number; day: number; in_day: number }>(
        'SELECT * FROM chat_pace WHERE seat = ?',
        seat,
      )
      .toArray()[0];
    const inMinute = row?.minute === minute ? row.in_minute : 0;
    const inDay = row?.day === day ? row.in_day : 0;
    if (inMinute >= CHANGES_PER_MINUTE || inDay >= CHANGES_PER_DAY) return false;
    sql.exec(
      'INSERT OR REPLACE INTO chat_pace VALUES (?, ?, ?, ?, ?)',
      seat,
      minute,
      inMinute + 1,
      day,
      inDay + 1,
    );
    return true;
  }
}
