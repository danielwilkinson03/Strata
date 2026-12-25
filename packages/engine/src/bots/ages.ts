/** How bots use ages: which strength to choose, and what the fame of a great deed is worth to them. */
import { fameOf } from '../ages.ts';
import { FOCUSES, type GloryId } from '../content/ages.ts';
import type { Mind } from './mind.ts';
import { countryValues } from './society.ts';

export function chooseFocus(m: Mind): void {
  const { ages, society } = m.view.you;
  if (!ages.options.length || ages.picks.length || !m.myCities.length) return;
  const price = countryValues(m);
  const ranked = ages.options
    .map((focus) => ({ focus, v: m.guess(price(FOCUSES[focus].effects(society.age.era))) }))
    .sort((a, b) => b.v - a.v);
  for (const { focus } of ranked.slice(0, ages.open)) m.add({ type: 'focus', focus, on: true });
}

/** What a great deed adds, in points of yield a turn over the time a bot looks ahead. */
export function gloryWorth(m: Mind, id: GloryId): number {
  const { ages, society } = m.view.you;
  if (!m.skill.foresight || ages.ends === null || ages.fame >= ages.high) return 0;
  // A better age lasts about half as long as a bot looks ahead, and helps every city.
  const age = (2 + m.myCities.length) * (1 + society.age.era * 0.3);
  const done = ages.done.map((done) => ({ id: done, of: '', turn: 0, fame: 0 }));
  return (age * 0.5 * fameOf(id, done, society.age.kind)) / Math.max(1, ages.high - ages.fame);
}
