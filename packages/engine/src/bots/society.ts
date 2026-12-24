/** How bots run their country: government, policies, beliefs, great people and what to dig up. */
import { BELIEFS } from '../content/beliefs.ts';
import type { Effects } from '../content/effects.ts';
import { GOVERNMENTS, type GovernmentId } from '../content/governments.ts';
import { PEOPLE } from '../content/people.ts';
import { POLICIES, type PolicyId } from '../content/policies.ts';
import { SPECIALIST_IDS } from '../content/specialists.ts';
import { YIELD_KEYS } from '../content/terrain.ts';
import type { Rng } from '../rng.ts';
import { itemCost } from '../rules.ts';
import { personGift } from '../society.ts';
import type { Action, View } from '../types.ts';
import { worth } from './cities.ts';

/** Rough value per turn of something that works for the whole country. */
export function effectWorth(view: View, e: Effects): number {
  const cities = view.cities.filter((c) => c.own);
  const n = cities.length;
  const total = { food: 0, production: 0, gold: 0, science: 0, culture: 0 };
  let unhappy = 0;
  let jobs = 0;
  let shown = 0;
  let wonders = 0;
  let units = 0;
  for (const c of cities) {
    const own = c.own!;
    for (const k of YIELD_KEYS) total[k] += own.yields[k];
    if (own.happiness.total < 2) unhappy++;
    shown += own.treasures.length;
    if (own.making?.startsWith('wonder:')) wonders += own.yields.production;
    if (own.making?.startsWith('unit:')) units += own.yields.production;
    for (const k of SPECIALIST_IDS) jobs += (own.specialists[k] ?? 0) * worth(e.jobs?.[k]);
  }
  const atWar = view.players.some((p) => p.atWar && p.alive);
  const share = (k: (typeof YIELD_KEYS)[number]) => (total[k] * (e.everywherePercent?.[k] ?? 0)) / 100;
  const buildings = Math.max(0, total.production - wonders - units);
  const making =
    (wonders * (e.making?.wonder ?? 0) +
      units * (e.making?.unit ?? 0) +
      buildings * (e.making?.building ?? 0)) /
    100;
  return (
    worth(e.everywhere) * n +
    worth(e.capital) +
    worth(Object.fromEntries(YIELD_KEYS.map((k) => [k, share(k)]))) +
    jobs +
    making * 2 +
    (e.happiness ?? 0) * (unhappy * 7 + n) +
    (e.defence ?? 0) * n * (atWar ? 0.3 : 0.06) +
    (e.growth ?? 0) * n * 0.15 +
    (e.routes ?? 0) * 7 +
    (e.freeUnits ?? 0) * (1 + view.you.era * 0.5) * (atWar ? 0.9 : 0.5) +
    (e.people ?? 0) * 0.12 * (1 + view.you.era) +
    (e.treasures ?? 0) * shown * 1.1
  );
}

export function runCountry(view: View, rng: Rng): Action[] {
  const plan: Action[] = [];
  const s = view.you.society;
  /** Bots do not all think alike. */
  const taste = () => 0.85 + rng() * 0.3;
  const value = (id: PolicyId) => effectWorth(view, POLICIES[id].effects);
  const pick = <T>(ids: readonly T[], v: (id: T) => number): T | undefined =>
    ids.map((id) => ({ id, v: v(id) * taste() })).sort((a, b) => b.v - a.v)[0]?.id;

  const learned = [...s.policies].sort((a, b) => value(b) - value(a));
  const governing = (g: GovernmentId) => {
    const { slots, effects } = GOVERNMENTS[g];
    return effectWorth(view, effects) + learned.slice(0, slots).reduce((sum, id) => sum + value(id), 0);
  };
  // Changing costs a few turns of the government's strengths, so it has to be clearly better.
  const better = pick(s.governments, governing);
  const next =
    better && view.turn >= s.settled && governing(better) > governing(s.government) * 1.15 + 1
      ? better
      : null;
  if (next) plan.push({ type: 'government', government: next });

  const active = learned.slice(0, GOVERNMENTS[next ?? s.government].slots);
  if (active.length !== s.chosen.length || active.some((id) => !s.chosen.includes(id)))
    plan.push({ type: 'policies', active });

  const policy = s.goal ? undefined : pick(s.policyChoices, value);
  if (policy) plan.push({ type: 'learn-policy', policy });
  const belief = s.belief ? undefined : pick(s.beliefChoices, (id) => effectWorth(view, BELIEFS[id].effects));
  if (belief) plan.push({ type: 'belief', belief });

  const cities = view.cities.filter((c) => c.own);
  const left = view.turnLimit - view.turn;
  for (const g of s.guests) {
    if (g.use || !cities.length) continue;
    const { kind } = PEOPLE[g.id];
    const key = {
      scientist: 'science',
      engineer: 'production',
      merchant: 'gold',
      artist: 'culture',
    } as const;
    if (kind === 'commander') {
      const hurt = view.units.filter((u) => u.owner === view.seat && u.hp < 70).length;
      const front = cities.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a));
      if (hurt >= 3) plan.push({ type: 'person', person: g.id, use: { do: 'gift', city: null } });
      else plan.push({ type: 'person', person: g.id, use: { do: 'settle', city: front.id } });
      continue;
    }
    const home = cities.reduce((a, b) => (b.own!.yields[key[kind]] > a.own!.yields[key[kind]] ? b : a));
    const gift = personGift(kind, view.you.era, view.speed);
    const atOnce = (gift.science ?? 0) + (gift.gold ?? 0) + (gift.production ?? 0);
    const later = (4 + home.own!.yields[key[kind]] * 0.1) * left * 0.6;
    if (kind === 'engineer') {
      // Best spent on a wonder that still needs a lot of work.
      const site = cities.find((c) => {
        const item = c.own!.making;
        return (
          item?.startsWith('wonder:') && itemCost(item, view.speed) - (c.own!.stock[item] ?? 0) > atOnce * 0.6
        );
      });
      if (site) {
        plan.push({ type: 'person', person: g.id, use: { do: 'gift', city: site.id } });
        continue;
      }
    }
    const give = kind === 'artist' || (kind !== 'engineer' && atOnce > later);
    plan.push({
      type: 'person',
      person: g.id,
      use: give ? { do: 'gift', city: null } : { do: 'settle', city: home.id },
    });
  }
  return plan;
}
