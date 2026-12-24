import {
  type Empire,
  empireOf,
  type Happiness,
  HOST_GOLD,
  happinessOf,
  type Jobs,
  MOODS,
  placeCitizens,
  routeYields,
} from '../cities.ts';
import { tell } from '../combat.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { SPECIALIST_IDS, specialistYields } from '../content/specialists.ts';
import { type TechId, techDef } from '../content/techs.ts';
import { addYields, noYields, terrainDef, YIELD_KEYS, type Yields } from '../content/terrain.ts';
import { UNIT_IDS, UNITS, type UnitDef } from '../content/units.ts';
import { WONDERS, type WonderId } from '../content/wonders.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Rng, randomId, shuffle } from '../rng.ts';
import {
  CITY_RADIUS,
  canMake,
  canStudy,
  cityMaxHp,
  cultureNeeded,
  eraOf,
  foodNeeded,
  isMilitary,
  itemCost,
  MAX_HP,
  parseItem,
  researchCost,
  studyOptions,
  tileYields,
  unitsAt,
} from '../rules.ts';
import type { City, GameState, Item, Player } from '../types.ts';
import { isSeat } from '../world/owners.ts';
import { hasFreshWater } from '../world/rivers.ts';
import { townGifts } from '../world/towns.ts';
import { resolveWonders } from './wonders.ts';

const FREE_UNITS = 4;
export const WEALTH_RATE = 0.25;

const round1 = (n: number): number => Math.round(n * 10) / 10;
const worth = (y: Yields): number =>
  y.food * 2.1 + y.production * 2 + y.gold + y.science * 1.6 + y.culture * 1.3;

export interface CityReport {
  yields: Yields;
  /** Food gained or lost each turn, after everyone has eaten. */
  surplus: number;
  jobs: Jobs;
  idle: number;
  happiness: Happiness;
}

/** What a city makes each turn. Citizens on the land always work the most useful tiles. */
export function cityReport(
  state: GameState,
  city: City,
  empire: Empire = empireOf(state, city.owner),
): CityReport {
  const techs = state.players[city.owner]!.techs;
  const centre = tileYields({ ...state.tiles[city.at]!, i: undefined, f: undefined }, techs);
  const total = addYields(noYields(), {
    food: Math.max(centre.food, 2) + (hasFreshWater(state, city.at) ? 1 : 0),
    production: Math.max(centre.production, 1),
    gold: centre.gold + 1,
    science: centre.science,
    culture: centre.culture + 1,
  });
  const land = disc(state.grid, city.at, CITY_RADIUS)
    .filter((i) => i !== city.at && state.tiles[i]!.c === city.id)
    .map((i) => tileYields(state.tiles[i]!, techs))
    // Nobody is sent to bare rock or ice that gives nothing.
    .filter((y) => worth(y) > 0)
    .sort((a, b) => worth(b) - worth(a));
  const { jobs, farmers, idle } = placeCitizens(city, land.length);
  for (const y of land.slice(0, farmers)) addYields(total, y);
  const era = eraOf(techs);
  for (const k of SPECIALIST_IDS)
    for (let n = jobs[k] ?? 0; n > 0; n--) addYields(total, specialistYields(k, era));
  total.science += city.size * 0.6;
  total.gold += city.size * 0.4;
  if (city.capital) addYields(total, { production: 2, gold: 2, science: 2 });
  const end = city.route ? state.cities[city.route] : undefined;
  if (end) addYields(total, routeYields(end.owner !== city.owner, end.size, era));
  total.gold += (empire.incoming.get(city.id) ?? 0) * HOST_GOLD;
  addYields(total, empire.everywhere);
  const percent = addYields(noYields(), empire.everywherePercent);
  for (const b of city.buildings) {
    addYields(total, BUILDINGS[b].yields);
    addYields(percent, BUILDINGS[b].percent);
  }
  for (const w of city.wonders) {
    addYields(total, WONDERS[w].yields);
    addYields(percent, WONDERS[w].percent);
  }
  const happiness = happinessOf(city, empire);
  const mood = MOODS[happiness.mood];
  for (const k of YIELD_KEYS) {
    if (k !== 'food') percent[k] += mood.work;
    total[k] = round1(total[k] * Math.max(0, 1 + percent[k] / 100));
  }
  // Help from friendly towns arrives whole: moods and buildings do not change it.
  if (city.id === homeOf(state, city.owner)) addYields(total, townGifts(state, city.owner));
  for (const k of YIELD_KEYS) total[k] = round1(total[k]);
  const spare = total.food - city.size * 2;
  const surplus = round1(spare > 0 ? spare * mood.growth * (1 + empire.growth / 100) : spare);
  return { yields: total, surplus, jobs, idle, happiness };
}

/** Where help from friendly towns arrives: the capital, or the first city left if the capital has fallen. */
function homeOf(state: GameState, seat: number): string | undefined {
  const mine = Object.values(state.cities).filter((c) => c.owner === seat);
  return (mine.find((c) => c.capital) ?? mine[0])?.id;
}

export function upkeep(state: GameState, seat: number): number {
  const army = Object.values(state.units).filter((u) => u.owner === seat && isMilitary(u));
  let cost = Math.max(0, army.length - FREE_UNITS) * (1 + eraOf(state.players[seat]!.techs) * 0.5);
  for (const c of Object.values(state.cities))
    if (c.owner === seat) for (const b of c.buildings) cost += BUILDINGS[b].upkeep;
  return cost;
}

export function resolveEconomy(state: GameState, rng: Rng): void {
  const empires = state.players.map((p) => empireOf(state, p.seat));
  // Independent towns look after themselves: see world/towns.ts.
  const countries = Object.values(state.cities).filter((c) => isSeat(c.owner));
  const all = countries.map((city) => {
    const { yields: y, surplus } = cityReport(state, city, empires[city.owner]);
    return { city, y, surplus };
  });
  const wonders: { city: City; wonder: WonderId }[] = [];
  const totals = state.players.map(() => ({ gold: 0, science: 0 }));
  for (const { city, y, surplus } of all) {
    const t = totals[city.owner]!;
    t.gold += y.gold;
    t.science += y.science;
    grow(state, city, surplus);
    t.gold += build(state, city, y.production, rng, wonders);
    city.culture = round1(city.culture + y.culture);
  }
  resolveWonders(state, wonders, rng);
  for (const { city } of shuffle(rng, all)) expand(state, city);
  for (const p of state.players) {
    if (!p.alive) continue;
    p.gold = round1(p.gold + totals[p.seat]!.gold - upkeep(state, p.seat));
    if (p.gold < 0) goBroke(state, p);
    study(state, p, totals[p.seat]!.science);
  }
}

function grow(state: GameState, city: City, surplus: number): void {
  city.food = round1(city.food + surplus);
  const need = foodNeeded(city.size, state.speed);
  if (city.food >= need) {
    city.food = round1(city.food - need);
    city.size += 1;
  } else if (city.food < 0) {
    city.food = 0;
    if (city.size > 1) city.size -= 1;
  }
}

/** Adds production to the current item. Returns gold instead when the city has nothing to make. */
function build(
  state: GameState,
  city: City,
  production: number,
  rng: Rng,
  wonders: { city: City; wonder: WonderId }[],
): number {
  const { paid, making } = city;
  delete city.paid;
  // A city that shrank this turn may be too small for the Settler it paid for. Then the gold comes back.
  if (paid && making && !canMake(state, city, making)) {
    city.making = null;
    return paid + production * WEALTH_RATE;
  }
  if (paid && making) city.stock[making] = itemCost(making, state.speed);
  modernize(state, city);
  const item = city.making;
  if (!item || !canMake(state, city, item)) {
    city.making = null;
    return production * WEALTH_RATE;
  }
  const cost = itemCost(item, state.speed);
  const done = (city.stock[item] ?? 0) + production;
  city.stock[item] = round1(done);
  if (done < cost) return 0;
  const { unit, building, wonder } = parseItem(item);
  if (wonder) {
    // Others may finish the same wonder this turn, so it is handed out once every city has built.
    wonders.push({ city, wonder });
    return 0;
  }
  if (unit) {
    const def = UNITS[unit];
    const spots = [city.at, ...neighbours(state.grid, city.at)];
    const at = spots.find((i) => {
      const terrain = terrainDef(state.tiles[i]!.t);
      if (terrain.impassable || (i !== city.at && !!terrain.water !== (def.domain === 'sea'))) return false;
      return unitsAt(state, i).every((o) => o.owner === city.owner && UNITS[o.type].kind !== def.kind);
    });
    // No room to deploy: the unit stays ready and appears as soon as a space opens.
    if (at === undefined) return 0;
    const id = randomId(rng);
    state.units[id] = { id, type: unit, owner: city.owner, at, hp: MAX_HP, order: null };
    if (def.population) city.size = Math.max(1, city.size - def.population);
  } else city.buildings.push(building!);
  delete city.stock[item];
  city.making = null;
  tell(state, city.owner, { type: 'built', city: city.name, item, at: city.at } as never);
  return Math.min(done - cost, production) * WEALTH_RATE;
}

function expand(state: GameState, city: City): void {
  const need = cultureNeeded(city.claimed, state.speed);
  if (city.culture < need) return;
  const techs = state.players[city.owner]!.techs;
  const options = disc(state.grid, city.at, CITY_RADIUS).filter(
    (i) =>
      state.tiles[i]!.o === undefined && neighbours(state.grid, i).some((n) => state.tiles[n]!.c === city.id),
  );
  if (!options.length) return;
  const value = (i: number) =>
    worth(tileYields(state.tiles[i]!, techs)) +
    (state.tiles[i]!.r ? 2 : 0) -
    distance(state.grid, city.at, i) * 1.5;
  const pick = options.reduce((a, b) => (value(b) > value(a) ? b : a));
  city.culture = round1(city.culture - need);
  city.claimed += 1;
  state.tiles[pick]!.o = city.owner;
  state.tiles[pick]!.c = city.id;
}

function goBroke(state: GameState, p: Player): void {
  p.gold = 0;
  const army = Object.values(state.units).filter((u) => u.owner === p.seat && isMilitary(u));
  if (army.length <= FREE_UNITS) return;
  const weakest = army.reduce((a, b) => (UNITS[b.type].cost < UNITS[a.type].cost ? b : a));
  delete state.units[weakest.id];
  tell(state, p.seat, { type: 'broke', unit: weakest.type } as never);
}

/** The player chooses what comes next. Only science that would otherwise pile up is spent for them. */
function study(state: GameState, p: Player, science: number): void {
  const left = (t: TechId) => researchCost(t, state.speed) - (p.progress[t] ?? 0);
  const quickest = (): TechId | null =>
    studyOptions(p).reduce<TechId | null>((a, b) => (a && left(a) <= left(b) ? a : b), null);
  // Nobody loses science by forgetting to choose: the option closest to done is studied until they do.
  if (!p.research || !canStudy(p, p.research)) p.research = quickest();
  const tech = p.research;
  if (!tech) return;
  const pool = p.spareScience + science;
  if (pool < left(tech)) {
    p.progress[tech] = round1((p.progress[tech] ?? 0) + pool);
    p.spareScience = 0;
    return;
  }
  p.spareScience = pool;
  p.research = null;
  // One discovery a turn would keep the fastest speed from ever reaching the last era, so a country also
  // learns whatever else its spare science can finish. Work past the full cost goes back to the spare.
  for (let t: TechId | null = tech; t && left(t) <= p.spareScience; t = quickest()) {
    p.spareScience = round1(p.spareScience - left(t));
    learn(state, p, t);
  }
}

function learn(state: GameState, p: Player, tech: TechId): void {
  const before = eraOf(p.techs);
  p.techs.push(tech);
  delete p.progress[tech];
  tell(state, p.seat, { type: 'learned', tech } as never);
  if (techDef(tech).era > before) tell(state, p.seat, { type: 'era', era: techDef(tech).era } as never);
}

/** Moves work on outdated units to the unit that replaced them, so nothing a city made is wasted. */
function modernize(state: GameState, city: City): void {
  const { techs } = state.players[city.owner]!;
  for (const item of Object.keys(city.stock) as Item[]) {
    const { unit } = parseItem(item);
    if (!unit) continue;
    const old = UNITS[unit];
    if (!old.obsolete || !techs.includes(old.obsolete)) continue;
    const power = (u: UnitDef) => Math.max(u.strength, u.ranged?.strength ?? 0);
    const next = UNIT_IDS.filter((id) => {
      const u = UNITS[id];
      const alike = u.kind === old.kind && u.domain === old.domain && !u.ranged === !old.ranged;
      return alike && canMake(state, city, `unit:${id}`);
    }).sort((a, b) => power(UNITS[b]) - power(UNITS[a]))[0];
    const saved = city.stock[item]!;
    delete city.stock[item];
    const to: Item | null = next ? `unit:${next}` : null;
    if (to) city.stock[to] = round1((city.stock[to] ?? 0) + saved);
    else state.players[city.owner]!.gold = round1(state.players[city.owner]!.gold + saved);
    if (city.making === item) city.making = to;
    tell(state, city.owner, { type: 'switched', city: city.name, from: item, to, at: city.at } as never);
  }
}

export function resolveHealing(state: GameState, fought: Set<string>, moved: Set<string>): void {
  for (const u of Object.values(state.units)) {
    if (fought.has(u.id) || moved.has(u.id) || u.hp >= MAX_HP) continue;
    const owner = state.tiles[u.at]!.o;
    const rate = Object.values(state.cities).some((c) => c.at === u.at) ? 20 : owner === u.owner ? 15 : 8;
    u.hp = Math.min(MAX_HP, u.hp + rate);
  }
  for (const c of Object.values(state.cities)) c.hp = Math.min(cityMaxHp(state, c), c.hp + 8);
}
