import { tell } from '../combat.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { TECHS, techDef } from '../content/techs.ts';
import { addYields, noYields, terrainDef, YIELD_KEYS, type Yields } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Rng, randomId, shuffle } from '../rng.ts';
import {
  CITY_RADIUS,
  canMake,
  canResearch,
  cityMaxHp,
  eraOf,
  foodNeeded,
  isMilitary,
  itemCost,
  MAX_HP,
  parseItem,
  researchable,
  researchCost,
  scaled,
  tileYields,
  unitsAt,
} from '../rules.ts';
import type { City, GameState, Player } from '../types.ts';

const FREE_UNITS = 4;
export const WEALTH_RATE = 0.25;

const worth = (y: Yields): number =>
  y.food * 2.1 + y.production * 2 + y.gold + y.science * 1.6 + y.culture * 1.3;

/** What a city makes each turn. Citizens always work the most useful tiles. */
export function cityYields(state: GameState, city: City): Yields {
  const techs = state.players[city.owner]!.techs;
  const centre = tileYields({ ...state.tiles[city.at]!, i: undefined, f: undefined }, techs);
  const total = addYields(noYields(), {
    food: Math.max(centre.food, 2),
    production: Math.max(centre.production, 1),
    gold: centre.gold + 1,
    science: centre.science,
    culture: centre.culture + 1,
  });
  const work = disc(state.grid, city.at, CITY_RADIUS)
    .filter((i) => i !== city.at && state.tiles[i]!.c === city.id)
    .map((i) => tileYields(state.tiles[i]!, techs))
    .sort((a, b) => worth(b) - worth(a))
    .slice(0, city.size);
  for (const y of work) addYields(total, y);
  total.science += city.size * 0.6;
  total.gold += city.size * 0.4;
  if (city.capital) addYields(total, { production: 2, gold: 2, science: 2 });
  const percent = noYields();
  for (const b of city.buildings) {
    addYields(total, BUILDINGS[b].yields);
    addYields(percent, BUILDINGS[b].percent);
  }
  for (const k of YIELD_KEYS) total[k] = Math.round(total[k] * (1 + percent[k] / 100) * 10) / 10;
  return total;
}

export function upkeep(state: GameState, seat: number): number {
  const army = Object.values(state.units).filter((u) => u.owner === seat && isMilitary(u));
  let cost = Math.max(0, army.length - FREE_UNITS) * (1 + eraOf(state.players[seat]!.techs) * 0.5);
  for (const c of Object.values(state.cities))
    if (c.owner === seat) for (const b of c.buildings) cost += BUILDINGS[b].upkeep;
  return cost;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function resolveEconomy(state: GameState, rng: Rng): void {
  const all = Object.values(state.cities).map((city) => ({ city, y: cityYields(state, city) }));
  const totals = state.players.map(() => ({ gold: 0, science: 0 }));
  for (const { city, y } of all) {
    const t = totals[city.owner]!;
    t.gold += y.gold;
    t.science += y.science;
    grow(state, city, y.food - city.size * 2);
    t.gold += build(state, city, y.production, rng);
    city.culture = round1(city.culture + y.culture);
  }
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
function build(state: GameState, city: City, production: number, rng: Rng): number {
  const item = city.making;
  if (!item || !canMake(state, city, item)) {
    city.making = null;
    return production * WEALTH_RATE;
  }
  const cost = itemCost(item, state.speed);
  const done = (city.stock[item] ?? 0) + production;
  city.stock[item] = round1(done);
  if (done < cost) return 0;
  const { unit, building } = parseItem(item);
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
  const need = scaled(12 + 9 * city.claimed ** 1.25, state.speed);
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

function study(state: GameState, p: Player, science: number): void {
  let left = science;
  while (left > 0) {
    if (!p.research || !canResearch(p.techs, p.research)) {
      // Nobody loses science by forgetting to choose: the cheapest option is studied until they do.
      const options = researchable(p.techs);
      if (!options.length) return;
      p.research = options.reduce((a, b) =>
        researchCost(b, state.speed) < researchCost(a, state.speed) ? b : a,
      );
    }
    const tech = p.research;
    const cost = researchCost(tech, state.speed);
    const total = (p.progress[tech] ?? 0) + left;
    if (total < cost) {
      p.progress[tech] = round1(total);
      return;
    }
    left = total - cost;
    const before = eraOf(p.techs);
    p.techs.push(tech);
    delete p.progress[tech];
    p.research = null;
    tell(state, p.seat, { type: 'learned', tech } as never);
    if (techDef(tech).era > before) tell(state, p.seat, { type: 'era', era: TECHS[tech].era } as never);
  }
}

export function resolveHealing(state: GameState, fought: Set<string>, moved: Set<string>): void {
  for (const u of Object.values(state.units)) {
    if (fought.has(u.id) || moved.has(u.id) || u.hp >= MAX_HP) continue;
    const owner = state.tiles[u.at]!.o;
    const rate = Object.values(state.cities).some((c) => c.at === u.at) ? 20 : owner === u.owner ? 15 : 8;
    u.hp = Math.min(MAX_HP, u.hp + rate);
  }
  for (const c of Object.values(state.cities)) c.hp = Math.min(cityMaxHp(c), c.hp + 8);
}
