/** Beliefs that travel with traders and pilgrims, as a turn ends. */
import { tradesWith } from '../cities.ts';
import { tell } from '../combat.ts';
import { eraOf } from '../rules.ts';
import { fadeOf, mayVisit, PILGRIM_SHARE, pilgrimCost, routeSpread, sharedIn } from '../sharing.ts';
import type { City, GameState } from '../types.ts';
import { isSeat } from '../world/owners.ts';

const tenth = (n: number): number => Math.round(n * 10) / 10;

/** Works out everyone's gains first and applies them together, so no country goes before another. */
export function spreadBeliefs(state: GameState): void {
  const gains = new Map<City, number[]>();
  const win = (city: City, seat: number, share: number) => {
    const list = gains.get(city) ?? state.players.map(() => 0);
    list[seat]! += share;
    gains.set(city, list);
  };
  const byTrade = (city: City, seat: number) =>
    win(city, seat, routeSpread(state.players[seat]!.society.beliefs.length, state.speed));
  const cities = Object.values(state.cities);
  for (const from of cities) {
    const to = tradesWith(state, from);
    if (!to || to.owner === from.owner || !isSeat(to.owner) || !isSeat(from.owner)) continue;
    byTrade(to, from.owner);
    byTrade(from, to.owner);
  }
  for (const p of state.players) {
    const to = p.plan.pilgrims ? state.cities[p.plan.pilgrims] : undefined;
    if (!p.alive || !p.plan.pilgrims) continue;
    const cost = pilgrimCost(eraOf(p.techs), state.speed);
    // The way may have closed this turn. Then they stay at home, and nothing is spent.
    const able = p.society.beliefs.length > 0 && p.society.faith >= cost;
    if (!to || to.owner === p.seat || !able || !mayVisit(state, p.seat, to.owner)) {
      tell(state, p.seat, { type: 'pilgrims', city: to?.name ?? '', arrived: false } as never);
      continue;
    }
    p.society.faith = tenth(p.society.faith - cost);
    win(to, p.seat, PILGRIM_SHARE);
    tell(state, p.seat, { type: 'pilgrims', city: to.name, at: to.at, arrived: true } as never);
  }
  for (const city of cities) settle(state, city, gains.get(city));
}

function settle(state: GameState, city: City, gains: readonly number[] = []): void {
  const before = sharedIn(city);
  const next = state.players.map(({ alive, seat }) => {
    if (!alive || seat === city.owner) return 0;
    const had = city.followers[seat] ?? 0;
    return Math.max(0, gains[seat] ? had + gains[seat] : had - fadeOf(state.speed));
  });
  // Nobody follows two countries at once, so in a full city one side's gain is everyone's loss.
  const most = Math.max(
    100,
    next.reduce((a, b) => a + b, 0),
  );
  city.followers = {};
  next.forEach((n, seat) => {
    const share = tenth((n * 100) / most);
    if (share > 0) city.followers[seat] = share;
  });
  const after = sharedIn(city);
  for (const { seat, alive } of state.players) {
    const on = after.includes(seat);
    if (!alive || on === before.includes(seat) || seat === city.owner) continue;
    const news = { type: 'sharing', city: city.name, at: city.at, on };
    tell(state, seat, { ...news, by: seat } as never);
    const host = state.players[city.owner];
    if (host) tell(state, host.seat, { ...news, by: host.met.includes(seat) ? seat : null } as never);
  }
}
