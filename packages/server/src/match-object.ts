import { DurableObject } from 'cloudflare:workers';
import {
  type CivId,
  type Difficulty,
  type MatchRules,
  NewerSave,
  type RulerId,
  type SpeedId,
  secureRng,
  type VictoryId,
  type World,
} from '@strata/engine';
import {
  type ChatNews,
  type ChatRequest,
  type Holiday,
  type MatchResult,
  Room,
  type RoomResult,
  type SavedMatch,
  SNAPSHOTS_KEPT,
  type Store,
  type Summary,
  type Update,
} from '@strata/match';
import { type ChatError, ChatLog, type Waiting } from './chat.ts';
import { backups, type Env, fame, missed } from './env.ts';
import { newsKey } from './reminders.ts';

export type SavedAction = { seat: number; id: string; turn: number; at: number; action: string };
export interface MatchBackup extends SavedMatch {
  kind: 'match';
  /** This turn's actions, so that one an app sends again after a restore is still only applied once. */
  actions: SavedAction[];
}

class SqlStore implements Store {
  /** Whether anything was saved since the backups were last told. */
  changed = false;
  /**
   * Looking at a match that does not exist must not create an empty database for it, or anyone guessing codes
   * would fill the server. So nothing is set up until the first save.
   */
  private ready: boolean;
  constructor(private readonly storage: DurableObjectStorage) {
    this.ready =
      storage.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'saved'").toArray()
        .length > 0;
    if (this.ready) this.setUpIndex();
  }
  /** Without it, every backup would read every action ever made. Matches from before it get it when opened. */
  private setUpIndex(): void {
    this.storage.sql.exec('CREATE INDEX IF NOT EXISTS actions_by_turn ON actions (turn)');
  }
  private setUp(): void {
    if (this.ready) return;
    this.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS saved (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS actions (
        seat INTEGER NOT NULL, id TEXT NOT NULL, turn INTEGER NOT NULL, at INTEGER NOT NULL, action TEXT NOT NULL,
        PRIMARY KEY (seat, id)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS snapshots (turn INTEGER PRIMARY KEY, state TEXT NOT NULL);
    `);
    this.setUpIndex();
    this.ready = true;
  }
  atomically<T>(work: () => T): T {
    this.setUp();
    return this.storage.transactionSync(work);
  }
  read(key: string): string | null {
    if (!this.ready) return null;
    const row = this.storage.sql
      .exec<{ value: string }>('SELECT value FROM saved WHERE key = ?', key)
      .toArray()[0];
    return row?.value ?? null;
  }
  write(key: string, value: string): void {
    this.note(key, value);
    this.changed = true;
  }
  /** For things that are not part of the match, and so need no new backup. */
  note(key: string, value: string): void {
    this.storage.sql.exec('INSERT OR REPLACE INTO saved VALUES (?, ?)', key, value);
  }
  hasAction(seat: number, id: string): boolean {
    return (
      this.storage.sql.exec('SELECT 1 FROM actions WHERE seat = ? AND id = ?', seat, id).toArray().length > 0
    );
  }
  addAction(seat: number, id: string, turn: number, at: number, action: string): void {
    this.storage.sql.exec('INSERT INTO actions VALUES (?, ?, ?, ?, ?)', seat, id, turn, at, action);
  }
  countActions(seat: number, turn: number): number {
    return this.storage.sql
      .exec<{ n: number }>('SELECT COUNT(*) AS n FROM actions WHERE turn = ? AND seat = ?', turn, seat)
      .one().n;
  }
  addSnapshot(turn: number, state: string): void {
    this.storage.sql.exec('INSERT OR REPLACE INTO snapshots VALUES (?, ?)', turn, state);
    this.storage.sql.exec('DELETE FROM snapshots WHERE turn <= ?', turn - SNAPSHOTS_KEPT);
  }
  actionsOf(turn: number): SavedAction[] {
    if (!this.ready) return [];
    return this.storage.sql.exec<SavedAction>('SELECT * FROM actions WHERE turn = ?', turn).toArray();
  }
  /** When a player last did anything that was accepted. */
  lastActionAt(): number | null {
    if (!this.ready) return null;
    return this.storage.sql.exec<{ at: number | null }>('SELECT max(at) AS at FROM actions').one().at;
  }
  /** Moves a damaged match out of the way without throwing it away. */
  setAside(): void {
    if (!this.ready) return;
    this.storage.sql.exec(`
      INSERT OR REPLACE INTO saved SELECT 'damaged-' || key, value FROM saved WHERE key IN ('meta', 'state');
      DELETE FROM saved WHERE key IN ('meta', 'state');
      DELETE FROM actions;
    `);
  }
}

export interface Reply {
  result: RoomResult;
  /** When this was put together, so an app can ignore one that arrives late. */
  at: number;
  update: Update | null;
}

export type ChatReply = { ok: true; at: number; chat: ChatNews } | { ok: false; error: ChatError };

/** How long to wait before telling a player's account again, if it could not be reached. */
const RETELL_MS = 30_000;

interface Attachment {
  uid: string;
  /** Fingerprint of the last update sent on this connection. */
  last?: string;
}

/** A short code that changes whenever the text does. Only for spotting changes, not for security. */
function fingerprint(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${text.length}.${a >>> 0}.${b >>> 0}`;
}

const openRoom = (store: Store) => new Room(store, secureRng(), () => Date.now());

/** Puts a backup into an empty store and opens it. */
function putBack(store: SqlStore, saved: MatchBackup): Room {
  const room = openRoom(store);
  room.restore(saved);
  for (const a of saved.actions) store.addAction(a.seat, a.id, a.turn, a.at, a.action);
  return room;
}

/** Undoes a rehearsal. */
class Rehearsed extends Error {}

/**
 * One match, alone in its own small database. Cloudflare runs it one request at a time, so two players can
 * never change the match at the same moment.
 */
export class MatchObject extends DurableObject<Env> {
  private readonly store: SqlStore;
  private readonly log: ChatLog;
  private opened: Room | null = null;
  private lastAt = 0;
  private failures = 0;
  /** After a turn failed to finish, the earliest moment to try again. */
  private retryAt = 0;
  /** When the alarm is set for, null for never, or undefined when this was only just opened. */
  private alarmAt: number | null | undefined;
  private telling = false;
  private untold = 0;
  /** Whether the hall of fame has been told how this match ended, as far as we remember. */
  private famed = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.store = new SqlStore(ctx.storage);
    this.log = new ChatLog(ctx.storage);
  }

  /** Opened on first use rather than at the start, so that a damaged match can still be reached to repair it. */
  private get room(): Room {
    this.opened ??= openRoom(this.store);
    return this.opened;
  }

  async create(
    id: string,
    uid: string,
    name: string,
    civ: CivId | null,
    ruler: RulerId | null,
    speed: SpeedId,
    world: World,
    bots: Difficulty,
    wins: VictoryId[],
    disasters: boolean,
    rules: MatchRules,
  ): Promise<Reply> {
    return this.run(uid, () =>
      this.room.create(id, { uid, name, civ, ruler }, speed, world, bots, wins, disasters, rules),
    );
  }
  async join(uid: string, name: string, civ: CivId | null, ruler: RulerId | null): Promise<Reply> {
    return this.run(uid, () => this.room.join({ uid, name, civ, ruler }));
  }
  async start(uid: string): Promise<Reply> {
    const waiting = !this.room.people();
    const reply = this.run(uid, () => this.room.start(uid));
    // Phones that were open in the lobby have not heard from the chat yet.
    if (waiting && this.room.people())
      for (const ws of this.ctx.getWebSockets())
        this.sendAllChat(ws, (ws.deserializeAttachment() as Attachment).uid);
    return reply;
  }
  async leave(uid: string): Promise<Reply> {
    return this.run(uid, () => this.room.leave(uid));
  }
  async setNight(uid: string, request: { id: unknown; change: unknown }): Promise<Reply> {
    return this.run(uid, () => this.room.setNight(uid, request));
  }
  async setHoliday(uid: string, holiday: Holiday | null): Promise<void> {
    try {
      if (!this.room.exists) return;
    } catch (error) {
      // One damaged match must not keep the days from the others. If it is put back, it asks for them again.
      console.error('This match cannot be opened, so it did not hear about days away', error);
      return;
    }
    this.run(uid, () => this.room.setHoliday(uid, holiday));
  }
  /** For someone the owner removed: they leave, and stop receiving anything at once. */
  async drop(uid: string): Promise<void> {
    for (const ws of this.ctx.getWebSockets(uid)) ws.close(4003, 'removed');
    this.run(uid, () => this.room.leave(uid));
  }
  async act(uid: string, request: { id: unknown; turn: unknown; action: unknown }): Promise<Reply> {
    return this.run(uid, () => this.room.act(uid, request));
  }
  async look(uid: string): Promise<Reply> {
    const member = this.room.updateFor(uid) !== null;
    return this.run(uid, () => (member ? { ok: true } : { ok: false, error: 'not-found' }));
  }
  async summary(uid: string): Promise<Summary | null> {
    return this.room.summaryFor(uid);
  }

  /** How this match ended and when, for the hall of fame. Null until it is over. */
  async outcome(): Promise<{ at: number; result: MatchResult } | null> {
    const result = this.room.exists ? this.room.result() : null;
    if (!result) return null;
    // Nobody wrote down when older matches ended. The last thing anyone did in them comes close.
    return { at: this.room.endedAt ?? this.store.lastActionAt() ?? Date.now(), result };
  }

  /**
   * Chat. It only reads the match, to know who sits where and what they heard, and saves in its own tables, so
   * nothing that goes wrong here can harm the match. It is allowed after confirming, because it changes nothing.
   */
  async chat(uid: string, request: ChatRequest): Promise<ChatReply> {
    const people = this.room.people();
    const seat = this.room.members().indexOf(uid);
    if (seat < 0) return { ok: false, error: 'not-found' };
    if (!people) return { ok: false, error: 'not-started' };
    const done = this.log.handle(seat, request, people.length, (s) => this.room.newsOf(s));
    if (!done.ok) return done;
    const at = this.stamp();
    for (const ws of this.ctx.getWebSockets()) {
      const theirs = people.findIndex((p) => p.uid === (ws.deserializeAttachment() as Attachment).uid);
      const news = done.tell.get(theirs);
      if (news) this.sendChat(ws, at, news);
    }
    for (const other of done.notify) {
      const { uid: friend, away } = people[other]!;
      if (away) continue;
      // The message is safe already. If this fails, the friend sees it when they next open the match.
      const { id } = this.room.summaryFor(friend)!;
      this.ctx.waitUntil(
        this.env.USERS.getByName(friend)
          .hearChat(id)
          .catch((error) => console.error('A player could not be told about a message', error)),
      );
    }
    return { ok: true, at, chat: done.reply };
  }
  /** Whether messages wait for this player, for their notifications. */
  async waitingChat(uid: string): Promise<(Waiting & { players: string[] }) | null> {
    const people = this.room.people();
    const seat = this.room.members().indexOf(uid);
    if (!people?.[seat] || people[seat].away) return null;
    const players = this.room.summaryFor(uid)!.players.filter((_, i) => i !== seat);
    return { ...this.log.waiting(seat, people.length), players };
  }

  /** The whole match for the backups, secrets included. Never reachable from an app. */
  async backup(): Promise<MatchBackup | 'damaged' | null> {
    // Opened afresh from the database, so that a damaged save fails here instead of becoming the newest backup.
    let saved: SavedMatch | null;
    try {
      saved = openRoom(this.store).backup();
    } catch (error) {
      console.error('This match cannot be opened', error);
      return 'damaged';
    }
    return saved && { kind: 'match', ...saved, actions: this.store.actionsOf(saved.turn) };
  }

  /**
   * Puts this match back from a backup if it is gone or too damaged to open. A match that still works is left
   * alone, whatever the backup says, because results are final. So is one that only needs a newer server.
   */
  async restore(saved: MatchBackup): Promise<'restored' | 'kept' | 'newer' | 'unusable'> {
    try {
      if (this.room.exists) return 'kept';
    } catch (error) {
      if (error instanceof NewerSave) return 'newer';
      console.error('This match is damaged and will be replaced by its backup', error);
    }
    try {
      this.opened = this.store.atomically(() => {
        this.store.setAside();
        return putBack(this.store, saved);
      });
    } catch (error) {
      if (error instanceof NewerSave) return 'newer';
      console.error('This backup could not be put back', error);
      return 'unusable';
    }
    this.bookAlarm();
    await this.askHolidays();
    this.settle();
    this.tellBackups();
    return 'restored';
  }

  /** Days away may have changed since a backup was made, so each player's account is asked. */
  private async askHolidays(): Promise<void> {
    for (const uid of this.room.members())
      try {
        const holiday = await this.env.USERS.getByName(uid).holiday();
        if (holiday) this.room.setHoliday(uid, holiday);
      } catch (error) {
        console.error('A player could not be asked about days away', error);
      }
  }

  /** Proves that a backup would work, by restoring it here and then undoing that. Only for an empty match. */
  async rehearse(saved: MatchBackup): Promise<boolean> {
    let works = false;
    try {
      this.ctx.storage.transactionSync(() => {
        const store = new SqlStore(this.ctx.storage);
        putBack(store, saved);
        // Read it again from the database, as after a restart.
        const again = openRoom(store).backup();
        works = again?.id === saved.id && again.turn === saved.turn;
        throw new Rehearsed();
      });
    } catch (error) {
      if (!(error instanceof Rehearsed)) {
        console.error('A backup could not be restored', error);
        return false;
      }
    }
    return works;
  }

  /** Opens a live connection. The outer server has already checked who `uid` is. */
  override async fetch(request: Request): Promise<Response> {
    const uid = request.headers.get('X-Strata-User');
    if (!uid || !this.room.updateFor(uid)) return new Response('Not found', { status: 404 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [uid]);
    server.serializeAttachment({ uid } satisfies Attachment);
    this.send(server, uid);
    this.sendAllChat(server, uid);
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': 'strata' },
    });
  }

  /** Cloudflare calls this when a turn runs out, or to finish work a restart interrupted. */
  override async alarm(): Promise<void> {
    this.alarmAt = undefined;
    if (!this.settle()) return;
    this.tellBackups();
    await this.tellPlayers();
  }
  // Live connections only carry news to players. Anything they send is ignored.
  override webSocketMessage(): void {}
  override webSocketClose(ws: WebSocket): void {
    ws.close();
  }

  private run(uid: string, work: () => RoomResult): Reply {
    const result = work();
    if (!this.room.exists) return { result, at: this.stamp(), update: null };
    // Booked before moving on, so that if the server stops here the alarm finishes the turn by itself.
    this.bookAlarm();
    this.settle();
    this.tellBackups();
    return { result, at: this.stamp(), update: this.room.updateFor(uid) };
  }

  /** Nobody waits for this. If it does not get through, the regular sweep for missed changes finds the match. */
  private tellBackups(): void {
    if (!this.store.changed) return;
    this.store.changed = false;
    const { id } = this.room.backup()!;
    this.ctx.waitUntil(backups(this.env).changed(id).catch(missed));
  }

  /** Nobody waits for this either. If it does not get through, opening the hall of fame asks for the result. */
  private tellFame(): void {
    if (this.famed || !this.room.result()) return;
    this.famed = true;
    const tell = async () => {
      const ended = await this.outcome();
      if (ended) await fame(this.env).record(ended.at, ended.result);
    };
    this.ctx.waitUntil(
      tell().catch((error) => {
        this.famed = false;
        console.error('The hall of fame was not told of a result', error);
      }),
    );
  }

  /** Returns false if the match could not move on, in which case it tries again later. */
  private settle(): boolean {
    try {
      this.room.advance();
    } catch (error) {
      // Nothing half-done was saved. The player's own action already was, so try the rest again shortly.
      console.error('Turn could not finish, will retry', error);
      this.retryAt = Date.now() + Math.min(5_000 * 2 ** this.failures++, 600_000);
      // Not through `bookAlarm`, which needs the match to be readable, and this may be why it failed.
      this.setAlarm(this.retryAt);
      return false;
    }
    this.failures = 0;
    this.retryAt = 0;
    this.bookAlarm();
    for (const ws of this.ctx.getWebSockets()) {
      const { uid } = ws.deserializeAttachment() as Attachment;
      this.send(ws, uid);
    }
    this.ctx.waitUntil(this.tellPlayers());
    this.tellFame();
    return true;
  }

  private bookAlarm(): void {
    const wake = this.room.nextWake();
    const next = wake === null ? null : Math.max(wake, this.retryAt);
    // Also wakes for a player who has not been told about their turn yet, in case the server stops first.
    const retell = this.news().length > 0 ? Date.now() + RETELL_MS * 2 ** Math.min(this.untold, 6) : null;
    this.setAlarm(next === null && retell === null ? null : Math.min(next ?? Infinity, retell ?? Infinity));
  }
  /** Setting an alarm counts as saving something, so it is only done when it makes a difference. */
  private setAlarm(at: number | null): void {
    const { alarmAt } = this;
    if (at === alarmAt) return;
    // One that rings earlier does no harm, because it books the next one.
    if (at !== null && alarmAt && alarmAt <= at && alarmAt > Date.now()) return;
    this.alarmAt = at;
    if (at === null) void this.ctx.storage.deleteAlarm();
    else void this.ctx.storage.setAlarm(at);
  }

  /** Who is due to hear about a new turn or the end of the match, and has not been told. */
  private news(): { uid: string; about: string }[] {
    const told = this.told();
    return this.room.members().flatMap((uid) => {
      const about = newsKey(this.room.summaryFor(uid)!);
      return about && told[uid] !== about ? [{ uid, about }] : [];
    });
  }
  private told(): Record<string, string> {
    return JSON.parse(this.store.read('told') ?? '{}') as Record<string, string>;
  }

  /**
   * Lets each player's account know that something needs them. The account decides when to notify them, and
   * asks this match again just before it does.
   */
  private async tellPlayers(): Promise<void> {
    if (this.telling) return;
    this.telling = true;
    try {
      let failed = false;
      // Goes round again if a new turn starts meanwhile, but leaves anyone it could not reach for later.
      for (let news = this.news(); news.length > 0 && !failed; news = this.news())
        for (const { uid, about } of news)
          try {
            await this.env.USERS.getByName(uid).hear(this.room.summaryFor(uid)!.id);
            this.store.note('told', JSON.stringify({ ...this.told(), [uid]: about }));
          } catch (error) {
            failed = true;
            console.error('A player could not be told, will retry', error);
          }
      this.untold = failed ? this.untold + 1 : 0;
    } finally {
      this.telling = false;
    }
    this.bookAlarm();
  }

  private sendAllChat(ws: WebSocket, uid: string): void {
    const people = this.room.people();
    const seat = this.room.members().indexOf(uid);
    if (people?.[seat])
      this.sendChat(ws, this.stamp(), this.log.all(seat, people.length, this.room.newsOf(seat)));
  }
  private sendChat(ws: WebSocket, at: number, chat: ChatNews): void {
    try {
      ws.send(JSON.stringify({ at, chat }));
    } catch {
      // The phone has gone. It gets everything when it reconnects.
    }
  }

  private stamp(): number {
    this.lastAt = Math.max(this.lastAt + 1, Date.now());
    return this.lastAt;
  }

  /** Sends a player their view, but only if it changed, so silence never hints at what rivals are doing. */
  private send(ws: WebSocket, uid: string): void {
    const update = this.room.updateFor(uid);
    if (!update) return;
    const json = JSON.stringify(update);
    // Kept with the connection itself, because Cloudflare clears our memory whenever a match goes quiet.
    const last = fingerprint(json);
    if ((ws.deserializeAttachment() as Attachment).last === last) return;
    ws.serializeAttachment({ uid, last } satisfies Attachment);
    try {
      ws.send(`{"at":${this.stamp()},"update":${json}}`);
    } catch {
      // The phone has gone. It asks for the latest when it reconnects.
    }
  }
}
