/**
 * A match that began before countries had strengths may still be busy with ordinary things its countries now have
 * their own version of. That changes over when the match is loaded. No work or gold is lost, because both cost
 * the same.
 */
import { buildingFor } from './content/buildings.ts';
import { unitFor } from './content/units.ts';
import { parseItem } from './rules.ts';
import type { GameState, Item } from './types.ts';

export function adoptOwn(state: GameState): void {
  for (const u of Object.values(state.units)) {
    const p = state.players[u.owner];
    if (p && u.order?.do === 'upgrade') u.order.into = unitFor(p.civ, u.order.into);
  }
  for (const city of Object.values(state.cities)) {
    const p = state.players[city.owner];
    if (!p) continue;
    const own = (item: Item): Item => {
      const { unit, building } = parseItem(item);
      if (unit) return `unit:${unitFor(p.civ, unit)}`;
      return building ? `building:${buildingFor(p.civ, building)}` : item;
    };
    if (city.making) city.making = own(city.making);
    city.queue = city.queue.map(own);
    for (const item of Object.keys(city.stock) as Item[]) {
      const to = own(item);
      if (to === item) continue;
      city.stock[to] = Math.round(((city.stock[to] ?? 0) + city.stock[item]!) * 10) / 10;
      delete city.stock[item];
    }
  }
}
