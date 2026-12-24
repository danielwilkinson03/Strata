/** Places where something from the past lies buried. Workers dig it up once a country knows how to look. */
import { terrainDef } from '../content/terrain.ts';
import { ARTIFACT_IDS } from '../content/treasures.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import { DIG_TECH, digTurns } from '../society.ts';
import { gainTreasure } from '../turn/society.ts';
import type { GameState, Site, Unit } from '../types.ts';

/** Sites are at least this far apart. */
const GAP = 3;
/** Half of them lie this close to where a country began, the same number for each. */
const NEAR_HOME = 9;

/** Buries every artifact. Each country starts with equally many within reach, and the rest lie anywhere. */
export function placeSites(state: GameState, rng: Rng): void {
  const homes = state.players.flatMap((p) => {
    const cities = Object.values(state.cities).filter((c) => c.owner === p.seat);
    const settler = Object.values(state.units).find((u) => u.owner === p.seat);
    return (cities.find((c) => c.capital) ?? cities[0] ?? settler)?.at ?? [];
  });
  const cities = new Set(Object.values(state.cities).map((c) => c.at));
  const sites: Site[] = [];
  const fits = (i: number) => {
    const t = state.tiles[i]!;
    const { water, impassable } = terrainDef(t.t);
    if (water || impassable || t.n || cities.has(i)) return false;
    return sites.every((s) => distance(state.grid, s.at, i) >= GAP);
  };
  const everywhere = state.tiles.map((_, i) => i);
  shuffle(rng, ARTIFACT_IDS).forEach((treasure, n) => {
    const home = n < ARTIFACT_IDS.length / 2 ? homes[n % Math.max(1, homes.length)] : undefined;
    const near = home === undefined ? [] : disc(state.grid, home, NEAR_HOME);
    const at = shuffle(rng, near).find(fits) ?? shuffle(rng, everywhere).find(fits);
    if (at !== undefined) sites.push({ at, treasure });
  });
  state.sites = sites;
}

/** A match begun before artifacts existed gets its sites when the next turn ends. */
export function buryLate(state: GameState, rng: Rng): void {
  if (state.sites) return;
  placeSites(state, rng);
  // Land explored long ago counts as explored for this too.
  const at = new Set(state.sites!.map((s) => s.at));
  for (const p of state.players)
    p.known.forEach((k, i) => {
      if (k && at.has(i)) k.s = digTurns(state.speed);
    });
}

export const canDig = (state: GameState, u: Unit): boolean =>
  !!UNITS[u.type].can?.includes('improve') &&
  !!state.players[u.owner]?.techs.includes(DIG_TECH) &&
  !!state.sites?.some((s) => s.at === u.at);

export function resolveDigs(state: GameState): void {
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'dig') continue;
    const site = state.sites?.find((s) => s.at === u.at);
    if (!site || !canDig(state, u)) {
      u.order = null;
      continue;
    }
    // Each country counts its own work, so nobody can tell from it that someone else was here.
    const memory = state.players[u.owner]!.known[u.at];
    const left = ((memory && memory.s) || digTurns(state.speed)) - 1;
    if (memory) memory.s = Math.max(1, left);
    if (left > 0) continue;
    u.order = null;
    state.sites = state.sites!.filter((s) => s !== site);
    gainTreasure(state, u.owner, site.treasure, u.at);
  }
}
