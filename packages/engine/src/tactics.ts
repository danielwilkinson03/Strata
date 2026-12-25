/**
 * Where soldiers stand, and what that does. Flanking: an attack is stronger while friends stand on other sides
 * of the enemy. Holding the line: whoever steps next to an enemy soldier goes no further that turn. Both go
 * only by where units are, so the server, the bots and the app work them out from what each of them knows.
 */
import { MOVE_PARTS } from './content/roads.ts';
import { terrainDef } from './content/terrain.ts';
import { type Role, UNITS, type UnitTypeId } from './content/units.ts';
import { allied } from './diplomacy.ts';
import { distance, type Grid, neighbours } from './hex.ts';
import { atWar, type Line } from './rules.ts';
import { isAboard, isWalled, movesOf } from './strength.ts';
import type { GameState, Tile, Unit, View, ViewTile, ViewUnit } from './types.ts';
import { RAIDERS } from './world/owners.ts';
import { inTruce, mayFight } from './world/truces.ts';

/** Percent an attack gains for each friend on another side, and how many of them count. */
export const FLANK = 15;
export const MOST_FLANKS = 2;
export const flankBonus = (friends: number): number => 1 + (FLANK / 100) * friends;

type Standing = { type: UnitTypeId; at: number };
type AnyTile = Tile | ViewTile | null | undefined;

/** Someone who holds ground: any land soldier but a Scout, unless aboard a ship. */
const holdsGround = (u: Standing, tile: AnyTile): boolean => {
  const def = UNITS[u.type];
  return (
    def.kind === 'military' && def.domain === 'land' && def.role !== 'recon' && !(tile && isAboard(def, tile))
  );
};

const SLIPPERY: readonly Role[] = ['recon', 'helicopter'];
/** Scouts slip through, helicopters fly over, and a line on land does not stop ships. */
const canSlipPast = (type: UnitTypeId): boolean =>
  UNITS[type].domain !== 'land' || SLIPPERY.includes(UNITS[type].role);

/** How many friends help an attack on `at`: those beside it, but not right beside the attacker. */
export function flankers(
  grid: Grid,
  u: Standing,
  at: number,
  foe: number,
  tiles: readonly AnyTile[],
  friends: readonly Standing[],
): number {
  const target = tiles[at];
  if (UNITS[u.type].domain !== 'land' || distance(grid, u.at, at) !== 1) return 0;
  // A fort has walls on every side.
  if (!target || terrainDef(target.t).water || isWalled(target, foe)) return 0;
  const sides = new Set(
    friends
      .filter((f) => distance(grid, f.at, at) === 1 && distance(grid, f.at, u.at) > 1)
      .filter((f) => holdsGround(f, tiles[f.at]))
      .map((f) => f.at),
  );
  return Math.min(MOST_FLANKS, sides.size);
}

/** The same as a turn ends, when everyone's real place is known. Allies help if it is their war too. */
export function flankersIn(state: GameState, u: Unit, at: number, foe: number): number {
  const friends = Object.values(state.units).filter(
    (f) =>
      f !== u &&
      !inTruce(state, f, foe) &&
      (f.owner === u.owner || (allied(state, f.owner, u.owner) && atWar(state, f.owner, foe))),
  );
  return flankers(state.grid, u, at, foe, state.tiles, friends);
}

/** For previews: friends in sight, unless they have been told to leave. */
export function flankersSeen(view: View, u: ViewUnit, at: number, foe: number): number {
  const allies = view.players
    .filter((p) => p.pacts?.some((x) => x.kind === 'alliance') && (foe === RAIDERS || p.wars?.includes(foe)))
    .map((p) => p.seat);
  const friends = view.units.filter((f) => {
    if (f.id === u.id) return false;
    if (f.owner !== u.owner) return allies.includes(f.owner);
    const { order } = f;
    return !((order?.do === 'move' || order?.do === 'road') && order.to !== at) && order?.do !== 'disband';
  });
  return flankers(view.grid, u, at, foe, view.tiles, friends);
}

/** Whether enemy soldiers beside this unit keep it from going on this turn. */
export const isHeld = (state: GameState, u: Unit): boolean =>
  !canSlipPast(u.type) &&
  !terrainDef(state.tiles[u.at]!.t).water &&
  Object.values(state.units).some(
    (f) =>
      distance(state.grid, f.at, u.at) === 1 && mayFight(state, f, u) && holdsGround(f, state.tiles[f.at]),
  );

/** Every tile where these enemies would stop someone. `tile` gives what is known, and unseen tiles count as land. */
export function heldTiles(grid: Grid, tile: (at: number) => AnyTile, foes: readonly Standing[]): Set<number> {
  const out = new Set<number>();
  for (const f of foes)
    if (holdsGround(f, tile(f.at)))
      for (const n of neighbours(grid, f.at)) {
        const t = tile(n);
        if (!t || !terrainDef(t.t).water) out.add(n);
      }
  return out;
}

/** For finding a way that goes around enemy soldiers. Undefined for anyone they cannot stop. */
export const lineFor = (
  u: Pick<Unit, 'type' | 'perks'>,
  held: ReadonlySet<number>,
  attack: boolean,
): Line | undefined =>
  canSlipPast(u.type) || !held.size ? undefined : { held, cost: movesOf(u) * MOVE_PARTS, attack };
