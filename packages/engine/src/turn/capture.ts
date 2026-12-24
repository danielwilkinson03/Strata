import { bury, tell } from '../combat.ts';
import { plainBuilding } from '../content/buildings.ts';
import type { Rng } from '../rng.ts';
import { cityMaxHp, isMilitary, unitsAt } from '../rules.ts';
import type { City, GameState, Unit } from '../types.ts';
import { seizeTreasures } from './society.ts';

/** Hands a fallen city to the unit that is moving in. */
export function captureCity(state: GameState, city: City, by: Unit, rng: Rng): void {
  const from = city.owner;
  for (const u of unitsAt(state, city.at)) if (u.owner === from && isMilitary(u)) bury(state, u);
  city.owner = by.owner;
  city.size = Math.max(1, city.size - 1);
  // Whoever takes a city has no use for the ways of its old country, so its own buildings become ordinary.
  city.buildings = city.buildings.filter(() => rng() < 0.6).map(plainBuilding);
  city.hp = Math.round(cityMaxHp(state, city) / 2);
  city.making = null;
  city.queue = [];
  city.stock = {};
  city.food = 0;
  city.specialists = {};
  city.trade = null;
  city.route = null;
  delete city.paid;
  delete city.capital;
  seizeTreasures(state, city, from);
  for (const t of state.tiles)
    if (t.c === city.id) {
      t.o = by.owner;
      delete t.w;
    }
  tell(state, by.owner, { type: 'took-city', city: city.name, from, at: city.at } as never);
  tell(state, from, { type: 'lost-city', city: city.name, to: by.owner, at: city.at } as never);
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
    for (const u of units) bury(state, u);
    for (const t of state.tiles) if (t.o === p.seat) delete t.o;
    for (const other of state.players) tell(state, other.seat, { type: 'eliminated', seat: p.seat } as never);
  }
}
