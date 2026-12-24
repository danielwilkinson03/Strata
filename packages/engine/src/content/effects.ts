import type { Tile } from '../types.ts';
import type { SpecialistId } from './specialists.ts';
import { addYields, noYields, YIELD_KEYS, type YieldKey, type Yields } from './terrain.ts';

/** Kinds of land that a country can be good at using. */
export type LandKind = 'worked-hills' | 'tundra' | 'woods' | 'river-farms';
export interface LandBonus {
  on: LandKind;
  yields: Partial<Yields>;
}
export const onLand = (tile: Pick<Tile, 't' | 'h' | 'f' | 'i' | 'rv'>, kind: LandKind): boolean => {
  switch (kind) {
    case 'worked-hills':
      return !!tile.h && !!tile.i;
    case 'tundra':
      return tile.t === 'tundra';
    case 'woods':
      return tile.f === 'forest' || tile.f === 'rainforest';
    case 'river-farms':
      return tile.i === 'farm' && !!tile.rv;
  }
};

/** What a government, policy, belief or a country's own ability does for the whole country. */
export interface Effects {
  /** Made by every city. */
  everywhere?: Partial<Yields>;
  everywherePercent?: Partial<Record<YieldKey, number>>;
  /** Made by the capital alone. */
  capital?: Partial<Yields>;
  /** Added in every city. */
  happiness?: number;
  defence?: number;
  /** Percentage added to spare food in every city. */
  growth?: number;
  /** Extra trade routes. */
  routes?: number;
  /** Soldiers who cost no upkeep, on top of the usual few. */
  freeUnits?: number;
  /** Added by each citizen in this job. */
  jobs?: Partial<Record<SpecialistId, Partial<Yields>>>;
  /** Percentage added to production of one kind of thing. */
  making?: Partial<Record<'unit' | 'building' | 'wonder', number>>;
  /** Percentage added to points towards great people. */
  people?: number;
  /** Culture added by each treasure on display. */
  treasures?: number;
  /** Added by each citizen who works this kind of land. */
  land?: readonly LandBonus[];
  /** Experience of every new military unit. */
  training?: number;
  /** Percentage taken off the culture a city needs to claim land. */
  borders?: number;
  /** Added to each trade route that ends in another country. */
  abroad?: Partial<Yields>;
}

/** Every effect a country has at once, added together. */
export interface Totals {
  everywhere: Yields;
  everywherePercent: Yields;
  capital: Yields;
  happiness: number;
  defence: number;
  growth: number;
  routes: number;
  freeUnits: number;
  jobs: Record<SpecialistId, Yields>;
  making: Record<'unit' | 'building' | 'wonder', number>;
  people: number;
  treasures: number;
  land: LandBonus[];
  training: number;
  borders: number;
  abroad: Yields;
}

const COUNTS = [
  'happiness',
  'defence',
  'growth',
  'routes',
  'freeUnits',
  'people',
  'treasures',
  'training',
  'borders',
] as const;
const JOBS: readonly SpecialistId[] = ['scholar', 'merchant', 'engineer', 'artist'];

export function sumEffects(all: readonly Effects[]): Totals {
  const out: Totals = {
    everywhere: noYields(),
    everywherePercent: noYields(),
    capital: noYields(),
    happiness: 0,
    defence: 0,
    growth: 0,
    routes: 0,
    freeUnits: 0,
    jobs: { scholar: noYields(), merchant: noYields(), engineer: noYields(), artist: noYields() },
    making: { unit: 0, building: 0, wonder: 0 },
    people: 0,
    treasures: 0,
    land: [],
    training: 0,
    borders: 0,
    abroad: noYields(),
  };
  for (const e of all) {
    addYields(out.everywhere, e.everywhere);
    addYields(out.capital, e.capital);
    addYields(out.abroad, e.abroad);
    if (e.land) out.land.push(...e.land);
    for (const k of YIELD_KEYS) out.everywherePercent[k] += e.everywherePercent?.[k] ?? 0;
    for (const k of COUNTS) out[k] += e[k] ?? 0;
    for (const k of JOBS) addYields(out.jobs[k], e.jobs?.[k]);
    for (const k of ['unit', 'building', 'wonder'] as const) out.making[k] += e.making?.[k] ?? 0;
  }
  return out;
}

export const wiki = (...pages: string[]): readonly string[] =>
  pages.map((p) => `https://en.wikipedia.org/wiki/${p}`);
