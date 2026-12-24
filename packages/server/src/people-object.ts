import { DurableObject } from 'cloudflare:workers';
import { randomId, secureRng } from '@strata/engine';
import { PEOPLE_ID } from './backup-key.ts';
import { backups, type Env, missed } from './env.ts';

/** What the owner sees about each friend. Account ids and email addresses are never part of it. */
export interface Person {
  id: string;
  name: string;
  joined: number;
  removed: boolean;
  /** The owner themselves, who cannot be removed. */
  you: boolean;
}
interface SavedPerson {
  [column: string]: string | number;
  uid: string;
  id: string;
  name: string;
  joined: number;
  removed: number;
}
export interface PeopleBackup {
  kind: 'people';
  people: SavedPerson[];
}
export type Standing = 'friend' | 'removed' | 'stranger';

/**
 * The friends list: who may use this server. There is one for the whole game. People get on it by joining a
 * friend's match with its code, and only the owner can take them off.
 */
export class PeopleObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS people (
      uid TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, name TEXT NOT NULL, joined INTEGER NOT NULL,
      removed INTEGER NOT NULL DEFAULT 0
    )`);
  }

  standing(uid: string): Standing {
    const row = this.ctx.storage.sql
      .exec<{ removed: number }>('SELECT removed FROM people WHERE uid = ?', uid)
      .toArray()[0];
    if (!row) return 'stranger';
    return row.removed ? 'removed' : 'friend';
  }

  /** Adds someone, or notes the name they use now. Never brings back a person the owner removed. */
  admit(uid: string, name: string): void {
    const { rowsWritten } = this.ctx.storage.sql.exec(
      `INSERT INTO people (uid, id, name, joined) VALUES (?, ?, ?, ?)
       ON CONFLICT (uid) DO UPDATE SET name = excluded.name WHERE name <> excluded.name`,
      uid,
      randomId(secureRng(), 10),
      name,
      Date.now(),
    );
    if (rowsWritten > 0) this.tellBackups();
  }

  private tellBackups(): void {
    this.ctx.waitUntil(backups(this.env).changed(PEOPLE_ID).catch(missed));
  }

  uids(): string[] {
    return this.backup().people.map((p) => p.uid);
  }

  /** The whole list for the backups. Never reachable from an app. */
  backup(): PeopleBackup {
    const people = this.ctx.storage.sql.exec<SavedPerson>('SELECT * FROM people ORDER BY uid').toArray();
    return { kind: 'people', people };
  }

  /**
   * Adds back whoever is missing. If nobody is, this list is the newer one and stays as it is. If it did lose
   * people, someone may have slipped back in since, so whoever was removed in either list stays removed.
   */
  restore({ people }: PeopleBackup): number {
    const here = new Set(this.uids());
    const before = here.size;
    if (people.every((p) => here.has(p.uid))) return 0;
    this.ctx.storage.transactionSync(() => {
      for (const p of people)
        this.ctx.storage.sql.exec(
          `INSERT INTO people (uid, id, name, joined, removed) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (uid) DO UPDATE SET removed = max(removed, excluded.removed)`,
          p.uid,
          p.id,
          p.name,
          p.joined,
          p.removed,
        );
    });
    this.tellBackups();
    return this.uids().length - before;
  }

  list(asking: string): Person[] {
    return this.ctx.storage.sql
      .exec<{ id: string; name: string; joined: number; removed: number; you: number }>(
        'SELECT id, name, joined, removed, uid = ? AS you FROM people ORDER BY removed, joined',
        asking,
      )
      .toArray()
      .map((p) => ({ ...p, removed: p.removed === 1, you: p.you === 1 }));
  }

  /** Returns the account that was changed, or null if there is no such person or it is the owner. */
  setRemoved(id: string, removed: boolean, owner: string): string | null {
    const row = this.ctx.storage.sql
      .exec<{ uid: string }>(
        'UPDATE people SET removed = ? WHERE id = ? AND uid <> ? RETURNING uid',
        removed ? 1 : 0,
        id,
        owner,
      )
      .toArray()[0];
    if (row) this.tellBackups();
    return row?.uid ?? null;
  }
}
