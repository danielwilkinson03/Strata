/**
 * Golden and dark ages. In every era of the calendar a country earns fame with great deeds. When the era ends,
 * its fame decides what kind of age the next one is. The code calls the deeds glories, because "deeds" are what
 * countries remember of each other, and "feats" are what helps with technologies.
 *
 * Every `story` states only what its `sources` say. The game effects are ours.
 */
import { type Effects, wiki } from './effects.ts';
import type { PlainFeat } from './feats.ts';

export type AgeKind = 'steady' | 'golden' | 'renewal' | 'dark';

export interface AgeDef {
  name: string;
  blurb: string;
  effects: Effects;
  /** How many focuses a country chooses for it. */
  picks: number;
}
export const AGE_KINDS = {
  steady: {
    name: 'Steady age',
    blurb: 'Life goes on as it did.',
    effects: {},
    picks: 0,
  },
  golden: {
    name: 'Golden age',
    blurb: 'Your people are proud of what they have done. Choose what this age is remembered for.',
    effects: { happiness: 1 },
    picks: 1,
  },
  renewal: {
    name: 'Age of renewal',
    blurb: 'From a dark age straight into the light. It is a golden age with two focuses instead of one.',
    effects: { happiness: 1 },
    picks: 2,
  },
  dark: {
    name: 'Dark age',
    blurb: 'Little was done that anyone will remember. Choose how your people get through it.',
    effects: { happiness: -1, everywherePercent: { gold: -5, culture: -5 } },
    picks: 1,
  },
} as const satisfies Record<AgeKind, AgeDef>;
export const ageDef = (kind: AgeKind): AgeDef => AGE_KINDS[kind];

/** Every great deed brings this much more fame during a dark age. */
export const DARK_FAME = 1;

// ---- Focuses to choose from ----

export interface FocusDef {
  name: string;
  /** The ages it belongs to. */
  for: 'bright' | 'dark';
  /** Grows with the eras, because by then cities have many other percentages. */
  effects: (era: number) => Effects;
  story: string;
  sources: readonly string[];
}
const FOCUS_DEFS = {
  learning: {
    name: 'Age of learning',
    for: 'bright',
    effects: (era) => ({ everywherePercent: { science: 8 + 2 * era } }),
    story:
      'In the Islamic Golden Age, the House of Wisdom in Baghdad drew scholars from across the Muslim world. Many works of antiquity that might have been lost were translated there.',
    sources: wiki('Islamic_Golden_Age'),
  },
  arts: {
    name: 'Age of the arts',
    for: 'bright',
    effects: (era) => ({ everywherePercent: { culture: 10 + 2 * era }, people: 20 }),
    story:
      'The Dutch Golden Age spans roughly the 17th century. By one rough estimate, over 1.3 million Dutch pictures were painted in the 20 years after 1640 alone.',
    sources: wiki('Dutch_Golden_Age_painting'),
  },
  trade: {
    name: 'Age of trade',
    for: 'bright',
    effects: (era) => ({ everywherePercent: { gold: 10 + 2 * era }, routes: 1 }),
    story:
      'Song China was the first in the world to issue true paper money. Its sea trade reached the Hindu world, the Islamic world and East Africa, and made merchants rich.',
    sources: wiki('Song_dynasty'),
  },
  building: {
    name: 'Age of builders',
    for: 'bright',
    effects: (era) => ({ making: { building: 15 + 2 * era, wonder: 10 + era } }),
    story:
      'Pericles began the project that raised most of what still stands on the Acropolis of Athens, including the Parthenon. It showed the glory of the city and gave its people work.',
    sources: wiki('Pericles'),
  },
  plenty: {
    name: 'Age of plenty',
    for: 'bright',
    effects: (era) => ({ growth: 20 + 2 * era, happiness: 1 }),
    story:
      'Song officials gave peasants across China a quick-growing rice from the kingdom of Champa. It could be harvested twice in a season, and helped to feed over 100 million people.',
    sources: wiki('Champa_rice'),
  },
  might: {
    name: 'Age of might',
    for: 'bright',
    effects: (era) => ({ making: { unit: 20 + era }, freeUnits: 3 + Math.floor(era / 2), defence: 5 + era }),
    story:
      'Suleiman the Magnificent ruled the Ottoman Empire from 1520 to 1566. Its fleet dominated the seas from the Mediterranean to the Red Sea, while its culture entered a golden age.',
    sources: wiki('Suleiman_the_Magnificent'),
  },

  books: {
    name: 'Save the books',
    for: 'dark',
    effects: (era) => ({ everywherePercent: { science: 5 + era } }),
    story:
      'Carolingian workshops made over 100,000 manuscripts in the 9th century. Much of the Latin literature we can still read survives only because their scribes copied it.',
    sources: wiki('Carolingian_Renaissance'),
  },
  walls: {
    name: 'Hold the walls',
    for: 'dark',
    effects: (era) => ({ defence: 8 + 2 * era, freeUnits: 2 + Math.floor(era / 2), making: { unit: 10 } }),
    story:
      'Viking raids led Alfred the Great to build a network of fortified places, the burhs. No English farm or village was meant to be more than 20 miles from one.',
    sources: wiki('Burh'),
  },
  soil: {
    name: 'Mend the land',
    for: 'dark',
    effects: (era) => ({ growth: 15 + 2 * era, everywherePercent: { production: 3 + era } }),
    story:
      'In the 1930s dust storms stripped the Great Plains of their soil. Farmers learned new ways to plough, over 200 million trees were planted, and by 1938 much less soil blew away.',
    sources: wiki('The_Dust_Bowl'),
  },
  abroad: {
    name: 'Look abroad',
    for: 'dark',
    effects: (era) => ({ routes: 1 + Math.floor(era / 4), people: 20 }),
    story:
      'From 1871 to 1873 leaders of Japan travelled through the United States and Europe to study industry, politics and schools. What they saw inspired changes at home.',
    sources: wiki('Iwakura_Mission'),
  },
} as const satisfies Record<string, FocusDef>;
export type FocusId = keyof typeof FOCUS_DEFS;
export const FOCUSES: Record<FocusId, FocusDef> = FOCUS_DEFS;
export const FOCUS_IDS = Object.keys(FOCUSES) as FocusId[];

// ---- Great deeds ----

export interface GloryDef {
  /** What it takes, as an instruction. `many` has the number where it says #. */
  text: string;
  many?: string;
  fame: number;
  /** Added for the first of its kind that a country does. */
  first?: number;
  /** Reached at each of these counts of a feat, at standard speed. Otherwise the news tells of it. */
  steps?: { feat: PlainFeat; at: readonly number[] };
}
const GLORY_DEFS = {
  wonder: { text: 'Finish a world wonder', fame: 3, first: 2 },
  voyage: { text: 'Explore all the way round the world', fame: 4 },
  project: { text: 'Complete a space project', fame: 3 },
  leader: { text: 'Be elected leader of the World Council', fame: 3 },
  coalition: { text: 'Succeed with a coalition', fame: 3 },
  goal: { text: 'Reach a personal goal', fame: 3 },
  conquest: { text: 'Capture a city that was never yours', fame: 3 },
  welcome: { text: 'Have a city that was never yours join you by choice', fame: 3 },
  landmark: { text: 'Find a natural wonder', fame: 2 },
  person: { text: 'Attract a great person', fame: 2, first: 1 },
  era: { text: 'Enter a new era', fame: 2 },
  ally: { text: 'Win an independent town as an ally', fame: 2 },
  favourite: { text: 'Become the favourite culture in another country', fame: 2 },
  everyone: { text: 'Meet every country', fame: 2 },
  realm: { text: '', many: 'Have # cities', fame: 2, steps: { feat: 'cities', at: [3, 6, 9, 12, 16] } },
  metropolis: {
    text: '',
    many: 'Grow one city to # citizens',
    fame: 2,
    steps: { feat: 'metropolis', at: [8, 12, 16, 20, 25] },
  },
  battles: { text: '', many: 'Win # battles', fame: 2, steps: { feat: 'battles', at: [5, 15, 40, 80, 150] } },
  routes: { text: '', many: 'Run # trade routes', fame: 1, steps: { feat: 'routes', at: [2, 5, 9, 14] } },
  fleet: { text: '', many: 'Have # warships', fame: 1, steps: { feat: 'ships', at: [1, 5] } },
  wings: { text: '', many: 'Have # aircraft', fame: 1, steps: { feat: 'aircraft', at: [1, 5] } },
  place: { text: 'Be the first to find a river, range or desert with a name', fame: 1 },
  camp: { text: 'Clear a raider camp', fame: 1 },
  treasure: { text: 'Dig up a treasure, or have one made', fame: 1 },
  pact: { text: 'Sign a treaty you never had with that country', fame: 1 },
  crisis: { text: 'Come through a crisis well', fame: 3 },
  mission: { text: 'Complete a kind of spy mission for the first time', fame: 1 },
} as const satisfies Record<string, GloryDef>;
export type GloryId = keyof typeof GLORY_DEFS;
export const GLORIES: Record<GloryId, GloryDef> = GLORY_DEFS;
export const GLORY_IDS = Object.keys(GLORIES) as GloryId[];

// ---- How much fame it takes ----

/**
 * Fame that a golden age takes at the end of each era, before anything below counts. It is the same at every
 * speed: a short match has fewer turns to an era, but its deeds come faster.
 */
export const GOLDEN_FAME = [9, 23, 22, 25, 23, 20, 20, 19] as const;
/** Added for each city the country has when the era begins. */
export const FAME_PER_CITY = 0.6;
/**
 * How much it matters what the country did in the era before. Its people expect more after a great era and
 * less after a poor one, so that a leader is not carried from one golden age to the next.
 */
export const EXPECTED_SHARE = 0.5;
/** Less than this part of what a golden age takes brings a dark age. */
export const DARK_SHARE = 0.6;
/** What the age a country is in adds to that. */
export const FAME_AFTER = { steady: 0, golden: 1, renewal: 1, dark: -1 } as const satisfies Record<
  AgeKind,
  number
>;
