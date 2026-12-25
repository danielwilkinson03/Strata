/**
 * Power and climate change. These rules only read the match, so the server, the bots and the app all get the
 * same answers. A match without them has `climate: null`: its factories run as they always have.
 */
import { BUILDINGS, type BuildingId } from './content/buildings.ts';
import {
  ENGINE_CARBON,
  FUEL_IDS,
  FUELS,
  type FuelId,
  LOW_SIDES,
  type SeaLevel,
  UNIT_CARBON,
  UNPOWERED,
} from './content/climate.ts';
import { type ResourceId, terrainDef } from './content/terrain.ts';
import { UNITS } from './content/units.ts';
import { disc, type Grid, neighbours } from './hex.ts';
import { CITY_RADIUS } from './rules.ts';
import { type Sources, sourcesOf } from './supply.ts';
import type { City, GameState, Tile, ViewTile } from './types.ts';

export interface Climate {
  /** Degrees above what the world was like before. */
  warmth: number;
  /** What it was a turn earlier. */
  before: number;
  sea: SeaLevel;
  /** The turn whose end the sea rises on, once that is certain. */
  rises: number | null;
  /** Carbon each country gave off last turn, less what it took back, and all it has given off so far. */
  carbon: number[];
  total: number[];
}
export const newClimate = (seats: number): Climate => ({
  warmth: 0,
  before: 0,
  sea: 0,
  rises: null,
  carbon: Array(seats).fill(0),
  total: Array(seats).fill(0),
});

// ---- Power ----

/** A country's power. All its cities share one grid. */
export interface Grids {
  /** Power its buildings could use. */
  need: number;
  clean: number;
  /** What its coal and oil power stations could make. */
  fuel: Record<FuelId, number>;
  /** What they do make. Clean power is used first. */
  burnt: Record<FuelId, number>;
  /** Power lost because the country has no source of that fuel. */
  idle: Partial<Record<FuelId, number>>;
  /** The part of the need that is met, from 0 to 1. */
  share: number;
}

const FULL: Grids = {
  need: 0,
  clean: 0,
  fuel: { oil: 0, coal: 0 },
  burnt: { oil: 0, coal: 0 },
  idle: {},
  share: 1,
};

export function sumGrid(
  buildings: Iterable<BuildingId>,
  sources: Partial<Record<ResourceId, number>>,
): Grids {
  const out: Grids = { ...FULL, fuel: { oil: 0, coal: 0 }, burnt: { oil: 0, coal: 0 }, idle: {} };
  for (const id of buildings) {
    const { uses = 0, power = 0, fuel } = BUILDINGS[id];
    out.need += uses;
    if (!fuel) out.clean += power;
    else if ((sources[fuel] ?? 0) > 0) out.fuel[fuel] += power;
    else out.idle[fuel] = (out.idle[fuel] ?? 0) + power;
  }
  let short = Math.max(0, out.need - out.clean);
  for (const f of FUEL_IDS) {
    out.burnt[f] = Math.min(short, out.fuel[f]);
    short -= out.burnt[f];
  }
  out.share = out.need ? 1 - short / out.need : 1;
  return out;
}

/** A country's grid. In a match without climate change, everything always has the power it needs. */
export function gridOf(state: GameState, seat: number, sources?: Sources): Grids {
  if (!state.climate) return FULL;
  const mine = Object.values(state.cities).filter((c) => c.owner === seat);
  return sumGrid(
    mine.flatMap((c) => c.buildings),
    sources ?? sourcesOf(state, seat),
  );
}

/** How much of what a building gives it gives with this share of the power it needs. */
export const runsAt = (id: BuildingId, share: number): number =>
  BUILDINGS[id].uses ? UNPOWERED + (1 - UNPOWERED) * share : 1;

const tenth = (n: number): number => Math.round(n * 10) / 10;

export interface Carbon {
  stations: number;
  /** Factories that lack power, and burn coal of their own. */
  engines: number;
  units: number;
  /** Taken back out of the air. */
  captured: number;
  net: number;
}
/** Carbon a country gives off in a turn. */
export function carbonOf(state: GameState, seat: number, grid = gridOf(state, seat)): Carbon {
  if (!state.climate) return { stations: 0, engines: 0, units: 0, captured: 0, net: 0 };
  let units = 0;
  for (const u of Object.values(state.units)) {
    const { resource } = UNITS[u.type];
    if (u.owner === seat && (resource === 'coal' || resource === 'oil')) units += UNIT_CARBON;
  }
  let captured = 0;
  for (const c of Object.values(state.cities))
    if (c.owner === seat)
      for (const b of c.buildings) captured += (BUILDINGS[b].captures ?? 0) * runsAt(b, grid.share);
  const stations = FUEL_IDS.reduce((sum, f) => sum + grid.burnt[f] * FUELS[f].carbon, 0);
  const engines = grid.need * (1 - grid.share) * ENGINE_CARBON;
  return {
    stations: tenth(stations),
    engines: tenth(engines),
    units: tenth(units),
    captured: tenth(captured),
    net: tenth(stations + engines + units - captured),
  };
}

// ---- The sea ----

interface Land {
  grid: Grid;
  tiles: readonly (Tile | ViewTile | null)[];
}

/** The step of the sea that would flood this tile, or 0 for land that always stays dry. */
export function lowAt(land: Land, at: number): SeaLevel {
  const t = land.tiles[at];
  if (!t || t.h || t.n) return 0;
  const { water, impassable } = terrainDef(t.t);
  if (water || impassable) return 0;
  const sides = neighbours(land.grid, at).filter((i) => {
    const n = land.tiles[i];
    return !!n && !!terrainDef(n.t).water;
  }).length;
  return (LOW_SIDES.findIndex((least) => sides >= least) + 1) as SeaLevel;
}

/** Tiles of a city that the sea could reach. The city itself is built up above the water. */
export const lowlandOf = (land: Land, city: Pick<City, 'id' | 'at'>): number[] =>
  disc(land.grid, city.at, CITY_RADIUS).filter(
    (i) => i !== city.at && land.tiles[i]?.c === city.id && lowAt(land, i) > 0,
  );

export const holdsSea = (city: Pick<City, 'buildings'>): boolean =>
  city.buildings.some((b) => BUILDINGS[b].seawall);

/** How much more often a kind of disaster comes in a warmer world. `warms` is what each degree adds. */
export const stormier = (climate: Climate | null, warms: number): number =>
  Math.max(0.2, 1 + (climate?.warmth ?? 0) * warms);

// ---- What everyone knows ----

/** The climate as one player hears of it. Everyone can measure the air, and it all dates from the last turn end. */
export interface ViewClimate {
  warmth: number;
  /** What the last turn added. */
  change: number;
  sea: SeaLevel;
  rises: number | null;
  /** Each country's part of all carbon so far, in percent, and of last turn's. Those not met are one group. */
  shares: { seat: number | null; ever: number; now: number }[];
}
export function climateFor(state: GameState, seat: number): ViewClimate | null {
  const c = state.climate;
  if (!c) return null;
  const { met } = state.players[seat]!;
  const part = (of: readonly number[], seats: readonly number[]) => {
    const all = of.reduce((sum, n) => sum + Math.max(0, n), 0);
    return all ? Math.round((seats.reduce((sum, s) => sum + Math.max(0, of[s]!), 0) / all) * 100) : 0;
  };
  const line = (who: number | null, seats: readonly number[]) => ({
    seat: who,
    ever: part(c.total, seats),
    now: part(c.carbon, seats),
  });
  const seats = state.players.map((p) => p.seat);
  const known = seats.filter((s) => s === seat || met.includes(s));
  const others = seats.filter((s) => !known.includes(s));
  return {
    warmth: Math.round(c.warmth * 100) / 100,
    change: Math.round((c.warmth - c.before) * 1000) / 1000,
    sea: c.sea,
    rises: c.rises,
    shares: [...known.map((s) => line(s, [s])), ...(others.length ? [line(null, others)] : [])],
  };
}
