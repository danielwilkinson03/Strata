/**
 * How a city is doing: its citizens, happiness, trade and wonders. These rules only read the match, so the
 * server, the bots and the app all get the same answers.
 */

import { type Grids, gridOf } from './climate.ts';
import { companyGains } from './companies.ts';
import { BUILDINGS } from './content/buildings.ts';
import type { DisasterKind } from './content/disasters.ts';
import { sumEffects, type Totals } from './content/effects.ts';
import { LAW_NUMBERS } from './content/laws.ts';
import { RESEARCH_BONUS } from './content/pacts.ts';
import { ROADS, type RoadGrade, roadOf } from './content/roads.ts';
import { SPECIALIST_IDS, type SpecialistId } from './content/specialists.ts';
import type { TechId } from './content/techs.ts';
import { addYields, noYields, type ResourceId, resourceDef, type Yields } from './content/terrain.ts';
import { TOWNS } from './content/towns.ts';
import { WONDERS } from './content/wonders.ts';
import { partnersOf } from './diplomacy.ts';
import { districtGains, districtsOf } from './districts.ts';
import { postIn } from './governors.ts';
import { distance, type Grid } from './hex.ts';
import { lawOn, lawTrade } from './laws.ts';
import { linkBetween, networkOf, roadsIn } from './roads.ts';
import { roleGains, roleNow } from './roles.ts';
import { sharesWith } from './sharing.ts';
import { defenceOf, effectsOf, residentDefence } from './society.ts';
import { merchantRate, START_TRUST, tradeOpenIn, trustOf } from './standing.ts';
import { sourcesOf } from './supply.ts';
import type { City, GameState, Item, View, ViewCity } from './types.ts';
import { allyEffects, hostile, isTown } from './world/owners.ts';

// ---- Happiness ----

export type Mood = 'joyful' | 'content' | 'unhappy' | 'unrest';
export interface Happiness {
  total: number;
  mood: Mood;
  /** What adds up to the total. */
  parts: {
    base: number;
    luxuries: number;
    buildings: number;
    wonders: number;
    people: number;
    empire: number;
    war: number;
    society: number;
    laws: number;
    governor: number;
    /** Its people look to a stronger culture abroad. */
    abroad: number;
  };
}
/** `work` changes production, gold, science and culture. `growth` multiplies spare food. */
export const MOODS: Record<Mood, { name: string; from: number; work: number; growth: number }> = {
  joyful: { name: 'Joyful', from: 4, work: 10, growth: 1.2 },
  content: { name: 'Content', from: 0, work: 0, growth: 1 },
  unhappy: { name: 'Unhappy', from: -4, work: -15, growth: 0.5 },
  unrest: { name: 'Unrest', from: Number.NEGATIVE_INFINITY, work: -35, growth: 0 },
};
const BASE_HAPPINESS = 4;
const PER_CITIZEN = 0.6;
/** A small town asks for less of everything, so it counts for this much of a city. */
const SMALL_SHARE = 0.5;
/** Cities beyond this many make a country harder to keep happy. */
const EASY_CITIES = 5;
const MOST_WAR_WEARINESS = 2;

const moodAt = (total: number): Mood =>
  (Object.keys(MOODS) as Mood[]).find((m) => total >= MOODS[m].from) ?? 'unrest';

// ---- The whole country ----

/** What a city gets from the country it belongs to. Work it out once and use it for every city. */
export interface Empire {
  /** Small towns count for half. */
  cities: number;
  luxuries: number;
  wars: number;
  happiness: number;
  everywhere: Yields;
  everywherePercent: Yields;
  growth: number;
  /** Everything its government, policies, beliefs and allied towns do. */
  society: Totals;
  /** Happiness from laws of the World Council. */
  laws: number;
  /** What foreign trade pays, compared with a country of average standing. */
  merchants: number;
  /** Foreign trade routes that end in each city. */
  incoming: Map<string, number>;
  /** Cities abroad that share its beliefs. */
  shared: number;
  /** The road or railway each city's own trade route can follow all the way, as far as the country knows. */
  roads: Map<string, RoadGrade>;
  /** What the companies run from each city earn. */
  companies: Map<string, Yields>;
  /** The power its cities share. */
  grid: Grids;
}

/** The city at the other end of a trade route, or nothing while either has closed its gates. */
export function tradesWith(state: GameState, city: City): City | undefined {
  const end = city.route && !city.closed ? state.cities[city.route] : undefined;
  return end?.closed ? undefined : end;
}

export function empireOf(state: GameState, seat: number): Empire {
  const player = state.players[seat];
  const society = player ? effectsOf(player, state.turn, allyEffects(state, seat)) : sumEffects([]);
  const sources = sourcesOf(state, seat);
  const out: Empire = {
    cities: 0,
    luxuries: 0,
    wars: 0,
    happiness: 0,
    everywhere: addYields(noYields(), society.everywhere),
    everywherePercent: addYields(noYields(), society.everywherePercent),
    growth: society.growth,
    society,
    laws: player && lawOn(state, 'work-hours') ? LAW_NUMBERS.happiness : 0,
    merchants: player ? merchantRate(trustOf(state, seat)) * lawTrade(state) : 1,
    incoming: new Map(),
    shared: 0,
    roads: new Map(),
    companies: player ? companyGains(state, seat) : new Map(),
    grid: gridOf(state, seat, sources),
  };
  let net: ReturnType<typeof networkOf> | undefined;
  for (const c of Object.values(state.cities)) {
    const end = tradesWith(state, c);
    if (end?.owner === seat && c.owner !== seat)
      out.incoming.set(end.id, (out.incoming.get(end.id) ?? 0) + 1);
    if (player && sharesWith(state, seat, c)) out.shared += 1;
    if (c.owner !== seat) continue;
    out.cities += c.small ? SMALL_SHARE : 1;
    if (end && player) {
      net ??= networkOf(state.grid, player.known);
      const road = linkBetween(net, c.at, end.at);
      if (road) out.roads.set(c.id, road);
    }
    for (const id of c.wonders) {
      const w = WONDERS[id];
      out.happiness += w.happinessEverywhere ?? 0;
      out.growth += w.growth ?? 0;
      addYields(out.everywhere, w.everywhere);
      addYields(out.everywherePercent, w.everywherePercent);
    }
  }
  if (player && lawOn(state, 'luxury-tax')) out.everywhere.culture += LAW_NUMBERS.luxuryCulture;
  if (player && lawOn(state, 'work-hours')) out.everywherePercent.production -= LAW_NUMBERS.production;
  out.luxuries = (Object.keys(sources) as ResourceId[]).filter(
    (r) => resourceDef(r).kind === 'luxury' && sources[r]! > 0,
  ).length;
  out.everywherePercent.science += RESEARCH_BONUS * partnersOf(state, seat, 'research').length;
  out.wars = Object.keys(state.wars).filter((key) => {
    const pair = key.split('-').map(Number);
    return pair.includes(seat) && pair.every((s) => state.players[s]?.alive);
  }).length;
  return out;
}

/** `districts` is what the city's districts, park and job add, `governor` what its governor does, and `lure` what a foreign culture takes away. */
export function happinessOf(city: City, empire: Empire, districts = 0, governor = 0, lure = 0): Happiness {
  const parts = {
    base: BASE_HAPPINESS,
    luxuries: empire.luxuries,
    buildings: city.buildings.reduce((sum, b) => sum + (BUILDINGS[b].happiness ?? 0), districts),
    wonders: empire.happiness + city.wonders.reduce((sum, w) => sum + (WONDERS[w].happiness ?? 0), 0),
    people: -Math.floor(city.size * PER_CITIZEN * (city.small ? SMALL_SHARE : 1)),
    empire: -Math.ceil(Math.max(0, empire.cities - EASY_CITIES) / 2),
    war: -Math.min(MOST_WAR_WEARINESS, empire.wars),
    society: empire.society.happiness,
    laws: empire.laws,
    governor,
    abroad: -lure,
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return { total, mood: moodAt(total), parts };
}

/** Strength that buildings, wonders and how the country is run add to a city's defence. */
export function cityDefence(
  state: Pick<GameState, 'cities' | 'players' | 'turn' | 'grid' | 'tiles' | 'towns' | 'speed' | 'wars'>,
  city: City,
): number {
  const player = state.players[city.owner];
  let sum =
    residentDefence(city.people) +
    (player ? defenceOf(player, state.turn, allyEffects(state, city.owner)) : 0);
  for (const b of city.buildings) sum += BUILDINGS[b].defence ?? 0;
  sum += postIn(state, city).gains?.defence ?? 0;
  const role = roleNow(city, state.turn);
  if (role) sum += roleGains(state, city, role, player?.techs ?? []).defence;
  for (const w of city.wonders) sum += WONDERS[w].defence ?? 0;
  // Its walls hold until it is wrecked, even while an enemy stands before them.
  for (const d of districtsOf(state, city))
    if (d.id === 'garrison' && d.runs)
      sum += districtGains(state, city, d.id, d.at, player?.techs ?? []).defence;
  for (const c of Object.values(state.cities))
    if (c.owner === city.owner) for (const w of c.wonders) sum += WONDERS[w].defenceEverywhere ?? 0;
  return sum;
}

/** Whether a city and its land are spared by a kind of disaster. */
export const guards = (city: Pick<City, 'buildings'>, kind: DisasterKind): boolean =>
  city.buildings.some((b) => BUILDINGS[b].guards === kind);

// ---- Citizens ----

export type Jobs = Partial<Record<SpecialistId, number>>;
const count = (jobs: Jobs): number => SPECIALIST_IDS.reduce((sum, k) => sum + (jobs[k] ?? 0), 0);

/** A small town has no specialists: everyone there does the same job. */
export function slotsOf(city: Pick<City, 'buildings' | 'small'>): Jobs {
  const out: Jobs = {};
  if (city.small) return out;
  for (const b of city.buildings)
    for (const k of SPECIALIST_IDS) {
      const n = BUILDINGS[b].slots?.[k];
      if (n) out[k] = (out[k] ?? 0) + n;
    }
  return out;
}

/** The jobs the player asked for, as far as the city still has the people and the buildings. */
export function chosenJobs(city: City): Jobs {
  const slots = slotsOf(city);
  const jobs: Jobs = {};
  let people = city.size;
  for (const k of SPECIALIST_IDS) {
    const n = Math.min(city.specialists[k] ?? 0, slots[k] ?? 0, people);
    if (n > 0) jobs[k] = n;
    people -= n;
  }
  return jobs;
}

/**
 * Who works where. The player's choice comes first, as far as there are jobs and people. Everyone else
 * works the land, and people with no land left fill the jobs that are still open.
 */
export function placeCitizens(city: City, land: number): { jobs: Jobs; farmers: number; idle: number } {
  const slots = slotsOf(city);
  const jobs = chosenJobs(city);
  let people = city.size - count(jobs);
  const farmers = Math.min(people, land);
  people -= farmers;
  for (const k of SPECIALIST_IDS) {
    const n = Math.min(people, (slots[k] ?? 0) - (jobs[k] ?? 0));
    if (n <= 0) continue;
    jobs[k] = (jobs[k] ?? 0) + n;
    people -= n;
  }
  return { jobs, farmers, idle: people };
}

/** Whether this many specialists of each kind fit in the city. */
export function jobsFit(city: City, jobs: Jobs): boolean {
  const slots = slotsOf(city);
  return SPECIALIST_IDS.every((k) => (jobs[k] ?? 0) <= (slots[k] ?? 0)) && count(jobs) <= city.size;
}

// ---- Trade ----

/** Technologies that let a country run more trade routes, and send them further. */
const ROUTE_TECHS: readonly TechId[] = ['currency', 'compass', 'economics', 'satellite-navigation'];
const RANGE_TECHS: readonly { tech: TechId; range: number }[] = [
  { tech: 'flight', range: 999 },
  { tech: 'navigation', range: 32 },
  { tech: 'compass', range: 24 },
  { tech: 'roads', range: 18 },
];
export const tradeRange = (techs: readonly TechId[]): number =>
  RANGE_TECHS.find((r) => techs.includes(r.tech))?.range ?? 12;

export const routeLimit = (
  techs: readonly TechId[],
  cities: readonly Pick<City, 'buildings' | 'wonders'>[],
  /** From the country's ability, government, policies, beliefs and allied towns. */
  extra: number,
): number =>
  extra +
  ROUTE_TECHS.filter((t) => techs.includes(t)).length +
  cities.reduce(
    (sum, c) =>
      sum +
      c.buildings.reduce((n, b) => n + (BUILDINGS[b].routes ?? 0), 0) +
      c.wonders.reduce((n, w) => n + (WONDERS[w].routes ?? 0), 0),
    0,
  );

const tenth = (n: number): number => Math.round(n * 10) / 10;

/**
 * What a route brings to the city it starts from. Foreign routes pay in gold and ideas, home ones in goods.
 * `merchants` is how well foreign traders like this country: see `merchantRate`. `abroad` is what the country
 * itself adds to its foreign routes, whatever others think of it.
 */
export function routeYields(
  foreign: boolean,
  endSize: number,
  era: number,
  merchants = 1,
  /** The road or railway that leads all the way there. */
  road: RoadGrade | 0 = 0,
  abroad: Partial<Yields> = {},
): Partial<Yields> {
  const scale =
    (1 + era * 0.15) * (foreign ? merchants : 1) * (1 + (road ? ROADS[roadOf(road)].trade : 0) / 100);
  return foreign
    ? addYields(addYields(noYields(), abroad), {
        gold: tenth((3 + endSize * 0.3) * scale),
        science: tenth((1 + endSize * 0.15) * scale),
      })
    : { food: tenth((1 + endSize * 0.12) * scale), production: tenth((1 + endSize * 0.12) * scale) };
}
/** Gold the other country earns from each route that ends in its city. */
export const HOST_GOLD = 2;

/** Every city this one could trade with, from what the player knows. */
export function tradePartners(
  view: Pick<View, 'cities' | 'players' | 'towns' | 'you' | 'grid' | 'seat' | 'tiles' | 'turn' | 'laws'>,
  from: ViewCity,
): { city: ViewCity; foreign: boolean; road: RoadGrade | 0; yields: Partial<Yields> }[] {
  if (from.small) return [];
  const range = tradeRange(view.you.techs);
  const allies = [
    ...view.towns.flatMap((t) => (t.ally === view.seat ? [t.id] : [])),
    ...view.players.flatMap((p) => (p.leads && p.friend === view.seat && !p.atWar ? [p.leads] : [])),
  ].map((id) => TOWNS[id].ally.effects);
  const run = { civ: view.players[view.seat]!.civ, society: view.you.society };
  const { abroad } = effectsOf(run, view.turn, allies);
  const merchants = merchantRate(view.players[view.seat]!.trust ?? START_TRUST) * lawTrade(view);
  return view.cities
    .filter(
      (c) =>
        c.id !== from.id &&
        (view.players[c.owner] || (isTown(c.owner) && view.towns.some((t) => t.owner === c.owner))) &&
        inRange(view.grid, from.at, c.at, range) &&
        !hostile(view, c.owner) &&
        tradeOpenIn(view, view.seat, c.owner),
    )
    .map((city) => {
      const foreign = city.owner !== view.seat;
      const road = linkBetween(roadsIn(view), from.at, city.at);
      const yields = routeYields(foreign, city.size, view.you.era, merchants, road, abroad);
      return { city, foreign, road, yields };
    });
}
export const inRange = (grid: Grid, a: number, b: number, range: number): boolean =>
  distance(grid, a, b) <= range;

// ---- Making things ----

/** Production a city puts into an item each turn, with what the country adds for that kind of thing. */
export const paceOf = (
  production: number,
  item: Item,
  making: Record<'unit' | 'building' | 'wonder', number>,
): number => {
  const kind = item.split(':')[0];
  // Whatever helps with buildings helps with districts too.
  const extra = making[(kind === 'district' ? 'building' : kind) as keyof typeof making] ?? 0;
  return Math.round(production * (100 + extra)) / 100;
};

/** What a city's country and its governor add to production of each kind of thing, in percent. */
export function makingIn(
  state: Parameters<typeof postIn>[0],
  city: City,
  country: Record<'unit' | 'building' | 'wonder', number>,
): Record<'unit' | 'building' | 'wonder', number> {
  const { making } = postIn(state, city);
  const sum = (k: keyof typeof country) => country[k] + (making?.[k] ?? 0);
  return { unit: sum('unit'), building: sum('building'), wonder: sum('wonder') };
}

// ---- Buying ----

/** Gold for each point of production still missing. */
export const BUY_RATE = 3;
/** Gold to finish an item this turn, or null if it cannot be bought. Wonders and space projects have to be built. */
export function buyPrice(item: string, cost: number, stock: number): number | null {
  if (item.startsWith('wonder:') || item.startsWith('project:') || stock >= cost) return null;
  return Math.ceil((cost - stock) * BUY_RATE);
}
