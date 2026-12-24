import type { YieldKey } from './terrain.ts';

/** Independent towns: real cities that ruled themselves for part of their history. */
export interface TownDef {
  name: string;
  /** What friends of the town gain most of. */
  gives: YieldKey;
  /** States only what `source` says. */
  story: string;
  source: string;
}

const DEFS = {
  ragusa: {
    name: 'Ragusa',
    gives: 'gold',
    story: "A republic of traders and shipowners from 1358 to 1808, on the site of today's Dubrovnik.",
    source: 'https://en.wikipedia.org/wiki/Republic_of_Ragusa',
  },
  novgorod: {
    name: 'Novgorod',
    gives: 'production',
    story:
      'A city-republic from 1136 to 1478, run by a public assembly. Its furs went west through the Hanseatic League.',
    source: 'https://en.wikipedia.org/wiki/Novgorod_Republic',
  },
  kilwa: {
    name: 'Kilwa',
    gives: 'gold',
    story:
      'An island off Tanzania that grew rich between the 13th and 15th centuries by trading gold, ivory and spices.',
    source: 'https://en.wikipedia.org/wiki/Kilwa_Kisiwani',
  },
  malacca: {
    name: 'Malacca',
    gives: 'gold',
    story:
      'Founded around 1400 on the strait that bears its name, it drew traders from China, India, Persia and Arabia.',
    source: 'https://en.wikipedia.org/wiki/Malacca_Sultanate',
  },
  samarkand: {
    name: 'Samarkand',
    gives: 'science',
    story: 'A great stop on the Silk Road, where Ulugh Beg built an observatory in the 1420s.',
    source: 'https://en.wikipedia.org/wiki/Samarkand',
  },
  palmyra: {
    name: 'Palmyra',
    gives: 'culture',
    story: 'A caravan city in the Syrian Desert. Its queen, Zenobia, rebelled against Rome.',
    source: 'https://en.wikipedia.org/wiki/Palmyra',
  },
  cahokia: {
    name: 'Cahokia',
    gives: 'food',
    story:
      'A city of about 120 earth mounds beside the Mississippi, at its largest around 1100 and fed by maize, beans and squash.',
    source: 'https://en.wikipedia.org/wiki/Cahokia',
  },
  'great-zimbabwe': {
    name: 'Great Zimbabwe',
    gives: 'production',
    story:
      'Its stone walls, up to 11 metres high, were raised from the 11th century on without any mortar. It traded gold and ivory to the coast.',
    source: 'https://en.wikipedia.org/wiki/Great_Zimbabwe',
  },
  petra: {
    name: 'Petra',
    gives: 'culture',
    story:
      'The Nabataean capital, on the incense trade routes. Dams, cisterns and channels let it thrive in the desert.',
    source: 'https://en.wikipedia.org/wiki/Petra',
  },
  'nan-madol': {
    name: 'Nan Madol',
    gives: 'culture',
    story:
      'Ninety-two artificial islets of basalt and coral, linked by canals, off Pohnpei in Micronesia. The Saudeleur dynasty ruled from here.',
    source: 'https://en.wikipedia.org/wiki/Nan_Madol',
  },
  singapore: {
    name: 'Singapore',
    gives: 'science',
    story: 'Independent since 9 August 1965, a city-state with one of the busiest ports in the world.',
    source: 'https://en.wikipedia.org/wiki/Singapore',
  },
  geneva: {
    name: 'Geneva',
    gives: 'science',
    story: 'A republic from 1534, known as a refuge for Protestants and for its watchmaking and publishing.',
    source: 'https://en.wikipedia.org/wiki/Republic_of_Geneva',
  },
} as const satisfies Record<string, TownDef>;

export type TownId = keyof typeof DEFS;
export const TOWNS: Record<TownId, TownDef> = DEFS;
export const TOWN_IDS = Object.keys(DEFS) as TownId[];
