import { DurableObject } from 'cloudflare:workers';
import type { Holiday } from '@strata/match';
import type { Env } from './env.ts';
import { canPush, push } from './push.ts';
import {
  type AlertChange,
  CHAT_WAIT,
  changeChoices,
  type Heard,
  type Note,
  OVER,
  plan,
  planChat,
  readChoices,
  type SavedChoices,
} from './reminders.ts';

const MAX_PHONES = 10;
/** Time to close the app and see the test arrive. */
const TEST_DELAY_MS = 10_000;
const RETRY_MS = 10 * 60_000;
const ANSWER_MS = 20_000;

/** Gives up on a match that never answers, because every later notification waits for the current ones. */
async function inTime<T>(answer: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const late = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error('The match did not answer')), ANSWER_MS);
  });
  try {
    return await Promise.race([answer, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** What the app shows on its notifications page. */
export interface Alerts {
  on: boolean;
  hours: number[];
  chat: boolean;
  /** Whether this server is able to send notifications. */
  ready: boolean;
}
interface Watched extends Record<string, SqlStorageValue> {
  match: string;
  about: string | null;
  since: number;
  last: number;
  asked: number;
}

/**
 * One player's account: which matches they are in, and when to notify them. The matches themselves are kept
 * separately, and are asked for the latest before every notification.
 */
export class UserObject extends DurableObject<Env> {
  private working: Promise<void> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, joined INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS phones (id TEXT PRIMARY KEY, seen INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS choices (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS watched (
        match TEXT PRIMARY KEY, about TEXT, since INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0,
        asked INTEGER NOT NULL DEFAULT 0, next INTEGER
      );
      CREATE TABLE IF NOT EXISTS chats (
        match TEXT PRIMARY KEY, last INTEGER NOT NULL DEFAULT 0, asked INTEGER NOT NULL DEFAULT 0, next INTEGER
      );
    `);
  }

  addMatch(id: string): void {
    this.ctx.storage.sql.exec('INSERT OR IGNORE INTO matches VALUES (?, ?)', id, Date.now());
  }

  removeMatch(id: string): void {
    this.ctx.storage.sql.exec('DELETE FROM matches WHERE id = ?', id);
  }

  /** The newest first. Every match counts when someone is removed, but the app only shows the latest. */
  matches(limit = 50): string[] {
    return this.ctx.storage.sql
      .exec<{ id: string }>('SELECT id FROM matches ORDER BY joined DESC LIMIT ?', limit)
      .toArray()
      .map((r) => r.id);
  }

  private read<T>(key: string): T | null {
    const row = this.ctx.storage.sql
      .exec<{ value: string }>('SELECT value FROM choices WHERE key = ?', key)
      .toArray()[0];
    return row ? (JSON.parse(row.value) as T) : null;
  }
  private write(key: string, value: unknown): void {
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO choices VALUES (?, ?)', key, JSON.stringify(value));
  }
  private choices(): SavedChoices {
    return readChoices(this.read('alerts'));
  }

  /** Days on which a bot plays for this player, in all their matches. */
  holiday(): Holiday | null {
    const saved = this.read<Holiday>('holiday');
    return saved && saved.to > Date.now() ? saved : null;
  }
  setHoliday(holiday: Holiday | null): void {
    this.write('holiday', holiday);
  }

  alerts(): Alerts {
    const { on, hours, chat } = this.choices();
    return { on, hours, chat, ready: canPush(this.env) };
  }

  changeAlerts({ phone, forget, test, ...choices }: AlertChange): Alerts {
    const { sql } = this.ctx.storage;
    const changed = Object.keys(choices).length > 0;
    // Saving again also drops the time zone and quiet hours that the first version kept.
    if (changed || this.read('alerts'))
      this.write('alerts', changeChoices(this.choices(), choices, Date.now()));
    // Look at every waiting match again, because the times may have changed.
    if (changed)
      sql.exec('UPDATE watched SET asked = asked + 1, next = ? WHERE about IS NOT ?', Date.now(), OVER);
    if (forget) sql.exec('DELETE FROM phones WHERE id = ?', forget);
    if (phone) {
      sql.exec('INSERT OR REPLACE INTO phones VALUES (?, ?)', phone, Date.now());
      sql.exec(
        'DELETE FROM phones WHERE id NOT IN (SELECT id FROM phones ORDER BY seen DESC LIMIT ?)',
        MAX_PHONES,
      );
    }
    if (test) this.write('test', Date.now() + TEST_DELAY_MS);
    this.bookAlarm();
    return this.alerts();
  }

  /** A match has something new for this player. */
  hear(match: string): void {
    this.ctx.storage.sql.exec(
      `INSERT INTO watched (match, next) VALUES (?, ?)
       ON CONFLICT (match) DO UPDATE SET asked = asked + 1, next = excluded.next`,
      match,
      Date.now(),
    );
    this.bookAlarm();
  }

  /** Someone wrote to this player in a match. */
  hearChat(match: string): void {
    // The earliest look stays booked, or a lively conversation would put it off for ever.
    this.ctx.storage.sql.exec(
      `INSERT INTO chats (match, next) VALUES (?, ?)
       ON CONFLICT (match) DO UPDATE SET asked = asked + 1, next = min(coalesce(next, excluded.next), excluded.next)`,
      match,
      Date.now() + CHAT_WAIT,
    );
    this.bookAlarm();
  }

  private bookAlarm(): void {
    const { next } = this.ctx.storage.sql
      .exec<{ next: number | null }>(
        'SELECT MIN(next) AS next FROM (SELECT next FROM watched UNION ALL SELECT next FROM chats)',
      )
      .one();
    const at = Math.min(next ?? Infinity, this.read<number>('test') ?? Infinity);
    if (at === Infinity) void this.ctx.storage.deleteAlarm();
    else void this.ctx.storage.setAlarm(at);
  }

  override alarm(): Promise<void> {
    // Two runs at once would each send the same notification, so a second one joins the first.
    this.working ??= this.notify().finally(() => {
      this.working = null;
    });
    return this.working;
  }

  private async notify(): Promise<void> {
    const now = Date.now();
    if ((this.read<number>('test') ?? Infinity) <= now) {
      this.ctx.storage.sql.exec("DELETE FROM choices WHERE key = 'test'");
      const body = 'This is how Strata tells you about a new turn.';
      await this.send({ title: 'Notifications work', body, match: '', lasts: 60_000 }).catch((error) =>
        console.error('The test notification failed', error),
      );
    }
    const due = this.ctx.storage.sql
      .exec<Watched>('SELECT match, about, since, last, asked FROM watched WHERE next <= ?', now)
      .toArray();
    for (const row of due) {
      let result: { heard: Heard; next: number | null };
      try {
        result = await this.remind(row);
      } catch (error) {
        console.error('A notification failed, will retry', error);
        result = { heard: row, next: Date.now() + RETRY_MS };
      }
      const { about, since, last } = result.heard;
      // If the match had more news in the meantime, `next` is already set to look again at once.
      this.ctx.storage.sql.exec(
        'UPDATE watched SET about = ?, since = ?, last = ?, next = IIF(asked = ?, ?, next) WHERE match = ?',
        about,
        since,
        last,
        row.asked,
        result.next,
        row.match,
      );
    }
    await this.notifyChats(now);
    this.bookAlarm();
  }

  private async notifyChats(now: number): Promise<void> {
    const due = this.ctx.storage.sql
      .exec<{ match: string; last: number; asked: number }>(
        'SELECT match, last, asked FROM chats WHERE next <= ?',
        now,
      )
      .toArray();
    for (const row of due) {
      let result: { last: number; next: number | null };
      try {
        const waiting = await inTime(this.env.MATCHES.getByName(row.match).waitingChat(this.ctx.id.name!));
        const { note, ...rest } = waiting
          ? planChat(row.match, waiting, row.last, Date.now())
          : { note: null, last: row.last, next: null };
        if (note) await this.send(note);
        result = rest;
      } catch (error) {
        console.error('A message notification failed, will retry', error);
        result = { last: row.last, next: Date.now() + RETRY_MS };
      }
      this.ctx.storage.sql.exec(
        'UPDATE chats SET last = ?, next = IIF(asked = ?, ?, ?) WHERE match = ?',
        result.last,
        row.asked,
        result.next,
        Date.now() + CHAT_WAIT,
        row.match,
      );
    }
  }

  private async remind(row: Watched): Promise<{ heard: Heard; next: number | null }> {
    const summary = await inTime(this.env.MATCHES.getByName(row.match).summary(this.ctx.id.name!));
    if (!summary) return { heard: row, next: null };
    const { heard, note, next } = plan(summary, row, this.choices(), Date.now());
    if (note) await this.send(note);
    return { heard, next };
  }

  /** Throws if no phone could be reached and it is worth trying again. */
  private async send(note: Note): Promise<void> {
    const { on, chat } = this.choices();
    // The test has no match, and always goes out.
    if (!canPush(this.env) || (note.match && !(note.chat ? chat : on))) return;
    const phones = this.ctx.storage.sql.exec<{ id: string }>('SELECT id FROM phones').toArray();
    const results = await Promise.allSettled(phones.map(({ id }) => push(this.env, id, note)));
    results.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value === 'gone')
        this.ctx.storage.sql.exec('DELETE FROM phones WHERE id = ?', phones[i]!.id);
    });
    const failed = results.find((r) => r.status === 'rejected');
    if (failed && !results.some((r) => r.status === 'fulfilled' && r.value === 'sent')) throw failed.reason;
  }
}
