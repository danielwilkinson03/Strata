/**
 * Match speeds. Speed changes how many turns a match is expected to last, and scales every build, growth, research and
 * culture cost to match, so each speed still passes through every era. Movement and combat do not scale.
 */
export interface SpeedDef {
  name: string;
  /** About how long a match takes. The calendar goes by it, but no match ends because of it. */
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
    research: 0.6,
    feats: 0.5,
    blurb: 'The quickest, for one long sitting',
  },
  quick: {
    name: 'Quick',
    turns: 160,
    cost: 160 / 300,
    research: 1,
    feats: 0.7,
    blurb: 'For a weekend',
  },
  standard: {
    name: 'Standard',
    turns: 300,
    cost: 1,
    research: 1.5,
    feats: 1,
    blurb: 'For a few turns every day',
  },
  epic: {
    name: 'Epic',
    turns: 450,
    cost: 1.5,
    research: 1.8,
    feats: 1.1,
    blurb: 'The most room to build',
  },
} as const satisfies Record<string, SpeedDef>;

export type SpeedId = keyof typeof SPEEDS;

/** What a match usually takes, for telling people how long to expect. Nothing in the game goes by these. */
export const USUAL_PACE = { minutesATurn: [2, 3], turnsADay: [20, 10] } as const;

/** How long everyone has for a turn before a bot finishes it for them. Daniel set this to 12 hours. */
export const TURN_LIMIT_MS = 12 * 60 * 60 * 1000;
