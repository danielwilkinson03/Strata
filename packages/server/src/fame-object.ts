import { DurableObject } from 'cloudflare:workers';
import type { MatchResult } from '@strata/match';
import type { Env } from './env.ts';

/**
 * The results of all finished matches. There is one list for the whole group. A match reports its own result once
 * it is over, and whatever is missing is asked for again when someone opens the hall of fame. So this needs no
 * backup of its own: if it were lost, it would fill up again from the matches.
 */
export class FameObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS results (match TEXT PRIMARY KEY, at INTEGER NOT NULL, result TEXT NOT NULL) WITHOUT ROWID',
    );
  }

  /** Results are final, so the first report of a match is the one that stays. */
  record(at: number, result: MatchResult): void {
    this.ctx.storage.sql.exec(
      'INSERT OR IGNORE INTO results VALUES (?, ?, ?)',
      result.id,
      at,
      JSON.stringify(result),
    );
  }

  /** Which of these matches have no result here. */
  missing(matches: string[]): string[] {
    const known = new Set(
      this.ctx.storage.sql
        .exec<{ match: string }>('SELECT match FROM results')
        .toArray()
        .map((r) => r.match),
    );
    return matches.filter((id) => !known.has(id));
  }

  /** Holds account ids and match codes, so it never leaves the server as it is. */
  results(): { at: number; result: MatchResult }[] {
    return this.ctx.storage.sql
      .exec<{ at: number; result: string }>('SELECT at, result FROM results')
      .toArray()
      .map(({ at, result }) => ({ at, result: JSON.parse(result) as MatchResult }));
  }
}
