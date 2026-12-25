/**
 * Pirates: raiders with ships, from camps beside the sea. They hunt ships and transports, rob the trade of
 * cities near the sea, and wreck farms and mines along the coast. They leave cities alone, and keep out of reach of walls.
 */
import { tradesWith } from '../cities.ts';
import { tell, unitStrength } from '../combat.ts';
import { terrainDef } from '../content/terrain.ts';
import { UNITS, type UnitTypeId } from '../content/units.ts';
import { isWreckable, wreckDistrict } from '../districts.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import { unitsAt } from '../rules.ts';
import { planPath } from '../turn/movement.ts';
import { hasWalls, WALL_RANGE } from '../turn/siege.ts';
import type { Camp, City, GameState, Unit } from '../types.ts';
import { calendarEra, RAIDERS, techsOf } from './owners.ts';
import { inTruce } from './truces.ts';

/** How near a city pirates must lie to rob the trade that starts or ends there, and how far they sail for it. */
export const TRADE_REACH = 3;
const CRUISE = 10;
/** Trade is worth this many tiles more of sailing than a farm or mine. */
const RICHER = 2;
/** Water smaller than this is a lake, where pirates have nothing to do. */
const OPEN_SEA = 25;
/** Chance that pirates sail away for good after each haul, so a country without a fleet is not robbed for ever. */
const CONTENT = 0.25;
/** Later warships are beyond what pirates could keep going. */
const SHIPS: readonly UnitTypeId[] = [
  'galley',
  'trireme',
  'cog',
  'galleon',
  'frigate',
  'ironclad',
  'destroyer',
];

const isWater = (state: GameState, i: number): boolean => !!terrainDef(state.tiles[i]!.t).water;
export const isShip = (u: Pick<Unit, 'type'>): boolean => UNITS[u.type].domain === 'sea';

/** The ships pirates use now, if they have any yet. */
export function pirateShip(state: Pick<GameState, 'players' | 'turn' | 'turnLimit'>): UnitTypeId | null {
  const techs = techsOf(state, RAIDERS);
  return SHIPS.findLast((id) => UNITS[id].tech && techs.includes(UNITS[id].tech!)) ?? null;
}

/** A free tile of open sea beside a camp. */
export function berth(state: GameState, at: number): number | undefined {
  return neighbours(state.grid, at).find((start) => {
    if (!isWater(state, start) || unitsAt(state, start).length) return false;
    const seen = new Set([start]);
    for (const i of seen) {
      if (seen.size >= OPEN_SEA) return true;
      for (const n of neighbours(state.grid, i)) if (isWater(state, n)) seen.add(n);
    }
    return false;
  });
}

type Fair = (owner: number) => boolean;

/** Trade routes, and the ends of each. Only the country that runs a route loses anything. */
function tradeOf(state: GameState, fair: Fair): { from: City; to: City }[] {
  return Object.values(state.cities).flatMap((from) => {
    const to = tradesWith(state, from);
    return to && fair(from.owner) ? [{ from, to }] : [];
  });
}

/** Farms, mines and districts that can be reached from a ship here, with no soldier on them. */
const shoreFrom = (state: GameState, at: number, fair: Fair): number[] =>
  neighbours(state.grid, at).filter((i) => {
    const t = state.tiles[i]!;
    return (
      isWreckable(t) && t.o !== undefined && fair(t.o) && !unitsAt(state, i).some((u) => u.owner === t.o)
    );
  });

/**
 * Chooses what a pirate ship does, from where everyone stood as the turn began. `fair` says whom this ship
 * may attack.
 */
export function planPirate(
  state: GameState,
  u: Unit,
  prey: readonly Unit[],
  camp: Camp | undefined,
  seen: Uint8Array,
  fair: Fair,
  rng: Rng,
): void {
  const { grid } = state;
  // Walls of every country fire at pirates, also those this ship was not sent against.
  const guns = Object.values(state.cities).filter((c) => !inTruce(state, u, c.owner) && hasWalls(state, c));
  const safe = (i: number) => !guns.some((c) => distance(grid, c.at, i) <= WALL_RANGE);
  const go = (to: number) => {
    if (to === u.at || !planPath(state, u, to, seen)?.length) return false;
    u.order = { do: 'move', to };
    return true;
  };
  const mine = unitStrength(state, u, 'attack');
  const chase = prey
    .filter((p) => fair(p.owner) && isWater(state, p.at) && distance(grid, u.at, p.at) <= UNITS[u.type].moves)
    // Judged as if they had no orders. What a player has ordered this turn is still a secret.
    .filter((p) => mine > unitStrength(state, { ...p, order: null }, 'defend') * 0.9)
    .sort((a, b) => distance(grid, u.at, a.at) - distance(grid, u.at, b.at));
  if (chase.slice(0, 3).some((p) => go(p.at))) return;

  const trade = new Set(
    tradeOf(state, fair).flatMap(({ from, to }) =>
      [from, to]
        .filter((c) => distance(grid, u.at, c.at) <= CRUISE + TRADE_REACH)
        .flatMap((c) => disc(grid, c.at, TRADE_REACH)),
    ),
  );
  const spots = new Set(trade);
  for (const i of disc(grid, u.at, CRUISE))
    if (isWater(state, i) && shoreFrom(state, i, fair).length) spots.add(i);
  const haunts = [...spots].filter((i) => isWater(state, i) && safe(i));
  if (haunts.includes(u.at)) {
    // It robs whatever is here once everyone has moved, so arriving always gives a turn of warning.
    u.order = { do: 'wait' };
    return;
  }
  const far = (i: number) => distance(grid, u.at, i) - (trade.has(i) ? RICHER : 0);
  const near = shuffle(rng, haunts).sort((a, b) => far(a) - far(b));
  if (near.slice(0, 3).some(go)) return;
  const waters = disc(grid, camp?.at ?? u.at, 6).filter((i) => isWater(state, i) && safe(i));
  if (waters.length) go(shuffle(rng, waters)[0]!);
}

/** After everyone has moved: ships that lay in wait rob one trade route or raid one farm or mine each. */
export function plunder(state: GameState, fairTo: (u: Unit) => Fair, rng: Rng): void {
  const robbed = new Set<string>();
  const loot = 4 + 3 * calendarEra(state.turn, state.turnLimit);
  for (const u of shuffle(rng, Object.values(state.units))) {
    if (u.owner !== RAIDERS || !isShip(u) || u.order?.do !== 'wait') continue;
    const fair = fairTo(u);
    const near = (c: City) => distance(state.grid, c.at, u.at) <= TRADE_REACH;
    const route = shuffle(rng, tradeOf(state, fair)).find(
      (r) => !robbed.has(r.from.id) && (near(r.from) || near(r.to)),
    );
    const owner = route && state.players[route.from.owner]!;
    const gold = owner ? Math.min(loot, Math.floor(owner.gold)) : 0;
    const shore = gold > 0 ? undefined : shuffle(rng, shoreFrom(state, u.at, fair))[0];
    if (route && owner && gold > 0) {
      robbed.add(route.from.id);
      owner.gold = Math.round((owner.gold - gold) * 10) / 10;
      const at = near(route.from) ? route.from.at : route.to.at;
      const { from, to } = route;
      tell(state, owner.seat, { type: 'plundered', city: from.name, to: to.name, gold, at } as never);
    } else if (shore !== undefined) {
      const tile = state.tiles[shore]!;
      tell(state, tile.o!, { type: 'pillaged', what: tile.i ?? tile.q, at: shore, sea: true } as never);
      if (tile.i) delete tile.i;
      else wreckDistrict(state, tile);
      delete tile.w;
    } else continue;
    if (rng() < CONTENT) delete state.units[u.id];
  }
}
