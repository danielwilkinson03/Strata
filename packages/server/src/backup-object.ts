import { DurableObject } from 'cloudflare:workers';
import { type Keys, labelFor, openKeys, PEOPLE_ID, seal, unseal } from './backup-key.ts';
import type { Env } from './env.ts';
import { Firestore, NoDatabase, type Shelf } from './firestore.ts';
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
  finished: number;
  problem: 'missing' | 'shrunk' | 'damaged' | null;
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

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY, mark INTEGER NOT NULL DEFAULT 0, dirty_since INTEGER, retry_at INTEGER NOT NULL DEFAULT 0,
        saved_at INTEGER, checked_at INTEGER NOT NULL DEFAULT 0, digest TEXT, shelf TEXT,
        finished INTEGER NOT NULL DEFAULT 0, problem TEXT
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
    try {
      await this.work();
    } catch (error) {
      this.block(error);
    }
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

  private async work(): Promise<void> {
    const tools = await this.tools();
    if (!tools) return;
    // After trouble, first make sure the database answers again.
    if (this.note('error')) await tools.store.shelves(1);
    if (Date.now() >= Number(this.note('swept') ?? 0) + SWEEP_EVERY) await this.sweep(tools.keys);
    const due = this.sql
      .exec<Item>(
        `SELECT * FROM items WHERE dirty_since <= ? AND retry_at <= ? ORDER BY dirty_since LIMIT ${SAVES_PER_RUN}`,
        Date.now() - WAIT,
        Date.now(),
      )
      .toArray();
    for (const item of due) await this.save(item, tools);
    this.sql.exec("DELETE FROM notes WHERE key IN ('error', 'failures', 'blocked-until')");
  }

  /** Looks at every match that is still being played, in case a change was never reported. */
  private async sweep(keys: Keys): Promise<void> {
    const uids = await this.env.PEOPLE.getByName('everyone').uids();
    const lists = await Promise.all(uids.map((uid) => this.env.USERS.getByName(uid).matches(100_000)));
    const now = Date.now();
    this.ctx.storage.transactionSync(() => {
      for (const id of new Set([PEOPLE_ID, ...lists.flat()]))
        this.sql.exec('INSERT OR IGNORE INTO items (id) VALUES (?)', id);
      // Already waited long enough, so these go out at once. A finished match only needs a copy with a new key.
      this.sql.exec(
        `UPDATE items SET dirty_since = ? WHERE dirty_since IS NULL
         AND (finished = 0 OR shelf IS NULL OR json_extract(shelf, '$.key') <> ?)`,
        now - WAIT,
        keys.id,
      );
      this.setNote('swept', now);
    });
  }

  private async save(item: Item, { keys, store }: { keys: Keys; store: Firestore }): Promise<void> {
    const started = Date.now();
    const problem = (problem: Item['problem']) =>
      this.sql.exec(
        'UPDATE items SET problem = ?, retry_at = ? WHERE id = ?',
        problem,
        started + ITEM_RETRY,
        item.id,
      );
    let backup: Backup | null;
    try {
      backup =
        item.id === PEOPLE_ID
          ? await this.env.PEOPLE.getByName('everyone').backup()
          : await this.env.MATCHES.getByName(item.id).backup();
    } catch (error) {
      // Only this match is affected. Its last good backup stays where it is.
      console.error('A match could not be read for its backup', error);
      problem('damaged');
      return;
    }
    if (!backup) {
      problem('missing');
      return;
    }
    const label = await labelFor(keys, item.id);
    const known: Shelf | null = item.shelf ? JSON.parse(item.shelf) : null;
    const before = known?.key === keys.id ? known : await store.shelf(label);
    const size = backup.kind === 'people' ? backup.people.length : 0;
    // The friends list never gets shorter, so a shorter one means something was lost. Keep the longer one.
    if (before && size < before.size) {
      problem('shrunk');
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
      shelf = { label, key: keys.id, versions: kept, size };
      await store.file(shelf, version, await seal(keys, `${label}/${version}`, json), out);
      this.setNote('last', Date.now());
    }
    this.sql.exec(
      `UPDATE items SET saved_at = ?, digest = ?, shelf = ?, finished = ?, problem = NULL, retry_at = 0,
       dirty_since = CASE WHEN mark = ? THEN NULL ELSE ? END WHERE id = ?`,
      Date.now(),
      digest,
      JSON.stringify(shelf),
      finished ? 1 : 0,
      item.mark,
      started,
      item.id,
    );
  }

  /** Opens the newest copy that can be opened. */
  private async newest(
    shelf: Shelf,
    { keys, store }: { keys: Keys; store: Firestore },
  ): Promise<Backup | null> {
    for (const version of shelf.versions.slice(-TRIES).reverse()) {
      const sealed = await store.copy(shelf.label, version);
      if (!sealed) continue;
      try {
        const saved = JSON.parse(await unseal(keys, `${shelf.label}/${version}`, sealed));
        if (saved.version === BACKUP_VERSION) return saved.backup;
      } catch (error) {
        console.error('A backup could not be opened', error);
      }
    }
    return null;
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
        const items = this.sql
          .exec<Item>(
            `SELECT * FROM items WHERE shelf IS NOT NULL ORDER BY checked_at LIMIT ${CHECKS_PER_RUN}`,
          )
          .toArray();
        for (const item of items) {
          const shelf: Shelf = JSON.parse(item.shelf!);
          if (shelf.key !== tools.keys.id) continue;
          const backup = await this.newest(shelf, tools);
          const works =
            backup?.kind === 'match'
              ? await this.env.MATCHES.getByName('restore-rehearsal').rehearse(backup)
              : !!backup?.people.length;
          if (works) rehearsed++;
          else problems.push('A backup could not be restored');
          this.sql.exec('UPDATE items SET checked_at = ? WHERE id = ?', Date.now(), item.id);
        }
        const known = new Set(
          this.sql
            .exec<{ shelf: string }>('SELECT shelf FROM items WHERE shelf IS NOT NULL')
            .toArray()
            .map((i) => (JSON.parse(i.shelf) as Shelf).label),
        );
        let lost = 0;
        let page: string | undefined;
        do {
          const { shelves, next } = await tools.store.shelves(300, page);
          lost += shelves.filter((s) => s.key === tools.keys.id && !known.has(s.label)).length;
          page = next;
        } while (page);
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

  /**
   * Puts back whatever the live server has lost, a few at a time. Matches that still work are left alone, so this
   * is always safe to run. Call it again with `next` until there is none.
   */
  async restoreMissing(
    page?: string,
  ): Promise<{ restored: number; kept: number; people: number; failed: number; next: string | null }> {
    const tools = await this.tools();
    if (!tools) throw new Error('Backups are not set up');
    const { shelves, next } = await tools.store.shelves(RESTORES_PER_RUN, page);
    const done = { restored: 0, kept: 0, people: 0, failed: 0, next: next ?? null };
    for (const shelf of shelves) {
      if (shelf.key !== tools.keys.id) continue;
      const backup = await this.newest(shelf, tools);
      try {
        if (!backup) throw new Error('No copy of this backup could be opened');
        if (backup.kind === 'people') {
          done.people += await this.env.PEOPLE.getByName('everyone').restore(backup);
          continue;
        }
        const { seats } = JSON.parse(backup.meta) as { seats: { uid: string }[] };
        // A lobby that everyone left is gone for good.
        if (seats.length === 0) continue;
        done[await this.env.MATCHES.getByName(backup.id).restore(backup)]++;
        for (const { uid } of seats) await this.env.USERS.getByName(uid).addMatch(backup.id);
        this.sql.exec('UPDATE items SET retry_at = 0 WHERE id = ?', backup.id);
      } catch (error) {
        console.error('A backup could not be put back', error);
        done.failed++;
      }
    }
    await this.book();
    return done;
  }
}
