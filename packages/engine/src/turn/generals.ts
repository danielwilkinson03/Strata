/**
 * Leading an army: who belongs to it, the orders everyone in it gets at once, and what happens to a general who
 * is caught without guards. An army has no moves of its own. Its general's order becomes an ordinary order for
 * each soldier, which its player can still change, so nothing here can do what tapping them one by one could not.
 */
import { checkOrder } from '../actions.ts';
import { bury, tell } from '../combat.ts';
import { GENERALS, type GeneralId, generalsFrom } from '../content/generals.ts';
import { terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { armyOf, canServe, GATHER_REACH, isGeneral, ROUTED_HP, roomOf } from '../generals.ts';
import { disc, distance, inGrid } from '../hex.ts';
import { type Rng, randomInt } from '../rng.ts';
import { atWar, enterCost, eraOf, slotOf, unitsAt } from '../rules.ts';
import { rangeOf } from '../strength.ts';
import type { ActionError, GameState, Order, Unit } from '../types.ts';
import { citiesByTile, seesUnit, visibleTo } from '../vision.ts';
import { borderOpen, planPath } from './movement.ts';

/** Someone real from the country's own history who does not serve yet, as close to its own time as possible. */
export function nameGeneral(state: GameState, seat: number, rng: Rng): GeneralId {
  const p = state.players[seat]!;
  const era = eraOf(p.techs);
  const all = generalsFrom(p.civ);
  const serving = new Set(Object.values(state.units).map((u) => u.who));
  const free = all.filter((id) => !serving.has(id));
  const from = free.length ? free : all;
  const gap = (id: GeneralId) => Math.abs(GENERALS[id].era - era);
  const least = Math.min(...from.map(gap));
  const fitting = from.filter((id) => gap(id) === least);
  return fitting[randomInt(rng, fitting.length)]!;
}

/** A general caught by an enemy slips away to the nearest city, wounded, and the army falls apart. */
export function rout(state: GameState, g: Unit, by: number): void {
  const from = g.at;
  const who = g.who ? { who: g.who } : {};
  for (const u of armyOf(Object.values(state.units), g)) delete u.army;
  tell(state, by, { type: 'drove-off', ...who, at: from, seat: g.owner } as never);
  const cities = citiesByTile(state);
  const homes = [...cities.values()]
    .filter((c) => c.owner === g.owner && c.at !== from)
    .sort((a, b) => distance(state.grid, a.at, from) - distance(state.grid, b.at, from));
  for (const c of homes) {
    const at = disc(state.grid, c.at, 1).find((i) => {
      const { water, impassable } = terrainDef(state.tiles[i]!.t);
      if (i === from || water || impassable || (cities.get(i)?.owner ?? g.owner) !== g.owner) return false;
      return unitsAt(state, i).every((o) => o.owner === g.owner && slotOf(o) !== 'general');
    });
    if (at === undefined) continue;
    Object.assign(g, { at, hp: ROUTED_HP, order: null });
    tell(state, g.owner, { type: 'routed', ...who, at, city: c.name } as never);
    return;
  }
  bury(state, g);
  tell(state, g.owner, { type: 'lost-unit', unit: g.type, at: from } as never);
}

/** Soldiers whose general is gone are on their own again. */
export function disbandLost(state: GameState): void {
  for (const u of Object.values(state.units))
    if (u.army && state.units[u.army]?.owner !== u.owner) delete u.army;
}

export function setArmy(
  state: GameState,
  seat: number,
  id: string,
  ids: readonly string[],
): ActionError | null {
  const g = state.units[id];
  if (g?.owner !== seat) return 'not-yours';
  if (!isGeneral(g)) return 'not-allowed';
  if (ids.length > roomOf(g)) return 'no-room';
  for (const one of ids) {
    const u = state.units[one];
    if (u?.owner !== seat) return 'not-yours';
    if (!canServe(u)) return 'not-allowed';
    if (u.army !== g.id && distance(state.grid, u.at, g.at) > GATHER_REACH) return 'cannot-reach';
  }
  for (const u of armyOf(Object.values(state.units), g)) if (!ids.includes(u.id)) delete u.army;
  const joined = ids.map((one) => state.units[one]!).filter((u) => u.army !== g.id);
  for (const u of joined) {
    u.army = g.id;
    delete u.auto;
  }
  // Whoever joins an army on the march goes along.
  if (joined.length && g.order?.do === 'move') march(state, g, joined, g.order.to, true);
  return null;
}

/** Turns a general's order into one for everyone in the army. Uses only what their player can see. */
export function leadArmy(
  state: GameState,
  seat: number,
  id: string,
  order: { do: 'move'; to: number } | { do: 'fortify' } | null,
): ActionError | null {
  const g = state.units[id];
  if (g?.owner !== seat) return 'not-yours';
  if (!isGeneral(g)) return 'not-allowed';
  const army = armyOf(Object.values(state.units), g);
  if (order?.do === 'move') return march(state, g, army, order.to);
  for (const u of [g, ...army]) command(u, order && { ...order });
  return null;
}

/** An order from the general also ends work that a unit does alone. */
function command(u: Unit, order: Order | null): void {
  u.order = order;
  delete u.auto;
}

/** Tiles tried for each soldier before it is left where it stands. */
const TRIES = 5;

/** With `later`, only sends these soldiers after a general who already has an order. */
function march(
  state: GameState,
  g: Unit,
  army: readonly Unit[],
  to: number,
  later = false,
): ActionError | null {
  const { grid, players } = state;
  if (!inGrid(grid, to)) return 'cannot-reach';
  const { known } = players[g.owner]!;
  const seen = visibleTo(state, g.owner);
  const strangers = Object.values(state.units).filter(
    (o) => o.owner !== g.owner && seesUnit(state, g.owner, o, seen),
  );
  const city = known[to] && known[to].city;
  const foes = strangers.some((o) => o.at === to) || (!!city && city.owner !== g.owner);
  const chosen = new Map<Unit, Order>();
  /** Where soldiers of this army will stand, and where others of this country already do. */
  const taken = new Set<string>();
  const key = (u: Unit, at: number) => `${slotOf(u)}:${at}`;
  for (const o of Object.values(state.units))
    if (o.owner === g.owner && (o !== g || later) && !army.includes(o))
      taken.add(key(o, o.order?.do === 'move' ? o.order.to : o.at));

  const stand = (at: number): boolean => {
    const k = known[at];
    if (strangers.some((o) => o.at === at)) return false;
    if (!k) return true;
    if (k.camp || (k.city && k.city.owner !== g.owner)) return false;
    return k.o === undefined || borderOpen(state, g, k.o);
  };
  const water = (at: number) => !!known[at] && !!terrainDef(state.tiles[at]!.t).water;
  /** Sends someone to the first of these tiles that has room and can be reached. */
  const send = (u: Unit, spots: readonly number[]): boolean => {
    let tries = 0;
    for (const at of spots) {
      if (taken.has(key(u, at)) || !stand(at)) continue;
      if (
        known[at] &&
        enterCost(state.tiles[at]!, { def: UNITS[u.type], techs: players[g.owner]!.techs }) === null
      )
        continue;
      if (at !== u.at) {
        if (tries++ >= TRIES) break;
        if (!planPath(state, u, at, seen)?.length) continue;
      }
      taken.add(key(u, at));
      chosen.set(u, at === u.at ? { do: 'fortify' } : { do: 'move', to: at, march: true });
      return true;
    }
    return false;
  };
  const near = (at: number, reach: number) => disc(grid, at, reach).filter((i) => water(i) === water(to));
  const power = (u: Unit) => UNITS[u.type].strength * u.hp;

  if (foes && !later) {
    let error: ActionError | null = 'no-target';
    for (const u of army) {
      const shot: Order = { do: 'shoot', to };
      const blow: Order = { do: 'move', to, march: true };
      const range = rangeOf(u);
      const problem = checkOrder(state, u, range ? shot : blow);
      if (!problem) chosen.set(u, range ? shot : blow);
      // Out of range, archers and guns move up instead of joining the fight by hand.
      else if (range && problem === 'cannot-reach' && isFoe(state, g.owner, to, strangers))
        send(
          u,
          closestFirst(
            grid,
            near(to, range).filter((i) => distance(grid, i, to) === range),
            u.at,
          ),
        );
      else error = problem;
    }
    if (!chosen.size) return error;
    // The general stays close enough to help, behind the front.
    chosen.set(g, { do: 'wait' });
    if (distance(grid, g.at, to) > 2)
      send(
        g,
        closestFirst(
          grid,
          near(to, 3).filter((i) => distance(grid, i, to) >= 2),
          g.at,
        ),
      );
  } else {
    if (g.at !== to) {
      const error = checkOrder(state, g, { do: 'move', to });
      if (error) return error;
    }
    const byPower = [...army].sort((a, b) => power(b) - power(a));
    // Raiders have left this camp alone, so one soldier walks in to clear it and the rest wait beside it.
    if (known[to] && known[to].camp) {
      const first = byPower.find((u) => !checkOrder(state, u, { do: 'move', to }));
      if (!first) return 'cannot-reach';
      chosen.set(first, { do: 'move', to, march: true });
    }
    if (!later && !send(g, [to, ...near(to, 1)])) return 'cannot-reach';
    // The strongest guard their general. The rest of the front line goes ahead, and whoever shoots behind.
    const ahead = near(to, 2).sort(
      (a, b) =>
        distance(grid, a, to) - distance(grid, b, to) || distance(grid, b, g.at) - distance(grid, a, g.at),
    );
    const behind = near(to, 2).sort(
      (a, b) =>
        distance(grid, a, to) - distance(grid, b, to) || distance(grid, a, g.at) - distance(grid, b, g.at),
    );
    const rest = byPower.filter((u) => !chosen.has(u));
    for (const u of rest.filter((x) => !rangeOf(x))) send(u, ahead);
    for (const u of rest.filter((x) => rangeOf(x))) send(u, behind);
  }
  for (const u of later ? army : [g, ...army]) command(u, chosen.get(u) ?? null);
  return null;
}

const closestFirst = (grid: GameState['grid'], tiles: readonly number[], at: number): number[] =>
  [...tiles].sort((a, b) => distance(grid, a, at) - distance(grid, b, at));

/** Whether what stands there may be attacked, as far as its attacker can see. */
function isFoe(state: GameState, seat: number, at: number, strangers: readonly Unit[]): boolean {
  const known = state.players[seat]!.known[at];
  const owners = strangers.filter((o) => o.at === at).map((o) => o.owner);
  if (known && known.city) owners.push(known.city.owner);
  return owners.length > 0 && owners.every((o) => atWar(state, seat, o));
}
