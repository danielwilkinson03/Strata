/**
 * Where a city's districts may stand and what they bring. These rules only read the map they are given, so the
 * server, the bots and the app all get the same answers: the server passes the real land, and the others what
 * a player knows of it. A country always sees its own land and the tiles beside it, so both agree.
 */
import { hasBuilding } from './content/buildings.ts';
import {
  addGains,
  CITIZENS_PER_DISTRICT,
  DISTRICT_REPAIR,
  type DistrictId,
  districtDef,
  type Gains,
  type NearbyKind,
  noGains,
} from './content/districts.ts';
import type { TechId } from './content/techs.ts';
import { resourceDef, terrainDef } from './content/terrain.ts';
import { disc, distance, type Grid, neighbours } from './hex.ts';
import { CITY_RADIUS, scaled, tileYields } from './rules.ts';
import type { City, GameState, Tile, ViewCity, ViewTile } from './types.ts';

type AnyTile = Tile | ViewTile;
export interface Land {
  grid: Grid;
  tiles: readonly (AnyTile | null)[];
}
/** What has to be known of a city. */
export type Host = Pick<City, 'id' | 'at' | 'buildings' | 'wonders'> & Partial<Pick<City, 'plots'>>;
/** One of a player's own cities, as they are shown it. */
export const hostOf = (c: ViewCity): Host => ({
  id: c.id,
  at: c.at,
  buildings: c.own?.buildings ?? [],
  wonders: c.wonders ?? [],
  plots: c.own?.plots ?? {},
});

const isLand = (t: AnyTile): boolean => !terrainDef(t.t).water && !terrainDef(t.t).impassable;
/** Whether it is not in ruins, under water, nor covered in fallout. */
export const isRunning = (t: AnyTile): boolean => !!t.q && !t.qw && !t.x && !t.fl;
/** Whether soldiers could wreck something here, apart from a road. */
export const isWreckable = (t: AnyTile): boolean => !!t.i || (!!t.q && !t.qw);

/** The land around a city that belongs to it. */
const landOf = (land: Land, city: Pick<City, 'id' | 'at'>): number[] =>
  disc(land.grid, city.at, CITY_RADIUS).filter((i) => i !== city.at && land.tiles[i]?.c === city.id);

export const districtsOf = (
  land: Land,
  city: Pick<City, 'id' | 'at'>,
): { id: DistrictId; at: number; runs: boolean }[] =>
  landOf(land, city).flatMap((at) => {
    const t = land.tiles[at]!;
    return t.q ? [{ id: t.q, at, runs: isRunning(t) }] : [];
  });

/** How many districts a city of this size has people for. */
export const districtRoom = (size: number): number => 1 + Math.floor(size / CITIZENS_PER_DISTRICT);

/**
 * Whether the ground is right for a district. A resource rules a place out when it is chosen, but not when it
 * comes to light once work has begun.
 */
function fits(land: Land, at: number, id: DistrictId): boolean {
  const t = land.tiles[at];
  if (!t || t.q || t.n || t.pk || t.x || t.fl || t.f === 'oasis') return false;
  if (!districtDef(id).water) return isLand(t);
  return t.t === 'coast' && neighbours(land.grid, at).some((n) => land.tiles[n] && isLand(land.tiles[n]!));
}
const hasResource = (t: AnyTile, techs: readonly TechId[]): boolean => {
  const need = t.r && resourceDef(t.r).revealedBy;
  return !!t.r && (!need || techs.includes(need));
};

/** Whether a city may choose this tile for a district. A choice made earlier stays good if a resource turns up there. */
export const canPlot = (
  land: Land,
  city: Pick<Host, 'id' | 'at' | 'plots'>,
  id: DistrictId,
  at: number,
  techs: readonly TechId[],
): boolean =>
  land.tiles[at]?.c === city.id &&
  at !== city.at &&
  distance(land.grid, at, city.at) <= CITY_RADIUS &&
  fits(land, at, id) &&
  (city.plots?.[id] === at || !hasResource(land.tiles[at]!, techs));

export interface PlacePart {
  by: NearbyKind;
  n: number;
  /** What they add to the district's main gain. */
  gain: number;
}
/** What the surroundings of a tile add to a district's main gain, one kind of thing at a time. */
export function placeParts(
  land: Land,
  city: Host,
  id: DistrictId,
  at: number,
  techs: readonly TechId[],
): PlacePart[] {
  const around = neighbours(land.grid, at).flatMap((i) => land.tiles[i] ?? []);
  const beside = distance(land.grid, at, city.at) === 1;
  const tally = (test: (t: AnyTile) => boolean): number => around.filter(test).length;
  const count = (by: NearbyKind): number => {
    switch (by) {
      case 'centre':
        return beside ? 1 : 0;
      case 'river':
        return land.tiles[at]?.rv ? 1 : 0;
      case 'mountain':
        return tally((t) => t.t === 'mountain');
      case 'hills':
        return tally((t) => !!t.h);
      case 'woods':
        return tally((t) => t.f === 'forest' || t.f === 'rainforest');
      case 'water':
        return tally((t) => !!terrainDef(t.t).water);
      case 'works':
        return tally((t) => t.i === 'mine' || t.i === 'quarry');
      case 'luxury':
        return tally(
          (t) =>
            hasResource(t, techs) &&
            resourceDef(t.r!).kind === 'luxury' &&
            t.i === resourceDef(t.r!).improvement,
        );
      case 'catch':
        return tally((t) => !!terrainDef(t.t).water && hasResource(t, techs));
      case 'landmark':
        return tally((t) => !!t.n);
      case 'wonders':
        return beside ? city.wonders.length : 0;
      case 'port':
        return tally((t) => t.q === 'port');
      case 'district':
        return tally((t) => !!t.q);
    }
  };
  return districtDef(id).place.flatMap(({ by, each, most = Number.POSITIVE_INFINITY }) => {
    const n = Math.min(most, count(by));
    return n ? [{ by, n, gain: n * each }] : [];
  });
}

/** How many of a city's buildings belong to a district. */
export const helpersOf = (city: Pick<City, 'buildings'>, id: DistrictId): number =>
  districtDef(id).buildings.filter((b) => hasBuilding(city.buildings, b)).length;

/** Everything a district brings, or would bring, on this tile. */
export function districtGains(
  land: Land,
  city: Host,
  id: DistrictId,
  at: number,
  techs: readonly TechId[],
): Gains {
  const { gains, main, perBuilding } = districtDef(id);
  const out = addGains(noGains(), gains);
  for (const p of placeParts(land, city, id, at, techs)) out[main] += p.gain;
  return addGains(out, perBuilding, helpersOf(city, id));
}

/** Every running district of a city together, except those where an enemy stands. */
export function cityGains(
  land: Land,
  city: Host,
  techs: readonly TechId[],
  held?: ReadonlySet<number>,
): Gains {
  const out = noGains();
  for (const d of districtsOf(land, city))
    if (d.runs && !held?.has(d.at)) addGains(out, districtGains(land, city, d.id, d.at, techs));
  return out;
}

/** Nobody tears down a fort without choosing to, as long as there is other land. */
const FORT_WORTH = 100;
export interface Plot {
  at: number;
  /** What the place itself adds to the district's main gain. */
  bonus: number;
  /** How good the choice is, counting what the land would have given instead. */
  value: number;
}
/** Every tile that could hold a district, best first. */
export function plotsFor(land: Land, city: Host, id: DistrictId, techs: readonly TechId[]): Plot[] {
  return landOf(land, city)
    .filter((at) => canPlot(land, city, id, at, techs))
    .map((at) => {
      const bonus = placeParts(land, city, id, at, techs).reduce((sum, p) => sum + p.gain, 0);
      const t = land.tiles[at]!;
      const y = tileYields(t, techs);
      // Points of defence are worth less than anything else, and count double or more in the rules.
      const gain = districtDef(id).main === 'defence' ? bonus * 0.4 : bonus;
      const lost = y.food + y.production * 1.2 + y.gold * 0.7 + y.science + y.culture;
      const fort = t.i === 'fort' || ('w' in t && t.w?.i === 'fort');
      return { at, bonus, value: gain - lost * 0.4 - (fort ? FORT_WORTH : 0) };
    })
    .sort((a, b) => b.value - a.value);
}

/**
 * The tile a city's next district of this kind goes on: the one its owner chose, or else the best that is not
 * meant for another.
 */
export function plotOf(
  land: Land,
  city: Host & Pick<City, 'plots'>,
  id: DistrictId,
  techs: readonly TechId[],
): number | undefined {
  const chosen = city.plots[id];
  if (chosen !== undefined && land.tiles[chosen]?.c === city.id && fits(land, chosen, id)) return chosen;
  const taken = new Set(Object.values(city.plots));
  const plots = plotsFor(land, city, id, techs);
  return (plots.find((p) => !taken.has(p.at)) ?? plots[0])?.at;
}

/** Whether a city has the people and the land for another district of this kind. */
export function hasPlaceFor(state: GameState, city: City, id: DistrictId): boolean {
  const have = districtsOf(state, city);
  if (have.length >= districtRoom(city.size) || have.some((d) => d.id === id)) return false;
  return plotOf(state, city, id, state.players[city.owner]!.techs) !== undefined;
}

/** Keeps the place of a district from changing by itself once work on it begins. */
export function settlePlot(state: GameState, city: City): void {
  const id = city.making?.startsWith('district:') && (city.making.slice(9) as DistrictId);
  if (!id) return;
  const at = plotOf(state, city, id, state.players[city.owner]!.techs);
  if (at !== undefined) city.plots[id] = at;
}

/** Puts a finished district on its tile, in place of whatever was there. */
export function raiseDistrict(state: GameState, city: City, id: DistrictId, at: number): void {
  const t = state.tiles[at]!;
  t.q = id;
  delete t.i;
  delete t.f;
  delete t.w;
  delete city.plots[id];
}

export function wreckDistrict(state: GameState, t: Tile, times = 1): void {
  t.qw = scaled(DISTRICT_REPAIR * times, state.speed);
}

/** Whether a city can reach the sea, from its own shore or through a port. */
export const reachesSea = (land: Land, city: Pick<City, 'id' | 'at'>): boolean =>
  neighbours(land.grid, city.at).some((n) => land.tiles[n] && terrainDef(land.tiles[n]!.t).water) ||
  districtsOf(land, city).some((d) => d.id === 'port' && d.runs);
