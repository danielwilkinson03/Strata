/** Which companies a bot founds, and where it runs them from. */
import { companyCost, companyYields, isMonopoly } from '../companies.ts';
import { COMPANY_SOURCES } from '../content/companies.ts';
import { districtsOf } from '../districts.ts';
import type { ViewCity } from '../types.ts';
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
  const sells = (c: ViewCity) => districtsOf(view, c).some((d) => d.id === 'market' && d.runs);
  const promising = open
    .filter((o) => o.sources >= COMPANY_SOURCES)
    .map((o) => {
      const sole = isMonopoly(o.sources, o.world);
      const homes = m.myCities.map((c) => {
        const y = companyYields({ ...o, size: LATER, buyers: 0, market: sells(c), sole });
        // Percentages of the city count for it too, so it is worth more in a rich one.
        const rich = 1 + Math.max(0, c.own!.percent.gold) / 100;
        return { id: c.id, v: worth(m, y) * rich };
      });
      const home = homes.reduce((a, b) => (b.v > a.v ? b : a));
      return { good: o.good, city: home.id, v: m.guess(home.v) };
    })
    .sort((a, b) => b.v - a.v);
  // One that has nothing left to sell makes way for another.
  const dead = own.find((c) => c.idle && c.sources < COMPANY_SOURCES);
  if (dead && used >= room && promising.length && m.gold > cost * 1.3) {
    m.add({ type: 'company', good: dead.good, want: { do: 'close' } });
    used -= 1;
  }
  const left = view.turnLimit - view.turn;
  for (const { good, city, v } of promising) {
    if (used >= room || m.gold < cost * 1.3 || v * left * 0.5 < cost) return;
    m.add({ type: 'company', good, want: { do: 'found', city } });
    m.gold -= cost;
    used += 1;
    cost = companyCost(++nth, view.speed);
  }
}
