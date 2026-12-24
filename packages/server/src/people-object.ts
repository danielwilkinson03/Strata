import { DurableObject } from 'cloudflare:workers';
import { randomId, secureRng } from '@strata/engine';
import type { Env } from './env.ts';

/** What the owner sees about each friend. Account ids and email addresses are never part of it. */
export interface Person {
  id: string;
  name: string;
  joined: number;
  removed: boolean;
  /** The owner themselves, who cannot be removed. */
  you: boolean;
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
    this.ctx.storage.sql.exec(
      `INSERT INTO people (uid, id, name, joined) VALUES (?, ?, ?, ?)
       ON CONFLICT (uid) DO UPDATE SET name = excluded.name WHERE name <> excluded.name`,
      uid,
      randomId(secureRng(), 10),
      name,
      Date.now(),
    );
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
    return row?.uid ?? null;
  }
}
