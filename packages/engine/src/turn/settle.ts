import { bury, tell } from '../combat.ts';
import { type BuildingId, buildingFor } from '../content/buildings.ts';
import { CIVS } from '../content/civs.ts';
import { LATE_STARTS } from '../content/matchrules.ts';
import { bestRoad, ROADS, type RoadGrade, roadOf } from '../content/roads.ts';
import { ABILITIES } from '../content/strengths.ts';
import { IMPROVEMENTS, terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Rng, randomId, shuffle } from '../rng.ts';
import { canPave, layRoad } from '../roads.ts';
import { CITY_SPACING, canImprove, foodNeeded, mayBuild, scaled } from '../rules.ts';
import type { City, GameState, Unit } from '../types.ts';
import { citiesByTile } from '../vision.ts';

export const canFoundAt = (state: GameState, u: Unit): boolean => {
  const tile = state.tiles[u.at]!;
  const terrain = terrainDef(tile.t);
  if (terrain.water || terrain.impassable || (tile.o !== undefined && tile.o !== u.owner)) return false;
  return Object.values(state.cities).every((c) => distance(state.grid, c.at, u.at) >= CITY_SPACING);
};

/** New cities, in random order, so two settlers claiming the same area are settled by chance. */
export function resolveFounding(state: GameState, rng: Rng): void {
  for (const u of shuffle(rng, Object.values(state.units))) {
    if (u.order?.do !== 'found') continue;
    if (!canFoundAt(state, u)) {
      u.order = null;
      tell(state, u.owner, { type: 'found-failed', at: u.at } as never);
      continue;
    }
    foundCity(state, u, rng);
  }
}

/** Turns Settlers into a city. `early` while the turn is still open, so that others can go on seeing the Settlers. */
export function foundCity(state: GameState, u: Unit, rng: Rng, early = false): void {
  const p = state.players[u.owner]!;
  const used = new Set(Object.values(state.cities).map((c) => c.name));
  const names = CIVS[p.civ].cities;
  const name = names.find((n) => !used.has(n)) ?? nextName(names[0]!, used);
  const id = randomId(rng);
  const { founding } = ABILITIES[p.civ];
  const begin = LATE_STARTS[state.rules.era]!;
  // In a later start every new city may have that building already.
  const extra = [founding?.building, ...(founding?.instead ?? [])]
    .filter((b): b is BuildingId => !!b && !begin.buildings.includes(b))
    .slice(0, 1);
  const first = !Object.values(state.cities).some((c) => c.owner === p.seat);
  state.cities[id] = {
    id,
    name,
    owner: p.seat,
    at: u.at,
    size: begin.size,
    hp: 100,
    food: Math.round((foodNeeded(begin.size, state.speed) * (founding?.food ?? 0)) / 100),
    culture: 0,
    claimed: 0,
    making: null,
    queue: [],
    plots: {},
    stock: {},
    // A country's own building takes the place of the ordinary one, so none can be there twice.
    buildings: [...new Set([...begin.buildings, ...extra].map((b) => buildingFor(p.civ, b)))],
    wonders: [],
    people: [],
    specialists: {},
    trade: null,
    route: null,
    followers: {},
    small: null,
    drift: null,
    ...(first ? { capital: true as const } : {}),
  };
  const around = disc(state.grid, u.at, 1);
  if (early)
    state.cities[id].born = {
      by: u,
      index: Object.keys(state.units).indexOf(u.id),
      land: around.map((t) => [t, { ...state.tiles[t]! }]),
    };
  for (const t of around) {
    const tile = state.tiles[t]!;
    if (tile.o === undefined || tile.o === p.seat) {
      tile.o = p.seat;
      tile.c ??= id;
    }
  }
  state.tiles[u.at]!.c = id;
  delete state.tiles[u.at]!.f;
  delete state.tiles[u.at]!.i;
  // Left over from a country that is gone.
  delete state.tiles[u.at]!.q;
  delete state.tiles[u.at]!.qw;
  // A city founded beside a road is joined to it at once.
  const grade = Math.max(0, ...neighbours(state.grid, u.at).map((n) => state.tiles[n]!.rd ?? 0));
  if (grade > (state.tiles[u.at]!.rd ?? 0)) state.tiles[u.at]!.rd = grade as RoadGrade;
  delete state.units[u.id];
  tell(state, p.seat, { type: 'founded', city: name, at: u.at } as never);
}

function nextName(base: string, used: Set<string>): string {
  for (let n = 2; ; n++) if (!used.has(`New ${base} ${n}`)) return `New ${base} ${n}`;
}

export function resolveWork(state: GameState): void {
  const cities = citiesByTile(state);
  for (const u of Object.values(state.units)) {
    if (u.order?.do === 'disband') {
      bury(state, u);
      continue;
    }
    if (u.order?.do === 'wait') u.order = null;
    if (u.order?.do === 'road') buildRoad(state, u, u.order.to, cities);
    if (u.order?.do !== 'improve') continue;
    const tile = state.tiles[u.at]!;
    const what = u.order.what;
    const techs = state.players[u.owner]!.techs;
    const inCity = cities.has(u.at);
    if (
      !mayBuild(tile, u.owner, what) ||
      inCity ||
      !canImprove(tile, what, techs) ||
      !UNITS[u.type].can?.includes('improve')
    ) {
      u.order = null;
      continue;
    }
    if (tile.w?.after?.i === what) tile.w = tile.w.after;
    if (tile.w?.i !== what) tile.w = { i: what, left: scaled(IMPROVEMENTS[what].turns, state.speed) };
    tile.w.left -= 1;
    if (tile.w.left <= 0) {
      tile.i = what;
      delete tile.w;
      u.order = null;
    }
  }
}

/** A Worker on the way to `to` paves the tile it stands on. `resolveMovement` takes it onwards. */
function buildRoad(state: GameState, u: Unit, to: number, cities: ReadonlyMap<number, City>): void {
  const grade = bestRoad(state.players[u.owner]?.techs ?? []);
  if (!grade || !UNITS[u.type].can?.includes('improve')) {
    u.order = null;
    return;
  }
  const what = roadOf(grade);
  const tile = state.tiles[u.at]!;
  if (!cities.has(u.at) && canPave(tile, u.owner, grade)) {
    if (tile.w?.i !== what) {
      const after = tile.w && tile.w.i in IMPROVEMENTS ? tile.w : tile.w?.after;
      tile.w = { i: what, left: scaled(ROADS[what].turns, state.speed), ...(after ? { after } : {}) };
    }
    tile.w.left -= 1;
    if (tile.w.left > 0) return;
    layRoad(state, u.at, grade, cities);
  }
  if (u.at !== to) return;
  const gap = u.order?.do === 'road' && u.order.gap;
  u.order = null;
  const city = cities.get(to)?.name;
  tell(state, u.owner, {
    type: 'road',
    what,
    ...(city ? { to: city } : {}),
    ...(gap ? { gap } : {}),
    at: to,
  } as never);
}
