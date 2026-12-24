import { inRange, routeLimit, tradeRange } from '../cities.ts';
import { tell } from '../combat.ts';
import { atWar } from '../rules.ts';
import type { City, GameState } from '../types.ts';

/** Starts the routes chosen this turn and ends those that can no longer run. */
export function resolveTrade(state: GameState): void {
  for (const p of state.players) {
    const cities = Object.values(state.cities).filter((c) => c.owner === p.seat);
    const range = tradeRange(p.techs);
    let left = routeLimit(p.techs, cities);
    const open = (from: City, to: City | undefined): to is City =>
      !!to &&
      !!state.players[to.owner] &&
      !atWar(state, p.seat, to.owner) &&
      inRange(state.grid, from.at, to.at, range);
    // Routes already running keep their place when the limit drops.
    const order = [...cities].sort((a, b) => Number(b.route !== null) - Number(a.route !== null));
    for (const c of order) {
      if (c.trade === null) {
        c.route = null;
        continue;
      }
      const to = state.cities[c.trade];
      if (left > 0 && open(c, to)) {
        c.route = c.trade;
        left -= 1;
        continue;
      }
      c.trade = null;
      c.route = null;
      tell(state, p.seat, { type: 'trade-ended', city: c.name, to: to?.name ?? '', at: c.at } as never);
    }
  }
}
