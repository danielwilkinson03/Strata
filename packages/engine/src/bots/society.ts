/** How bots run their country: government, policies, beliefs and great people. */

import { routeYields } from '../cities.ts';
import { BELIEFS } from '../content/beliefs.ts';
import type { Effects } from '../content/effects.ts';
import { GOVERNMENTS, type GovernmentId } from '../content/governments.ts';
import { turnsAhead } from '../content/matchrules.ts';
import { PEOPLE, type PersonId } from '../content/people.ts';
import { POLICIES, type PolicyId } from '../content/policies.ts';
import { SPECIALIST_IDS } from '../content/specialists.ts';
import { addYields, noYields, YIELD_KEYS, type Yields } from '../content/terrain.ts';
import { itemCost, MAX_HP } from '../rules.ts';
import { type PersonUse, personGift, settlingTurns } from '../society.ts';
import type { Item } from '../types.ts';
import { percentOf, worth } from './cities.ts';
import type { Mind } from './mind.ts';

const EACH: Yields = { food: 1, production: 1, gold: 1, science: 1, culture: 1 };

/**
 * Prices anything that works for the whole country, as rough yield per turn. Something already in force is
 * priced as if it were not, or bots would drop whatever has just solved their problem.
 */
export function countryValues(m: Mind): (e: Effects, inForce?: boolean) => number {
  const { view, manner, myCities } = m;
  const { era, routes } = view.you;
  const n = myCities.length;
  /** What one percent more would add. */
  const hundredth = noYields();
  const making = { unit: 0, building: 0, wonder: 0 };
  let shown = 0;
  for (const c of myCities) {
    const { own } = c;
    addYields(hundredth, percentOf(c, EACH));
    shown += own!.treasures.length;
    const kind = own!.making?.split(':')[0] as keyof typeof making | undefined;
    if (kind) making[kind] += own!.yields.production;
  }
  const atWar = m.atWar.size > 0;
  const homes = new Set(myCities.map((c) => c.id));
  const abroad = myCities.filter(({ own }) => own!.route && !homes.has(own!.route)).length;
  // One more route helps little while there are still some to spare.
  const route = worth(m, routeYields(true, 8, era)) * manner.trade;
  return (e, inForce = false) => {
    const before = inForce ? 1 : 0;
    const spare = routes.used < routes.limit - before * (e.routes ?? 0);
    const cheer = e.happiness ?? 0;
    const unhappy = cheer ? myCities.filter((c) => c.own!.happiness.total - before * cheer < 2).length : 0;
    const share: Partial<Yields> = {};
    for (const k of YIELD_KEYS) share[k] = hundredth[k] * (e.everywherePercent?.[k] ?? 0);
    let jobs = 0;
    if (e.jobs)
      for (const { own } of myCities)
        for (const k of SPECIALIST_IDS) jobs += (own!.specialists[k] ?? 0) * worth(m, e.jobs[k]);
    const made =
      (making.wonder * (e.making?.wonder ?? 0) * manner.wonders +
        making.unit * (e.making?.unit ?? 0) * manner.army +
        making.building * (e.making?.building ?? 0)) /
      100;
    return (
      worth(m, e.everywhere) * n +
      worth(m, e.capital) +
      worth(m, share) +
      jobs +
      made * 2 +
      cheer * (unhappy * 7 + n) +
      (e.defence ?? 0) * n * (atWar ? 0.3 : 0.06) * manner.defence +
      (e.growth ?? 0) * n * 0.15 +
      (e.routes ?? 0) * route * (spare ? 0.2 : 0.7) +
      (e.freeUnits ?? 0) * (1 + era * 0.5) * (atWar ? 0.9 : 0.5) * manner.army +
      (e.people ?? 0) * 0.12 * (1 + era) +
      (e.treasures ?? 0) * shown * 1.1 +
      worth(m, e.abroad) * abroad * manner.trade +
      (e.training ?? 0) * (atWar ? 0.4 : 0.15) * manner.army +
      (e.borders ?? 0) * n * 0.04 * manner.settling
    );
  };
}

function choosePerson(m: Mind, id: PersonId, started: ReadonlyMap<string, Item>): PersonUse {
  const { view, myCities } = m;
  const { kind, work } = PEOPLE[id];
  const settle = (city: string): PersonUse => ({ do: 'settle', city });
  if (kind === 'commander') {
    if (m.army.filter((u) => u.hp < MAX_HP * 0.7).length >= 3) return { do: 'gift', city: null };
    return settle(myCities.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a)).id);
  }
  const key = { scientist: 'science', engineer: 'production', merchant: 'gold', artist: 'culture' } as const;
  const yields = (c: (typeof myCities)[number]) => c.own!.yields[key[kind]];
  const home = settle(myCities.reduce((a, b) => (yields(b) > yields(a) ? b : a)).id);
  const gift = personGift(kind, view.you.era, view.speed);
  if (kind === 'engineer') {
    // Best spent on a wonder that still needs a lot of work.
    const site = myCities.find(({ id: city, own }) => {
      const item = started.get(city) ?? own!.making;
      if (!item?.startsWith('wonder:')) return false;
      return itemCost(item, view.speed) - (own!.stock[item] ?? 0) > gift.production! * 0.6;
    });
    return site ? { do: 'gift', city: site.id } : home;
  }
  if (kind === 'artist') return work ? { do: 'gift', city: null } : home;
  const best = Math.max(...myCities.map(yields));
  // A settler pays a little every turn, and early help is worth more than late.
  const later = (4 + best * 0.1) * turnsAhead(view) * 0.6;
  return (gift.science ?? 0) + (gift.gold ?? 0) > later ? { do: 'gift', city: null } : home;
}

/** `started` is what cities were told to make this turn. */
export function runCountry(m: Mind, started: ReadonlyMap<string, Item>): void {
  const { view, skill } = m;
  const s = view.you.society;
  if (!m.myCities.length) return;
  const price = countryValues(m);
  // Those in force keep their place unless another is clearly better.
  const value = (id: PolicyId) => {
    const active = s.active.includes(id);
    return price(POLICIES[id].effects, active) * (active ? 1.1 : 1);
  };
  const pick = <T>(ids: readonly T[], v: (id: T) => number): T | undefined =>
    ids.map((id) => ({ id, v: m.guess(v(id)) })).sort((a, b) => b.v - a.v)[0]?.id;

  const learned = [...s.policies].sort((a, b) => value(b) - value(a));
  const governing = (g: GovernmentId) => {
    const { slots, effects } = GOVERNMENTS[g];
    return (
      price(effects, g === s.government && view.turn >= s.settled) +
      learned.slice(0, slots).reduce((sum, id) => sum + value(id), 0)
    );
  };
  const settle = settlingTurns(view.speed);
  // Until it settles in, a new government brings none of its own strengths. What it gains afterwards has to
  // make up for that twice over, in the time a bot is willing to look ahead.
  const pays = (g: GovernmentId) => {
    const left = skill.foresight ? Math.min(turnsAhead(view), settle * 6) : settle * 6;
    const gain = governing(g) - governing(s.government);
    const lost = price(GOVERNMENTS[g].effects) * settle;
    return gain > 1 && gain * (left - settle) > lost * 2;
  };
  const better = view.turn >= s.settled ? pick(s.governments, governing) : undefined;
  const next = better && pays(better) ? better : null;
  if (next) m.add({ type: 'government', government: next });

  // Easy bots leave the newest policies in force, whatever they are.
  const active = learned.slice(0, GOVERNMENTS[next ?? s.government].slots);
  if (skill.teamwork && (active.length !== s.chosen.length || active.some((id) => !s.chosen.includes(id))))
    m.add({ type: 'policies', active });

  const policy = s.goal ? undefined : pick(s.policyChoices, value);
  if (policy) m.add({ type: 'learn-policy', policy });
  const belief = s.belief ? undefined : pick(s.beliefChoices, (id) => price(BELIEFS[id].effects));
  if (belief) m.add({ type: 'belief', belief });

  for (const g of s.guests)
    if (!g.use) m.add({ type: 'person', person: g.id, use: choosePerson(m, g.id, started) });
}
