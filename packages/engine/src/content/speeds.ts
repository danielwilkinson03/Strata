/**
 * Match speeds. Speed changes how many turns a match lasts, and scales every build, growth, research and
 * culture cost to match, so each speed still passes through every era. Movement and combat do not scale.
 */
export interface SpeedDef {
  name: string;
  turns: number;
  /** Multiplies every cost and threshold. */
  cost: number;
  /**
   * Multiplies research costs again. Short matches spend a larger share of their turns getting started, so
   * without this their science comes too late to reach the last era.
   */
  research: number;
  /**
   * Multiplies how many of something a feat or a personal goal takes. Units walk no faster in a short match,
   * so there is less time for each city, farm and battle.
   */
  feats: number;
  blurb: string;
}

export const SPEEDS = {
  blitz: {
    name: 'Blitz',
    turns: 100,
    cost: 1 / 3,
    research: 0.75,
    feats: 0.5,
    blurb: 'One long sitting, about 3 to 5 hours together',
  },
  quick: {
    name: 'Quick',
    turns: 160,
    cost: 160 / 300,
    research: 0.9,
    feats: 0.7,
    blurb: 'A weekend, or a week of short visits',
  },
  standard: {
    name: 'Standard',
    turns: 300,
    cost: 1,
    research: 1.15,
    feats: 1,
    blurb: 'Two to four weeks at 10 or more turns a day',
  },
  epic: {
    name: 'Epic',
    turns: 450,
    cost: 1.5,
    research: 1.3,
    feats: 1.1,
    blurb: 'A month or more, with the most room to build',
  },
} as const satisfies Record<string, SpeedDef>;

export type SpeedId = keyof typeof SPEEDS;

/** How long everyone has for a turn before a bot finishes it for them. Daniel set this to 12 hours. */
export const TURN_LIMIT_MS = 12 * 60 * 60 * 1000;
