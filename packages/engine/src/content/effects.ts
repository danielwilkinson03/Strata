import type { SpecialistId } from './specialists.ts';
import { addYields, noYields, YIELD_KEYS, type YieldKey, type Yields } from './terrain.ts';

/** What a government, policy or belief does for the whole country. */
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
}

const COUNTS = ['happiness', 'defence', 'growth', 'routes', 'freeUnits', 'people', 'treasures'] as const;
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
  };
  for (const e of all) {
    addYields(out.everywhere, e.everywhere);
    addYields(out.capital, e.capital);
    for (const k of YIELD_KEYS) out.everywherePercent[k] += e.everywherePercent?.[k] ?? 0;
    for (const k of COUNTS) out[k] += e[k] ?? 0;
    for (const k of JOBS) addYields(out.jobs[k], e.jobs?.[k]);
    for (const k of ['unit', 'building', 'wonder'] as const) out.making[k] += e.making?.[k] ?? 0;
  }
  return out;
}

export const wiki = (...pages: string[]): readonly string[] =>
  pages.map((p) => `https://en.wikipedia.org/wiki/${p}`);
