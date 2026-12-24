/**
 * What each leader is like when a bot plays them. The choice follows the story told in content/civs.ts. A
 * manner only changes what a bot prefers. It gives no bonus, and nothing changes for a person who picks the
 * same country.
 */
import type { CivId } from '../content/civs.ts';
import type { Yields } from '../content/terrain.ts';

export interface Manner {
  name: string;
  blurb: string;
  /** What it values more or less than others do, by multiplying what each point is worth. */
  tastes: Partial<Yields>;
  /** Multipliers around 1. */
  war: number;
  army: number;
  settling: number;
  wonders: number;
  trade: number;
  defence: number;
}

const EVEN = { tastes: {}, war: 1, army: 1, settling: 1, wonders: 1, trade: 1, defence: 1 } as const;

export const MANNERS = {
  conqueror: {
    ...EVEN,
    name: 'Conqueror',
    blurb: 'Keeps a large army and looks for a weak neighbour.',
    tastes: { production: 1.1, food: 1.1, science: 1.15 },
    war: 1.2,
    army: 1.1,
    settling: 1.1,
  },
  guardian: {
    ...EVEN,
    name: 'Guardian',
    blurb: 'Seldom attacks, and is hard to attack.',
    tastes: { production: 1.05, science: 1.05 },
    war: 0.5,
    army: 1.15,
    defence: 2.2,
  },
  settler: {
    ...EVEN,
    name: 'Settler',
    blurb: 'Founds cities early and keeps claiming land.',
    tastes: { food: 1.05 },
    war: 0.9,
    settling: 1.05,
  },
  scholar: {
    ...EVEN,
    name: 'Scholar',
    blurb: 'Puts schools and discoveries first.',
    tastes: { science: 1.05 },
    war: 0.6,
    army: 0.95,
  },
  builder: {
    ...EVEN,
    name: 'Builder',
    blurb: 'Loves wonders and happy, cultured cities.',
    tastes: { culture: 1.2, production: 1.1, science: 1.05 },
    war: 0.6,
    wonders: 1.45,
  },
  trader: {
    ...EVEN,
    name: 'Trader',
    blurb: 'Grows rich on trade, and wins towns over with gifts.',
    tastes: { gold: 1.35 },
    war: 0.6,
    trade: 1.7,
  },
} as const satisfies Record<string, Manner>;

export type MannerId = keyof typeof MANNERS;

export const LEADERS: Record<CivId, MannerId> = {
  egypt: 'trader',
  rome: 'settler',
  mali: 'trader',
  japan: 'guardian',
  inca: 'conqueror',
  england: 'guardian',
  persia: 'conqueror',
  maurya: 'builder',
  greece: 'builder',
  china: 'scholar',
  ethiopia: 'guardian',
  ottomans: 'conqueror',
  france: 'scholar',
  khmer: 'builder',
  maya: 'builder',
  aztec: 'conqueror',
  korea: 'scholar',
  russia: 'settler',
  brazil: 'scholar',
  america: 'settler',
};
/** For a bot standing in for a person, whose own taste nobody knows. */
export const NEUTRAL: Manner = { ...EVEN, name: '', blurb: '' };
