/**
 * Governors: a few people a country can put in charge of its most important cities. Each has one speciality
 * and gets better with every turn in office. `governors.ts` says how many there are and what they do.
 */
import type { Gains } from './districts.ts';
import { wiki } from './effects.ts';
import type { YieldKey } from './terrain.ts';

/** What a governor does for the city they are in. */
export interface Post {
  /** Made by the city, before its percentages. */
  gains?: Partial<Gains>;
  percent?: Partial<Record<YieldKey, number>>;
  /** Percentage added to spare food. */
  growth?: number;
  /** Percentage added to production of one kind of thing. */
  making?: Partial<Record<'unit' | 'building' | 'wonder', number>>;
  /** Taken from the chance in a hundred that a foreign spy succeeds here. */
  vigilance?: number;
}
export interface GovernorDef {
  name: string;
  /** What they are good for, in a few words. */
  blurb: string;
  /** One for each rank. A higher rank takes the place of the one before it. */
  ranks: readonly [Post, Post, Post];
  story: string;
  sources: readonly string[];
}

export const GOVERNORS = {
  provider: {
    name: 'Provider',
    blurb: 'Food and growth',
    ranks: [
      { gains: { food: 2 }, growth: 10 },
      { gains: { food: 4 }, growth: 20 },
      { gains: { food: 6 }, growth: 30 },
    ],
    story:
      'Li Bing governed Shu for the state of Qin in the 3rd century BC. His works at Dujiangyan held back floods and watered the fields all year round, and they are still in use.',
    sources: wiki('Li_Bing_(Qin)'),
  },
  builder: {
    name: 'Builder',
    blurb: 'Production, buildings and wonders',
    ranks: [
      { percent: { production: 5 }, making: { building: 10, wonder: 5 } },
      { percent: { production: 10 }, making: { building: 20, wonder: 10 } },
      { percent: { production: 15 }, making: { building: 30, wonder: 15 } },
    ],
    story:
      'Georges-Eugène Haussmann was prefect of the Seine from 1853 to 1870. He cut wide boulevards through Paris, and by 1869 its sewers were four times as long as in 1852.',
    sources: wiki("Haussmann's_renovation_of_Paris"),
  },
  merchant: {
    name: 'Merchant',
    blurb: 'Gold',
    ranks: [
      { gains: { gold: 2 }, percent: { gold: 10 } },
      { gains: { gold: 4 }, percent: { gold: 20 } },
      { gains: { gold: 6 }, percent: { gold: 30 } },
    ],
    story:
      'Richard Whittington, who dealt in silks and velvets, was Lord Mayor of London four times and lent money to three kings. His fortune paid for almshouses, drains and a library.',
    sources: wiki('Richard_Whittington'),
  },
  scholar: {
    name: 'Astronomer',
    blurb: 'Science',
    ranks: [
      { gains: { science: 1 }, percent: { science: 10 } },
      { gains: { science: 2 }, percent: { science: 20 } },
      { gains: { science: 3 }, percent: { science: 30 } },
    ],
    story:
      'Ulugh Beg was sixteen when his father gave him Samarkand in 1409. He opened a college and an observatory there, and his star catalogue gives the places of 992 stars.',
    sources: ['https://mathshistory.st-andrews.ac.uk/Biographies/Ulugh_Beg/'],
  },
  poet: {
    name: 'Poet',
    blurb: 'Culture and faith',
    ranks: [
      { gains: { culture: 1, faith: 1 }, percent: { culture: 10 } },
      { gains: { culture: 2, faith: 2 }, percent: { culture: 20 } },
      { gains: { culture: 3, faith: 3 }, percent: { culture: 30 } },
    ],
    story:
      'The poet Su Shi was prefect of Hangzhou. In 1089 he had a causeway with six bridges built across West Lake from the silt dredged out of it. It still bears his name.',
    sources: wiki('Su_Shi', 'West_Lake'),
  },
  judge: {
    name: 'Judge',
    blurb: 'Happiness, and few chances for spies',
    ranks: [
      { gains: { happiness: 2 }, vigilance: 10 },
      { gains: { happiness: 3 }, vigilance: 20 },
      { gains: { happiness: 4 }, vigilance: 30 },
    ],
    story:
      'Bao Zheng was prefect of Kaifeng, the capital of Song China, from 1057 to 1058. He let people bring their complaints straight to him, past clerks thought to be corrupt.',
    sources: wiki('Bao_Zheng'),
  },
  defender: {
    name: 'Defender',
    blurb: 'Walls and trained soldiers',
    ranks: [
      { gains: { defence: 8, xp: 5 }, making: { unit: 10 } },
      { gains: { defence: 14, xp: 10 }, making: { unit: 15 } },
      { gains: { defence: 20, xp: 15 }, making: { unit: 20 } },
    ],
    story:
      'Vauban planned the citadel of Lille for Louis XIV, and called it the queen of citadels. It was built from 1667 to 1670. He directed the building of 37 new fortresses in all.',
    sources: wiki('Citadel_of_Lille', 'Vauban'),
  },
} as const satisfies Record<string, GovernorDef>;
export type GovernorId = keyof typeof GOVERNORS;
export const GOVERNOR_IDS = Object.keys(GOVERNORS) as GovernorId[];
export const governorDef = (id: GovernorId): GovernorDef => GOVERNORS[id];

/** A country may appoint another governor when it reaches each of these eras. */
export const OFFICE_ERAS = [1, 2, 3, 5, 7] as const;
/** Turns in office before each rank, on standard speed. */
export const RANK_TURNS = [0, 25, 70] as const;
/** Turns until a governor who was sent to a city takes office, on standard speed. */
export const TRAVEL_TURNS = 3;
