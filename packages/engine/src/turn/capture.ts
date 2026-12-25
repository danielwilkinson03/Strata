import { bury, tell } from '../combat.ts';
import { plainBuilding } from '../content/buildings.ts';
import { UNITS } from '../content/units.ts';
import { wreckDistrict } from '../districts.ts';
import { disc, distance } from '../hex.ts';
import type { Rng } from '../rng.ts';
import { roleTurns } from '../roles.ts';
import { cityMaxHp, enterCost, isAircraft, isMilitary, slotOf, unitsAt } from '../rules.ts';
import type { City, GameState, Unit } from '../types.ts';
import { forgetLand, mayChoose } from '../world/leads.ts';
import { inRace, isSeat } from '../world/owners.ts';
import { hasAirRoom } from './air.ts';
import { callFor } from './coalitions.ts';
import { arrangeTreasures, seizeTreasures } from './society.ts';
import { recordDeed } from './standing.ts';

/** A small town keeps its job under a new country, once its people have settled in. */
function settleIn(state: GameState, city: City): void {
  if (city.small) city.small.from = state.turn + 1 + roleTurns(state.speed);
}

/** Hands a fallen city to the unit that is moving in. */
export function captureCity(state: GameState, city: City, by: Unit, rng: Rng): void {
  const from = city.owner;
  // The seat of someone who only leads a town is no capital to go to war over.
  const wasCapital = !!city.capital && isSeat(from) && inRace(state, from);
  for (const u of unitsAt(state, city.at)) if (u.owner === from && isMilitary(u)) bury(state, u);
  city.owner = by.owner;
  settleIn(state, city);
  city.drift = null;
  city.size = Math.max(1, city.size - 1);
  // Whoever takes a city has no use for the ways of its old country, so its own buildings become ordinary.
  city.buildings = city.buildings.filter(() => rng() < 0.6).map(plainBuilding);
  city.hp = Math.round(cityMaxHp(state, city) / 2);
  city.making = null;
  city.queue = [];
  city.plots = {};
  city.stock = {};
  city.food = 0;
  city.specialists = {};
  city.trade = null;
  city.route = null;
  delete city.paid;
  delete city.shut;
  delete city.capital;
  seizeTreasures(state, city, from);
  for (const t of state.tiles)
    if (t.c === city.id) {
      t.o = by.owner;
      delete t.w;
      if (t.q && !t.qw && rng() < 0.4) wreckDistrict(state, t);
    }
  if (isSeat(from) && isSeat(by.owner)) {
    recordDeed(state, by.owner, from, 'took-city');
    if (wasCapital) callFor(state, by.owner, { city, victim: from });
  }
  tell(state, by.owner, { type: 'took-city', city: city.name, from, at: city.at } as never);
  tell(state, from, { type: 'lost-city', city: city.name, to: by.owner, at: city.at } as never);
}

/**
 * Hands a city over without a fight: in a deal, or because it chose to join another country. Its people,
 * buildings and wonders stay. Its treasures and soldiers leave with their country.
 */
export function cedeCity(
  state: GameState,
  city: City,
  to: number,
  how: 'ceded' | 'joined-city' = 'ceded',
): void {
  const from = city.owner;
  city.owner = to;
  city.buildings = city.buildings.map(plainBuilding);
  Object.assign(city, {
    making: null,
    queue: [],
    plots: {},
    stock: {},
    specialists: {},
    trade: null,
    route: null,
    drift: null,
  });
  delete city.paid;
  delete city.shut;
  settleIn(state, city);
  for (const t of state.tiles)
    if (t.c === city.id) {
      t.o = to;
      delete t.w;
    }
  city.hp = Math.min(city.hp, cityMaxHp(state, city));
  for (const held of Object.values(state.treasures)) if (held.city === city.id) held.city = null;
  arrangeTreasures(state, from);
  arrangeTreasures(state, to);
  // Aircraft last, because the carrier they came with may still be near.
  const guests = unitsAt(state, city.at).filter((u) => u.owner === from);
  for (const u of guests.sort((a, b) => Number(isAircraft(a)) - Number(isAircraft(b)))) moveOut(state, u);
  // Both sides know whose land it is now, even where nobody of theirs is near enough to see it.
  for (const { known } of [state.players[from]!, state.players[to]!])
    state.tiles.forEach((t, i) => {
      const memory = known[i];
      if (t.c !== city.id || !memory) return;
      memory.o = to;
      if (memory.city) memory.city.owner = to;
    });
  for (const seat of [from, to])
    tell(state, seat, { type: how, city: city.name, from, to, at: city.at } as never);
}

/** How far soldiers march to leave a city that was handed over. */
const MARCH = 8;
/** Sends a unit to the nearest place it can stand. One with nowhere to go is disbanded. */
function moveOut(state: GameState, u: Unit): void {
  u.order = null;
  const cities = new Map(Object.values(state.cities).map((c) => [c.at, c]));
  const { techs } = state.players[u.owner]!;
  if (isAircraft(u)) {
    const bases = [
      ...[...cities.values()].filter((c) => c.owner === u.owner),
      ...Object.values(state.units).filter((o) => o.owner === u.owner && UNITS[o.type].carries),
    ].filter((b) => hasAirRoom(state, u.owner, b.at, u.type));
    const near = (b: { at: number }) => distance(state.grid, b.at, u.at);
    if (bases.length) u.at = bases.reduce((a, b) => (near(b) < near(a) ? b : a)).at;
    else bury(state, u);
    return;
  }
  const at = disc(state.grid, u.at, MARCH).find((i) => {
    const tile = state.tiles[i]!;
    const owner = cities.get(i)?.owner;
    if (owner !== undefined && owner !== u.owner) return false;
    if (enterCost(tile, { def: UNITS[u.type], techs }, owner === u.owner) === null) return false;
    return unitsAt(state, i).every((o) => o.owner === u.owner && slotOf(o) !== slotOf(u));
  });
  if (at === undefined) bury(state, u);
  else u.at = at;
}

/** A country with no cities and nobody left to found one is out of the match. */
export function checkEliminated(state: GameState): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    const units = Object.values(state.units).filter((u) => u.owner === p.seat);
    if (Object.values(state.cities).some((c) => c.owner === p.seat)) continue;
    if (units.some((u) => u.type === 'settler')) continue;
    p.alive = false;
    p.confirmed = true;
    p.leads = null;
    // Its spies must not go on telling what they see.
    p.spies = [];
    p.recruits = [];
    p.choosing = mayChoose(state, p);
    forgetLand(state, p);
    for (const u of units) bury(state, u);
    for (const t of state.tiles) if (t.o === p.seat) delete t.o;
    for (const other of state.players) tell(state, other.seat, { type: 'eliminated', seat: p.seat } as never);
  }
}
