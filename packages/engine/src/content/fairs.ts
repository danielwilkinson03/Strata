/**
 * World's Fairs and Olympic Games: events that every country can put work into, held on dates known from the
 * start. Every `story` states only what its `sources` say.
 */
import { type Effects, wiki } from './effects.ts';
import type { Feat } from './feats.ts';

export interface FairDef {
  name: string;
  /** Decides what the prizes do. */
  kind: 'games' | 'fair';
  /** Preparations run between these shares of the match. */
  from: number;
  to: number;
  /** What helps a country here: each `step` of this feat makes its work count for more. */
  feat: Feat;
  step: number;
  /** That in words: "Every two countries or towns you have met". */
  help: string;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  olympia: {
    name: 'Games of Olympia',
    kind: 'games',
    from: 0.13,
    to: 0.19,
    feat: 'neighbours',
    step: 2,
    help: 'Every two countries or independent towns you have met',
    story:
      'The first Olympic Games are traditionally dated to 776 BC. They were held every four years, a truce was kept while they lasted, and winners were crowned with olive leaves.',
    sources: wiki('Ancient_Olympic_Games'),
  },
  'great-exhibition': {
    name: 'Great Exhibition',
    kind: 'fair',
    from: 0.45,
    to: 0.51,
    feat: 'luxuries',
    step: 1,
    help: 'Every kind of luxury you have',
    story:
      'From 1 May to 15 October 1851, six million people came to the Crystal Palace in Hyde Park, London. Part of the money left over founded what is now the Victoria and Albert Museum.',
    sources: wiki('Great_Exhibition'),
  },
  olympics: {
    name: 'Olympic Games',
    kind: 'games',
    from: 0.56,
    to: 0.62,
    feat: 'building:amphitheatre',
    step: 2,
    help: 'Every two Amphitheatres in your cities',
    story:
      'The Olympic Games came back in Athens from 6 to 15 April 1896, mostly in the Panathenaic Stadium. Winners got a silver medal, an olive branch and a diploma. Those who came third got nothing.',
    sources: wiki('1896_Summer_Olympics'),
  },
  expo: {
    name: 'World Expo',
    kind: 'fair',
    from: 0.67,
    to: 0.73,
    feat: 'pacts',
    step: 1,
    help: 'Every treaty you have, apart from truces,',
    story:
      'Expo ’70 in Suita, beside Osaka, had the theme “Progress and Harmony for Mankind” and counted over 64 million visitors in six months. Many came to see a Moon rock brought back by Apollo 12.',
    sources: wiki('Expo_%2770'),
  },
  'world-olympics': {
    name: 'Olympic Games of All Nations',
    kind: 'games',
    from: 0.77,
    to: 0.82,
    feat: 'building:stadium',
    step: 1,
    help: 'Every Stadium in your cities',
    story:
      'At the 2012 Games in London, more than 10,000 athletes took part, and for the first time women competed in every sport. London was the first city to host the modern Games three times.',
    sources: wiki('2012_Summer_Olympics'),
  },
} as const satisfies Record<string, FairDef>;

export type FairId = keyof typeof DEFS;
export const FAIRS: Record<FairId, FairDef> = DEFS;
/** In the order in which they are held. */
export const FAIR_IDS = Object.keys(DEFS) as FairId[];

/** Best first. */
export const FAIR_MEDALS = ['gold', 'silver', 'bronze'] as const;
export type FairMedal = (typeof FAIR_MEDALS)[number];

/** What a medal does while the celebrations last. */
export const FAIR_PRIZES: Record<FairDef['kind'], Record<FairMedal, Effects>> = {
  games: {
    gold: { happiness: 3, growth: 30 },
    silver: { happiness: 2, growth: 20 },
    bronze: { happiness: 1, growth: 10 },
  },
  fair: {
    gold: { everywherePercent: { science: 12, culture: 18 } },
    silver: { everywherePercent: { science: 8, culture: 12 } },
    bronze: { everywherePercent: { science: 4, culture: 6 } },
  },
};
/** What a medal adds to the score, for good. */
export const FAIR_SCORE: Record<FairMedal, number> = { gold: 14, silver: 8, bronze: 4 };
/** Votes in the World Council for each gold medal, for good. */
export const FAIR_VOTES = 1;

/**
 * The work a medal takes, as a share of everything a country's cities would make over the whole event, judged
 * by what they could make when it began. So a small country can win one as well as a large one. Gold goes to whoever
 * gave the most work, among those who gave enough for silver.
 */
export const FAIR_MARKS = { silver: 0.3, bronze: 0.12 } as const;

/** Shares of its production a country can give, in percent. */
export const FAIR_SHARES = [0, 10, 25, 50] as const;
export type FairShare = (typeof FAIR_SHARES)[number];

/** Percentage each step of an event's feat adds to a country's work, and the most it can add. */
export const HELP_STEP = 10;
export const MOST_HELP = 50;
