import { DurableObject } from 'cloudflare:workers';
import type { Env } from './env.ts';

/** One player's account: which matches they are in. The matches themselves are kept separately. */
export class UserObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, joined INTEGER NOT NULL)');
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
}
