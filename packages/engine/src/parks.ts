/**
 * Where a city could have a national park, and what it brings. Like the rules for districts, these only read
 * the map they are given, so the server, the bots and the app all get the same answers.
 */
import { addGains, type Gains, noGains } from './content/districts.ts';
import {
  PARK_BEAUTY,
  PARK_EACH,
  PARK_FLIGHT,
  PARK_GAINS,
  PARK_PRICE,
  PARK_TECH,
  PARK_TILES,
  SCENERY,
  type SceneryKind,
} from './content/parks.ts';
import type { TechId } from './content/techs.ts';
import { resourceDef, terrainDef } from './content/terrain.ts';
import type { Land } from './districts.ts';
import { disc } from './hex.ts';
import { CITY_RADIUS, scaled } from './rules.ts';
import type { City, GameState, Tile, ViewTile } from './types.ts';

type Place = Pick<City, 'id' | 'at'> & {
  plots?: City['plots'];
  own?: { plots: City['plots'] };
};

/** What makes a tile worth protecting, or null for ordinary land. */
export const sceneryOf = (t: Tile | ViewTile): SceneryKind | null =>
  t.n ? 'landmark' : t.t === 'mountain' ? 'mountain' : t.f ? 'wild' : null;

/** Whether nobody has built here, and there is nothing to dig up that this country knows of. */
function isWild(t: Tile | ViewTile, techs: readonly TechId[]): boolean {
  if (t.i || t.q || t.x || t.fl || t.pk) return false;
  const need = t.r && resourceDef(t.r).revealedBy;
  return !t.r || (!!need && !techs.includes(need));
}

/** The tiles that a park round this one would take in, with this one first, or null if there can be none. */
export function parkAt(land: Land, city: Place, at: number, techs: readonly TechId[]): number[] | null {
  const heart = land.tiles[at];
  if (!heart || at === city.at || heart.c !== city.id || !sceneryOf(heart) || !isWild(heart, techs))
    return null;
  // Land the owner has set aside for a district.
  const meant = Object.values(city.plots ?? city.own?.plots ?? {});
  if (meant.includes(at)) return null;
  const sea = !!terrainDef(heart.t).water;
  const tiles = disc(land.grid, at, 1).filter((i) => {
    const t = land.tiles[i];
    if (!t || t.c !== city.id || i === city.at || meant.includes(i) || !isWild(t, techs)) return false;
    return !!sceneryOf(t) || (sea && !!terrainDef(t.t).water);
  });
  const ordered = [at, ...tiles.filter((i) => i !== at)];
  return ordered.length >= PARK_TILES && beautyOf(land, ordered) >= PARK_BEAUTY ? ordered : null;
}

/** How beautiful these tiles are together. */
export const beautyOf = (land: Land, tiles: readonly number[]): number =>
  tiles.reduce((sum, i) => sum + SCENERY[sceneryOf(land.tiles[i]!) ?? 'sea'].beauty, 0);

/** The tiles of a city's park. Empty if it has none. */
export const parkOf = (land: Land, city: Place): number[] =>
  disc(land.grid, city.at, CITY_RADIUS).filter((i) => land.tiles[i]?.pk && land.tiles[i]!.c === city.id);

/** The part of a park that people can visit: not under fallout or water, and not where an enemy stands. */
export const openTo = (land: Land, tiles: readonly number[], held?: ReadonlySet<number>): number[] =>
  tiles.filter((i) => !land.tiles[i]!.x && !land.tiles[i]!.fl && !held?.has(i));

/** What these tiles bring as a park. */
export function parkGains(
  land: Land,
  tiles: readonly number[],
  techs: readonly TechId[],
  held?: ReadonlySet<number>,
): Gains {
  const open = openTo(land, tiles, held);
  const out = noGains();
  if (!open.length) return out;
  const beauty = beautyOf(land, open);
  addGains(addGains(out, PARK_GAINS), PARK_EACH, beauty);
  return addGains(out, techs.includes(PARK_FLIGHT.tech) ? { gold: PARK_FLIGHT.gold } : {}, beauty);
}

export interface ParkPlot {
  /** The tile it grows from. */
  at: number;
  tiles: number[];
  beauty: number;
}
/** Every park a city could have, best first. A city has one at most. */
export function parkPlots(land: Land, city: Place, techs: readonly TechId[]): ParkPlot[] {
  if (!techs.includes(PARK_TECH) || parkOf(land, city).length) return [];
  return disc(land.grid, city.at, CITY_RADIUS)
    .flatMap((at): ParkPlot[] => {
      const tiles = parkAt(land, city, at, techs);
      return tiles ? [{ at, tiles, beauty: beautyOf(land, tiles) }] : [];
    })
    .sort((a, b) => b.beauty - a.beauty || a.at - b.at);
}

export const parkPrice = (beauty: number, speed: GameState['speed']): number =>
  scaled(PARK_PRICE.base + PARK_PRICE.each * beauty, speed);
