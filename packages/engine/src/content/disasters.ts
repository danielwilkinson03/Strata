import type { NaturalWonderId } from './natural.ts';
import type { SpeedId } from './speeds.ts';

export interface DisasterDef {
  name: string;
  /** Turns between the warning and the disaster, counting the turn it strikes on. */
  warning: number;
  /** How often it comes, compared with the others. */
  weight: number;
  /** How much more often it comes with each degree the world warms: 0.5 is half as often again. */
  warms: number;
  /** Health lost by units in the open, from least to most. */
  harm: readonly [number, number];
  /** Chance that an improvement is wrecked, and that the soil is richer afterwards. */
  wreck: number;
  soil: number;
  /** What a city inside it loses. */
  city?: { hp?: number; citizens?: number; food?: number };
  /** What a player sees coming. */
  signs: string;
  /** States only what `source` says. */
  story: string;
  source: string;
}

const DEFS = {
  flood: {
    name: 'Flood',
    warning: 1,
    weight: 5,
    warms: 0.5,
    harm: [15, 30],
    wreck: 0.5,
    soil: 0.6,
    city: { food: 0.5 },
    signs: 'The river is rising',
    story:
      'The yearly flood of the Nile left silt that kept its fields fertile. It ended when the Aswan High Dam was completed in 1970.',
    source: 'https://en.wikipedia.org/wiki/Flooding_of_the_Nile',
  },
  eruption: {
    name: 'Eruption',
    warning: 2,
    weight: 3,
    warms: 0,
    harm: [30, 50],
    wreck: 0.9,
    soil: 0.8,
    city: { hp: 30, citizens: 1 },
    signs: 'Smoke rises and the ground shakes',
    story:
      'The eruption of Tambora in 1815 was the largest in recorded history. The next year was called the year without a summer in Europe and North America.',
    source: 'https://en.wikipedia.org/wiki/Mount_Tambora',
  },
  drought: {
    name: 'Drought',
    warning: 1,
    weight: 4,
    warms: 0.5,
    harm: [0, 0],
    wreck: 0,
    soil: 0,
    signs: 'The rains have failed',
    story:
      'Drought came to the American plains in three waves in the 1930s. In ten years, about 3.5 million people moved away from the Dust Bowl.',
    source: 'https://en.wikipedia.org/wiki/Dust_Bowl',
  },
  hurricane: {
    name: 'Hurricane',
    warning: 1,
    weight: 4,
    warms: 0.7,
    harm: [20, 35],
    wreck: 0.35,
    soil: 0,
    city: { hp: 25 },
    signs: 'A great storm is gathering at sea',
    story:
      'Storms like this are called typhoons in East Asia. In 1281 one destroyed a Mongol fleet off Japan, where people called it the kamikaze, the divine wind.',
    source: 'https://en.wikipedia.org/wiki/Kamikaze_(typhoon)',
  },
  blizzard: {
    name: 'Blizzard',
    warning: 1,
    weight: 2,
    warms: -0.15,
    harm: [15, 30],
    wreck: 0,
    soil: 0,
    signs: 'The sky is heavy with snow',
    story:
      'In March 1888 a blizzard stopped the railways of the north-eastern United States and kept people indoors for up to a week.',
    source: 'https://en.wikipedia.org/wiki/Great_Blizzard_of_1888',
  },
  sandstorm: {
    name: 'Sandstorm',
    warning: 1,
    weight: 2,
    warms: 0.3,
    harm: [10, 25],
    wreck: 0.2,
    soil: 0,
    signs: 'A wall of dust stands on the horizon',
    story:
      'Herodotus wrote that a sandstorm buried an army of 50,000 men sent by the Persian king Cambyses. Many historians doubt that it happened.',
    source: 'https://en.wikipedia.org/wiki/Lost_Army_of_Cambyses',
  },
} as const satisfies Record<string, DisasterDef>;
export type DisasterKind = keyof typeof DEFS;
export const DISASTERS: Record<DisasterKind, DisasterDef> = DEFS;
export const DISASTER_KINDS = Object.keys(DEFS) as DisasterKind[];

/**
 * Chance that a new disaster begins each turn on a standard map. Shorter matches have fewer turns, so each
 * one brings more, but a turn there is also worth more, so a match sees fewer in all.
 */
export const DISASTER_PACE: Record<SpeedId, number> = { blitz: 0.5, quick: 0.42, standard: 0.33, epic: 0.28 };
/** Turns of a drought on standard speed, and the fewest it lasts at any speed. */
export const DROUGHT_TURNS = 6;
export const DROUGHT_LEAST = 3;
/** How much richer soil can get. Each step is one food. */
export const RICHEST_SOIL = 2;

export interface VolcanoDef {
  name: string;
  /** Where it really is: latitude, longitude. The Earth map uses this. */
  where: readonly [number, number];
  /** States only what `source` says. */
  story: string;
  source: string;
}
const VOLCANO_DEFS = {
  vesuvius: {
    name: 'Mount Vesuvius',
    where: [41, 14],
    story:
      'In the year 79 it destroyed the Roman cities of Pompeii and Herculaneum. It last erupted in 1944.',
    source: 'https://en.wikipedia.org/wiki/Mount_Vesuvius',
  },
  etna: {
    name: 'Mount Etna',
    where: [38, 15],
    story:
      "One of the world's most active volcanoes, about 3,400 metres high. Vineyards and orchards grow in the fertile soil on its lower slopes.",
    source: 'https://en.wikipedia.org/wiki/Mount_Etna',
  },
  hekla: {
    name: 'Hekla',
    where: [64, -20],
    story: "An Icelandic volcano that people in the Middle Ages called the 'Gateway to Hell'.",
    source: 'https://en.wikipedia.org/wiki/Hekla',
  },
  tambora: {
    name: 'Mount Tambora',
    where: [-8, 118],
    story:
      'Its eruption in 1815, in what is now Indonesia, was the largest in recorded history. 1816 became known as the year without a summer.',
    source: 'https://en.wikipedia.org/wiki/Mount_Tambora',
  },
  pinatubo: {
    name: 'Mount Pinatubo',
    where: [15, 120],
    story:
      'Its eruption in 1991 was the second largest on land in the 20th century. It was predicted, so tens of thousands of people in the Philippines had already left.',
    source: 'https://en.wikipedia.org/wiki/Mount_Pinatubo',
  },
  popocatepetl: {
    name: 'Popocatépetl',
    where: [19, -99],
    story: "An active volcano in Mexico, 5,393 metres high. Its Nahuatl name means 'smoking mountain'.",
    source: 'https://en.wikipedia.org/wiki/Popocat%C3%A9petl',
  },
  cotopaxi: {
    name: 'Cotopaxi',
    where: [-1, -78],
    story:
      'At 5,897 metres, the second-highest summit in Ecuador, and one of the few places near the equator with a glacier.',
    source: 'https://en.wikipedia.org/wiki/Cotopaxi',
  },
  'st-helens': {
    name: 'Mount St. Helens',
    where: [46, -122],
    story: 'On 18 May 1980 this volcano in the United States lost 400 metres of its height in one eruption.',
    source: 'https://en.wikipedia.org/wiki/Mount_St._Helens',
  },
  nyiragongo: {
    name: 'Mount Nyiragongo',
    where: [-2, 29],
    story:
      "Its crater has at times held the largest known lava lake. With its neighbour Nyamuragira it is behind 40% of Africa's recorded eruptions.",
    source: 'https://en.wikipedia.org/wiki/Mount_Nyiragongo',
  },
  klyuchevskaya: {
    name: 'Klyuchevskaya Sopka',
    where: [56, 161],
    story:
      'The highest volcano of Kamchatka, about 4,750 metres, and the largest active one in the Northern Hemisphere.',
    source: 'https://en.wikipedia.org/wiki/Volcanoes_of_Kamchatka',
  },
} as const satisfies Record<string, VolcanoDef>;
export type VolcanoId = keyof typeof VOLCANO_DEFS;
export const VOLCANOES: Record<VolcanoId, VolcanoDef> = VOLCANO_DEFS;
export const VOLCANO_IDS = Object.keys(VOLCANO_DEFS) as VolcanoId[];

/** Natural wonders that are volcanoes too. Kilimanjaro is not here, because it is dormant. */
export const FIERY_WONDERS: readonly NaturalWonderId[] = ['fuji', 'krakatoa', 'vatnajokull'];
