/** How bots run their cities: what is worth building, who works where, trade, and when to spend gold. */
import { type Jobs, routeYields, tradePartners } from '../cities.ts';
import { type Grids, lowAt, runsAt } from '../climate.ts';
import { BUILDINGS, type BuildingId } from '../content/buildings.ts';
import { FUELS, SEA_STEPS, UNPOWERED } from '../content/climate.ts';
import { MARKET_GOLD } from '../content/companies.ts';
import type { DisasterKind } from '../content/disasters.ts';
import { addGains, type DistrictId, districtDef, type Gains, noGains } from '../content/districts.ts';
import { FORESIGHT, turnsAhead } from '../content/matchrules.ts';
import { SPECIALIST_IDS, type SpecialistId } from '../content/specialists.ts';
import { TECH_IDS } from '../content/techs.ts';
import { YIELD_KEYS, type Yields } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { WONDERS, type WonderDef } from '../content/wonders.ts';
import { districtGains, districtsOf, helpersOf, hostOf, plotOf } from '../districts.ts';
import { disc, distance } from '../hex.ts';
import { CITY_RADIUS, parseItem, tileYields } from '../rules.ts';
import type { Item, ViewCity } from '../types.ts';
import { gloryWorth } from './ages.ts';
import { featWorth } from './feats.ts';
import type { Mind } from './mind.ts';
import { asking, favour, wantsBuilding } from './towns.ts';

const WEIGHT: Yields = { food: 1.6, production: 2, gold: 0.8, science: 1.7, culture: 1.1 };
/** What a point of score at the end is worth, next to a point of yield every turn. */
const POINT = 6;
/** What it is worth to be spared a kind of disaster. */
const SAFETY: Partial<Record<DisasterKind, number>> = { flood: 2, drought: 1.5 };

export function worth(m: Mind, y: Partial<Yields> | undefined): number {
  if (!y) return 0;
  // Once there is nothing left to discover, science is of no more use.
  const done = m.view.you.techs.length === TECH_IDS.length;
  return YIELD_KEYS.reduce(
    (sum, k) => sum + (y[k] ?? 0) * (done && k === 'science' ? 0.05 : WEIGHT[k]) * (m.manner.tastes[k] ?? 1),
    0,
  );
}

/** What a city would gain from a percentage. It counts on top of what the city makes before the others. */
export const percentOf = (city: ViewCity, percent: Partial<Yields> | undefined): Partial<Yields> => {
  const out: Partial<Yields> = {};
  const { yields, percent: now } = city.own!;
  if (percent)
    for (const k of YIELD_KEYS) out[k] = (yields[k] * (percent[k] ?? 0)) / Math.max(25, 100 + now[k]);
  return out;
};

/** Happiness matters most when a city is about to become unhappy, and a city grows into what it has spare. */
export const happinessWorth = (city: ViewCity): number => {
  const { total } = city.own!.happiness;
  // Its people may leave, so nothing is more urgent.
  if (total < 0 && city.own!.drift) return 24;
  return total < 0 ? 14 : total < 2 ? 7 : total < 5 ? 3 : 0.5;
};

/** What faith is worth, next to other yields. */
const faithWorth = (m: Mind): number => (m.view.you.society.beliefChoices.length ? 1.6 : 0.9);
const trainingWorth = (m: Mind): number => (m.atWar.size ? 0.25 : 0.1) * m.manner.army;

/** What a building, district or wonder does for a city, each with its part in what it is worth. */
export type Use =
  | 'output'
  | 'power'
  | 'sea'
  | 'happiness'
  | 'faith'
  | 'display'
  | 'defence'
  | 'training'
  | 'district'
  | 'routes'
  | 'safety'
  | 'jobs'
  | 'growth'
  | 'cost';
export type Uses = Partial<Record<Use, number>>;
const total = (uses: Uses): number => Object.values(uses).reduce((sum, n) => sum + n, 0);

const cityUses = (m: Mind, city: ViewCity, g: Partial<Gains>, defence: number): Uses => ({
  output: worth(m, g),
  faith: (g.faith ?? 0) * faithWorth(m),
  happiness: (g.happiness ?? 0) * happinessWorth(city),
  defence: (g.defence ?? 0) * defence,
  training: (g.xp ?? 0) * trainingWorth(m),
});
/** What everything a district, a job or a governor brings is worth to this city. */
export const cityWorth = (m: Mind, city: ViewCity, g: Partial<Gains>, defence: number): number =>
  total(cityUses(m, city, g, defence));

/** Rough value per turn of a district here, counting some of the buildings that will come to belong to it. */
function districtUses(m: Mind, city: ViewCity, id: DistrictId, defence: number): Uses {
  const { view } = m;
  const { techs } = view.you;
  const host = hostOf(city);
  const at = plotOf(view, { ...host, plots: city.own!.plots }, id, techs);
  if (at === undefined) return {};
  const { buildings, perBuilding, upkeep } = districtDef(id);
  const gains = districtGains(view, host, id, at, techs);
  const toCome = Math.min(3, buildings.length - helpersOf(host, id)) * (1 - m.progress);
  addGains(gains, perBuilding, toCome * 0.6);
  // Land that nobody works yet costs little to give up.
  const land = disc(view.grid, city.at, CITY_RADIUS).filter((i) => view.tiles[i]?.c === city.id).length;
  const lost = worth(m, tileYields(view.tiles[at]!, techs)) * (land > city.size + 3 ? 0.15 : 0.6);
  if (id === 'market')
    for (const c of view.you.companies.own) if (c.city === city.id) gains.gold += c.size * MARKET_GOLD;
  return { ...cityUses(m, city, gains, defence), cost: -lost - upkeep * 1.1 };
}

/** What a building gives in this city when it has all the power it needs. */
const outputWorth = (m: Mind, city: ViewCity, id: BuildingId): number =>
  worth(m, BUILDINGS[id].yields) + worth(m, percentOf(city, BUILDINGS[id].percent));

/** What a bot would give up for each point of carbon it no longer gives off. */
const CONSCIENCE = 0.5;

/** Power the country could make, counting stations whose fuel is not needed now. */
const powerMade = ({ clean, fuel }: Grids): number => clean + fuel.coal + fuel.oil;
/** Power stations that its cities are making already. */
const powerToCome = (m: Mind, city: ViewCity): number =>
  m.myCities.reduce((sum, c) => {
    const { building } = parseItem(c.own!.making ?? ('' as Item));
    return sum + (building && c !== city ? (BUILDINGS[building].power ?? 0) : 0);
  }, 0);

/** What more power is worth to the whole country: factories that run better, and less coal and oil burnt. */
function powerWorth(m: Mind, city: ViewCity, id: BuildingId): number {
  const { view } = m;
  const { power = 0, fuel, captures = 0 } = BUILDINGS[id];
  // Less carbon matters more as the world warms, and hardly at all before it does.
  const care = view.climate ? CONSCIENCE * Math.min(1.5, 0.3 + view.climate.warmth * 0.5) : 0;
  let v = captures * care;
  if (!power || !view.climate || (fuel && !(view.you.sources[fuel] ?? 0))) return v;
  const { need, burnt } = view.you.grid;
  const made = powerMade(view.you.grid) + powerToCome(m, city);
  // A little ahead of the need, because more factories will come.
  const used = Math.min(power, Math.max(0, need * 1.15 + 2 - made));
  if (need) {
    const atStake = m.myCities.reduce(
      (sum, c) =>
        sum +
        c.own!.buildings.reduce((n, b) => n + (BUILDINGS[b].uses ? outputWorth(m, c, b) : 0), 0) *
          (1 - UNPOWERED),
      0,
    );
    v += (atStake / need) * used;
  }
  if (fuel) v -= used * FUELS[fuel].carbon * care;
  else v += Math.min(power - used, burnt.coal + burnt.oil) * 0.9 * care;
  return v;
}

/** What Sea Walls would save: the land that the sea has taken, or is about to take. */
function wallWorth(m: Mind, city: ViewCity): number {
  const { view } = m;
  if (!view.climate) return 0;
  const { warmth, sea, rises } = view.climate;
  let v = 0;
  for (const i of disc(view.grid, city.at, CITY_RADIUS)) {
    const t = view.tiles[i];
    if (t?.c !== city.id || i === city.at) continue;
    const step = lowAt(view, i);
    if (!step) continue;
    const near =
      step <= sea ? 1 : step === sea + 1 && (rises || warmth > SEA_STEPS[step - 1]! - 0.4) ? 0.7 : 0;
    v += near * (t.q ? 8 : t.i || t.fl ? 4 : 2);
  }
  // Nobody works all of the land, so not every tile that is lost is missed.
  return v * 0.6;
}

/** Rough value per turn of a building, district or wonder in this city. */
export const itemWorth = (m: Mind, city: ViewCity, item: Item): number =>
  total(itemUses(m, city, item)) * (item.startsWith('wonder:') ? m.manner.wonders : 1);

/** Where that value comes from. */
export function itemUses(m: Mind, city: ViewCity, item: Item): Uses {
  const { building, district, wonder } = parseItem(item);
  const own = m.myCities.length;
  const near = m.foes.some((f) => distance(m.view.grid, f.at, city.at) <= 6);
  const defence = (near ? 0.6 : m.atWar.size ? 0.3 : 0.1) * m.manner.defence;
  if (district) return districtUses(m, city, district, defence);
  if (building) {
    const b = BUILDINGS[building];
    const slots = SPECIALIST_IDS.reduce((sum, k) => sum + (b.slots?.[k] ?? 0), 0);
    // A route is worth what the best one would bring, less a share for the harbour or road it may never fill.
    const route = worth(m, routeYields(true, 8, m.view.you.era)) * 0.7 * m.manner.trade;
    const helped = districtsOf(m.view, city).reduce((sum, d) => {
      const { buildings, perBuilding } = districtDef(d.id);
      const helps = buildings.some((x) => x === (b.replaces ?? building));
      return helps ? sum + cityWorth(m, city, addGains(noGains(), perBuilding), defence) : sum;
    }, 0);
    // More factories on the same power means less for each.
    const { grid } = m.view.you;
    const runs =
      b.uses && m.view.climate
        ? runsAt(building, Math.min(1, (powerMade(grid) + powerToCome(m, city)) / (grid.need + b.uses)))
        : 1;
    return {
      output: outputWorth(m, city, building) * runs,
      power: powerWorth(m, city, building),
      sea: b.seawall ? wallWorth(m, city) : 0,
      happiness: (b.happiness ?? 0) * happinessWorth(city),
      faith: (b.faith ?? 0) * faithWorth(m),
      display: (b.displays ?? 0) * (m.view.you.society.storage.length ? 5 : 1.2),
      defence: (b.defence ?? 0) * defence,
      training: (b.xp ?? 0) * trainingWorth(m),
      district: helped,
      routes: (b.routes ?? 0) * route,
      safety: b.guards && m.view.disasters ? (SAFETY[b.guards] ?? 0) : 0,
      jobs: slots * (city.size > 6 ? 2 : 0.5),
      cost: -b.upkeep * 1.1,
    };
  }
  if (!wonder) return {};
  const w: WonderDef = WONDERS[wonder];
  return {
    output:
      worth(m, w.yields) +
      worth(m, percentOf(city, w.percent)) +
      worth(m, w.everywhere) * own +
      worth(m, percentOf(city, w.everywherePercent)) * own * 0.8,
    happiness:
      (w.happiness ?? 0) * happinessWorth(city) +
      (w.happinessEverywhere ?? 0) * happinessWorth(city) * own * 0.7,
    defence: (w.defence ?? 0) * defence + (w.defenceEverywhere ?? 0) * defence * own,
    routes: (w.routes ?? 0) * 7 * m.manner.trade,
    growth: ((w.growth ?? 0) / 10) * own * 1.5,
  };
}

/** Points the finished item adds to the final score. */
const pointsOf = (item: Item): number => (item.startsWith('wonder:') ? 12 : 2);

/** The best building, district or wonder to start here, or undefined if nothing pays for itself. */
export const bestProject = (...ask: Parameters<typeof rankProjects>): Project | undefined =>
  rankProjects(...ask)[0];

export interface Project {
  item: Item;
  value: number;
  /** What its part in a head start, a goal or a great deed is worth, and in what a town asks for. */
  feat: number;
  asked: number;
}
/** Everything worth starting here, best first. */
export function rankProjects(
  m: Mind,
  city: ViewCity,
  allow: { wonders: boolean; upkeep: boolean; taken: ReadonlySet<Item | null> },
): Project[] {
  const { view } = m;
  const speed = Math.max(1, city.own!.yields.production);
  const left = turnsAhead(view);
  // Longest a bot is willing to spend on one wonder.
  const patience = Math.max(10, view.turnLimit * 0.11);
  /** Nobody counts on more than this many turns of use. */
  const horizon = view.turnLimit * FORESIGHT;
  const feats = featWorth(m);
  const out: Project[] = [];
  for (const { item, cost } of city.own!.options) {
    const { building, district, wonder } = parseItem(item);
    if (!building && !district && !wonder) continue;
    if (building && !allow.upkeep && BUILDINGS[building].upkeep > 0 && !BUILDINGS[building].yields?.gold)
      continue;
    if (
      district &&
      !allow.upkeep &&
      districtDef(district).upkeep > 0 &&
      districtDef(district).main !== 'gold'
    )
      continue;
    const turns = Math.ceil(Math.max(0, cost - (city.own!.stock[item] ?? 0)) / speed);
    if (turns > left || (wonder && (!allow.wonders || allow.taken.has(item) || turns > patience))) continue;
    const use = m.skill.foresight ? Math.min(horizon, left - turns) / horizon : 1;
    // Counting a few turns of waiting on top keeps bots from only ever building the cheapest thing.
    const asked = building && !allow.taken.has(item) && wantsBuilding(m, building) ? favour(m) : 0;
    // A feat pays once, however late in the match it is.
    const feat = building
      ? feats(`building:${building}`)
      : wonder
        ? feats('wonders') + gloryWorth(m, 'wonder')
        : 0;
    const gain =
      itemWorth(m, city, item) * use +
      feat +
      asked +
      ((pointsOf(item) * POINT) / 9) * (wonder ? 1 : 1.5 - use);
    const value = m.guess(gain) / (turns + 3 * Math.max(0.5, m.pace));
    if (value > 0) out.push({ item, value, feat, asked });
  }
  return out.sort((a, b) => b.value - a.value);
}

const same = (a: Jobs, b: Jobs): boolean => SPECIALIST_IDS.every((k) => (a[k] ?? 0) === (b[k] ?? 0));

/** Which people work in buildings instead of on the land. */
function assignJobs(m: Mind, city: ViewCity): void {
  const { slots, chosen, surplus, yields } = city.own!;
  // Put people in jobs only while the city still grows well.
  let hands = Math.floor(Math.max(0, city.size - 5) / 3);
  if (surplus < 1) hands = Math.min(hands, SPECIALIST_IDS.reduce((n, k) => n + (chosen[k] ?? 0), 0) - 1);
  const taste = m.manner.tastes;
  const rank: Record<SpecialistId, number> = {
    merchant: m.view.you.income.gold < 5 ? 9 : 1 * (taste.gold ?? 1),
    scholar: worth(m, { science: 3 }),
    engineer: 4 * (taste.production ?? 1),
    artist: (yields.culture < 5 ? 3 : 1) * (taste.culture ?? 1),
  };
  const jobs: Jobs = {};
  for (const k of [...SPECIALIST_IDS].sort((a, b) => rank[b] - rank[a])) {
    const n = Math.min(slots[k] ?? 0, Math.max(0, hands));
    if (n) jobs[k] = n;
    hands -= n;
  }
  if (!same(jobs, chosen)) m.add({ type: 'specialists', city: city.id, jobs });
}

function runTrade(m: Mind): void {
  const { view } = m;
  let free = view.you.routes.limit - view.you.routes.used;
  // One route is enough to please a town.
  const wanted = new Set(asking(m, 'trade').map((t) => t.owner));
  for (const c of m.myCities)
    if (c.own!.trade) wanted.delete(m.view.cities.find((o) => o.id === c.own!.trade)?.owner ?? -1);
  for (const c of m.myCities) {
    if (free <= 0) break;
    if (c.own!.trade || c.own!.small) continue;
    const best = tradePartners(view, c)
      .map(({ city, yields }) => ({
        id: city.id,
        owner: city.owner,
        v: m.guess(worth(m, yields)) + (wanted.has(city.owner) ? favour(m) : 0),
      }))
      .sort((a, b) => b.v - a.v)[0];
    if (!best) continue;
    m.add({ type: 'trade', city: c.id, to: best.id });
    wanted.delete(best.owner);
    free -= 1;
  }
}

/** Keeps a reserve, then finishes the most useful things the rest can pay for. */
function spend(m: Mind, started: ReadonlyMap<string, Item>): void {
  const { view, atWar } = m;
  const reserve = Math.max(30, -view.you.income.gold * 10);
  let purse = (m.gold - reserve) * m.skill.spending;
  const buys = m.myCities
    .flatMap((c) => {
      const { price, making } = c.own!;
      // The price is only known for work already under way.
      if (!making || price === null || (started.get(c.id) ?? making) !== making) return [];
      const { unit } = parseItem(making);
      const pressed = m.foes.some(
        (f) => UNITS[f.type].kind === 'military' && distance(view.grid, f.at, c.at) <= 4,
      );
      const value = !unit
        ? itemWorth(m, c, making)
        : unit === 'settler'
          ? 40
          : unit === 'worker'
            ? 12
            : pressed
              ? 60
              : atWar.size
                ? 25
                : 6;
      return [{ id: c.id, price, value: value / price }];
    })
    .sort((a, b) => b.value - a.value);
  for (const b of buys) {
    if (b.price > purse) continue;
    m.add({ type: 'buy', city: b.id, on: true });
    purse -= b.price;
    m.gold -= b.price;
  }
}

/** Citizens, trade routes and purchases for one turn. */
export function manageCities(m: Mind, started: ReadonlyMap<string, Item>): void {
  for (const c of m.myCities) assignJobs(m, c);
  runTrade(m);
  spend(m, started);
}
