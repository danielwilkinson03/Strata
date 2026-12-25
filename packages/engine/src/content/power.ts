/**
 * How strong each country really was, for matches with realistic power. The levels are Claude's own reading of
 * history, for the land a country stands for and not only for the state it is named after. They are a judgement
 * and not a measurement. Each `story` states only what its `sources` say.
 */
import type { CivId } from './civs.ts';
import { type Effects, wiki } from './effects.ts';
import type { Prowess } from './strengths.ts';

export type PowerLevel = 0 | 1 | 2 | 3 | 4;
export const POWER_NAMES = [
  'Minor country',
  'Local power',
  'Regional power',
  'Great power',
  'Superpower',
] as const;

export interface PowerDef {
  /** One level for each era of the calendar. */
  levels: readonly [
    ancient: PowerLevel,
    classical: PowerLevel,
    medieval: PowerLevel,
    renaissance: PowerLevel,
    industrial: PowerLevel,
    modern: PowerLevel,
    atomic: PowerLevel,
    information: PowerLevel,
    future: PowerLevel,
  ];
  story: string;
  sources: readonly string[];
}

export const POWER: Record<CivId, PowerDef> = {
  egypt: {
    levels: [4, 2, 2, 1, 1, 1, 1, 1, 1],
    story:
      'The New Kingdom, between the 16th and the 11th century BC, was the most prosperous time for ancient Egypt and the peak of its power.',
    sources: wiki('New_Kingdom_of_Egypt'),
  },
  rome: {
    levels: [1, 4, 2, 2, 1, 2, 1, 1, 1],
    story:
      'Rome ruled the most land under Trajan, who reigned from AD 98 to 117: about 5 million square kilometres. Between a sixth and a quarter of all people are thought to have lived in its empire.',
    sources: wiki('Roman_Empire'),
  },
  mali: {
    levels: [0, 1, 3, 2, 0, 0, 0, 0, 1],
    story:
      'The Mali Empire lasted from about 1235 to 1610. At its peak it was the largest empire in West Africa, famous for the wealth of Mansa Musa.',
    sources: wiki('Mali_Empire'),
  },
  japan: {
    levels: [0, 1, 1, 2, 2, 3, 3, 3, 2],
    story:
      'In 1942 the Empire of Japan was at its largest, with at least 7.4 million square kilometres. Later, from the 1980s to 2010, Japan had the second largest economy in the world.',
    sources: wiki('List_of_largest_empires', 'Economy_of_Japan'),
  },
  inca: {
    levels: [1, 1, 2, 3, 1, 1, 0, 0, 1],
    story:
      'The Inca Empire was the largest in the Americas before Columbus. It took in much of western South America between 1438 and 1533.',
    sources: wiki('Inca_Empire'),
  },
  england: {
    levels: [0, 0, 1, 2, 4, 3, 2, 2, 2],
    story:
      'The British Empire was the largest in history, and the foremost power in the world for a century. In 1920 it covered 24% of all land.',
    sources: wiki('British_Empire'),
  },
  persia: {
    levels: [2, 3, 2, 2, 1, 0, 1, 1, 1],
    story:
      'The Achaemenid Empire, founded by Cyrus in 550 BC, stretched from the Balkans to the Indus Valley and covered about 5.5 million square kilometres.',
    sources: wiki('Achaemenid_Empire'),
  },
  maurya: {
    levels: [2, 3, 3, 3, 1, 1, 1, 2, 3],
    story:
      'India is estimated to have made about 32% of everything the world produced in AD 1 and 28% in 1000. By 1947 its share had fallen to 4%.',
    sources: wiki('Economic_history_of_India'),
  },
  greece: {
    levels: [2, 3, 2, 0, 0, 0, 0, 0, 0],
    story:
      'By the age of 30, Alexander the Great had created one of the largest empires in history, from Greece to Egypt and north-western India.',
    sources: wiki('Alexander_the_Great'),
  },
  china: {
    levels: [2, 3, 4, 3, 1, 0, 2, 4, 4],
    story:
      'Historians generally see the Tang dynasty, from 618 to 907, as a high point of Chinese civilisation. Today China has the second largest economy in the world and makes more goods than anyone else.',
    sources: wiki('Tang_dynasty', 'Economy_of_China'),
  },
  ethiopia: {
    levels: [1, 3, 2, 1, 1, 1, 0, 0, 1],
    story:
      'In the 3rd century the prophet Mani counted the Kingdom of Aksum among the four great powers of his time. Its coins have been found as far away as southern India.',
    sources: wiki('Kingdom_of_Aksum'),
  },
  ottomans: {
    levels: [1, 1, 2, 4, 2, 1, 1, 1, 1],
    story:
      'The Ottoman Empire became a global power in the 16th century, under Suleiman. It spanned much of south-eastern Europe, West Asia and North Africa.',
    sources: wiki('Ottoman_Empire'),
  },
  france: {
    levels: [0, 1, 2, 3, 3, 3, 2, 2, 2],
    story:
      'At its height in 1812, the French Empire of Napoleon had a population of over 44 million and dominated much of continental Europe.',
    sources: wiki('First_French_Empire'),
  },
  khmer: {
    levels: [0, 1, 3, 1, 0, 0, 0, 0, 0],
    story:
      'The Khmer Empire lasted from 802 to 1431. Angkor, with its network of waterways, was the most extensive city complex in the world before the industrial age.',
    sources: wiki('Khmer_Empire'),
  },
  maya: {
    levels: [1, 3, 2, 1, 0, 0, 0, 0, 0],
    story:
      'Tikal was the capital of one of the most powerful Maya kingdoms. At its height, from about 200 to 900, it dominated much of the Maya region.',
    sources: wiki('Tikal'),
  },
  aztec: {
    levels: [1, 2, 2, 3, 1, 1, 1, 1, 1],
    story:
      'The Aztec alliance of three cities, founded in 1428, controlled most of central Mexico at its height. The Spanish and their local allies defeated it in 1521.',
    sources: wiki('Aztec_Empire'),
  },
  korea: {
    levels: [0, 1, 2, 2, 0, 0, 1, 2, 2],
    story:
      'After the Korean War of 1950 to 1953, South Korea grew from an underdeveloped country into a highly developed one. People call it the Miracle on the Han River.',
    sources: wiki('Miracle_on_the_Han_River'),
  },
  russia: {
    levels: [0, 0, 1, 2, 3, 3, 4, 2, 2],
    story:
      'The Russian Empire covered 22.8 million square kilometres in 1895. After the Second World War, the Soviet Union was one of the two superpowers of the Cold War, until it broke up in 1991.',
    sources: wiki('List_of_largest_empires', 'Superpower'),
  },
  brazil: {
    levels: [0, 0, 0, 0, 1, 1, 2, 2, 2],
    story: 'Brazil has the largest economy in Latin America, and about the tenth largest in the world.',
    sources: wiki('Economy_of_Brazil'),
  },
  america: {
    levels: [0, 0, 0, 1, 3, 4, 4, 4, 4],
    story:
      'After the Second World War, the United States and the Soviet Union were the superpowers of the Cold War. When the Soviet Union broke up in 1991, the United States was left as the only one.',
    sources: wiki('Superpower'),
  },
};

/** How strong a country is now, and the era that belongs to. */
export interface Might {
  level: PowerLevel;
  era: number;
}
export const mightOf = (civ: CivId, era: number): Might => ({ level: POWER[civ].levels[era]!, era });

/** Percentages at each level in the first era. Cities gather more of their own as time passes, so they grow. */
const BOOST = [0, 4, 10, 20, 50] as const;
const GROWS = 0.5;
const SOLDIERS = [0, 4, 10, 18, 30] as const;

export function powerEffects({ level, era }: Might): Effects {
  if (!level) return {};
  const more = Math.round(BOOST[level] * (1 + GROWS * era));
  return {
    everywherePercent: { production: more, science: Math.round(more / 2), gold: more },
    growth: BOOST[level],
    happiness: Math.floor(level / 2),
    freeUnits: level * 2,
  };
}
/**
 * What happens on the turn a country rises or falls. People move to every city of a country that rises, and leave
 * those of one that falls: more of them later on, when cities are larger. A country that rises also sends out
 * Settlers from its capital, each with a soldier.
 */
export function shiftOf(from: PowerLevel, { level, era }: Might): { settlers: number; people: number } {
  // Between a minor country and a local power, nobody packs their bags.
  const steps = Math.max(1, level) - Math.max(1, from);
  return { settlers: Math.max(0, steps), people: steps * (1 + Math.floor(era / 2)) };
}
/** People never leave a city so far that fewer than these are left, unless it was smaller already. */
export const LAST_PEOPLE = 3;
export const powerProwess = ({ level }: Might): Prowess | undefined =>
  level ? { attack: SOLDIERS[level], defend: SOLDIERS[level] } : undefined;
