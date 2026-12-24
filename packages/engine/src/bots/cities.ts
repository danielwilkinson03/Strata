/** How bots run their cities: what is worth building, who works where, trade, and when to spend gold. */
import { type Jobs, tradePartners } from '../cities.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { SPECIALIST_IDS } from '../content/specialists.ts';
import { YIELD_KEYS, type Yields } from '../content/terrain.ts';
import { WONDERS, type WonderDef } from '../content/wonders.ts';
import { parseItem } from '../rules.ts';
import type { Action, Item, View, ViewCity } from '../types.ts';

const WEIGHT: Yields = { food: 1.6, production: 2, gold: 1.1, science: 1.7, culture: 1.1 };
export const worth = (y: Partial<Yields> | undefined): number =>
  y ? YIELD_KEYS.reduce((sum, k) => sum + (y[k] ?? 0) * WEIGHT[k], 0) : 0;

/** Happiness matters most when a city is about to become unhappy. */
const happinessWorth = (city: ViewCity): number => {
  const { total } = city.own!.happiness;
  return total < 0 ? 14 : total < 2 ? 7 : total < 5 ? 3 : 0.5;
};
const percentWorth = (city: ViewCity, percent: Partial<Yields> | undefined): number =>
  percent
    ? YIELD_KEYS.reduce((sum, k) => sum + ((city.own!.yields[k] * (percent[k] ?? 0)) / 100) * WEIGHT[k], 0)
    : 0;

/** Rough value per turn of a building or wonder in this city. */
export function itemWorth(view: View, city: ViewCity, item: Item): number {
  const { building, wonder } = parseItem(item);
  const own = view.cities.filter((c) => c.own).length;
  const atWar = view.players.some((p) => p.atWar && p.alive);
  const defence = atWar ? 0.5 : 0.12;
  if (building) {
    const b = BUILDINGS[building];
    const slots = SPECIALIST_IDS.reduce((sum, k) => sum + (b.slots?.[k] ?? 0), 0);
    return (
      worth(b.yields) +
      percentWorth(city, b.percent) +
      (b.happiness ?? 0) * happinessWorth(city) +
      (b.faith ?? 0) * (view.you.society.beliefChoices.length ? 1.6 : 0) +
      (b.displays ?? 0) * (view.you.society.storage.length ? 5 : 1.2) +
      (b.defence ?? 0) * defence +
      (b.xp ?? 0) * (atWar ? 0.3 : 0.1) +
      (b.routes ?? 0) * 7 +
      slots * (city.size > 6 ? 2 : 0.5) -
      b.upkeep * 1.1
    );
  }
  if (!wonder) return 0;
  const w: WonderDef = WONDERS[wonder];
  return (
    worth(w.yields) +
    percentWorth(city, w.percent) +
    worth(w.everywhere) * own +
    percentWorth(city, w.everywherePercent) * own * 0.8 +
    (w.happiness ?? 0) * happinessWorth(city) +
    (w.happinessEverywhere ?? 0) * happinessWorth(city) * own * 0.7 +
    (w.defence ?? 0) * defence +
    (w.defenceEverywhere ?? 0) * defence * own +
    (w.routes ?? 0) * 7 +
    ((w.growth ?? 0) / 10) * own * 1.5 +
    // Score and glory, which never wear off.
    8
  );
}

/** The best building or wonder to start here, or null if nothing pays for itself. */
export function bestProject(
  view: View,
  city: ViewCity,
  allow: { wonders: boolean; upkeep: boolean },
): Item | null {
  const pace = Math.max(1, city.own!.yields.production);
  const left = view.turnLimit - view.turn;
  // Longest a bot is willing to spend on one wonder.
  const patience = Math.max(10, view.turnLimit * 0.11);
  let best: { item: Item; value: number } | null = null;
  for (const { item, cost } of city.own!.options) {
    const { building, wonder } = parseItem(item);
    if (!building && !wonder) continue;
    if (building && !allow.upkeep && BUILDINGS[building].upkeep > 0 && !BUILDINGS[building].yields?.gold)
      continue;
    const turns = Math.max(0, cost - (city.own!.stock[item] ?? 0)) / pace;
    if (turns >= left || (wonder && (!allow.wonders || turns > patience))) continue;
    // Counting a few turns of waiting on top keeps bots from only ever building the cheapest thing.
    const value = itemWorth(view, city, item) / (turns + 3);
    if (value > 0 && (!best || value > best.value)) best = { item, value };
  }
  return best?.item ?? null;
}

const same = (a: Jobs, b: Jobs): boolean => SPECIALIST_IDS.every((k) => (a[k] ?? 0) === (b[k] ?? 0));

/** Citizens, trade routes and purchases for one turn. `cities` are the bot's own. */
export function manageCities(view: View, making: Map<string, Item>): Action[] {
  const plan: Action[] = [];
  const cities = view.cities.filter((c) => c.own);

  for (const c of cities) {
    const { slots, chosen, surplus, yields } = c.own!;
    // Put people in jobs only while the city still grows well.
    let hands = Math.floor(Math.max(0, c.size - 5) / 3);
    if (surplus < 1) hands = Math.min(hands, SPECIALIST_IDS.reduce((n, k) => n + (chosen[k] ?? 0), 0) - 1);
    const jobs: Jobs = {};
    const wanted = [...SPECIALIST_IDS].sort((a, b) => rank(b) - rank(a));
    for (const k of wanted) {
      const n = Math.min(slots[k] ?? 0, Math.max(0, hands));
      if (n) jobs[k] = n;
      hands -= n;
    }
    function rank(k: string): number {
      return k === 'merchant'
        ? view.you.income.gold < 5
          ? 9
          : 1
        : k === 'scholar'
          ? 5
          : k === 'engineer'
            ? 4
            : yields.culture < 5
              ? 3
              : 0;
    }
    if (!same(jobs, chosen)) plan.push({ type: 'specialists', city: c.id, jobs });
  }

  let free = view.you.routes.limit - view.you.routes.used;
  for (const c of cities) {
    if (free <= 0) break;
    if (c.own!.trade) continue;
    const best = tradePartners(view, c)
      .map((p) => ({ id: p.city.id, v: worth(p.yields) }))
      .sort((a, b) => b.v - a.v)[0];
    if (!best) continue;
    plan.push({ type: 'trade', city: c.id, to: best.id });
    free -= 1;
  }

  // Keep a reserve, then finish the most useful thing the rest can pay for.
  const atWar = view.players.some((p) => p.atWar && p.alive);
  let purse = view.you.gold - Math.max(30, -view.you.income.gold * 10);
  const buys = cities
    .flatMap((c) => {
      const { price } = c.own!;
      const item = c.own!.making;
      // The price is only known for work already under way.
      if (!item || price === null || (making.has(c.id) && making.get(c.id) !== item)) return [];
      const { unit } = parseItem(item);
      const value = unit ? (atWar ? 25 : unit === 'settler' ? 22 : 6) : itemWorth(view, c, item);
      return [{ id: c.id, price, value: value / price }];
    })
    .sort((a, b) => b.value - a.value);
  for (const b of buys) {
    if (b.price > purse) continue;
    plan.push({ type: 'buy', city: b.id, on: true });
    purse -= b.price;
  }
  return plan;
}
