/**
 * Ways to run a country, each modelled on real ones. Every `story` states only what its `sources` say. The
 * game effects are ours, and are not a judgement on the real thing.
 */
import { type Effects, wiki } from './effects.ts';
import type { TechId } from './techs.ts';

export interface GovernmentDef {
  name: string;
  tech?: TechId;
  /** Policies that can be in force at once. */
  slots: number;
  effects: Effects;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  chiefdom: {
    name: 'Chiefdom',
    slots: 1,
    effects: {},
    story:
      'A chief leads several communities, with more order than a tribe but less than a state. The chief’s standing comes from family ties, so it is inherited rather than earned.',
    sources: wiki('Chiefdom'),
  },
  kingship: {
    name: 'Kingship',
    tech: 'law-codes',
    slots: 2,
    effects: { capital: { production: 2, culture: 2 } },
    story:
      'The Sumerian King List, whose oldest known copy is about 4,000 years old, says kingship came down from heaven to the city of Eridu. Rulers used the list to back their claim to power.',
    sources: wiki('Sumerian_King_List'),
  },
  'direct-democracy': {
    name: 'Direct Democracy',
    tech: 'philosophy',
    slots: 2,
    effects: { everywhere: { science: 1, culture: 1 } },
    story:
      'From about the 6th century BC, free adult men of Athens voted in person in the Assembly, usually by a show of hands. Most officials were chosen by lot. Women, slaves and foreigners had no vote.',
    sources: wiki('Athenian_democracy'),
  },
  republic: {
    name: 'Republic',
    tech: 'currency',
    slots: 2,
    effects: { everywhere: { gold: 3 }, making: { building: 10 } },
    story:
      'By tradition the Romans drove out their king in 509 BC. In his place they elected two consuls, who served for one year and could each block the other. The Republic lasted until 27 BC.',
    sources: wiki('Roman_Republic'),
  },
  feudalism: {
    name: 'Feudal Realm',
    tech: 'castles',
    slots: 3,
    effects: { defence: 6, freeUnits: 4, everywhere: { food: 2, production: 1 } },
    story:
      'In much of Europe from the 9th to the 15th century, a lord granted land to a vassal in return for military service and counsel, and gave him protection.',
    sources: wiki('Feudalism'),
  },
  'merchant-republic': {
    name: 'Merchant Republic',
    tech: 'guilds',
    slots: 3,
    effects: { routes: 1, everywherePercent: { gold: 15 } },
    story:
      'Venice grew rich on trade across the eastern Mediterranean. Its head of state, the doge, was chosen for life through a long series of elections and drawings of lots, and his oath limited his power.',
    sources: wiki('Republic_of_Venice'),
  },
  'absolute-monarchy': {
    name: 'Absolute Monarchy',
    tech: 'gunpowder',
    slots: 4,
    effects: {
      freeUnits: 4,
      capital: { production: 10, culture: 8 },
      everywhere: { production: 1 },
      making: { wonder: 15 },
    },
    story:
      'The monarch is the only source of political power, with no constitution or parliament as a check. Louis XIV of France held the power to make laws, carry them out and judge by them.',
    sources: wiki('Absolute_monarchy'),
  },
  'constitutional-monarchy': {
    name: 'Constitutional Monarchy',
    tech: 'printing-press',
    slots: 4,
    effects: { happiness: 1, everywhere: { gold: 4, culture: 3 } },
    story:
      'The monarch acts within a constitution and does not decide alone. In England, the revolution of 1688 led to limits on the crown in laws such as the Bill of Rights of 1689.',
    sources: wiki('Constitutional_monarchy'),
  },
  'federal-republic': {
    name: 'Federal Republic',
    tech: 'economics',
    slots: 5,
    effects: { everywherePercent: { gold: 10, science: 10 }, people: 20 },
    story:
      'The Constitution of the United States was signed in Philadelphia in 1787 and took effect in 1789. It splits power between Congress, a president and the courts, and shares it with the states.',
    sources: wiki('Constitution_of_the_United_States'),
  },
  'communist-state': {
    name: 'Communist State',
    tech: 'industrialization',
    slots: 5,
    effects: { everywherePercent: { production: 20 }, freeUnits: 4 },
    story:
      'A single communist party rules and the state plans the economy and owns its industry. The first such state was Soviet Russia, at the end of 1917.',
    sources: wiki('Communist_state'),
  },
  'military-rule': {
    name: 'Military Rule',
    tech: 'combustion',
    slots: 6,
    effects: { making: { unit: 20 }, freeUnits: 8, defence: 12, everywhere: { production: 3 } },
    story:
      'A member of the armed forces holds supreme power, most often after a coup. Governments of this kind were common in Latin America in the 19th century and again during the Cold War.',
    sources: wiki('Military_dictatorship'),
  },
  'welfare-state': {
    name: 'Welfare State',
    tech: 'antibiotics',
    slots: 6,
    effects: { happiness: 2, growth: 15, everywhere: { science: 4, food: 1 } },
    story:
      'The state protects the health and living standards of its people. Germany under Bismarck brought in health insurance in 1883, accident insurance in 1884 and old age pensions in 1889.',
    sources: wiki('Welfare_state'),
  },
  'union-of-nations': {
    name: 'Union of Nations',
    tech: 'satellites',
    slots: 6,
    effects: { routes: 2, everywherePercent: { gold: 18, culture: 20 }, everywhere: { culture: 3 } },
    story:
      'The treaty that founded the European Union came into force on 1 November 1993. Its 27 member countries share a single market, and their citizens elect its parliament directly every five years.',
    sources: wiki('European_Union'),
  },
  'digital-democracy': {
    name: 'Digital Democracy',
    tech: 'internet',
    slots: 6,
    effects: { everywherePercent: { science: 18, gold: 10 }, happiness: 1 },
    story:
      'In 2005 Estonia held the first legally binding elections with voting over the internet. In its 2023 parliamentary election, more than half of all votes were cast online.',
    sources: wiki('Electronic_voting_in_Estonia'),
  },
} as const satisfies Record<string, GovernmentDef>;

export type GovernmentId = keyof typeof DEFS;
export const GOVERNMENTS: Record<GovernmentId, GovernmentDef> = DEFS;
export const GOVERNMENT_IDS = Object.keys(DEFS) as GovernmentId[];
