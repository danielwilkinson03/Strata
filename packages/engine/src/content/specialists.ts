import { YIELD_KEYS, type Yields } from './terrain.ts';

/** Citizens who work in a building instead of on the land. */
export interface SpecialistDef {
  name: string;
  plural: string;
  yields: Partial<Yields>;
  /** Added for each era the country has reached. */
  perEra: Partial<Yields>;
}
const DEFS = {
  scholar: { name: 'Scholar', plural: 'Scholars', yields: { science: 3 }, perEra: { science: 0.6 } },
  merchant: { name: 'Merchant', plural: 'Merchants', yields: { gold: 3 }, perEra: { gold: 0.8 } },
  engineer: { name: 'Engineer', plural: 'Engineers', yields: { production: 2 }, perEra: { production: 0.5 } },
  artist: { name: 'Artist', plural: 'Artists', yields: { culture: 3 }, perEra: { culture: 0.6 } },
} as const satisfies Record<string, SpecialistDef>;

export type SpecialistId = keyof typeof DEFS;
export const SPECIALISTS: Record<SpecialistId, SpecialistDef> = DEFS;
export const SPECIALIST_IDS = Object.keys(DEFS) as SpecialistId[];

/** What one specialist makes each turn in this era. */
export function specialistYields(id: SpecialistId, era: number): Partial<Yields> {
  const { yields, perEra } = SPECIALISTS[id];
  const out: Partial<Yields> = {};
  for (const k of YIELD_KEYS) {
    const n = (yields[k] ?? 0) + (perEra[k] ?? 0) * era;
    if (n) out[k] = Math.round(n * 10) / 10;
  }
  return out;
}
