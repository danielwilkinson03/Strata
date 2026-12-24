/**
 * Reading and writing saved matches.
 *
 * To change the saved format: raise SAVE_VERSION, add a step to MIGRATIONS that turns the previous version
 * into the new one, and add a saved match from the previous version to test/fixtures. Never edit an old
 * step or an old fixture, because real matches depend on them.
 */
import type { GameState } from './types.ts';

export const SAVE_VERSION = 2;

type Saved = Record<string, unknown> & { version: number };

/** MIGRATIONS[n] turns a version n match into version n + 1. */
export const MIGRATIONS: Record<number, (old: Saved) => Saved> = {
  // Scores from before this version were never kept, so the graph starts from the upgrade.
  1: (old) => ({ ...old, history: [] }),
};

export const serialize = (state: GameState): string => JSON.stringify(state);

export function deserialize(json: string): GameState {
  let saved = JSON.parse(json) as Saved;
  if (!Number.isInteger(saved?.version)) throw new Error('This is not a saved match');
  if (saved.version > SAVE_VERSION)
    throw new Error(`This match was saved by a newer version of the game (${saved.version})`);
  while (saved.version < SAVE_VERSION) {
    const step = MIGRATIONS[saved.version];
    if (!step) throw new Error(`No way to upgrade a match from version ${saved.version}`);
    saved = { ...step(saved), version: saved.version + 1 };
  }
  return saved as unknown as GameState;
}
