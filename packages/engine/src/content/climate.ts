/**
 * The power grid and the climate: what factories need, what coal and oil do to the planet, and what follows.
 * How it all works together is in `climate.ts`, and what happens as a turn ends in `turn/climate.ts`.
 */

export interface FuelDef {
  name: string;
  /** Carbon given off for each point of power. */
  carbon: number;
}
/** What power stations burn, cleanest first. Clean power is always used before any of these. */
export const FUELS = {
  oil: { name: 'Oil', carbon: 0.7 },
  coal: { name: 'Coal', carbon: 1 },
} as const satisfies Record<string, FuelDef>;
export type FuelId = keyof typeof FUELS;
export const FUEL_IDS = Object.keys(FUELS) as FuelId[];

/** What a building that needs power still gives without any, as a share of the whole. */
export const UNPOWERED = 0.5;
/** Factories without power run on steam engines of their own. This is the carbon for each point they are short of. */
export const ENGINE_CARBON = 0.5;
/** Carbon from each unit that runs on coal or oil. */
export const UNIT_CARBON = 0.5;

/**
 * Degrees the world warms if countries give off this much carbon together, every turn, for a whole match.
 * It is counted by the share of the match that has passed, so every speed sees the same climate.
 */
export const CARBON_PER_DEGREE = 3.3;
/** Share of the warming that nature undoes over a whole match. */
export const NATURE = 0.5;

/** Degrees of warming at which the sea rises, one step after another. */
export const SEA_STEPS = [1, 2, 3] as const;
export type SeaLevel = 0 | 1 | 2 | 3;
/** The sea falls again once the world is this much cooler than what made it rise. */
export const SEA_LAG = 0.25;
/** Turns between the warning and the water, on standard speed, and the fewest at any speed. */
export const SEA_NOTICE = 6;
export const SEA_NOTICE_LEAST = 3;
/**
 * Flat land beside the sea lies low. The more of its six sides face water, the sooner it floods: the first
 * number is for the first step of the sea.
 */
export const LOW_SIDES = [3, 2, 1] as const;

/** What a tile under water still gives. */
export const FLOODED_YIELDS = { food: 1 } as const;
