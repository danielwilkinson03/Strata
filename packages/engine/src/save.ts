/**
 * Reading and writing saved matches.
 *
 * To change the saved format: raise SAVE_VERSION, add a step to MIGRATIONS that turns the previous version
 * into the new one, and add a saved match from the previous version to test/fixtures. Never edit an old
 * step or an old fixture, because real matches depend on them.
 */
import { canMake, canResearch } from './rules.ts';
import type { GameState } from './types.ts';

export const SAVE_VERSION = 3;

type Saved = Record<string, unknown> & { version: number };

/** MIGRATIONS[n] turns a version n match into version n + 1. */
export const MIGRATIONS: Record<number, (old: Saved) => Saved> = {
  // Scores from before this version were never kept, so the graph starts from the upgrade.
  1: (old) => ({ ...old, history: [] }),
  // Wonders, specialists and trade routes.
  2: (old) => {
    const cities = old.cities as Record<string, object>;
    return {
      ...old,
      wonders: {},
      cities: Object.fromEntries(
        Object.entries(cities).map(([id, c]) => [
          id,
          { ...c, wonders: [], specialists: {}, trade: null, route: null },
        ]),
      ),
    };
  },
};

export const serialize = (state: GameState): string => JSON.stringify(state);

export function deserialize(json: string): GameState {
  let saved = JSON.parse(json) as Saved;
  if (!Number.isInteger(saved?.version)) throw new Error('This is not a saved match');
  if (saved.version > SAVE_VERSION)
    throw new Error(`This match was saved by a newer version of the game (${saved.version})`);
  const upgraded = saved.version < SAVE_VERSION;
  while (saved.version < SAVE_VERSION) {
    const step = MIGRATIONS[saved.version];
    if (!step) throw new Error(`No way to upgrade a match from version ${saved.version}`);
    saved = { ...step(saved), version: saved.version + 1 };
  }
  const state = saved as unknown as GameState;
  if (upgraded) dropImpossible(state);
  return state;
}

/** Rules change between versions. Work that is no longer allowed is cleared, so the player is asked again. */
function dropImpossible(state: GameState): void {
  for (const p of state.players) if (p.research && !canResearch(p.techs, p.research)) p.research = null;
  for (const c of Object.values(state.cities)) if (c.making && !canMake(state, c, c.making)) c.making = null;
}
