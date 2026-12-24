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
    story: 'TODO chiefdom',
    sources: wiki('Chiefdom'),
  },
  kingship: {
    name: 'Kingship',
    tech: 'law-codes',
    slots: 2,
    effects: { capital: { production: 2, culture: 2 } },
    story: 'TODO kingship',
    sources: wiki('Sumerian_King_List'),
  },
  'direct-democracy': {
    name: 'Direct Democracy',
    tech: 'philosophy',
    slots: 2,
    effects: { everywhere: { science: 1, culture: 1 } },
    story: 'TODO direct-democracy',
    sources: wiki('Athenian_democracy'),
  },
  republic: {
    name: 'Republic',
    tech: 'currency',
    slots: 2,
    effects: { everywhere: { gold: 2 }, making: { building: 10 } },
    story: 'TODO republic',
    sources: wiki('Roman_Republic'),
  },
  feudalism: {
    name: 'Feudal Realm',
    tech: 'castles',
    slots: 3,
    effects: { defence: 6, freeUnits: 4, everywhere: { food: 1 } },
    story: 'TODO feudalism',
    sources: wiki('Feudalism'),
  },
  'merchant-republic': {
    name: 'Merchant Republic',
    tech: 'guilds',
    slots: 3,
    effects: { routes: 1, everywherePercent: { gold: 15 } },
    story: 'TODO merchant-republic',
    sources: wiki('Republic_of_Venice'),
  },
  'absolute-monarchy': {
    name: 'Absolute Monarchy',
    tech: 'gunpowder',
    slots: 4,
    effects: { freeUnits: 4, capital: { production: 8, culture: 6 }, making: { wonder: 15 } },
    story: 'TODO absolute-monarchy',
    sources: wiki('Absolute_monarchy'),
  },
  'constitutional-monarchy': {
    name: 'Constitutional Monarchy',
    tech: 'printing-press',
    slots: 4,
    effects: { happiness: 1, everywhere: { gold: 2, culture: 2 } },
    story: 'TODO constitutional-monarchy',
    sources: wiki('Constitutional_monarchy'),
  },
  'federal-republic': {
    name: 'Federal Republic',
    tech: 'economics',
    slots: 5,
    effects: { everywherePercent: { gold: 10, science: 10 }, people: 20 },
    story: 'TODO federal-republic',
    sources: wiki('Constitution_of_the_United_States'),
  },
  'communist-state': {
    name: 'Communist State',
    tech: 'industrialization',
    slots: 5,
    effects: { everywherePercent: { production: 15 }, freeUnits: 4 },
    story: 'TODO communist-state',
    sources: wiki('Communist_state'),
  },
  'military-rule': {
    name: 'Military Rule',
    tech: 'combustion',
    slots: 5,
    effects: { making: { unit: 25 }, freeUnits: 10, defence: 10 },
    story: 'TODO military-rule',
    sources: wiki('Military_dictatorship'),
  },
  'welfare-state': {
    name: 'Welfare State',
    tech: 'antibiotics',
    slots: 6,
    effects: { happiness: 2, growth: 15, everywhere: { science: 3 } },
    story: 'TODO welfare-state',
    sources: wiki('Welfare_state'),
  },
  'union-of-nations': {
    name: 'Union of Nations',
    tech: 'satellites',
    slots: 7,
    effects: { routes: 2, everywherePercent: { gold: 15, culture: 15 } },
    story: 'TODO union-of-nations',
    sources: wiki('European_Union'),
  },
  'digital-democracy': {
    name: 'Digital Democracy',
    tech: 'internet',
    slots: 7,
    effects: { everywherePercent: { science: 15, gold: 10 }, happiness: 1 },
    story: 'TODO digital-democracy',
    sources: wiki('Electronic_voting_in_Estonia'),
  },
} as const satisfies Record<string, GovernmentDef>;

export type GovernmentId = keyof typeof DEFS;
export const GOVERNMENTS: Record<GovernmentId, GovernmentDef> = DEFS;
export const GOVERNMENT_IDS = Object.keys(DEFS) as GovernmentId[];
