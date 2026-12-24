import type { TechId } from './techs.ts';
import type { YieldKey, Yields } from './terrain.ts';

export interface BuildingDef {
  name: string;
  cost: number;
  tech?: TechId;
  upkeep: number;
  yields?: Partial<Yields>;
  /** Percentage added to the city's total of each yield. */
  percent?: Partial<Record<YieldKey, number>>;
  /** Added to the city's defence strength and hit points. */
  defence?: number;
  needs?: string;
  coastal?: true;
}

const DEFS = {
  monument: { name: 'Monument', cost: 40, upkeep: 0, yields: { culture: 2 } },
  granary: { name: 'Granary', cost: 55, tech: 'pottery', upkeep: 1, yields: { food: 3 } },
  library: {
    name: 'Library',
    cost: 75,
    tech: 'writing',
    upkeep: 1,
    yields: { science: 2 },
    percent: { science: 25 },
  },
  walls: { name: 'Walls', cost: 70, tech: 'masonry', upkeep: 0, defence: 12 },
  lighthouse: {
    name: 'Lighthouse',
    cost: 70,
    tech: 'sailing',
    upkeep: 1,
    yields: { food: 2, gold: 1 },
    coastal: true,
  },
  market: {
    name: 'Market',
    cost: 100,
    tech: 'currency',
    upkeep: 0,
    yields: { gold: 3 },
    percent: { gold: 25 },
  },
  theatre: { name: 'Theatre', cost: 110, tech: 'philosophy', upkeep: 1, yields: { culture: 4 } },
  aqueduct: { name: 'Aqueduct', cost: 120, tech: 'engineering', upkeep: 1, yields: { food: 4 } },
  watermill: {
    name: 'Watermill',
    cost: 140,
    tech: 'heavy-plough',
    upkeep: 1,
    yields: { food: 2, production: 2 },
  },
  workshop: {
    name: 'Workshop',
    cost: 160,
    tech: 'guilds',
    upkeep: 1,
    yields: { production: 3 },
    percent: { production: 15 },
  },
  university: {
    name: 'University',
    cost: 200,
    tech: 'universities',
    upkeep: 2,
    yields: { science: 4 },
    percent: { science: 30 },
    needs: 'library',
  },
  castle: { name: 'Castle', cost: 180, tech: 'steelmaking', upkeep: 0, defence: 18, needs: 'walls' },
  bank: {
    name: 'Bank',
    cost: 260,
    tech: 'banking',
    upkeep: 0,
    yields: { gold: 5 },
    percent: { gold: 30 },
    needs: 'market',
  },
  'public-school': {
    name: 'Public School',
    cost: 360,
    tech: 'economics',
    upkeep: 3,
    yields: { science: 8 },
    percent: { science: 30 },
    needs: 'university',
  },
  factory: {
    name: 'Factory',
    cost: 420,
    tech: 'industrialization',
    upkeep: 3,
    yields: { production: 6 },
    percent: { production: 30 },
    needs: 'workshop',
  },
  hospital: { name: 'Hospital', cost: 460, tech: 'refrigeration', upkeep: 3, yields: { food: 7 } },
  broadcaster: { name: 'Broadcaster', cost: 480, tech: 'radio', upkeep: 2, yields: { culture: 10 } },
  'power-plant': {
    name: 'Nuclear Power Plant',
    cost: 650,
    tech: 'nuclear-fission',
    upkeep: 4,
    percent: { production: 40 },
    needs: 'factory',
  },
  'research-lab': {
    name: 'Research Lab',
    cost: 650,
    tech: 'transistors',
    upkeep: 4,
    yields: { science: 14 },
    percent: { science: 40 },
    needs: 'public-school',
  },
  'data-centre': {
    name: 'Data Centre',
    cost: 850,
    tech: 'internet',
    upkeep: 4,
    yields: { science: 15, gold: 10 },
  },
  'fusion-reactor': {
    name: 'Fusion Reactor',
    cost: 1200,
    tech: 'fusion-power',
    upkeep: 4,
    percent: { production: 60 },
    needs: 'factory',
  },
} as const satisfies Record<string, BuildingDef>;

export type BuildingId = keyof typeof DEFS;
export const BUILDINGS: Record<BuildingId, BuildingDef> = DEFS;
export const BUILDING_IDS = Object.keys(DEFS) as BuildingId[];
