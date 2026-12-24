/**
 * Personal goals. Four times in a match every country is offered three, one of each kind, and may take one.
 * They are called aims in the code, because a technology to work towards is already called a goal there.
 */

import type { Effects } from './effects.ts';
import type { Feat } from './feats.ts';

/** The match is split into stages, each named by the era of the calendar in which it starts and ends. */
export const STAGES = [
  { from: 0, to: 2 },
  { from: 2, to: 4 },
  { from: 4, to: 6 },
  { from: 6, to: 8 },
] as const;

/** Every reached goal adds this much to the score, whichever it is. */
export const AIM_SCORE = 15;

/** Lasting rewards, by stage. Later ones are larger, because by then everything is. */
const REWARDS = {
  gold: [4, 8, 16, 26].map((gold) => ({ capital: { gold } })),
  science: [3, 6, 12, 20].map((science) => ({ capital: { science } })),
  culture: [3, 6, 11, 18].map((culture) => ({ capital: { culture } })),
  production: [3, 5, 9, 15].map((production) => ({ capital: { production } })),
  growth: [12, 12, 15, 15].map((growth) => ({ growth })),
  cheer: [1, 1, 1, 2].map((happiness) => ({ happiness })),
  route: [1, 1, 2, 2].map((routes) => ({ routes })),
  army: [2, 3, 4, 5].map((n) => ({ freeUnits: n, defence: n * 2, making: { unit: 10 } })),
  people: [20, 20, 25, 30].map((people) => ({ people })),
} satisfies Record<string, Effects[]>;
export type RewardId = keyof typeof REWARDS;

export interface AimDef {
  name: string;
  kind: 'land' | 'mind' | 'world';
  feat: Feat;
  /** How many more it takes than the country has when it chooses, by stage. A stage without one leaves it out. */
  more: readonly (number | null)[];
  /** The target is never lower than this. */
  least?: number;
  reward: RewardId;
}

export const AIMS = {
  realm: {
    name: 'A growing realm',
    kind: 'land',
    feat: 'cities',
    more: [3, 3, null, null],
    least: 4,
    reward: 'cheer',
  },
  shores: {
    name: 'Hold the coasts',
    kind: 'land',
    feat: 'coasts',
    more: [2, 2, 2, null],
    least: 3,
    reward: 'gold',
  },
  breadbasket: {
    name: 'Feed the people',
    kind: 'land',
    feat: 'land:farm',
    more: [6, 7, 6, 5],
    reward: 'growth',
  },
  mines: {
    name: 'Riches underground',
    kind: 'land',
    feat: 'land:mine',
    more: [3, 5, 5, 4],
    reward: 'production',
  },
  multitude: {
    name: 'A great people',
    kind: 'land',
    feat: 'citizens',
    more: [20, 35, 45, 50],
    reward: 'production',
  },
  metropolis: {
    name: 'A famous city',
    kind: 'land',
    feat: 'metropolis',
    more: [6, 6, 6, 6],
    reward: 'culture',
  },

  laws: { name: 'Rule of law', kind: 'mind', feat: 'policies', more: [4, 4, 4, 4], reward: 'cheer' },
  minds: { name: 'Home of genius', kind: 'mind', feat: 'people', more: [2, 3, 4, 5], reward: 'science' },
  monuments: { name: 'Built to last', kind: 'mind', feat: 'wonders', more: [1, 2, 2, 2], reward: 'people' },
  collection: {
    name: 'Keepers of the past',
    kind: 'mind',
    feat: 'treasures',
    more: [null, null, 4, 5],
    reward: 'culture',
  },

  markets: { name: 'Open for trade', kind: 'world', feat: 'routes', more: [1, 2, 2, 2], reward: 'gold' },
  victories: {
    name: 'Feared in battle',
    kind: 'world',
    feat: 'battles',
    more: [4, 7, 9, 10],
    reward: 'army',
  },
  frontier: {
    name: 'A safe frontier',
    kind: 'world',
    feat: 'camps',
    more: [2, 2, null, null],
    reward: 'army',
  },
  conquest: {
    name: 'Beyond the border',
    kind: 'world',
    feat: 'conquests',
    more: [null, 1, 2, 2],
    reward: 'production',
  },
  patron: {
    name: 'Friend of free towns',
    kind: 'world',
    feat: 'friends',
    more: [1, 1, 2, 2],
    reward: 'culture',
  },
  accords: {
    name: 'Bound by treaties',
    kind: 'world',
    feat: 'pacts',
    more: [null, 2, 2, 2],
    reward: 'science',
  },
} as const satisfies Record<string, AimDef>;

export type AimId = keyof typeof AIMS;
export const AIM_IDS = Object.keys(AIMS) as AimId[];
export const aimDef = (id: AimId): AimDef => AIMS[id];
export const aimReward = (id: AimId, stage: number): Effects => REWARDS[AIMS[id].reward][stage]!;
