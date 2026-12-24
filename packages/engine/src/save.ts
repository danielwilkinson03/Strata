/**
 * Reading and writing saved matches.
 *
 * To change the saved format: raise SAVE_VERSION, add a step to MIGRATIONS that turns the previous version
 * into the new one, and add a saved match from the previous version to test/fixtures. Never edit an old
 * step or an old fixture, because real matches depend on them.
 */
import type { GameState } from './types.ts';

export const SAVE_VERSION = 4;

type Saved = Record<string, unknown> & { version: number };

/** MIGRATIONS[n] turns a version n match into version n + 1. */
export const MIGRATIONS: Record<number, (old: Saved) => Saved> = {
  // Scores from before this version were never kept, so the graph starts from the upgrade.
  1: (old) => ({ ...old, history: [] }),
  // Version 3 added map types, natural wonders, raider camps and independent towns. A match that is already
  // under way keeps its map and gets no towns. Raiders may still set up camp in land nobody has claimed.
  2: (old) => ({
    ...old,
    world: { type: 'continents', size: 'standard' },
    camps: [],
    towns: [],
    players: (old.players as { plan: object }[]).map((p) => ({
      ...p,
      plan: { ...p.plan, gifts: {} },
      wonders: [],
    })),
  }),
  // Version 4: units gained experience, and what players remember of a city gained its strength.
  3: (old) => {
    // biome-ignore lint/suspicious/noExplicitAny: an old match has no type any more
    const s = old as any;
    for (const u of Object.values<object>(s.units)) Object.assign(u, { xp: 0, perks: [], pick: null });
    // Corrected as soon as the player next sees the city.
    for (const p of s.players)
      for (const k of p.known)
        if (k?.city) k.city.strength = Math.round(12 + k.city.size + (k.city.maxHp - 100) / 3);
    return s;
  },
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
