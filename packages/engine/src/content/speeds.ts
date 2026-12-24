/**
 * Match speeds. Speed changes how many turns a match lasts, and scales every build, growth, research and
 * culture cost to match, so each speed still passes through every era. Movement and combat do not scale.
 */
export interface SpeedDef {
  name: string;
  turns: number;
  /** Multiplies every cost and threshold. */
  cost: number;
  blurb: string;
}

export const SPEEDS = {
  blitz: { name: 'Blitz', turns: 100, cost: 1 / 3, blurb: 'One long sitting, about 3 to 5 hours together' },
  quick: { name: 'Quick', turns: 160, cost: 160 / 300, blurb: 'A weekend, or a week of short visits' },
  standard: { name: 'Standard', turns: 300, cost: 1, blurb: 'Two to four weeks at 10 or more turns a day' },
  epic: { name: 'Epic', turns: 450, cost: 1.5, blurb: 'A month or more, with the most room to build' },
} as const satisfies Record<string, SpeedDef>;

export type SpeedId = keyof typeof SPEEDS;

/** Time limits per turn, in seconds. There is always one, so an absent player can never stall a match. */
export const TURN_LIMITS = {
  '3m': { name: '3 minutes', seconds: 180, blurb: 'Playing live together' },
  '10m': { name: '10 minutes', seconds: 600, blurb: 'Live, at a relaxed pace' },
  '2h': { name: '2 hours', seconds: 7_200, blurb: 'Several turns through the day' },
  '12h': { name: '12 hours', seconds: 43_200, blurb: 'Sleep through without missing a turn' },
  '24h': { name: '24 hours', seconds: 86_400, blurb: 'At least one turn a day' },
  '72h': { name: '3 days', seconds: 259_200, blurb: 'No rush' },
} as const;

export type TurnLimitId = keyof typeof TURN_LIMITS;
