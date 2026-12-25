import { DurableObject } from 'cloudflare:workers';
import { type Keys, labelFor, openKeys, PEOPLE_ID, seal, unseal } from './backup-key.ts';
import type { Env } from './env.ts';
import { Firestore, NoDatabase, type Shelf, Unreachable } from './firestore.ts';
import type { MatchBackup } from './match-object.ts';
import type { PeopleBackup } from './people-object.ts';

const SECOND = 1000;
const HOUR = 3600 * SECOND;
const DAY = 24 * HOUR;
/** A change is backed up this long after it happens. Changes in between go along with it. */
const WAIT = 30 * SECOND;
/** Changes that were never reported, for example because of a crash, are looked for this often. */
const SWEEP_EVERY = 6 * HOUR;
/** A change that is still not backed up after this long counts as a problem. */
const LATE = HOUR / 2;
const ITEM_RETRY = 10 * 60 * SECOND;
/** The free plan allows 50 outside requests per run, and one item can need several. */
const SAVES_PER_RUN = 10;
const RESTORES_PER_RUN = 5;
const CHECKS_PER_RUN = 5;
const TRIES = 3;

/** Copies kept of a match: the last 20 turns and every 10th, or only the last 3 once it is over. */
const RECENT = 20;
const RECENT_FINISHED = 3;
const LANDMARK = 10;

type Backup = MatchBackup | PeopleBackup;
/** Raise this if the shape of a backup changes, and keep reading the old one. */
const BACKUP_VERSION = 1;

type Item = {
  id: string;
  /** Goes up with every change, to notice one that arrives while a backup is being made. */
  mark: number;
  /** When the oldest change that is not backed up yet was made, or null if there is none. */
  dirty_since: number | null;
  retry_at: number;
  saved_at: number | null;
  checked_at: number;
  digest: string | null;
  /** The shelf as last filed. */
  shelf: string | null;
  problem: 'missing' | 'shrunk' | 'damaged' | 'refused' | null;
};

export interface Status {
  state: 'ok' | 'problem' | 'off';
  /** In plain words. Safe to show in public. */
  problems: string[];
  /** Matches with a backup. */
  matches: number;
  waiting: number;
  /** Minutes since the last backup was made, or null if there has never been one. */
  lastMinutes: number | null;
}

/** Counts only, because our automation prints them in public. */
export interface Restored {
  restored: number;
  kept: number;
  /** Friends added back to the list. */
  people: number;
  /** Matches put back from an older copy, because the newest was damaged. */
  older: number;
  failed: number;
  /** Backups that need another key. */
  locked: number;
  next: string | null;
}

const seatsOf = (backup: MatchBackup): string[] =>
  (JSON.parse(backup.meta) as { seats: { uid: string }[] }).seats.map((s) => s.uid);
/** A lobby that everyone left. Nobody can ever join it again. */
const isAbandoned = (backup: Backup): boolean => backup.kind === 'match' && seatsOf(backup).length === 0;

/** Decides which copies to keep. `versions` runs from oldest to newest. */
export function keep(
  versions: number[],
  version: number,
  finished: boolean,
): { kept: number[]; out: number[] } {
  const all = [...versions.filter((v) => v !== version), version];
  const recent = finished ? RECENT_FINISHED : RECENT;
  const stays = (v: number, i: number) => i >= all.length - recent || (!finished && v % LANDMARK === 0);
  return { kept: all.filter(stays), out: all.filter((v, i) => !stays(v, i)) };
}

const digestOf = async (text: string): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
};

/**
 * Keeps an encrypted copy of every match, and of the friends list, outside Cloudflare. It has its own database and
 * its own alarm, so a problem with backups can never hold up or harm a match.
 */
export class BackupObject extends DurableObject<Env> {
  private readonly sql: SqlStorage;
  private working: Promise<void> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY, mark INTEGER NOT NULL DEFAULT 0, dirty_since INTEGER, retry_at INTEGER NOT NULL DEFAULT 0,
        saved_at INTEGER, checked_at INTEGER NOT NULL DEFAULT 0, digest TEXT, shelf TEXT,
        problem TEXT
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS notes (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
    `);
  }

  private note(key: string): string | null {
    return (
      this.sql.exec<{ value: string }>('SELECT value FROM notes WHERE key = ?', key).toArray()[0]?.value ??
      null
    );
  }
  private setNote(key: string, value: string | number): void {
    this.sql.exec('INSERT OR REPLACE INTO notes VALUES (?, ?)', key, String(value));
  }

  /** Null until the two secrets are in place. */
  private async tools(): Promise<{ keys: Keys; store: Firestore } | null> {
    const { BACKUP_KEY, FIREBASE_SERVICE_ACCOUNT } = this.env;
    if (!BACKUP_KEY || !FIREBASE_SERVICE_ACCOUNT) return null;
    return {
      keys: await openKeys(BACKUP_KEY),
      store: new Firestore(JSON.parse(FIREBASE_SERVICE_ACCOUNT)),
    };
  }

  /** Called whenever a match or the friends list was saved. */
  async changed(id: string): Promise<void> {
    this.sql.exec(
      `INSERT INTO items (id, mark, dirty_since) VALUES (?1, 1, ?2)
       ON CONFLICT (id) DO UPDATE SET mark = mark + 1, dirty_since = coalesce(dirty_since, ?2)`,
      id,
      Date.now(),
    );
    await this.book();
  }

  /** Works out when there is something to do next. */
  private async book(): Promise<void> {
    if (!this.env.BACKUP_KEY || !this.env.FIREBASE_SERVICE_ACCOUNT) return;
    const { next } = this.sql
      .exec<{ next: number | null }>(
        'SELECT min(max(dirty_since + ?, retry_at)) AS next FROM items WHERE dirty_since IS NOT NULL',
        WAIT,
      )
      .one();
    const sweep = Number(this.note('swept') ?? 0) + SWEEP_EVERY;
    const at = Math.max(Math.min(next ?? sweep, sweep), Number(this.note('blocked-until') ?? 0));
    await this.ctx.storage.setAlarm(Math.max(at, Date.now()));
  }

  override async alarm(): Promise<void> {
    await this.work();
    await this.book();
  }

  /** The backup database cannot be reached, so everything waits, for longer each time. */
  private block(error: unknown): void {
    console.error('Backups could not be made, will retry', error);
    const failures = Number(this.note('failures') ?? 0) + 1;
    this.setNote('failures', failures);
    this.setNote('error', error instanceof NoDatabase ? 'no-database' : 'unreachable');
    this.setNote('blocked-until', Date.now() + Math.min(WAIT * 2 ** Math.min(failures, 10), HOUR));
  }

  /**
   * Makes the backups that are due, and notes it if that fails. Never two rounds at once, because the slower one
   * could file an older turn after a newer one.
   */
  private work(): Promise<void> {
    this.working ??= this.makeBackups()
      .catch((error) => this.block(error))
      .finally(() => {
        this.working = null;
      });
    return this.working;
  }

  private async makeBackups(): Promise<void> {
    const tools = await this.tools();
    if (!tools) return;
    // After trouble, first make sure the database answers again.
    if (this.note('error')) await tools.store.shelves(1);
    if (Date.now() >= Number(this.note('swept') ?? 0) + SWEEP_EVERY) await this.sweep();
    const due = this.sql
      .exec<Item>(
        `SELECT * FROM items WHERE dirty_since <= ? AND retry_at <= ? ORDER BY dirty_since LIMIT ${SAVES_PER_RUN}`,
        Date.now() - WAIT,
        Date.now(),
      )
      .toArray();
    for (const item of due)
      try {
        await this.save(item, tools);
      } catch (error) {
        if (error instanceof NoDatabase || error instanceof Unreachable) throw error;
        console.error('One backup could not be filed', error);
        this.setProblem(item, 'refused');
      }
    this.sql.exec("DELETE FROM notes WHERE key IN ('error', 'failures', 'blocked-until')");
  }

  /** Only this item waits. Its last good backup stays where it is. */
  private setProblem(item: Item, problem: Item['problem']): void {
    this.sql.exec(
      'UPDATE items SET problem = ?, retry_at = ? WHERE id = ?',
      problem,
      Date.now() + ITEM_RETRY,
      item.id,
    );
  }

  /** Looks at every match, in case a change was never reported or the match itself is gone. */
  private async sweep(): Promise<void> {
    const ids = new Set([PEOPLE_ID]);
    let unread = 0;
    // An account that cannot be read must not hold up the matches that can.
    try {
      const uids = await this.env.PEOPLE.getByName('everyone').uids();
      const lists = await Promise.allSettled(
        uids.map((uid) => this.env.USERS.getByName(uid).matches(100_000)),
      );
      for (const list of lists)
        if (list.status === 'fulfilled') for (const id of list.value) ids.add(id);
        else unread++;
    } catch (error) {
      console.error('The friends list could not be read', error);
      unread++;
    }
    const now = Date.now();
    this.ctx.storage.transactionSync(() => {
      for (const id of ids) this.sql.exec('INSERT OR IGNORE INTO items (id) VALUES (?)', id);
      // Already waited long enough, so these are looked at now. Only what really changed is sent.
      this.sql.exec('UPDATE items SET dirty_since = ? WHERE dirty_since IS NULL', now - WAIT);
      this.setNote('swept', now);
      this.setNote('unread', unread);
    });
  }

  /** Who was on the friends list when it was last filed. */
  private async friendsBefore(
    before: Shelf | null,
    tools: { keys: Keys; store: Firestore },
  ): Promise<string[]> {
    const known = this.note('friends');
    if (known) return JSON.parse(known);
    if (!before) return [];
    const { value: copy } = await this.copies(before, tools).next();
    return copy?.backup.kind === 'people' ? copy.backup.people.map((p: { id: string }) => p.id) : [];
  }

  private async save(item: Item, tools: { keys: Keys; store: Firestore }): Promise<void> {
    const { keys, store } = tools;
    const started = Date.now();
    let backup: Backup | 'damaged' | null;
    try {
      backup =
        item.id === PEOPLE_ID
          ? await this.env.PEOPLE.getByName('everyone').backup()
          : await this.env.MATCHES.getByName(item.id).backup();
    } catch (error) {
      // Often only a server update in progress. If it lasts, the change is reported as waiting too long.
      console.error('A match could not be reached for its backup', error);
      this.setProblem(item, item.problem);
      return;
    }
    if (backup === null || backup === 'damaged') {
      this.setProblem(item, backup ?? 'missing');
      return;
    }
    const label = await labelFor(keys, item.id);
    const known: Shelf | null = item.shelf ? JSON.parse(item.shelf) : null;
    const before = known?.key === keys.id ? known : await store.shelf(label);
    if (isAbandoned(backup)) {
      if (before) await store.clear(before);
      this.sql.exec('DELETE FROM items WHERE id = ? AND mark = ?', item.id, item.mark);
      return;
    }
    // Nobody ever comes off the friends list, so if someone is gone it was damaged. Keep the good copy.
    const friends: string[] | null =
      backup.kind === 'people' ? backup.people.map((p: { id: string }) => p.id) : null;
    if (friends && (await this.friendsBefore(before, tools)).some((id) => !friends.includes(id))) {
      this.setProblem(item, 'shrunk');
      return;
    }
    const json = JSON.stringify({ version: BACKUP_VERSION, backup });
    const digest = await digestOf(json);
    const finished = backup.kind === 'match' && backup.finished;
    let shelf = before;
    if (digest !== item.digest || known?.key !== keys.id) {
      // The friends list has no turns, so it gets one copy a day.
      const version = backup.kind === 'match' ? backup.turn : Math.floor(started / DAY);
      const { kept, out } = keep(before?.versions ?? [], version, finished);
      shelf = { label, key: keys.id, versions: kept };
      const old = known && known.key !== keys.id ? known : null;
      await store.file(shelf, version, await seal(keys, `${label}/${version}`, json), out, old);
      this.setNote('last', Date.now());
    }
    if (friends) this.setNote('friends', JSON.stringify(friends));
    this.sql.exec(
      `UPDATE items SET saved_at = ?, digest = ?, shelf = ?, problem = NULL, retry_at = 0,
       dirty_since = CASE WHEN mark = ? THEN NULL ELSE ? END WHERE id = ?`,
      Date.now(),
      digest,
      JSON.stringify(shelf),
      item.mark,
      started,
      item.id,
    );
  }

  /** The copies that can be opened, from newest to oldest. */
  private async *copies(
    shelf: Shelf,
    { keys, store }: { keys: Keys; store: Firestore },
  ): AsyncGenerator<{ backup: Backup; newest: boolean }> {
    for (const version of shelf.versions.slice(-TRIES).reverse()) {
      const sealed = await store.copy(shelf.label, version);
      if (!sealed) continue;
      let saved: { version: number; backup: Backup };
      try {
        saved = JSON.parse(await unseal(keys, `${shelf.label}/${version}`, sealed));
      } catch (error) {
        console.error('A backup could not be opened', error);
        continue;
      }
      // Only an older server than the one that made it. An older copy would undo turns.
      if (saved.version > BACKUP_VERSION) throw new Error('This backup was made by a newer server');
      yield { backup: saved.backup, newest: version === shelf.versions.at(-1) };
    }
  }

  async status(): Promise<Status> {
    await this.book();
    const now = Date.now();
    const items = this.sql.exec<Item>('SELECT * FROM items').toArray();
    const waiting = items.filter((i) => i.dirty_since !== null);
    const count = (p: Item['problem']) => items.filter((i) => i.problem === p).length;
    const error = this.note('error');
    const last = this.note('last');
    const problems: string[] = [];
    const add = (n: number, text: string) => n > 0 && problems.push(`${n} ${text}`);
    if (error === 'no-database') problems.push('The backup database has not been created');
    else if (error) problems.push('The backup database cannot be reached');
    add(count('missing'), 'matches are missing from the live server');
    add(count('damaged'), 'matches cannot be opened');
    add(count('shrunk'), 'friends list has lost people');
    add(Number(this.note('unread') ?? 0), 'player accounts could not be read');
    add(count('refused'), 'backups were refused by the backup database');
    add(
      waiting.filter((i) => now - i.dirty_since! > LATE).length,
      'changes are waiting too long for a backup',
    );
    const off = !this.env.BACKUP_KEY || !this.env.FIREBASE_SERVICE_ACCOUNT || error === 'no-database';
    return {
      state: off ? 'off' : problems.length ? 'problem' : 'ok',
      problems,
      matches: items.filter((i) => i.saved_at !== null && i.id !== PEOPLE_ID).length,
      waiting: waiting.length,
      lastMinutes: last === null ? null : Math.round((now - Number(last)) / 60_000),
    };
  }

  /**
   * The daily check. Fetches the backups that have gone longest without one, restores each into an empty match
   * nobody can reach, and looks for matches that have a backup but are no longer on the live server.
   */
  async check(): Promise<Status & { rehearsed: number }> {
    const tools = await this.tools();
    let rehearsed = 0;
    const problems: string[] = [];
    if (tools)
      try {
        // It may only just have been repaired, so make the waiting backups now instead of up to an hour later.
        // Reading alone proves too little: only backups that really go through clear the error.
        if (this.note('error')) await this.work();
        const items = this.sql
          .exec<Item>(
            `SELECT * FROM items WHERE shelf IS NOT NULL ORDER BY checked_at LIMIT ${CHECKS_PER_RUN}`,
          )
          .toArray();
        const damaged: string[] = [];
        for (const item of items) {
          const shelf: Shelf = JSON.parse(item.shelf!);
          if (shelf.key !== tools.keys.id) continue;
          const { value: copy } = await this.copies(shelf, tools).next();
          const works =
            !!copy?.newest &&
            (copy.backup.kind === 'people' ||
              (await this.env.MATCHES.getByName('restore-rehearsal').rehearse(copy.backup)));
          this.sql.exec('UPDATE items SET checked_at = ? WHERE id = ?', Date.now(), item.id);
          if (works) rehearsed++;
          else {
            problems.push('A backup could not be restored, so a new one is being made');
            damaged.push(shelf.label);
            this.fileAgain(item.id);
          }
        }
        const remote = new Map<string, Shelf>();
        let page: string | undefined;
        do {
          const { shelves, next } = await tools.store.shelves(300, page);
          for (const s of shelves) remote.set(s.label, s);
          page = next;
        } while (page);
        let gone = 0;
        for (const { id, shelf } of this.sql
          .exec<{ id: string; shelf: string }>('SELECT id, shelf FROM items WHERE shelf IS NOT NULL')
          .toArray()) {
          if (remote.delete((JSON.parse(shelf) as Shelf).label)) continue;
          gone++;
          this.fileAgain(id);
        }
        // Already reported, and no longer on our own list.
        for (const label of damaged) remote.delete(label);
        if (gone) problems.push(`${gone} backups were gone, so new ones are being made`);
        const locked = [...remote.values()].filter((s) => s.key !== tools.keys.id).length;
        if (locked) problems.push(`${locked} backups were made with another key`);
        const lost = remote.size - locked;
        if (lost) problems.push(`${lost} backups belong to matches the live server does not know`);
        if (!(await tools.store.isPrivate())) problems.push('The backup database is open to strangers');
      } catch (error) {
        this.block(error);
      }
    const status = await this.status();
    problems.push(...status.problems);
    return {
      ...status,
      state: status.state === 'ok' && problems.length ? 'problem' : status.state,
      problems,
      rehearsed,
    };
  }

  /** Forgets what was filed for this one, so that the next run files it whether it changed or not. */
  private fileAgain(id: string): void {
    this.sql.exec(
      `UPDATE items SET digest = NULL, shelf = NULL, mark = mark + 1, dirty_since = coalesce(dirty_since, ?)
       WHERE id = ?`,
      Date.now(),
      id,
    );
  }

  /**
   * Puts back whatever the live server has lost, a few at a time. Matches that still work are left alone, so this
   * is always safe to run. Call it again with `next` until there is none.
   */
  async restoreMissing(page?: string): Promise<Restored> {
    const tools = await this.tools();
    if (!tools) throw new Error('Backups are not set up');
    const done: Restored = { restored: 0, kept: 0, people: 0, older: 0, failed: 0, locked: 0, next: null };
    const friends = await labelFor(tools.keys, PEOPLE_ID);
    // The friends list comes first, because it says who was removed.
    const list = page ? null : await tools.store.shelf(friends);
    if (list) await this.putBack(list, tools, done);
    const { shelves, next } = await tools.store.shelves(RESTORES_PER_RUN, page);
    for (const shelf of shelves) if (shelf.label !== friends) await this.putBack(shelf, tools, done);
    await this.book();
    return { ...done, next: next ?? null };
  }

  private async putBack(
    shelf: Shelf,
    tools: { keys: Keys; store: Firestore },
    done: Restored,
  ): Promise<void> {
    if (shelf.key !== tools.keys.id) {
      done.locked++;
      return;
    }
    const people = this.env.PEOPLE.getByName('everyone');
    try {
      for await (const { backup, newest } of this.copies(shelf, tools)) {
        if (backup.kind === 'people') {
          done.people += await people.restore(backup);
          return;
        }
        // A lobby that everyone left is gone for good.
        if (isAbandoned(backup)) return await tools.store.clear(shelf);
        const match = this.env.MATCHES.getByName(backup.id);
        const outcome = await match.restore(backup);
        if (outcome === 'unusable') continue;
        if (outcome === 'newer') throw new Error('This match needs a newer server, not a backup');
        for (const uid of seatsOf(backup)) {
          await this.env.USERS.getByName(uid).addMatch(backup.id);
          // They may have been removed after this copy was made.
          if ((await people.standing(uid)) === 'removed') await match.drop(uid);
        }
        done[outcome]++;
        if (outcome === 'restored' && !newest) done.older++;
        this.sql.exec('UPDATE items SET retry_at = 0 WHERE id = ?', backup.id);
        return;
      }
      throw new Error('No copy of this backup could be put back');
    } catch (error) {
      console.error('A backup could not be put back', error);
      done.failed++;
    }
  }
}
