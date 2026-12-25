/** National parks: land that is protected for good. What a park brings is worked out in `parks.ts`. */
import type { Gains } from './districts.ts';
import { wiki } from './effects.ts';
import type { TechId } from './techs.ts';

/** Photographs showed people what there was to protect. */
export const PARK_TECH: TechId = 'photography';

/** How beautiful each kind of land is. A park grows from one such place into the wild land beside it. */
export const SCENERY = {
  landmark: { one: 'natural wonder', many: 'natural wonders', beauty: 5 },
  mountain: { one: 'mountain', many: 'mountains', beauty: 2 },
  wild: {
    one: 'forest, rainforest, marsh or oasis',
    many: 'forests, rainforests, marshes and oases',
    beauty: 1,
  },
  /** Only round a natural wonder in the sea. */
  sea: { one: 'tile of sea round a natural wonder', many: 'tiles of sea', beauty: 1 },
} as const satisfies Record<string, { one: string; many: string; beauty: number }>;
export type SceneryKind = keyof typeof SCENERY;

/** The smallest park, in tiles and in beauty. */
export const PARK_TILES = 3;
export const PARK_BEAUTY = 4;

/** What a park brings its city for each point of beauty, and for having one at all. */
export const PARK_EACH: Partial<Gains> = { culture: 1, gold: 0.5 };
export const PARK_GAINS: Partial<Gains> = { happiness: 1 };
/** Visitors who come by air bring more gold for each point of beauty. */
export const PARK_FLIGHT = { tech: 'flight', gold: 0.5 } as const satisfies { tech: TechId; gold: number };

/** Gold it takes to protect land, at standard speed: to begin with, and for each point of beauty. */
export const PARK_PRICE = { base: 100, each: 30 } as const;

export const PARK_STORY =
  'In 1871 Ferdinand Hayden led a survey of Yellowstone, and came back with photographs by William Henry Jackson and paintings by Thomas Moran. He showed them to members of Congress. On 1 March 1872 President Grant signed the law that made Yellowstone a park.';
export const PARK_SOURCES = wiki('Hayden_Geological_Survey_of_1871');
