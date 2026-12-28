/** Where a bot sends pilgrims. */
import { turnsAhead } from '../content/matchrules.ts';
import { shuffle } from '../rng.ts';
import { PILGRIM_SHARE, pilgrimGoals, SHARED_FROM, shareIn } from '../sharing.ts';
import { MOST_BELIEFS } from '../society.ts';
import type { ViewCity } from '../types.ts';
import type { Mind } from './mind.ts';

export function sendPilgrims(m: Mind): void {
  const { view, myCities } = m;
  const s = view.you.society;
  if (view.you.plan.pilgrims || s.faith < s.pilgrimCost) return;
  // A new belief is worth more, unless the match may well end before there is faith enough for it.
  const left = turnsAhead(view);
  if (s.beliefs.length < MOST_BELIEFS && s.faith + s.faithIncome * left > s.beliefCost) return;
  const routes = new Set(myCities.flatMap((c) => (c.own!.trade ? [c.own!.trade] : [])));
  // Its map may be out of date there, so it does not keep trying.
  const shut = new Set(view.you.events.flatMap((e) => (e.type === 'pilgrims' && !e.arrived ? [e.city] : [])));
  const value = (c: ViewCity) => {
    const share = shareIn(view, c);
    // Traders keep a city that they visit, so the journey there pays for longer.
    const kept = routes.has(c.id) ? 1.5 : 1;
    if (share >= SHARED_FROM) return share < SHARED_FROM + 10 && kept === 1 ? 2 : 0;
    return (share + PILGRIM_SHARE >= SHARED_FROM ? 3 : 1 + share / 40) * kept;
  };
  // In a random order, so that no seat is always the first to be visited.
  const best = shuffle(m.rng, pilgrimGoals(view))
    .filter((c) => !shut.has(c.name))
    .map((c) => ({ c, v: value(c) && m.guess(value(c)) }))
    .sort((a, b) => b.v - a.v)[0];
  if (best && best.v > 0) m.add({ type: 'pilgrims', city: best.c.id });
}
