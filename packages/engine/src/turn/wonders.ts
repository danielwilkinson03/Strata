import { tell } from '../combat.ts';
import { WONDERS, type WonderId } from '../content/wonders.ts';
import { type Rng, shuffle } from '../rng.ts';
import { scaled } from '../rules.ts';
import type { City, GameState, Item } from '../types.ts';

/** Share of the production put into a wonder that comes back as gold when someone else finishes it first. */
export const MISSED_WONDER_GOLD = 0.5;

/**
 * Hands out the wonders finished this turn. When several cities finish the same one together, chance
 * decides, evenly. Everyone else who was building it gets part of the work back as gold.
 */
export function resolveWonders(
  state: GameState,
  finished: { city: City; wonder: WonderId }[],
  rng: Rng,
): void {
  for (const { city, wonder } of shuffle(rng, finished)) {
    if (state.wonders[wonder]) continue;
    const item: Item = `wonder:${wonder}`;
    state.wonders[wonder] = { seat: city.owner, turn: state.turn };
    city.wonders.push(wonder);
    delete city.stock[item];
    city.making = null;
    const owner = state.players[city.owner]!;
    const { gift } = WONDERS[wonder];
    if (gift?.science) owner.spareScience += scaled(gift.science, state.speed);
    if (gift?.gold) owner.gold += scaled(gift.gold, state.speed);
    for (const p of state.players) {
      if (p.seat === city.owner) {
        tell(state, p.seat, {
          type: 'wonder-built',
          wonder,
          seat: p.seat,
          city: city.name,
          at: city.at,
        } as never);
        continue;
      }
      // The whole world hears of it, but a country you have not met stays unnamed.
      tell(state, p.seat, {
        type: 'wonder-built',
        wonder,
        seat: p.met.includes(city.owner) ? city.owner : null,
      } as never);
    }
    for (const c of Object.values(state.cities)) {
      const spent = c.stock[item];
      if (c.making === item) c.making = null;
      if (spent === undefined) continue;
      delete c.stock[item];
      const gold = Math.round(spent * MISSED_WONDER_GOLD);
      const loser = state.players[c.owner];
      if (!loser) continue;
      loser.gold += gold;
      tell(state, c.owner, { type: 'wonder-missed', wonder, city: c.name, gold, at: c.at } as never);
    }
  }
}
