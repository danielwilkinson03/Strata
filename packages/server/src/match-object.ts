import { DurableObject } from 'cloudflare:workers';
import { type CivId, type SpeedId, secureRng, type World } from '@strata/engine';
import { Room, type RoomResult, SNAPSHOTS_KEPT, type Store, type Summary, type Update } from '@strata/match';
import type { Env } from './env.ts';
import { newsKey } from './reminders.ts';

class SqlStore implements Store {
  /**
   * Looking at a match that does not exist must not create an empty database for it, or anyone guessing codes
   * would fill the server. So nothing is set up until the first save.
   */
  private ready: boolean;
  constructor(private readonly storage: DurableObjectStorage) {
    this.ready =
      storage.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'saved'").toArray()
        .length > 0;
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
  addSnapshot(turn: number, state: string): void {
    this.storage.sql.exec('INSERT OR REPLACE INTO snapshots VALUES (?, ?)', turn, state);
    this.storage.sql.exec('DELETE FROM snapshots WHERE turn <= ?', turn - SNAPSHOTS_KEPT);
  }
}

export interface Reply {
  result: RoomResult;
  /** When this was put together, so an app can ignore one that arrives late. */
  at: number;
  update: Update | null;
}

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

/**
 * One match, alone in its own small database. Cloudflare runs it one request at a time, so two players can
 * never change the match at the same moment.
 */
export class MatchObject extends DurableObject<Env> {
  private readonly room: Room;
  private readonly store: SqlStore;
  private lastAt = 0;
  private failures = 0;
  /** After a turn failed to finish, the earliest moment to try again. */
  private retryAt = 0;
  private telling = false;
  private untold = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.store = new SqlStore(ctx.storage);
    this.room = new Room(this.store, secureRng(), () => Date.now());
  }

  async create(
    id: string,
    uid: string,
    name: string,
    civ: CivId | null,
    speed: SpeedId,
    world: World,
  ): Promise<Reply> {
    return this.run(uid, () => this.room.create(id, { uid, name, civ }, speed, world));
  }
  async join(uid: string, name: string, civ: CivId | null): Promise<Reply> {
    return this.run(uid, () => this.room.join({ uid, name, civ }));
  }
  async start(uid: string): Promise<Reply> {
    return this.run(uid, () => this.room.start(uid));
  }
  async leave(uid: string): Promise<Reply> {
    return this.run(uid, () => this.room.leave(uid));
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

  /** Opens a live connection. The outer server has already checked who `uid` is. */
  override async fetch(request: Request): Promise<Response> {
    const uid = request.headers.get('X-Strata-User');
    if (!uid || !this.room.updateFor(uid)) return new Response('Not found', { status: 404 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [uid]);
    server.serializeAttachment({ uid } satisfies Attachment);
    this.send(server, uid);
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': 'strata' },
    });
  }

  /** Cloudflare calls this when a turn runs out, or to finish work a restart interrupted. */
  override async alarm(): Promise<void> {
    this.settle();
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
    return { result, at: this.stamp(), update: this.room.updateFor(uid) };
  }

  private settle(): void {
    try {
      this.room.advance();
    } catch (error) {
      // Nothing half-done was saved. The player's own action already was, so try the rest again shortly.
      console.error('Turn could not finish, will retry', error);
      this.retryAt = Date.now() + Math.min(5_000 * 2 ** this.failures++, 600_000);
      this.bookAlarm();
      return;
    }
    this.failures = 0;
    this.retryAt = 0;
    this.bookAlarm();
    for (const ws of this.ctx.getWebSockets()) {
      const { uid } = ws.deserializeAttachment() as Attachment;
      this.send(ws, uid);
    }
    this.ctx.waitUntil(this.tellPlayers());
  }

  private bookAlarm(): void {
    const wake = this.room.nextWake();
    const next = wake === null ? null : Math.max(wake, this.retryAt);
    // Also wakes for a player who has not been told about their turn yet, in case the server stops first.
    const retell = this.news().length > 0 ? Date.now() + RETELL_MS * 2 ** Math.min(this.untold, 6) : null;
    if (next === null && retell === null) void this.ctx.storage.deleteAlarm();
    else void this.ctx.storage.setAlarm(Math.min(next ?? Infinity, retell ?? Infinity));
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
            this.store.write('told', JSON.stringify({ ...this.told(), [uid]: about }));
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
