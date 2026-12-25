import {
  type Empire,
  empireOf,
  type Happiness,
  HOST_GOLD,
  happinessOf,
  type Jobs,
  MOODS,
  makingIn,
  paceOf,
  placeCitizens,
  routeYields,
} from '../cities.ts';
import { runsAt } from '../climate.ts';
import { bury, tell } from '../combat.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { ILL_WORK, SHUT_WORK } from '../content/crises.ts';
import { DISTRICTS, noGains } from '../content/districts.ts';
import { LAW_NUMBERS } from '../content/laws.ts';
import { PERSON_KIND_IDS, PERSON_KINDS } from '../content/people.ts';
import { roleDef, TOWN_RATE } from '../content/roles.ts';
import { SPECIALIST_IDS, specialistYields } from '../content/specialists.ts';
import { type TechId, techDef } from '../content/techs.ts';
import { addYields, noYields, terrainDef, YIELD_KEYS, type Yields } from '../content/terrain.ts';
import { UNITS, type UnitTypeId } from '../content/units.ts';
import type { ProjectId } from '../content/victories.ts';
import { WONDERS, type WonderId } from '../content/wonders.ts';
import { isIll } from '../crises.ts';
import { cityGains, districtsOf, plotOf, raiseDistrict } from '../districts.ts';
import { lureOf, tiesIfFree } from '../drift.ts';
import { givenShare } from '../fairs.ts';
import { useHeadStarts } from '../feats.ts';
import { isGeneral } from '../generals.ts';
import { postIn } from '../governors.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { lawDues, lawOn, lawScience } from '../laws.ts';
import { parkGains, parkOf } from '../parks.ts';
import { followList, setAside } from '../queue.ts';
import { type Rng, shuffle } from '../rng.ts';
import { fedByForts, type Goods, marketOf, roleGains, roleNow } from '../roles.ts';
import {
  CITY_RADIUS,
  canMake,
  canStudy,
  cultureNeeded,
  eraOf,
  firstStep,
  foodNeeded,
  isMilitary,
  itemCost,
  makeUnit,
  parseItem,
  replacementFor,
  researchCost,
  slotOf,
  studyOptions,
  tileYields,
  unitsAt,
} from '../rules.ts';
import { HOST_CULTURE, SHARED_GIFT, sharedIn } from '../sharing.ts';
import {
  displayYields,
  effectsOf,
  faithOf,
  JOB_POINTS,
  residentYields,
  SCHOOL_POINTS,
  treasuresIn,
} from '../society.ts';
import type { City, GameState, Item, Player, Unit } from '../types.ts';
import { allyEffects, isSeat } from '../world/owners.ts';
import { hasFreshWater } from '../world/rivers.ts';
import { townGifts } from '../world/towns.ts';
import { hasAirRoom } from './air.ts';
import { nameGeneral } from './generals.ts';
import { heldByEnemy } from './siege.ts';
import { type Harvest, noHarvest } from './society.ts';
import { resolveProjects } from './victory.ts';
import { resolveWonders } from './wonders.ts';

const FREE_UNITS = 4;
export const WEALTH_RATE = 0.25;

const round1 = (n: number): number => Math.round(n * 10) / 10;
/** What a building gives while it runs on less power than it needs. */
const part = (y: Partial<Yields> | undefined, share: number): Partial<Yields> =>
  Object.fromEntries(Object.entries(y ?? {}).map(([k, n]) => [k, round1(n * share)]));
const worth = (y: Yields): number =>
  y.food * 2.1 + y.production * 2 + y.gold + y.science * 1.6 + y.culture * 1.3;

export interface CityReport {
  yields: Yields;
  /** What its yields are raised by, in percent. All of it is added together first. */
  percent: Yields;
  /** Food gained or lost each turn, after everyone has eaten. */
  surplus: number;
  /** Production that goes to a World's Fair or Olympic Games. It is already taken off `yields`. */
  given: number;
  jobs: Jobs;
  idle: number;
  happiness: Happiness;
  faith: number;
  /** What a small town sends to its nearest city. No longer part of its own yields. */
  sends: Goods | null;
  /** What small towns send here. */
  received: Goods;
}

/** What a city makes each turn. Citizens on the land always work the most useful tiles. */
export function cityReport(
  state: GameState,
  city: City,
  empire: Empire = empireOf(state, city.owner),
): CityReport {
  const techs = state.players[city.owner]!.techs;
  const home = homeOf(state, city.owner);
  const centre = tileYields({ ...state.tiles[city.at]!, i: undefined, f: undefined }, techs);
  const total = addYields(noYields(), {
    food: Math.max(centre.food, 2) + (hasFreshWater(state, city.at) ? 1 : 0),
    production: Math.max(centre.production, 1),
    gold: centre.gold + 1,
    science: centre.science,
    culture: centre.culture + 1,
  });
  const held = heldByEnemy(state, city.owner);
  const land = disc(state.grid, city.at, CITY_RADIUS)
    .filter((i) => i !== city.at && state.tiles[i]!.c === city.id && !held.has(i))
    .map((i) => tileYields(state.tiles[i]!, techs, empire.society.land))
    // Nobody is sent to bare rock or ice that gives nothing.
    .filter((y) => worth(y) > 0)
    .sort((a, b) => worth(b) - worth(a));
  const { jobs, farmers, idle } = placeCitizens(city, land.length);
  for (const y of land.slice(0, farmers)) addYields(total, y);
  const era = eraOf(techs);
  for (const k of SPECIALIST_IDS)
    for (let n = jobs[k] ?? 0; n > 0; n--) {
      addYields(total, specialistYields(k, era));
      addYields(total, empire.society.jobs[k]);
    }
  total.science += city.size * 0.6;
  total.gold += city.size * 0.4;
  if (city.capital) addYields(total, { production: 2, gold: 2, science: 2 });
  const end = city.route ? state.cities[city.route] : undefined;
  // Nothing comes or goes through closed gates.
  if (end && !city.closed && !end.closed) {
    const { merchants, roads, society } = empire;
    const foreign = end.owner !== city.owner;
    addYields(total, routeYields(foreign, end.size, era, merchants, roads.get(city.id), society.abroad));
  }
  total.gold += (empire.incoming.get(city.id) ?? 0) * HOST_GOLD;
  // Citizens need not be sent to a district: whoever lives there works there.
  const districts = cityGains(state, city, techs, held);
  addYields(total, districts);
  const role = roleNow(city, state.turn);
  const job = role ? roleGains(state, city, role, techs, held) : noGains();
  addYields(total, job);
  const park = parkGains(state, parkOf(state, city), techs, held);
  addYields(total, park);
  const post = postIn(state, city);
  addYields(total, post.gains);
  addYields(total, empire.everywhere);
  addYields(total, empire.companies.get(city.id));
  total.culture += HOST_CULTURE * sharedIn(city).length;
  const percent = addYields(addYields(noYields(), empire.everywherePercent), post.percent);
  for (const b of city.buildings) {
    const { yields, percent: more } = BUILDINGS[b];
    const runs = runsAt(b, empire.grid.share);
    addYields(total, runs < 1 ? part(yields, runs) : yields);
    addYields(percent, runs < 1 ? part(more, runs) : more);
  }
  if (lawOn(state, 'heritage'))
    addYields(total, {
      culture: city.wonders.length * LAW_NUMBERS.wonderCulture,
      gold: city.wonders.length * LAW_NUMBERS.wonderGold,
    });
  for (const w of city.wonders) {
    addYields(total, WONDERS[w].yields);
    addYields(percent, WONDERS[w].percent);
  }
  const people = residentYields(city.people);
  addYields(total, people.yields);
  addYields(percent, people.percent);
  addYields(total, displayYields(treasuresIn(state, city.id), empire.society.treasures));
  if (city.id === home) addYields(total, empire.society.capital);
  const joys = districts.happiness + job.happiness + park.happiness;
  const happiness = happinessOf(city, empire, joys, post.gains?.happiness, lureOf(tiesIfFree(state, city)));
  const mood = MOODS[happiness.mood];
  const sick = isIll(city);
  const work = mood.work - (sick ? ILL_WORK : 0) - (city.closed ? SHUT_WORK : 0);
  for (const k of YIELD_KEYS) {
    if (k !== 'food') percent[k] += work;
    total[k] = round1(total[k] * Math.max(0, 1 + percent[k] / 100));
  }
  // Help from friendly towns, and from cities that share the country's beliefs, arrives whole: moods and buildings do not change it.
  if (city.id === home) {
    addYields(total, townGifts(state, city.owner));
    for (const k of ['gold', 'culture'] as const) total[k] += SHARED_GIFT[k] * empire.shared;
    if (isSeat(city.owner)) total.science += lawScience(state);
  }
  // So do the goods of small towns.
  const received: Goods = { food: 0, production: 0 };
  if (!city.small)
    for (const town of sendersTo(state, city)) {
      const { sends } = cityReport(state, town, empire);
      received.food = round1(received.food + (sends?.food ?? 0));
      received.production = round1(received.production + (sends?.production ?? 0));
    }
  addYields(total, received);
  for (const k of YIELD_KEYS) total[k] = round1(total[k]);
  const share = role && marketFor(state, city) ? roleDef(role).sends : undefined;
  const sends = share
    ? {
        food: round1((Math.max(0, total.food - city.size * 2) * (share.food ?? 0)) / 100),
        production: round1((total.production * (share.production ?? 0)) / 100),
      }
    : null;
  if (sends) for (const k of ['food', 'production'] as const) total[k] = round1(total[k] - sends[k]);
  const given = round1((total.production * givenShare(state, city.owner)) / 100);
  total.production = round1(total.production - given);
  const spare = total.food - city.size * 2;
  const surplus = round1(
    spare > 0 && sick
      ? 0
      : spare > 0
        ? spare * mood.growth * (1 + (empire.growth + (post.growth ?? 0)) / 100)
        : spare,
  );
  return {
    yields: total,
    percent,
    surplus,
    given,
    jobs,
    idle,
    happiness,
    faith: round1(faithOf(city) + districts.faith + job.faith + (post.gains?.faith ?? 0)),
    sends,
    received,
  };
}

const fullCities = (state: GameState, seat: number): City[] =>
  Object.values(state.cities).filter((c) => c.owner === seat && !c.small);
/** The city a small town sends its goods to. */
export const marketFor = (state: GameState, town: City): City | undefined =>
  marketOf(state.grid, town.at, fullCities(state, town.owner));
/** The small towns that send something to this city. */
function sendersTo(state: GameState, city: City): City[] {
  const towns = Object.values(state.cities).filter((c) => {
    const role = c.owner === city.owner ? roleNow(c, state.turn) : null;
    return !!role && !!roleDef(role).sends;
  });
  if (!towns.length) return [];
  const cities = fullCities(state, city.owner);
  return towns.filter((t) => marketOf(state.grid, t.at, cities)?.id === city.id);
}

/** Gold from production that nobody uses. A small town never makes anything, so it gets a better price. */
export const sold = (city: Pick<City, 'making' | 'small'>, production: number): number =>
  city.making ? 0 : production * (city.small ? TOWN_RATE : WEALTH_RATE);

/** Where help from friendly towns arrives: the capital, or the first city left if the capital has fallen. */
function homeOf(state: GameState, seat: number): string | undefined {
  const mine = Object.values(state.cities).filter((c) => c.owner === seat);
  return (mine.find((c) => c.capital) ?? mine.find((c) => !c.small) ?? mine[0])?.id;
}

/** The soldiers a country pays for. Those for rent were paid in advance. */
const paidArmy = (state: GameState, seat: number): Unit[] =>
  Object.values(state.units).filter(
    (u) => u.owner === seat && isMilitary(u) && u.until === undefined && !UNITS[u.type].unpaid,
  );

/** How many soldiers a country feeds without paying for them. */
const freeUnits = (state: GameState, seat: number): number =>
  FREE_UNITS +
  effectsOf(state.players[seat]!, state.turn, allyEffects(state, seat)).freeUnits +
  fedByForts(state, { seat });

export function upkeep(state: GameState, seat: number): number {
  const army = paidArmy(state, seat);
  const free = freeUnits(state, seat);
  let cost = Math.max(0, army.length - free) * (1 + eraOf(state.players[seat]!.techs) * 0.5);
  if (lawOn(state, 'arms-limits')) cost *= 1 + LAW_NUMBERS.arms / 100;
  cost += lawDues(state, seat);
  for (const c of Object.values(state.cities))
    if (c.owner === seat) for (const b of c.buildings) cost += BUILDINGS[b].upkeep;
  for (const t of state.tiles) if (t.o === seat && t.q) cost += DISTRICTS[t.q].upkeep;
  return cost;
}

/** Points towards great people that a city makes each turn. */
export function pointsFrom(city: City, jobs: Jobs, people: number): Harvest['points'] {
  const { points } = noHarvest();
  for (const k of PERSON_KIND_IDS) {
    const { job } = PERSON_KINDS[k];
    const base = job
      ? (jobs[job] ?? 0) * JOB_POINTS
      : city.buildings.filter((b) => BUILDINGS[b].xp).length * SCHOOL_POINTS;
    points[k] = Math.round(base * (100 + people)) / 100;
  }
  return points;
}

/** Works out what every city made. Returns the part that shapes how each country is run. */
export function resolveEconomy(state: GameState, rng: Rng, waiting: ReadonlySet<number>): Harvest[] {
  const empires = state.players.map((p) => empireOf(state, p.seat));
  // Independent towns look after themselves: see world/towns.ts.
  const countries = Object.values(state.cities).filter((c) => isSeat(c.owner));
  const all = countries.map((city) => {
    const { yields: y, surplus, given, jobs, faith } = cityReport(state, city, empires[city.owner]);
    return { city, y, surplus, given, jobs, faith };
  });
  const wonders: { city: City; wonder: WonderId }[] = [];
  const projects: { city: City; project: ProjectId }[] = [];
  const totals = state.players.map(() => ({ gold: 0, science: 0 }));
  const harvest = state.players.map(noHarvest);
  for (const { city, y, surplus, given, jobs, faith } of all) {
    const t = totals[city.owner]!;
    const h = harvest[city.owner]!;
    const { society } = empires[city.owner]!;
    h.culture += y.culture;
    h.faith += faith;
    h.given += given;
    const points = pointsFrom(city, jobs, society.people);
    for (const k of PERSON_KIND_IDS) h.points[k] += points[k];
    t.gold += y.gold;
    t.science += y.science;
    grow(state, city, surplus);
    t.gold += build(state, city, y.production, society, rng, { wonders, projects });
    city.culture = round1(city.culture + y.culture);
  }
  resolveWonders(state, wonders, rng);
  resolveProjects(state, projects, rng);
  for (const { city } of shuffle(rng, all)) expand(state, city, empires[city.owner]!.society);
  for (const p of state.players) {
    if (!p.alive) continue;
    p.gold = round1(p.gold + totals[p.seat]!.gold - upkeep(state, p.seat));
    if (!waiting.has(p.seat)) goBroke(state, p);
    study(state, p, totals[p.seat]!.science);
  }
  // Last of all, so that lists can use what was finished and learned this turn.
  for (const { city } of all) followList(state, city);
  return harvest;
}

function grow(state: GameState, city: City, surplus: number): void {
  city.food = round1(city.food + surplus);
  const need = foodNeeded(city.size, state.speed);
  if (city.food >= need) {
    city.food = round1(city.food - need);
    city.size += 1;
  } else if (city.food < 0) {
    city.food = 0;
    if (city.size > 1 && !lawOn(state, 'relief')) city.size -= 1;
  }
}

/** Adds production to the current item. Returns gold instead when the city has nothing to make. */
function build(
  state: GameState,
  city: City,
  production: number,
  society: Empire['society'],
  rng: Rng,
  finished: { wonders: { city: City; wonder: WonderId }[]; projects: { city: City; project: ProjectId }[] },
): number {
  const { paid, making } = city;
  delete city.paid;
  // A city that shrank this turn may be too small for the Settler it paid for. Then the gold comes back.
  if (paid && making && !canMake(state, city, making)) {
    setAside(city);
    return paid + production * WEALTH_RATE;
  }
  if (paid && making) city.stock[making] = itemCost(making, state.speed);
  modernize(state, city);
  const item = city.making;
  if (!item || !canMake(state, city, item)) {
    const unit = item && parseItem(item).unit;
    if (unit && UNITS[unit].resource)
      tell(state, city.owner, { type: 'no-supply', city: city.name, item, at: city.at } as never);
    setAside(city);
    return sold(city, production);
  }
  const cost = itemCost(item, state.speed);
  const done = (city.stock[item] ?? 0) + paceOf(production, item, makingIn(state, city, society.making));
  city.stock[item] = round1(done);
  if (done < cost) return 0;
  const { unit, building, district, wonder, project } = parseItem(item);
  if (project) {
    finished.projects.push({ city, project });
    return 0;
  }
  if (wonder) {
    // Others may finish the same wonder this turn, so it is handed out once every city has built.
    finished.wonders.push({ city, wonder });
    return 0;
  }
  /** Where to look for it on the map. */
  let spot = city.at;
  if (unit) {
    const def = UNITS[unit];
    const slot = slotOf({ type: unit });
    const beside = neighbours(state.grid, city.at);
    const spots = slot === 'air' ? [] : [city.at, ...beside];
    if (slot === 'sea') {
      // A ship cannot leave a city away from the shore, except through its port.
      if (!beside.some((i) => terrainDef(state.tiles[i]!.t).water)) spots.length = 0;
      for (const d of districtsOf(state, city)) if (d.id === 'port' && d.runs) spots.push(d.at);
    }
    if (slot === 'air' && hasAirRoom(state, city.owner, city.at, unit)) spots.push(city.at);
    const at = spots.find((i) => {
      const terrain = terrainDef(state.tiles[i]!.t);
      if (terrain.impassable || (i !== city.at && !!terrain.water !== (def.domain === 'sea'))) return false;
      return unitsAt(state, i).every((o) => o.owner === city.owner && (slot === 'air' || slotOf(o) !== slot));
    });
    // No room to deploy: the unit stays ready and appears as soon as a space opens.
    if (at === undefined) return 0;
    const made = makeUnit(rng, unit, city.owner, at, trainingOf(state, city, unit, society.training));
    if (isGeneral(made)) made.who = nameGeneral(state, city.owner, rng);
    state.units[made.id] = made;
    if (def.population) city.size = Math.max(1, city.size - def.population);
  } else if (district) {
    spot = plotOf(state, city, district, state.players[city.owner]!.techs)!;
    raiseDistrict(state, city, district, spot);
  } else city.buildings.push(building!);
  delete city.stock[item];
  city.making = null;
  tell(state, city.owner, { type: 'built', city: city.name, item, at: spot } as never);
  return Math.min(done - cost, production) * WEALTH_RATE;
}

/** What a new unit has learned before its first fight. */
const trainingOf = (state: GameState, city: City, unit: UnitTypeId, extra: number): number =>
  UNITS[unit].kind === 'military' && !UNITS[unit].nuke
    ? city.buildings.reduce(
        (sum, b) => sum + (BUILDINGS[b].xp ?? 0),
        extra +
          (postIn(state, city).gains?.xp ?? 0) +
          cityGains(state, city, state.players[city.owner]!.techs, heldByEnemy(state, city.owner)).xp,
      )
    : 0;

function expand(state: GameState, city: City, { borders, land }: Empire['society']): void {
  const need = cultureNeeded(city.claimed, state.speed, borders);
  if (city.culture < need) return;
  const techs = state.players[city.owner]!.techs;
  const options = disc(state.grid, city.at, CITY_RADIUS).filter(
    (i) =>
      state.tiles[i]!.o === undefined && neighbours(state.grid, i).some((n) => state.tiles[n]!.c === city.id),
  );
  if (!options.length) return;
  const value = (i: number) =>
    worth(tileYields(state.tiles[i]!, techs, land)) +
    (state.tiles[i]!.r ? 2 : 0) -
    distance(state.grid, city.at, i) * 1.5;
  const pick = options.reduce((a, b) => (value(b) > value(a) ? b : a));
  city.culture = round1(city.culture - need);
  city.claimed += 1;
  state.tiles[pick]!.o = city.owner;
  state.tiles[pick]!.c = city.id;
}

/** A country that cannot pay its upkeep loses a unit. */
export function goBroke(state: GameState, p: Player): void {
  if (p.gold >= 0) return;
  p.gold = 0;
  const army = paidArmy(state, p.seat);
  if (army.length <= freeUnits(state, p.seat)) return;
  const weakest = army.reduce((a, b) => (UNITS[b.type].cost < UNITS[a.type].cost ? b : a));
  bury(state, weakest);
  tell(state, p.seat, { type: 'broke', unit: weakest.type } as never);
}

/** The player chooses what comes next, or a goal to work towards. Only science that would otherwise pile up is spent for them. */
function study(state: GameState, p: Player, science: number): void {
  const left = (t: TechId) => researchCost(t, state.speed) - (p.progress[t] ?? 0);
  const quickest = (): TechId | null =>
    studyOptions(p, state.tree).reduce<TechId | null>((a, b) => (a && left(a) <= left(b) ? a : b), null);
  // Nobody loses science by forgetting to choose: the option closest to done is studied until they do.
  const next = (): TechId | null =>
    p.goal ? (firstStep(p.goal, p.techs, state.speed, state.tree) ?? null) : quickest();
  if (!p.research || !canStudy(p, p.research, state.tree)) p.research = next();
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
  for (let t: TechId | null = tech; t && left(t) <= p.spareScience; t = next()) {
    p.spareScience = round1(p.spareScience - left(t));
    learn(state, p, t);
  }
  // A country with a goal goes straight on. One without is asked what to study.
  if (p.goal) p.research = next();
}

function learn(state: GameState, p: Player, tech: TechId): void {
  const before = eraOf(p.techs);
  p.techs.push(tech);
  delete p.progress[tech];
  if (p.goal === tech) p.goal = null;
  useHeadStarts(p, state.speed, state.tree);
  tell(state, p.seat, { type: 'learned', tech } as never);
  if (techDef(tech).era > before) tell(state, p.seat, { type: 'era', era: techDef(tech).era } as never);
}

/** Moves work on outdated units to the unit that replaced them, so nothing a city made is wasted. */
function modernize(state: GameState, city: City): void {
  for (const item of Object.keys(city.stock) as Item[]) {
    const { unit } = parseItem(item);
    if (!unit) continue;
    const next = replacementFor(state, city, unit);
    const { obsolete } = UNITS[unit];
    if (!next && !(obsolete && state.players[city.owner]!.techs.includes(obsolete))) continue;
    const saved = city.stock[item]!;
    delete city.stock[item];
    const to: Item | null = next ? `unit:${next}` : null;
    if (to) city.stock[to] = round1((city.stock[to] ?? 0) + saved);
    else state.players[city.owner]!.gold = round1(state.players[city.owner]!.gold + saved);
    if (city.making === item) city.making = to;
    tell(state, city.owner, { type: 'switched', city: city.name, from: item, to, at: city.at } as never);
  }
}
