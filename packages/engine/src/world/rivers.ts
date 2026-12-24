/**
 * Rivers run along the sides of tiles, from high ground to the sea. Each side with a river is marked on both
 * of the tiles it separates, so a player who knows either tile knows the river.
 */
import type { PerkId } from '../content/perks.ts';
import { terrainDef } from '../content/terrain.ts';
import { UNITS, type UnitTypeId } from '../content/units.ts';
import { directionTo, disc, distance, type Grid, neighbourIn, neighbours } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import type { Mover } from '../rules.ts';
import { hasPerk } from '../strength.ts';
import type { GameState, Tile, ViewTile } from '../types.ts';

/** Attacks across a river lose this share of their strength. */
export const RIVER_ATTACK = 0.8;

/** Whether a river runs between two neighbouring tiles. Either tile's own data is enough to tell. */
export function riverBetween(
  g: Grid,
  a: number,
  b: number,
  tileA: Tile | ViewTile | null | undefined,
  tileB?: Tile | ViewTile | null,
): boolean {
  if (tileA?.rv) return (tileA.rv >> directionTo(g, a, b)) % 2 === 1;
  return !!tileB?.rv && (tileB.rv >> directionTo(g, b, a)) % 2 === 1;
}

/** What is left of an attack's strength after crossing whatever lies between two neighbouring tiles. */
export const crossing = (
  g: Grid,
  u: { type: UnitTypeId; at: number; perks: readonly PerkId[] },
  to: number,
  from: Tile | ViewTile | null | undefined,
  target?: Tile | ViewTile | null,
): number =>
  UNITS[u.type].domain === 'land' &&
  !hasPerk(u, 'amphibious') &&
  distance(g, u.at, to) === 1 &&
  riverBetween(g, u.at, to, from, target)
    ? RIVER_ATTACK
    : 1;

/** Extra movement to wade across a river. Bridges make it free. */
export const wadeCost = (
  g: Grid,
  a: number,
  b: number,
  tileA: Tile | ViewTile | null | undefined,
  tileB: Tile | ViewTile | null | undefined,
  m: Mover,
): number =>
  (tileA?.rv || tileB?.rv) &&
  m.def.domain === 'land' &&
  !m.techs.includes('engineering') &&
  riverBetween(g, a, b, tileA, tileB)
    ? 1
    : 0;

/** Whether a tile has drinkable water: a river on one of its sides, or an oasis on it or beside it. */
export const hasFreshWater = (state: Pick<GameState, 'grid' | 'tiles'>, at: number): boolean =>
  !!state.tiles[at]!.rv || disc(state.grid, at, 1).some((i) => state.tiles[i]!.f === 'oasis');

/** A corner where three tiles meet. Rivers flow from corner to corner. */
type Corner = readonly [number, number, number];

/** Carves rivers into a finished landscape. `height` says which way is down. */
export function carveRivers(g: Grid, tiles: Tile[], height: ArrayLike<number>, rng: Rng): void {
  const land = tiles.filter((t) => !terrainDef(t.t).water).length;
  const wanted = Math.round(land / 40);
  const isWater = (i: number) => !!terrainDef(tiles[i]!.t).water;
  /** Steps to the sea. Without this, a hollow inland would swallow most rivers. */
  const inland: number[] = tiles.map((_, i) => (isWater(i) ? 0 : -1));
  let shore = tiles.flatMap((_, i) => (isWater(i) ? [i] : []));
  for (let steps = 1; shore.length; steps++) {
    const next: number[] = [];
    for (const i of shore)
      for (const n of neighbours(g, i))
        if (inland[n] === -1) {
          inland[n] = steps;
          next.push(n);
        }
    shore = next;
  }
  const level = (c: Corner) =>
    c.reduce(
      (sum, i) =>
        sum + height[i]! + inland[i]! * 0.12 + (tiles[i]!.t === 'mountain' ? 0.3 : tiles[i]!.h ? 0.08 : 0),
      0,
    );
  const key = (c: Corner) => [...c].sort((a, b) => a - b).join();
  const wet = (c: Corner) => {
    for (const [a, b] of [
      [c[0], c[1]],
      [c[1], c[2]],
      [c[0], c[2]],
    ] as const)
      if (riverBetween(g, a, b, tiles[a], tiles[b])) return true;
    return false;
  };
  const springs = shuffle(
    rng,
    tiles.flatMap((t, i) => (t.t === 'mountain' || (t.h && t.t !== 'desert') ? [i] : [])),
  ).sort((a, b) => Number(tiles[b]!.t === 'mountain') - Number(tiles[a]!.t === 'mountain'));

  let made = 0;
  for (const spring of springs) {
    if (made >= wanted) return;
    if (disc(g, spring, 2).some((i) => tiles[i]!.rv || isWater(i))) continue;
    const d = Math.floor(rng() * 6);
    const [n1, n2] = [neighbourIn(g, spring, d), neighbourIn(g, spring, (d + 1) % 6)];
    if (n1 === undefined || n2 === undefined) continue;
    let corner: Corner = [spring, n1, n2];
    const been = new Set([key(corner)]);
    const course: [number, number][] = [];
    let arrived = false;
    while (course.length < 40) {
      const [a, b, c] = corner;
      const next = (
        [
          [a, b, c],
          [b, c, a],
          [a, c, b],
        ] as const
      )
        .flatMap(([x, y, from]) => {
          const beyond = neighbours(g, x).find((n) => n !== from && neighbours(g, y).includes(n));
          if (beyond === undefined) return [];
          const to: Corner = [x, y, beyond];
          // Only the lowest way out matters, with a little chance so that rivers bend.
          return been.has(key(to))
            ? []
            : [{ to, side: [x, y] as [number, number], at: level(to) + rng() * 0.05 }];
        })
        .sort((p, q) => p.at - q.at)[0];
      if (!next) break;
      course.push(next.side);
      corner = next.to;
      been.add(key(corner));
      if (corner.some(isWater) || wet(corner)) {
        arrived = true;
        break;
      }
    }
    if (!arrived || course.length < 4) continue;
    for (const [a, b] of course) {
      tiles[a]!.rv = (tiles[a]!.rv ?? 0) | (1 << directionTo(g, a, b));
      tiles[b]!.rv = (tiles[b]!.rv ?? 0) | (1 << directionTo(g, b, a));
    }
    made++;
  }
}
