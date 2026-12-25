import type { Effects } from './effects.ts';
import type { YieldKey } from './terrain.ts';

/** Independent towns: real cities that ruled themselves for part of their history. */
export interface TownDef {
  name: string;
  /** What friends of the town gain most of. */
  gives: YieldKey;
  /** What only its ally gets, on top of that. No two towns give the same. */
  ally: { name: string; effects: Effects };
  /** States only what `source` says. */
  story: string;
  source: string;
}

const DEFS = {
  ragusa: {
    name: 'Ragusa',
    gives: 'gold',
    ally: { name: 'Ragusan shipowners', effects: { routes: 1 } },
    story: "A republic of traders and shipowners from 1358 to 1808, on the site of today's Dubrovnik.",
    source: 'https://en.wikipedia.org/wiki/Republic_of_Ragusa',
  },
  novgorod: {
    name: 'Novgorod',
    gives: 'production',
    ally: { name: 'Furs of Novgorod', effects: { happiness: 1 } },
    story:
      'A city-republic from 1136 to 1478, run by a public assembly. Its furs went west through the Hanseatic League.',
    source: 'https://en.wikipedia.org/wiki/Novgorod_Republic',
  },
  kilwa: {
    name: 'Kilwa',
    gives: 'gold',
    ally: { name: 'Ivory and spices', effects: { everywherePercent: { gold: 6 } } },
    story:
      'An island off Tanzania that grew rich between the 13th and 15th centuries by trading gold, ivory and spices.',
    source: 'https://en.wikipedia.org/wiki/Kilwa_Kisiwani',
  },
  malacca: {
    name: 'Malacca',
    gives: 'gold',
    ally: { name: 'Traders of the strait', effects: { jobs: { merchant: { gold: 2 } } } },
    story:
      'Founded around 1400 on the strait that bears its name, it drew traders from China, India, Persia and Arabia.',
    source: 'https://en.wikipedia.org/wiki/Malacca_Sultanate',
  },
  samarkand: {
    name: 'Samarkand',
    gives: 'science',
    ally: { name: 'Ulugh Beg’s observatory', effects: { jobs: { scholar: { science: 1 } } } },
    story: 'A great stop on the Silk Road, where Ulugh Beg built an observatory in the 1420s.',
    source: 'https://en.wikipedia.org/wiki/Samarkand',
  },
  palmyra: {
    name: 'Palmyra',
    gives: 'culture',
    ally: { name: 'Zenobia’s army', effects: { making: { unit: 15 } } },
    story: 'A caravan city in the Syrian Desert. Its queen, Zenobia, rebelled against Rome.',
    source: 'https://en.wikipedia.org/wiki/Palmyra',
  },
  cahokia: {
    name: 'Cahokia',
    gives: 'food',
    ally: { name: 'Maize, beans and squash', effects: { growth: 12 } },
    story:
      'A city of about 120 earth mounds beside the Mississippi, at its largest around 1100 and fed by maize, beans and squash.',
    source: 'https://en.wikipedia.org/wiki/Cahokia',
  },
  'great-zimbabwe': {
    name: 'Great Zimbabwe',
    gives: 'production',
    ally: { name: 'Walls without mortar', effects: { defence: 8 } },
    story:
      'Its stone walls, up to 11 metres high, were raised from the 11th century on without any mortar. It traded gold and ivory to the coast.',
    source: 'https://en.wikipedia.org/wiki/Great_Zimbabwe',
  },
  petra: {
    name: 'Petra',
    gives: 'culture',
    ally: { name: 'Dams and cisterns', effects: { everywhere: { food: 1 } } },
    story:
      'The Nabataean capital, on the incense trade routes. Dams, cisterns and channels let it thrive in the desert.',
    source: 'https://en.wikipedia.org/wiki/Petra',
  },
  'nan-madol': {
    name: 'Nan Madol',
    gives: 'culture',
    ally: { name: 'Builders in basalt', effects: { making: { wonder: 10 } } },
    story:
      'Ninety-two artificial islets of basalt and coral, linked by canals, off Pohnpei in Micronesia. The Saudeleur dynasty ruled from here.',
    source: 'https://en.wikipedia.org/wiki/Nan_Madol',
  },
  singapore: {
    name: 'Singapore',
    gives: 'science',
    ally: { name: 'Busy port', effects: { everywhere: { gold: 1, production: 1 } } },
    story: 'Independent since 9 August 1965, a city-state with one of the busiest ports in the world.',
    source: 'https://en.wikipedia.org/wiki/Singapore',
  },
  geneva: {
    name: 'Geneva',
    gives: 'science',
    ally: { name: 'City of refuge', effects: { people: 20 } },
    story: 'A republic from 1534, known as a refuge for Protestants and for its watchmaking and publishing.',
    source: 'https://en.wikipedia.org/wiki/Republic_of_Geneva',
  },
} as const satisfies Record<string, TownDef>;

export type TownId = keyof typeof DEFS;
export const TOWNS: Record<TownId, TownDef> = DEFS;
export const TOWN_IDS = Object.keys(DEFS) as TownId[];
