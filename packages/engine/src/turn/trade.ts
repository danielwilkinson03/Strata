import { inRange, routeLimit, tradeRange } from '../cities.ts';
import { tell } from '../combat.ts';
import { bestRoad, roadOf, TRADERS_PAVE } from '../content/roads.ts';
import { canPave, layRoad, linkBetween, networkOf, tradersWay } from '../roads.ts';
import { atWar, scaled } from '../rules.ts';
import { effectsOf } from '../society.ts';
import type { City, GameState } from '../types.ts';
import { citiesByTile, reveal } from '../vision.ts';

/** War cuts routes at once, so traders do not keep reporting from an enemy city. */
export function endWarRoutes(state: GameState): void {
  for (const c of Object.values(state.cities)) {
    const to = c.route ? state.cities[c.route] : undefined;
    if (!to || !atWar(state, c.owner, to.owner)) continue;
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
    let left = routeLimit(p.techs, cities, effectsOf(p.society, state.turn).routes);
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

/**
 * Traders wear a path that becomes a road, one tile at a time, starting from the city that sends them. Once
 * their country has railways, the same way becomes a railway. Their country learns of each tile they pave.
 */
export function resolveTraders(state: GameState): void {
  if (state.turn % scaled(TRADERS_PAVE, state.speed)) return;
  const cities = citiesByTile(state);
  let net = networkOf(state.grid, state.tiles);
  for (const from of Object.values(state.cities)) {
    const to = from.route ? state.cities[from.route] : undefined;
    const grade = to && bestRoad(state.players[from.owner]!.techs);
    if (!to || !grade || linkBetween(net, from.at, to.at) >= grade) continue;
    const next = tradersWay(state, from, to)?.find((i) => !cities.has(i) && worn(state, i, grade));
    if (next === undefined) continue;
    layRoad(state, next, grade, cities);
    reveal(state, from.owner, next, 0, cities);
    net = networkOf(state.grid, state.tiles);
    if (linkBetween(net, from.at, to.at) >= grade)
      tell(state, from.owner, {
        type: 'road',
        what: roadOf(grade),
        from: from.name,
        to: to.name,
        at: next,
      } as never);
  }
}

/** Traders may leave a road on anyone's land that they are allowed to cross. */
const worn = (state: GameState, i: number, grade: 1 | 2): boolean =>
  canPave({ ...state.tiles[i]!, o: undefined }, -1, grade);
