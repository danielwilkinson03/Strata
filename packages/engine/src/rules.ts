/** Rules shared by the server, the bots and the app's previews. They only read what they are given. */
import { cityDefence } from './cities.ts';
import { lowlandOf } from './climate.ts';
import { AIM_SCORE } from './content/aims.ts';
import { BUILDING_IDS, BUILDINGS, hasBuilding, isBuildingOf } from './content/buildings.ts';
import { FLOODED_YIELDS } from './content/climate.ts';
import { DISTRICT_IDS, DISTRICTS, type DistrictId } from './content/districts.ts';
import { type LandBonus, onLand } from './content/effects.ts';
import { FAIR_SCORE } from './content/fairs.ts';
import type { MatchRules } from './content/matchrules.ts';
import { NATURAL_WONDERS } from './content/natural.ts';
import { MOVE_PARTS, ROADS, type RoadGrade, roadOf } from './content/roads.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import { TECH_IDS, type TechId, techCost, techDef } from './content/techs.ts';
import {
  addYields,
  FLOODPLAIN_YIELDS,
  featureDef,
  HILL_YIELDS,
  IMPROVEMENTS,
  type ImprovementId,
  noYields,
  resourceDef,
  terrainDef,
  type Yields,
} from './content/terrain.ts';
import { isUnitOf, UNIT_IDS, UNITS, type UnitDef, type UnitTypeId, upgradesOf } from './content/units.ts';
import { PROJECT_IDS, PROJECTS, type ProjectId } from './content/victories.ts';
import { SETTINGS, WONDER_IDS, WONDERS, type WonderId, wonderCost } from './content/wonders.ts';
import { hasPlaceFor, reachesSea } from './districts.ts';
import { generalsAllowed, isGeneral } from './generals.ts';
import { disc, distance, type Grid, neighbours } from './hex.ts';
import { lawOn } from './laws.ts';
import { type Rng, randomId } from './rng.ts';
import { MAX_HP } from './strength.ts';
import { canSupply, type Supply, supplyOf } from './supply.ts';
import { needsOf, type Tree } from './techtree.ts';
import type { City, GameState, Item, Player, ScoreParts, Tile, Unit, ViewTile } from './types.ts';
import { canStartProject } from './victory.ts';
import { inRace, isTown, RAIDERS } from './world/owners.ts';
import { wadeCost } from './world/rivers.ts';

export const CITY_RADIUS = 3;
export const CITY_SPACING = 4;
export { MAX_HP };

export const warKey = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const atWar = (s: Pick<GameState, 'wars'>, a: number, b: number): boolean =>
  a === RAIDERS || b === RAIDERS
    ? a !== b && !isTown(a) && !isTown(b)
    : a !== b && s.wars[warKey(a, b)] !== undefined;

export const eraOf = (techs: readonly TechId[]): number =>
  techs.reduce((max, t) => Math.max(max, techDef(t).era), 0);

export const scaled = (cost: number, speed: SpeedId): number =>
  Math.max(1, Math.round(cost * SPEEDS[speed].cost));

export const researchCost = (tech: TechId, speed: SpeedId): number =>
  scaled(techCost(tech) * SPEEDS[speed].research, speed);

export const canResearch = (known: readonly TechId[], tech: TechId, tree: Tree): boolean =>
  !known.includes(tech) && needsOf(tech, tree).every((n) => known.includes(n));
export const researchable = (known: readonly TechId[], tree: Tree): TechId[] =>
  TECH_IDS.filter((t) => canResearch(known, t, tree));

/**
 * What a player may study. Work already begun was allowed when it began, so it stays open even if an update
 * has since moved it in the tree.
 */
type Student = Pick<Player, 'techs' | 'research' | 'progress'>;
export const canStudy = (p: Student, tech: TechId, tree: Tree): boolean =>
  canResearch(p.techs, tech, tree) ||
  (!p.techs.includes(tech) && (p.research === tech || (p.progress[tech] ?? 0) > 0));
export const studyOptions = (p: Student, tree: Tree): TechId[] =>
  TECH_IDS.filter((t) => canStudy(p, t, tree));

/** Everything still to learn before `goal`, with the goal itself last. */
export function pathTo(goal: TechId, known: readonly TechId[], tree: Tree): TechId[] {
  const path: TechId[] = [];
  const visit = (t: TechId) => {
    if (known.includes(t) || path.includes(t)) return;
    for (const n of needsOf(t, tree)) visit(n);
    path.push(t);
  };
  visit(goal);
  return path;
}
/** The cheapest technology that can be studied now and leads to `goal`. */
export const firstStep = (
  goal: TechId,
  known: readonly TechId[],
  speed: SpeedId,
  tree: Tree,
): TechId | undefined =>
  pathTo(goal, known, tree)
    .filter((t) => canResearch(known, t, tree))
    .sort((a, b) => researchCost(a, speed) - researchCost(b, speed))[0];

interface ParsedItem {
  readonly unit?: keyof typeof UNITS;
  readonly building?: keyof typeof BUILDINGS;
  readonly district?: DistrictId;
  readonly wonder?: WonderId;
  readonly project?: ProjectId;
}
const parsed = new Map<Item, ParsedItem>();
export function parseItem(item: Item): ParsedItem {
  let out = parsed.get(item);
  if (!out) {
    out = readItem(item);
    // Only real items are kept, so that made-up names sent by an app cannot fill the memory.
    if (out.unit || out.building || out.district || out.wonder || out.project) parsed.set(item, out);
  }
  return out;
}
function readItem(item: Item): ParsedItem {
  const [kind, id] = item.split(':');
  if (kind === 'unit' && Object.hasOwn(UNITS, id!)) return { unit: id as keyof typeof UNITS };
  if (kind === 'building' && Object.hasOwn(BUILDINGS, id!)) return { building: id as keyof typeof BUILDINGS };
  if (kind === 'district' && Object.hasOwn(DISTRICTS, id!)) return { district: id as DistrictId };
  if (kind === 'wonder' && Object.hasOwn(WONDERS, id!)) return { wonder: id as WonderId };
  if (kind === 'project' && Object.hasOwn(PROJECTS, id!)) return { project: id as ProjectId };
  return {};
}
export function itemCost(item: Item, speed: SpeedId): number {
  const { unit, building, district, wonder, project } = parseItem(item);
  if (district) return scaled(DISTRICTS[district].cost, speed);
  if (project) return scaled(PROJECTS[project].cost, speed);
  return scaled(unit ? UNITS[unit].cost : wonder ? wonderCost(wonder) : BUILDINGS[building!].cost, speed);
}

const has = (techs: readonly TechId[], t: TechId | undefined): boolean => !t || techs.includes(t);

/** The best thing this unit could become now, or null. Cities stop offering anything that has one. */
export function replacementFor(
  state: GameState,
  city: City,
  type: UnitTypeId,
  supply = supplyOf(state, city.owner),
): UnitTypeId | null {
  const { techs, civ } = state.players[city.owner]!;
  const ready = upgradesOf(type, civ).filter(
    (id) => has(techs, UNITS[id].tech) && canSupply(state, city, id, supply),
  );
  return ready.at(-1) ?? null;
}

export function canMake(state: GameState, city: City, item: Item, supply?: Supply): boolean {
  // A small town has one job, and that is not making things.
  if (city.small) return false;
  const { techs, civ } = state.players[city.owner]!;
  const { unit, building, district, wonder, project } = parseItem(item);
  const coastal = () => reachesSea(state, city);
  if (unit) {
    const def = UNITS[unit];
    if (!isUnitOf(civ, unit) || def.crisis) return false;
    if (def.nuke && (!state.rules.nukes || lawOn(state, 'no-nukes'))) return false;
    // A town keeps to itself. Only a country founds new cities.
    if (def.can?.includes('found') && !inRace(state, city.owner)) return false;
    if (!has(techs, def.tech) || (def.obsolete && techs.includes(def.obsolete))) return false;
    if (def.population && city.size <= def.population) return false;
    if (def.role === 'general' && !generalWanted(state, city)) return false;
    if (def.domain === 'sea' && !coastal()) return false;
    if (!def.resource && !def.upgrade) return true;
    const have = supply ?? supplyOf(state, city.owner);
    return canSupply(state, city, unit, have) && !replacementFor(state, city, unit, have);
  }
  if (building) {
    const def = BUILDINGS[building];
    if (!isBuildingOf(civ, building) || hasBuilding(city.buildings, building)) return false;
    if (!has(techs, def.tech) || (def.needs && !hasBuilding(city.buildings, def.needs))) return false;
    if (def.river && !disc(state.grid, city.at, 1).some((i) => state.tiles[i]!.rv)) return false;
    if (def.climate && !state.climate) return false;
    if (def.seawall && !lowlandOf(state, city).length) return false;
    return !def.coastal || coastal();
  }
  if (district) return has(techs, DISTRICTS[district].tech) && hasPlaceFor(state, city, district);
  if (wonder) {
    const { tech, near } = WONDERS[wonder];
    if (state.wonders[wonder] || !has(techs, tech)) return false;
    if (isPast(wonder, state.rules)) return false;
    return !near || disc(state.grid, city.at, 2).some((i) => SETTINGS[near].fits(state.tiles[i]!));
  }
  return !!project && canStartProject(state, city.owner, project);
}
/** Whether a country has room for another general, counting those its other cities are training. */
function generalWanted(state: GameState, city: City): boolean {
  const serving = Object.values(state.units).filter((u) => u.owner === city.owner && isGeneral(u)).length;
  const coming = Object.values(state.cities).filter(
    (c) => c.owner === city.owner && c.id !== city.id && c.making === 'unit:general',
  ).length;
  return serving + coming < generalsAllowed(eraOf(state.players[city.owner]!.techs));
}
/** In a match that starts in a later era, the great works of the eras before it belong to the past. */
export const isPast = (wonder: WonderId, { era }: Pick<MatchRules, 'era'>): boolean =>
  techDef(WONDERS[wonder].tech).era < era;
export function makeable(state: GameState, city: City, supply = supplyOf(state, city.owner)): Item[] {
  return [
    ...UNIT_IDS.map((u) => `unit:${u}` as const),
    ...BUILDING_IDS.map((b) => `building:${b}` as const),
    ...DISTRICT_IDS.map((d) => `district:${d}` as const),
    ...WONDER_IDS.map((w) => `wonder:${w}` as const),
    ...PROJECT_IDS.map((p) => `project:${p}` as const),
  ].filter((i) => canMake(state, city, i, supply));
}

/** Desert beside a river, such as the banks of the Nile, is some of the best farmland there is. */
export const isFloodplain = (tile: Tile | ViewTile): boolean => tile.t === 'desert' && !!tile.rv && !tile.h;

/** Yields of one tile for a player with these technologies. */
export function tileYields(
  tile: Tile | ViewTile,
  techs: readonly TechId[],
  /** What the country that works it adds. */
  bonus: readonly LandBonus[] = [],
): Yields {
  // Nobody can work land covered in fallout.
  if (tile.x) return noYields();
  // A district takes up its whole tile. What it brings is in districts.ts.
  if (tile.q) return noYields();
  if (tile.fl) return addYields(noYields(), FLOODED_YIELDS);
  if (tile.n) return addYields(noYields(), NATURAL_WONDERS[tile.n].yields);
  const out = addYields(noYields(), terrainDef(tile.t).yields);
  if (terrainDef(tile.t).impassable) return out;
  if (tile.h) addYields(out, HILL_YIELDS);
  if (isFloodplain(tile)) addYields(out, FLOODPLAIN_YIELDS);
  if (tile.f) addYields(out, featureDef(tile.f).yields);
  if (tile.r && has(techs, resourceDef(tile.r).revealedBy)) addYields(out, resourceDef(tile.r).yields);
  if (tile.i) {
    const def = IMPROVEMENTS[tile.i];
    addYields(out, def.yields);
    if (tile.i === 'farm' && tile.rv && techs.includes('irrigation')) addYields(out, { food: 1 });
    if (def.later && techs.includes(def.later.tech)) addYields(out, def.later.yields);
  }
  for (const b of bonus) if (onLand(tile, b.on)) addYields(out, b.yields);
  if (tile.rs) out.food += tile.rs;
  if (tile.dr) out.food -= Math.ceil(out.food / 3);
  return out;
}

/** Whether a worker could build this here. The tile must also belong to the player. */
export function canImprove(tile: Tile | ViewTile, what: ImprovementId, techs: readonly TechId[]): boolean {
  const terrain = terrainDef(tile.t);
  if (
    terrain.water ||
    terrain.impassable ||
    tile.n ||
    tile.q ||
    tile.pk ||
    tile.fl ||
    tile.i === what ||
    !has(techs, IMPROVEMENTS[what].tech)
  )
    return false;
  const resource = tile.r && has(techs, resourceDef(tile.r).revealedBy) ? resourceDef(tile.r) : null;
  if (resource?.improvement) return resource.improvement === what;
  if (what === 'farm')
    return !tile.h && !tile.f && (tile.t === 'grassland' || tile.t === 'plains' || isFloodplain(tile));
  if (what === 'mine') return !!tile.h && !tile.f;
  return what === 'fort';
}
/** Whether a country's Workers may build this on somebody's land: on their own, and forts on nobody's too. */
export const mayBuild = (tile: Tile | ViewTile, seat: number, what: ImprovementId): boolean =>
  tile.o === seat || (what === 'fort' && tile.o === undefined);

export interface Mover {
  def: UnitDef;
  techs: readonly TechId[];
  /** Whose roads are closed to this unit: those of its enemies. */
  shut?: (owner: number) => boolean;
}
/** Movement points to enter a tile, or null if this unit can never enter it. */
export function enterCost(tile: Tile | ViewTile, m: Mover, hasOwnCity = false): number | null {
  const terrain = terrainDef(tile.t);
  if (terrain.impassable || m.def.domain === 'air') return null;
  if (terrain.water) {
    if (tile.t === 'ocean' && !m.techs.includes('navigation')) return null;
    if (m.def.domain === 'land' && !m.techs.includes('sailing')) return null;
    return 1;
  }
  if (m.def.domain === 'sea') return hasOwnCity ? 1 : null;
  return tile.h || (tile.f && featureDef(tile.f).rough) ? 2 : 1;
}

/** The road two neighbouring tiles share, or 0. It is only as good as the worse of the two. */
export function roadBetween(
  a: Tile | ViewTile | null | undefined,
  b: Tile | ViewTile | null | undefined,
  m: Mover,
): RoadGrade | 0 {
  if (!a?.rd || !b?.rd || m.def.domain !== 'land') return 0;
  if (m.shut && ((a.o !== undefined && m.shut(a.o)) || (b.o !== undefined && m.shut(b.o)))) return 0;
  return Math.min(a.rd, b.rd) as RoadGrade;
}

/**
 * What it costs to step from one tile to its neighbour, in parts of a move, or null if this unit can never
 * go there. Roads make every kind of land easy, and have bridges. Unseen tiles count as open ground.
 */
export function stepCost(
  grid: Grid,
  from: number,
  to: number,
  tileFrom: Tile | ViewTile | null | undefined,
  tileTo: Tile | ViewTile | null | undefined,
  m: Mover,
  hasOwnCity = false,
): number | null {
  const enter = tileTo ? enterCost(tileTo, m, hasOwnCity) : 1;
  if (enter === null) return null;
  const road = roadBetween(tileFrom, tileTo, m);
  if (road) return ROADS[roadOf(road)].parts;
  return (enter + wadeCost(grid, from, to, tileFrom, tileTo, m)) * MOVE_PARTS;
}

/** The least any step on this map can cost. Knowing it keeps the search for a path short. */
export function fastestStep(tiles: readonly ({ rd?: RoadGrade } | null | 0)[]): number {
  let best = 0;
  for (const t of tiles) if (t && t.rd && t.rd > best) best = t.rd;
  return best ? ROADS[roadOf(best as RoadGrade)].parts : MOVE_PARTS;
}

export interface Line {
  held: ReadonlySet<number>;
  /** A whole turn of movement. Stopping costs whatever is left of it. */
  cost: number;
  /** The way ends in an attack, which nobody has to stop for. */
  attack: boolean;
}
export interface PathQuery {
  grid: Grid;
  tile: (i: number) => Tile | ViewTile | null;
  mover: Mover;
  from: number;
  to: number;
  /** Tiles to route around. The destination is never treated as blocked. */
  blocked?: (i: number) => boolean;
  ownCity?: (i: number) => boolean;
  /** Where enemy soldiers would stop this unit. It goes around them if that is quicker. See `tactics.ts`. */
  line?: Line | undefined;
  /** From `fastestStep`. Without it the search is right but slower. */
  fastest?: number;
}

/** Workspace for `findPath`, kept because it runs hundreds of times a turn. `stamp` says which run wrote a tile. */
const scratch = { run: 0, stamp: new Uint32Array(), best: new Int32Array(), back: new Int32Array() };

/** Cheapest route from what the player knows. Unseen tiles count as open ground. Excludes the start. */
export function findPath(q: PathQuery): number[] | null {
  if (q.from === q.to) return [];
  const { grid, mover } = q;
  const goal = q.tile(q.to);
  if (goal && enterCost(goal, mover, q.ownCity?.(q.to)) === null) return null;
  const size = grid.width * grid.height;
  if (scratch.stamp.length < size || scratch.run > 0xfffffff0)
    Object.assign(scratch, {
      run: 0,
      stamp: new Uint32Array(size),
      best: new Int32Array(size),
      back: new Int32Array(size),
    });
  const { stamp, best, back } = scratch;
  // Tiles marked `open` have a cost so far, and those marked `closed` are settled or can never be entered.
  scratch.run += 2;
  const open = scratch.run;
  const closed = open + 1;
  const buckets: number[][] = [];
  const push = (i: number, f: number) => {
    buckets[f] ??= [];
    buckets[f].push(i);
  };
  stamp[q.from] = open;
  best[q.from] = 0;
  const least = mover.def.domain === 'land' ? (q.fastest ?? ROADS.railway.parts) : MOVE_PARTS;
  push(q.from, distance(grid, q.from, q.to) * least);
  for (let f = 0; f < buckets.length; f++) {
    const bucket = buckets[f];
    if (!bucket) continue;
    while (bucket.length) {
      const at = bucket.pop()!;
      if (stamp[at] === closed) continue;
      stamp[at] = closed;
      if (at === q.to) {
        const path = [at];
        for (let p = back[at]!; p !== q.from; p = back[p]!) path.push(p);
        return path.reverse();
      }
      const here = q.tile(at);
      const turn = at !== q.from && q.line?.held.has(at) ? q.line.cost : 0;
      const halt = turn && (turn - (best[at]! % turn)) % turn;
      for (const n of neighbours(grid, at)) {
        if (stamp[n] === closed) continue;
        const tile = q.tile(n);
        const cost = stepCost(grid, at, n, here, tile, mover, q.ownCity?.(n));
        if (cost === null || (n !== q.to && q.blocked?.(n))) {
          stamp[n] = closed;
          continue;
        }
        const next = best[at]! + cost + (halt && n === q.to && q.line!.attack ? 0 : halt);
        if (stamp[n] !== open || next < best[n]!) {
          stamp[n] = open;
          best[n] = next;
          back[n] = at;
          push(n, next + distance(grid, n, q.to) * least);
        }
      }
    }
  }
  return null;
}

/** How many steps of a path a unit takes this turn. The first is always allowed, however hard it is. */
export function stepsThisTurn(
  costs: readonly number[],
  moves: number,
  /** Whether it has to stop after this many steps. */
  halts?: (steps: number) => boolean,
): number {
  let spent = 0;
  let steps = 0;
  for (const c of costs) {
    if (steps > 0 && (spent + c > moves * MOVE_PARTS || halts?.(steps))) break;
    spent += c;
    steps++;
  }
  return steps;
}

export const foodNeeded = (size: number, speed: SpeedId): number =>
  scaled(14 + 7 * (size - 1) + (size - 1) ** 1.6, speed);

/** Culture a city needs to claim its next tile, after claiming this many. `off` is a percentage taken off. */
export const cultureNeeded = (claimed: number, speed: SpeedId, off = 0): number =>
  scaled((12 + 9 * claimed ** 1.25) * (1 - off / 100), speed);

/** Health each point of defence adds to a city. */
export const CITY_HP_PER_DEFENCE = 3;
export const cityMaxHp = (
  state: Pick<GameState, 'cities' | 'players' | 'turn' | 'grid' | 'tiles' | 'towns' | 'speed' | 'wars'>,
  city: City,
): number => 100 + CITY_HP_PER_DEFENCE * cityDefence(state, city);

/** One unit of each slot fits on a tile, except aircraft, which share the space in a city or carrier. */
export type Slot = 'civilian' | 'general' | 'land' | 'sea' | 'air';
export const slotOf = (u: Pick<Unit, 'type'>): Slot =>
  UNITS[u.type].role === 'general'
    ? 'general'
    : UNITS[u.type].kind === 'civilian'
      ? 'civilian'
      : UNITS[u.type].domain;
export const isAircraft = (u: Pick<Unit, 'type'>): boolean => UNITS[u.type].domain === 'air';

export const makeUnit = (rng: Rng, type: UnitTypeId, owner: number, at: number, xp = 0): Unit => ({
  id: randomId(rng),
  type,
  owner,
  at,
  hp: MAX_HP,
  order: null,
  xp,
  perks: [],
  pick: null,
});

/** What a unit does when it is told to work alone, or null if it cannot. */
export const autoTask = (type: UnitTypeId): 'explore' | 'improve' | null => {
  const { role, can }: UnitDef = UNITS[type];
  return role === 'recon' ? 'explore' : can?.includes('improve') ? 'improve' : null;
};

export const isMilitary = (u: Pick<Unit, 'type'>): boolean => UNITS[u.type].kind === 'military';

export const unitsAt = (state: Pick<GameState, 'units'>, at: number): Unit[] =>
  Object.values(state.units).filter((u) => u.at === at);

export function scoreParts(state: GameState, p: Player): ScoreParts {
  const parts: ScoreParts = {
    technologies: 0,
    cities: 0,
    citizens: 0,
    buildings: 0,
    wonders: 0,
    culture: 0,
    land: 0,
    goals: 0,
    medals: 0,
  };
  if (!p.alive) return parts;
  parts.technologies = p.techs.length * 4;
  for (const c of Object.values(state.cities)) {
    if (c.owner !== p.seat) continue;
    parts.cities += 5;
    parts.citizens += c.size * 3;
    parts.buildings += c.buildings.length * 2;
    parts.wonders += c.wonders.length * 12;
  }
  const { policies, beliefs, met, honours, medals } = p.society;
  parts.goals = honours.length * AIM_SCORE;
  parts.medals = medals.reduce((sum, m) => sum + FAIR_SCORE[m.medal], 0);
  parts.culture = (policies.length + beliefs.length) * 3 + met * 4;
  // Those in storage count too. Otherwise rivals would see the score change as treasures are moved.
  for (const t of Object.values(state.treasures)) if (t.owner === p.seat) parts.culture += 4;
  for (const t of state.tiles)
    if (t.o === p.seat) {
      parts.land += 1;
      if (t.q) parts.buildings += 2;
    }
  return parts;
}
export const scoreOf = (state: GameState, p: Player): number =>
  Object.values(scoreParts(state, p)).reduce((sum, n) => sum + n, 0);
