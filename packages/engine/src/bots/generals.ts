/** Where the bot keeps its generals: beside as many of its soldiers as possible, and never alone in the open. */
import { canServe, isFit, isGeneral, reachOf } from '../generals.ts';
import { distance } from '../hex.ts';
import type { ViewUnit } from '../types.ts';
import { closest, type Mind } from './mind.ts';

export const generalsOf = (m: Mind): ViewUnit[] => m.mine.filter(isGeneral);

/** Comes after everyone else has their orders, because a general goes where they go. */
export function commandGenerals(m: Mind): void {
  const { grid } = m.view;
  const soldiers = m.army.filter(canServe);
  const at = (u: ViewUnit): number => (u.order?.do === 'move' ? u.order.to : u.at);
  const strikes = (u: ViewUnit) =>
    u.order?.do === 'shoot' ||
    (u.order?.do === 'move' && [...m.foes, ...m.foeCities].some((f) => f.at === at(u)));
  /** Where a soldier is when this turn is over. Whoever attacks may be thrown back. */
  const ends = (u: ViewUnit): number => (strikes(u) || !m.arrives(u, at(u)) ? u.at : at(u));
  const posts = soldiers.map((u) => ({ u, at: ends(u), weight: strikes(u) ? 3 : nearFoe(ends(u)) ? 2 : 1 }));
  const led = new Set<string>();

  for (const g of generalsOf(m).filter((u) => m.free(u))) {
    const rest = () => m.order(g, { do: 'fortify' });
    if (!isFit(g) || !posts.length) {
      const home = closest(m.view, m.myCities, g.at);
      if (!home || home.at === g.at || !m.sneak(g, home.at)) rest();
      continue;
    }
    // A second general leads those the first one does not reach.
    const value = (spot: number) =>
      posts.reduce(
        (sum, p) =>
          sum + (distance(grid, p.at, spot) <= reachOf(g) ? p.weight * (led.has(p.u.id) ? 0.1 : 1) : 0),
        0,
      );
    const guarded = [...new Set(posts.filter((p) => p.u.hp >= 40).map((p) => p.at))]
      .map((spot) => ({ spot, v: value(spot) - distance(grid, g.at, spot) * 0.15 }))
      .sort((a, b) => b.v - a.v);
    const now = guarded.find((x) => x.spot === g.at || (m.canStand(g, x.spot) && m.arrives(g, x.spot)));
    const best = guarded[0];
    // Closer to the bulk of the army if there is nobody worth stopping for on the way.
    const goal = best && (!now || best.v > now.v * 2) ? best.spot : now?.spot;
    if (goal === undefined || goal === g.at || !(now?.spot === goal ? m.go(g, goal) : m.sneak(g, goal)))
      rest();
    for (const p of posts) if (distance(grid, p.at, goal ?? g.at) <= reachOf(g)) led.add(p.u.id);
  }

  function nearFoe(spot: number): boolean {
    return m.foes.some((f) => canServe(f) && distance(grid, f.at, spot) <= 3);
  }
}
