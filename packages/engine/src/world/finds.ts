/**
 * Abandoned settlements, which reward whoever gets there first. Every country has the same three around its
 * start, at the same distances, so nobody gets more out of them than the rest. The others lie where two
 * countries have equally far to go.
 */
import { tell } from '../combat.ts';
import { MAP_SIZES } from '../content/maps.ts';
import { terrainDef } from '../content/terrain.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import { isAircraft, scaled, unitsAt } from '../rules.ts';
import type { Find, GameState } from '../types.ts';
import { chart } from '../vision.ts';
import { calendarEra, isSeat } from './owners.ts';

/** Steps from home, for each of the three. */
const NEAR_HOME = [
  [4, 6],
  [6, 8],
  [8, 11],
] as const;
/** Finds are at least this far apart. */
const GAP = 3;
/** Those between two countries are this far from both, and hardly closer to one than to the other. */
const FAR = 8;
const EVEN = 1;
const CHART = 6;
/** A chart of land that is mostly known already is worth little, so then there is gold instead. */
const CHART_WORTH = 20;

/** Steps over land from a start, for someone without boats. */
function stepsFrom(state: GameState, start: number): Map<number, number> {
  const steps = new Map([[start, 0]]);
  const queue = [start];
  for (const i of queue)
    for (const n of neighbours(state.grid, i)) {
      const t = terrainDef(state.tiles[n]!.t);
      if (steps.has(n) || t.water || t.impassable) continue;
      steps.set(n, steps.get(i)! + 1);
      queue.push(n);
    }
  return steps;
}

export function placeFinds(state: GameState, starts: readonly number[], rng: Rng): void {
  const { grid, tiles } = state;
  const taken: number[] = [];
  const fits = (i: number) => {
    const t = tiles[i]!;
    const { water, impassable } = terrainDef(t.t);
    if (water || impassable || t.r || t.o !== undefined) return false;
    return taken.every((o) => distance(grid, o, i) >= GAP);
  };
  // Open ground first, where a ruin is easy to see.
  const open = (list: number[]) =>
    list.sort((a, b) => Number(!!tiles[a]!.f) - Number(!!tiles[b]!.f)).find(fits);

  const kinds = shuffle(rng, ['science', 'gold', 'map'] as const);
  const homes = starts.map((home) => ({
    home,
    // Only land this country reaches before anyone else.
    steps: [...stepsFrom(state, home)].filter(([i]) =>
      starts.every((o) => o === home || distance(grid, o, i) > distance(grid, home, i) + 1),
    ),
  }));
  NEAR_HOME.forEach(([from, to], n) => {
    const spots: number[] = [];
    for (const { steps } of homes) {
      const within = (a: number, b: number) =>
        shuffle(
          rng,
          steps.flatMap(([i, d]) => (d >= a && d <= b ? [i] : [])),
        );
      const at = open(within(from, to)) ?? open(within(NEAR_HOME[0][0], NEAR_HOME[2][1]));
      if (at === undefined) break;
      spots.push(at);
      taken.push(at);
    }
    // Everyone gets one, or nobody does.
    if (spots.length < homes.length) taken.splice(taken.length - spots.length);
    else for (const at of spots) state.finds.push({ at, gives: kinds[n]! });
  });

  const between = shuffle(
    rng,
    tiles.flatMap((_, i) => {
      const [a, b] = starts.map((s) => distance(grid, s, i)).sort((x, y) => x - y);
      return a! >= FAR && b! - a! <= EVEN ? [i] : [];
    }),
  );
  for (let n = 0; n < MAP_SIZES[state.world.size].finds; n++) {
    const at = open(between);
    if (at === undefined) return;
    taken.push(at);
    state.finds.push({ at, gives: kinds[n % kinds.length]! });
  }
}

/** Whoever stands on a find when the movement is over gets what it holds. Its worth follows the calendar. */
export function resolveFinds(state: GameState): void {
  const era = calendarEra(state.turn, state.turnLimit);
  const search = (find: Find): boolean => {
    const { at } = find;
    const finder = unitsAt(state, at).find((u) => isSeat(u.owner) && !isAircraft(u));
    if (!finder) return false;
    const p = state.players[finder.owner]!;
    const area = disc(state.grid, at, CHART);
    let { gives } = find;
    if (gives === 'map' && area.filter((i) => !p.known[i]).length < CHART_WORTH) gives = 'gold';
    const amount =
      gives === 'map'
        ? chart(state, p.seat, area)
        : scaled(gives === 'science' ? 20 + 15 * era : 30 + 20 * era, state.speed);
    if (gives === 'gold') p.gold = Math.round((p.gold + amount) * 10) / 10;
    if (gives === 'science') p.spareScience = Math.round((p.spareScience + amount) * 10) / 10;
    tell(state, p.seat, { type: 'find', gives, amount, at } as never);
    return true;
  };
  state.finds = state.finds.filter((f) => !search(f));
}
