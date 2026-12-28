/** Which companies a bot founds, and where it runs them from. */

import { companyCost, companyHomes, companyYields, isMonopoly } from '../companies.ts';
import { COMPANY_SOURCES } from '../content/companies.ts';
import { turnsAhead } from '../content/matchrules.ts';
import { worth } from './cities.ts';
import type { Mind } from './mind.ts';

/** What a company might make once it has had some time to grow. */
const LATER = 3;

export function runCompanies(m: Mind): void {
  const { view } = m;
  const { own, open, room } = view.you.companies;
  let { used } = view.you.companies;
  /** Companies that count for the price of the next, which goes up with each. */
  let nth = own.length;
  let cost = companyCost(nth, view.speed);
  if (!room || !m.myCities.length) return;
  // Percentages of the city count for a company too, so all of them are run from the best one.
  const { city: home, market } = companyHomes(view)[0]!;
  const rich = 1 + Math.max(0, home.own!.percent.gold) / 100;
  const promising = open
    .filter((o) => o.sources >= COMPANY_SOURCES)
    .map((o) => {
      const sole = isMonopoly(o.sources, o.world);
      const y = companyYields({ ...o, size: LATER, buyers: 0, market, sole });
      return { good: o.good, v: m.guess(worth(m, y) * rich) };
    })
    .sort((a, b) => b.v - a.v);
  const left = turnsAhead(view);
  const pays = (v: number) => m.gold >= cost * 1.3 && v * left * 0.5 >= cost;
  // One that has nothing left to sell makes way for another.
  const dead = own.find((c) => c.idle && c.sources < COMPANY_SOURCES);
  if (dead && used >= room && promising[0] && pays(promising[0].v)) {
    m.add({ type: 'company', good: dead.good, want: { do: 'close' } });
    used -= 1;
  }
  for (const { good, v } of promising) {
    if (used >= room || !pays(v)) return;
    m.add({ type: 'company', good, want: { do: 'found', city: home.id } });
    m.gold -= cost;
    used += 1;
    cost = companyCost(++nth, view.speed);
  }
}
