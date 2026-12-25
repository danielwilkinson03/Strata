/**
 * Which culture a city is drawn to, and whether it may leave its country for it.
 *
 * Its owner is told what draws it, so that is worked out only from what the owner knows: the cities on the
 * owner's map, as they last looked, and how much culture each country has ever made, which all who have met it
 * can see. So it never gives away a city out of sight.
 */
import {
  CAPITAL_DRAW,
  DRIFT_REACH,
  DRIFT_TURNS,
  GUARD_TIES,
  LEAST_DRIFT,
  LURE,
  OWN_SHARE,
  WONDER_DRAW,
} from './content/drift.ts';
import { disc, distance } from './hex.ts';
import { atWar, isMilitary, scaled } from './rules.ts';
import type { City, CityGlimpse, GameState } from './types.ts';
import { isSeat } from './world/owners.ts';

/** How far a city has come towards leaving, and for which country. */
export interface Drift {
  to: number;
  n: number;
}
/** What holds a city to its own country, and the foreign country that draws it most. */
export interface Ties {
  hold: number;
  to: number;
  pull: number;
}

/** Steps it takes until an unhappy city leaves. */
export const driftNeeded = (speed: GameState['speed']): number =>
  Math.max(LEAST_DRIFT, scaled(DRIFT_TURNS, speed));

/** How strongly a city draws another. Its size and wonders count, and less the further away it is. */
const drawOf = (c: Pick<CityGlimpse, 'size' | 'capital'> & { wonders?: readonly unknown[] }, away: number) =>
  ((c.size + WONDER_DRAW * (c.wonders?.length ?? 0)) *
    (100 + (c.capital ? CAPITAL_DRAW : 0)) *
    Math.max(0, 1 - away / (DRIFT_REACH + 1))) /
  100;

/** The foreign country whose culture a city feels most, if there is one. Nobody looks to an enemy. */
export function tiesOf(state: GameState, city: City): Ties | null {
  const p = state.players[city.owner];
  if (!p) return null;
  const { grid } = state;
  const draws = new Map<number, number>();
  for (const i of disc(grid, city.at, DRIFT_REACH)) {
    const seen = p.known[i] || undefined;
    const c = seen?.city;
    if (!c || !isSeat(c.owner) || c.owner === city.owner) continue;
    if (!p.met.includes(c.owner) || !state.players[c.owner]!.alive) continue;
    if (atWar(state, city.owner, c.owner)) continue;
    draws.set(c.owner, (draws.get(c.owner) ?? 0) + drawOf(c, distance(grid, i, city.at)));
  }
  if (!draws.size) return null;
  const total = (seat: number) => Math.round(state.players[seat]!.society.total);
  let hold = 0;
  for (const c of Object.values(state.cities))
    if (c.owner === city.owner)
      hold += drawOf(c, distance(grid, c.at, city.at)) * (c === city ? OWN_SHARE : 1);
  hold *= total(city.owner);
  const guarded = Object.values(state.units).some(
    (u) => u.at === city.at && u.owner === city.owner && isMilitary(u),
  );
  if (guarded) hold *= 1 + GUARD_TIES / 100;
  // Two just as strong: the one it already looks to, or else the one that comes first.
  const [to, pull] = [...draws]
    .map(([seat, d]) => [seat, d * total(seat)] as const)
    .sort(
      (a, b) =>
        b[1] - a[1] || Number(b[0] === city.drift?.to) - Number(a[0] === city.drift?.to) || a[0] - b[0],
    )[0]!;
  return { hold, to, pull };
}

/** Happiness a city loses because its people look to a stronger culture abroad. */
export function lureOf(ties: Ties | null): number {
  if (!ties || ties.pull <= ties.hold) return 0;
  return Math.min(LURE.most, Math.ceil((ties.pull / Math.max(1, ties.hold) - 1) / LURE.each));
}

/** Whether a city could leave at all. A capital never does, nor the last full city, nor one that guides a ship to Mars. */
export function mayLeave(state: GameState, city: City): boolean {
  if (city.capital || state.players[city.owner]?.ship?.city === city.id) return false;
  return Object.values(state.cities).some((c) => c.owner === city.owner && c.id !== city.id && !c.small);
}

/** The ties of a city that could leave. Null for one that could not. */
export const tiesIfFree = (state: GameState, city: City): Ties | null =>
  mayLeave(state, city) ? tiesOf(state, city) : null;

/** What a player is told of the ties of their own city. Null if no foreign culture is stronger there. */
export interface ViewDrift {
  to: number;
  /** How strong the foreign culture is there, where the country's own counts as 100. */
  pull: number;
  /** Steps towards leaving, out of how many. */
  n: number;
  need: number;
}
export function driftFor(state: GameState, city: City): ViewDrift | null {
  const ties = tiesIfFree(state, city);
  const drawn = !!ties && ties.pull > ties.hold;
  if (!drawn && !city.drift) return null;
  return {
    to: drawn ? ties.to : city.drift!.to,
    pull: ties ? Math.min(999, Math.round((100 * ties.pull) / Math.max(1, ties.hold))) : 0,
    n: city.drift?.n ?? 0,
    need: driftNeeded(state.speed),
  };
}
/** Cities abroad that are on their way to this country, for whoever has them on the map: how far, in percent. */
export const drawnTo = (state: GameState, seat: number, id: string): number | null => {
  const drift = state.cities[id]?.drift;
  return drift?.to === seat ? Math.min(100, Math.round((100 * drift.n) / driftNeeded(state.speed))) : null;
};
