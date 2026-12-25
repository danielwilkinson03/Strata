/**
 * Crises: a plague, or peoples on the move. One comes at the end of some eras and touches every country at the
 * same time. How each country deals with it on the map decides what it gains from it.
 */
import type { BuildingId } from './buildings.ts';
import type { Effects } from './effects.ts';

export type CrisisKind = 'plague' | 'peoples';
export const CRISIS_KINDS: readonly CrisisKind[] = ['plague', 'peoples'];

/** The eras that end in one: Classical, Renaissance and Modern. */
export const CRISIS_ERAS = [1, 3, 5] as const;
export type CrisisEra = (typeof CRISIS_ERAS)[number];

export interface CrisisStory {
  name: string;
  /** What everyone hears before it begins. */
  omen: string;
  /** States only what `source` says. */
  story: string;
  source: string;
}

export const CRISES: Record<CrisisKind, Record<CrisisEra, CrisisStory>> = {
  plague: {
    1: {
      name: 'A plague from the ports',
      omen: 'Sailors speak of a sickness in distant harbours.',
      story:
        'In 541 a plague was reported at Pelusium, near Suez. Rats on the grain ships from Egypt carried it to Constantinople, where the emperor Justinian caught it himself and recovered.',
      source: 'https://en.wikipedia.org/wiki/Plague_of_Justinian',
    },
    3: {
      name: 'A ship under quarantine',
      omen: 'A merchant ship has come in with sick people aboard.',
      story:
        'In 1720 a ship from Sidon was put under quarantine at Marseille. Merchants wanted its silk and cotton for a fair and pressed to have that lifted. In two years about 50,000 of the 90,000 people of the city died. A wall with guard posts was built to keep the plague in.',
      source: 'https://en.wikipedia.org/wiki/Great_Plague_of_Marseille',
    },
    5: {
      name: 'The great influenza',
      omen: 'Hospitals report a fever that spreads faster than any before it.',
      story:
        'From 1918 to 1920 influenza infected about 500 million people, nearly a third of the world. Closing schools and theatres and banning gatherings could halve the number of deaths, if it was done early and kept up.',
      source: 'https://en.wikipedia.org/wiki/Spanish_flu',
    },
  },
  peoples: {
    1: {
      name: 'Peoples at the river',
      omen: 'Travellers tell of whole peoples leaving their homes.',
      story:
        'In 376 the Goths fled from the Huns and asked for asylum at the Danube. Roman officials sold the food that was meant for them, and they rose in revolt. The emperor Valens fell at Adrianople in 378. Peace came in 382, when they were given land.',
      source: 'https://en.wikipedia.org/wiki/Gothic_War_(376%E2%80%93382)',
    },
    3: {
      name: 'Driven out for their faith',
      omen: 'Families are packing what they can carry and taking to the roads.',
      story:
        'In 1685 Frederick William of Brandenburg invited the Huguenots of France with land, building materials and years without taxes. About 20,000 came, and they helped his country recover from the Thirty Years’ War.',
      source: 'https://en.wikipedia.org/wiki/Edict_of_Potsdam',
    },
    5: {
      name: 'People without a country',
      omen: 'Borders are being redrawn, and many no longer have a home behind them.',
      story:
        'From 1922 the League of Nations gave refugees without a state a travel document, the Nansen passport. About 450,000 were issued. Marc Chagall and Igor Stravinsky each held one.',
      source: 'https://en.wikipedia.org/wiki/Nansen_passport',
    },
  },
};

/** All in turns at standard speed, with the fewest at any speed. */
export const CRISIS_TURNS = [14, 6] as const;
export const OMEN_TURNS = [4, 2] as const;

// ---- Plague ----

/** One city in this many falls ill at the start, in every country alike. */
export const FIRST_ILL = 4;
/** How long a city is ill. Healers make each turn count twice. */
export const ILL_TURNS = [8, 4] as const;
/** A citizen dies after every so many turns without healers. */
export const ALONE_TURNS = 2;
/** Cities this small lose nobody. */
export const SMALLEST = 2;
/** Percent of its work that a city loses while it is ill, and while its gates are closed. */
export const ILL_WORK = 20;
export const SHUT_WORK = 10;
/** How far it spreads without trade. */
export const NEAR = 5;
/** Chance each turn, at standard speed, that an ill city passes it on. */
export const CATCH = { trade: 0.35, near: 0.12 } as const;
/** Each of these makes a city less likely to catch it. A country's own version of one counts too. */
export const HEALTHY: readonly BuildingId[] = [
  'aqueduct',
  'baths',
  'anatomy-theatre',
  'vaccination-clinic',
  'sewers',
  'hospital',
];
export const HEALTHY_SHARE = 0.65;
/** One group of Healers for this many cities, and the most a country gets. */
export const HEALERS_PER = 3;
export const MOST_HEALERS = 4;

// ---- Peoples on the move ----

/** One people for this many cities, and the most that come to one country. */
export const FOLK_PER = 2;
export const MOST_FOLK = 5;
/** Steps they start from the city they are heading for, from the farthest to the nearest. */
export const FOLK_FAR = 8;
export const FOLK_NEAR = 3;
export const FOLK_STEPS = 2;
/** A city takes in peoples from this near, and grows by this many citizens. */
export const WELCOME_RANGE = 4;
export const WELCOME_SIZE = 2;
/** Part of `AMOUNTS.gold` that a home for them costs. */
export const WELCOME_PRICE = 1.5;
/** Turns beside a soldier until they have been seen safely on, and turns without help until they rise up. */
export const GUIDE_TURNS = [3, 2] as const;
export const PATIENCE = [5, 3] as const;

// ---- What comes of it ----

export type CrisisGrade = 'well' | 'fair' | 'poor';
/** The least share of all cases that must go well. */
export const GRADES = { well: 2 / 3, fair: 1 / 3 } as const;
/** Turns that the reward lasts, at standard speed. */
export const RELIEF_TURNS = 25;
/** What a country learned from it. Nobody is worse off for having done badly. */
export const RELIEF: Record<CrisisKind, Record<CrisisGrade, Effects>> = {
  plague: {
    well: { growth: 20, everywherePercent: { science: 12 } },
    fair: { growth: 10, everywherePercent: { science: 6 } },
    poor: {},
  },
  peoples: {
    well: { happiness: 1, everywherePercent: { culture: 12, production: 5 } },
    fair: { everywherePercent: { culture: 8 } },
    poor: {},
  },
};
