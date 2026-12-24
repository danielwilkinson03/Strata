import { inRange, routeLimit, tradeRange } from '../cities.ts';
import { tell } from '../combat.ts';
import { atWar } from '../rules.ts';
import { effectsOf } from '../society.ts';
import { tradeOpen } from '../standing.ts';
import type { City, GameState } from '../types.ts';
import { allyEffects, townOf } from '../world/owners.ts';

/** War and embargoes cut routes at once, so traders do not keep reporting from an enemy city. */
export function endClosedRoutes(state: GameState): void {
  for (const c of Object.values(state.cities)) {
    const to = c.route ? state.cities[c.route] : undefined;
    if (!to || (!atWar(state, c.owner, to.owner) && tradeOpen(state, c.owner, to.owner))) continue;
    c.trade = null;
    c.route = null;
    tell(state, c.owner, { type: 'trade-ended', city: c.name, to: to.name, at: c.at } as never);
  }
}

/** Starts the routes chosen this turn and ends those that can no longer run. */
export function resolveTrade(state: GameState): void {
  for (const p of state.players) {
    const cities = Object.values(state.cities).filter((c) => c.owner === p.seat);
    const range = tradeRange(p.techs);
    let left = routeLimit(
      p.techs,
      cities,
      effectsOf(p.society, state.turn, allyEffects(state, p.seat)).routes,
    );
    const open = (from: City, to: City | undefined): to is City =>
      !!to &&
      (!!state.players[to.owner] || !!townOf(state, to.owner)) &&
      !atWar(state, p.seat, to.owner) &&
      tradeOpen(state, p.seat, to.owner) &&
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
