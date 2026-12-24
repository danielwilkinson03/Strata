import type { Grid } from '../hex.ts';

export interface MapTypeDef {
  name: string;
  blurb: string;
  /** Share of the map under water, and how broad the land masses are, in tiles. */
  sea: number;
  cell: number;
  /** The smallest land a country may start on, in tiles. */
  homeland: number;
}
export const MAP_TYPES = {
  continents: {
    name: 'Continents',
    blurb: 'A few large lands with oceans between them',
    sea: 0.56,
    cell: 9,
    homeland: 70,
  },
  pangaea: {
    name: 'Pangaea',
    blurb: 'One great land, so everyone meets early',
    sea: 0.55,
    cell: 8,
    homeland: 150,
  },
  islands: {
    name: 'Islands',
    blurb: 'Many smaller lands, where ships matter most',
    sea: 0.66,
    cell: 4,
    homeland: 25,
  },
  'inland-sea': {
    name: 'Inland sea',
    blurb: 'Land all around a central sea',
    sea: 0.42,
    cell: 7,
    homeland: 150,
  },
  earth: {
    name: 'Earth',
    blurb: 'The real world, with natural wonders close to their true places',
    sea: 0,
    cell: 9,
    homeland: 40,
  },
} as const satisfies Record<string, MapTypeDef>;
export type MapTypeId = keyof typeof MAP_TYPES;

export interface MapSizeDef {
  name: string;
  blurb: string;
  grid: Grid;
  wonders: number;
  towns: number;
  /** The most raider camps there can be at once. */
  camps: number;
  /** Abandoned settlements between countries, besides those near each start. */
  finds: number;
  /** Mountains that can erupt, besides natural wonders. */
  volcanoes: number;
}
export const MAP_SIZES = {
  small: {
    name: 'Small',
    blurb: 'Close neighbours and early clashes',
    grid: { width: 48, height: 32 },
    wonders: 4,
    towns: 4,
    camps: 4,
    finds: 3,
    volcanoes: 3,
  },
  standard: {
    name: 'Standard',
    blurb: 'Room for about eight cities each',
    grid: { width: 56, height: 36 },
    wonders: 6,
    towns: 6,
    camps: 6,
    finds: 4,
    volcanoes: 4,
  },
  large: {
    name: 'Large',
    blurb: 'Wide open land and long journeys',
    grid: { width: 68, height: 44 },
    wonders: 9,
    towns: 8,
    camps: 9,
    finds: 6,
    volcanoes: 6,
  },
} as const satisfies Record<string, MapSizeDef>;
export type MapSizeId = keyof typeof MAP_SIZES;

/** Which world a match is played on. Fixed once the match starts. */
export interface World {
  type: MapTypeId;
  size: MapSizeId;
}
export const DEFAULT_WORLD: World = { type: 'continents', size: 'standard' };

/** Checks a world that came from an app. Null if it is not one we know. */
export function parseWorld(v: unknown): World | null {
  if (typeof v !== 'object' || v === null) return null;
  const { type, size } = v as Record<string, unknown>;
  if (typeof type !== 'string' || !Object.hasOwn(MAP_TYPES, type)) return null;
  if (typeof size !== 'string' || !Object.hasOwn(MAP_SIZES, size)) return null;
  return { type: type as MapTypeId, size: size as MapSizeId };
}
