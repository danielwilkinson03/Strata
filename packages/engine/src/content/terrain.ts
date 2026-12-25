import type { TechId } from './techs.ts';

export interface Yields {
  food: number;
  production: number;
  gold: number;
  science: number;
  culture: number;
}
export type YieldKey = keyof Yields;
export const YIELD_KEYS: readonly YieldKey[] = ['food', 'production', 'gold', 'science', 'culture'];
export const noYields = (): Yields => ({ food: 0, production: 0, gold: 0, science: 0, culture: 0 });
export function addYields(into: Yields, add: Partial<Yields> | undefined): Yields {
  if (add) for (const k of YIELD_KEYS) into[k] += add[k] ?? 0;
  return into;
}

export interface TerrainDef {
  name: string;
  water?: true;
  impassable?: true;
  yields: Partial<Yields>;
}
export const TERRAIN = {
  ocean: { name: 'Ocean', water: true, yields: { food: 1 } },
  coast: { name: 'Coast', water: true, yields: { food: 1, gold: 1 } },
  grassland: { name: 'Grassland', yields: { food: 2 } },
  plains: { name: 'Plains', yields: { food: 1, production: 1 } },
  desert: { name: 'Desert', yields: {} },
  tundra: { name: 'Tundra', yields: { food: 1 } },
  snow: { name: 'Snow', yields: {} },
  mountain: { name: 'Mountain', impassable: true, yields: {} },
} as const satisfies Record<string, TerrainDef>;
export type TerrainId = keyof typeof TERRAIN;
export const TERRAIN_IDS = Object.keys(TERRAIN) as TerrainId[];
export const terrainDef = (id: TerrainId): TerrainDef => TERRAIN[id];

export const HILL_YIELDS: Partial<Yields> = { production: 1 };
export const FLOODPLAIN_YIELDS: Partial<Yields> = { food: 3 };

export interface FeatureDef {
  name: string;
  rough?: true;
  yields: Partial<Yields>;
}
export const FEATURES = {
  forest: { name: 'Forest', rough: true, yields: { production: 1 } },
  rainforest: { name: 'Rainforest', rough: true, yields: { food: 1 } },
  marsh: { name: 'Marsh', rough: true, yields: { food: 1 } },
  oasis: { name: 'Oasis', yields: { food: 3, gold: 1 } },
} as const satisfies Record<string, FeatureDef>;
export type FeatureId = keyof typeof FEATURES;
export const featureDef = (id: FeatureId): FeatureDef => FEATURES[id];

export interface ResourceDef {
  name: string;
  kind: 'food' | 'strategic' | 'luxury';
  on: readonly TerrainId[];
  feature?: FeatureId;
  hills?: boolean;
  yields: Partial<Yields>;
  improvement?: ImprovementId;
  /** Players cannot see this resource until they know the technology. */
  revealedBy?: TechId;
}
export const RESOURCES = {
  wheat: {
    name: 'Wheat',
    kind: 'food',
    on: ['plains', 'grassland'],
    hills: false,
    yields: { food: 1 },
    improvement: 'farm',
  },
  cattle: { name: 'Cattle', kind: 'food', on: ['grassland'], yields: { food: 1 }, improvement: 'pasture' },
  sheep: {
    name: 'Sheep',
    kind: 'food',
    on: ['grassland', 'plains', 'tundra'],
    hills: true,
    yields: { food: 1 },
    improvement: 'pasture',
  },
  fish: { name: 'Fish', kind: 'food', on: ['coast'], yields: { food: 2 } },
  horses: {
    name: 'Horses',
    kind: 'strategic',
    on: ['grassland', 'plains'],
    hills: false,
    yields: { production: 1 },
    improvement: 'pasture',
    revealedBy: 'animal-husbandry',
  },
  iron: {
    name: 'Iron',
    kind: 'strategic',
    on: ['grassland', 'plains', 'tundra', 'desert'],
    hills: true,
    yields: { production: 2 },
    improvement: 'mine',
    revealedBy: 'iron-working',
  },
  coal: {
    name: 'Coal',
    kind: 'strategic',
    on: ['grassland', 'plains', 'tundra'],
    hills: true,
    yields: { production: 2 },
    improvement: 'mine',
    revealedBy: 'steam-power',
  },
  oil: {
    name: 'Oil',
    kind: 'strategic',
    on: ['desert', 'tundra', 'snow', 'plains'],
    hills: false,
    yields: { production: 3 },
    improvement: 'mine',
    revealedBy: 'combustion',
  },
  uranium: {
    name: 'Uranium',
    kind: 'strategic',
    on: ['desert', 'tundra', 'plains'],
    yields: { production: 2, science: 1 },
    improvement: 'mine',
    revealedBy: 'nuclear-fission',
  },
  gold: {
    name: 'Gold',
    kind: 'luxury',
    on: ['desert', 'plains'],
    hills: true,
    yields: { gold: 3 },
    improvement: 'mine',
  },
  silk: {
    name: 'Silk',
    kind: 'luxury',
    on: ['grassland', 'plains'],
    feature: 'forest',
    yields: { gold: 2, culture: 1 },
    improvement: 'plantation',
  },
  spices: {
    name: 'Spices',
    kind: 'luxury',
    on: ['grassland', 'plains'],
    feature: 'rainforest',
    yields: { food: 1, gold: 2 },
    improvement: 'plantation',
  },
  rice: {
    name: 'Rice',
    kind: 'food',
    on: ['grassland'],
    feature: 'marsh',
    yields: { food: 2 },
    improvement: 'farm',
  },
  maize: {
    name: 'Maize',
    kind: 'food',
    on: ['plains'],
    hills: false,
    yields: { food: 1 },
    improvement: 'farm',
  },
  bananas: {
    name: 'Bananas',
    kind: 'food',
    on: ['grassland', 'plains'],
    feature: 'rainforest',
    yields: { food: 1 },
    improvement: 'plantation',
  },
  deer: {
    name: 'Deer',
    kind: 'food',
    on: ['grassland', 'plains', 'tundra'],
    feature: 'forest',
    yields: { food: 1 },
    improvement: 'hunting-camp',
  },
  crabs: { name: 'Crabs', kind: 'food', on: ['coast'], yields: { food: 1, gold: 1 } },
  saltpetre: {
    name: 'Saltpetre',
    kind: 'strategic',
    on: ['desert', 'plains', 'grassland', 'tundra'],
    hills: false,
    yields: { production: 2 },
    improvement: 'mine',
    revealedBy: 'gunpowder',
  },
  aluminium: {
    name: 'Aluminium',
    kind: 'strategic',
    on: ['plains', 'desert', 'grassland'],
    hills: true,
    yields: { production: 3 },
    improvement: 'mine',
    revealedBy: 'flight',
  },
  wine: {
    name: 'Wine',
    kind: 'luxury',
    on: ['grassland', 'plains'],
    hills: true,
    yields: { gold: 1, culture: 1 },
    improvement: 'plantation',
  },
  cotton: {
    name: 'Cotton',
    kind: 'luxury',
    on: ['grassland', 'plains'],
    hills: false,
    yields: { gold: 2 },
    improvement: 'plantation',
  },
  incense: {
    name: 'Incense',
    kind: 'luxury',
    on: ['desert', 'plains'],
    hills: false,
    yields: { gold: 1, culture: 1 },
    improvement: 'plantation',
  },
  salt: {
    name: 'Salt',
    kind: 'luxury',
    on: ['desert', 'plains', 'tundra'],
    hills: false,
    yields: { food: 1, gold: 1 },
    improvement: 'mine',
  },
  gems: {
    name: 'Gems',
    kind: 'luxury',
    on: ['grassland', 'plains', 'tundra'],
    hills: true,
    yields: { gold: 3 },
    improvement: 'mine',
  },
  furs: {
    name: 'Furs',
    kind: 'luxury',
    on: ['tundra', 'grassland'],
    feature: 'forest',
    yields: { gold: 2, food: 1 },
    improvement: 'hunting-camp',
  },
  ivory: {
    name: 'Ivory',
    kind: 'luxury',
    on: ['plains', 'grassland'],
    hills: false,
    yields: { production: 1, gold: 1 },
    improvement: 'hunting-camp',
  },
  dyes: {
    name: 'Dyes',
    kind: 'luxury',
    on: ['grassland', 'plains'],
    feature: 'rainforest',
    yields: { gold: 1, culture: 1 },
    improvement: 'plantation',
  },
  coffee: {
    name: 'Coffee',
    kind: 'luxury',
    on: ['grassland'],
    hills: true,
    yields: { culture: 1, gold: 1 },
    improvement: 'plantation',
  },
  tea: {
    name: 'Tea',
    kind: 'luxury',
    on: ['grassland'],
    hills: true,
    yields: { science: 1, gold: 1 },
    improvement: 'plantation',
  },
  cacao: {
    name: 'Cacao',
    kind: 'luxury',
    on: ['grassland', 'plains'],
    feature: 'rainforest',
    yields: { food: 1, gold: 1 },
    improvement: 'plantation',
  },
  pearls: { name: 'Pearls', kind: 'luxury', on: ['coast'], yields: { gold: 2, culture: 1 } },
  marble: {
    name: 'Marble',
    kind: 'luxury',
    on: ['grassland', 'plains', 'desert'],
    yields: { culture: 1, gold: 1 },
    improvement: 'quarry',
  },
} as const satisfies Record<string, ResourceDef>;
export type ResourceId = keyof typeof RESOURCES;
export const RESOURCE_IDS = Object.keys(RESOURCES) as ResourceId[];
export const resourceDef = (id: ResourceId): ResourceDef => RESOURCES[id];

export interface ImprovementDef {
  name: string;
  turns: number;
  tech?: TechId;
  yields: Partial<Yields>;
  /** Extra yields once a later technology is known. */
  later?: { tech: TechId; yields: Partial<Yields> };
  story?: string;
  sources?: readonly string[];
}
export type ImprovementId = 'farm' | 'mine' | 'pasture' | 'plantation' | 'quarry' | 'hunting-camp' | 'fort';
export const IMPROVEMENTS: Record<ImprovementId, ImprovementDef> = {
  farm: { name: 'Farm', turns: 4, yields: { food: 1 }, later: { tech: 'fertilizer', yields: { food: 2 } } },
  mine: {
    name: 'Mine',
    turns: 5,
    tech: 'mining',
    yields: { production: 1 },
    later: { tech: 'industrialization', yields: { production: 2 } },
  },
  pasture: {
    name: 'Pasture',
    turns: 4,
    tech: 'animal-husbandry',
    yields: { food: 1, production: 1 },
    later: { tech: 'refrigeration', yields: { food: 1, gold: 1 } },
  },
  plantation: {
    name: 'Plantation',
    turns: 5,
    tech: 'irrigation',
    yields: { gold: 2 },
    later: { tech: 'economics', yields: { gold: 2 } },
  },
  quarry: {
    name: 'Quarry',
    turns: 5,
    tech: 'masonry',
    yields: { production: 1, gold: 1 },
    later: { tech: 'steam-power', yields: { production: 1 } },
  },
  'hunting-camp': {
    name: 'Hunting Camp',
    turns: 4,
    tech: 'archery',
    yields: { food: 1, gold: 1 },
    later: { tech: 'economics', yields: { gold: 2 } },
  },
  // It feeds nobody. What it does for soldiers is in strength.ts.
  fort: {
    name: 'Fort',
    turns: 5,
    tech: 'masonry',
    yields: {},
    story:
      'Egypt probably built the fortress of Buhen under Senusret III, in around 1860 BC. It was one of several that set a new border in Nubia, with walls about 5 metres thick and 10 metres high.',
    sources: ['https://en.wikipedia.org/wiki/Buhen'],
  },
};
