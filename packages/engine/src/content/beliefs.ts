/**
 * Beliefs: practices found in many faiths and cultures. The game never names, ranks or judges a real
 * religion. Every `story` states only what its `sources` say. The game effects are ours.
 */
import { type Effects, wiki } from './effects.ts';

export interface BeliefDef {
  name: string;
  effects: Effects;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  'ancestor-rites': {
    name: 'Honouring Ancestors',
    effects: { everywhere: { culture: 1 } },
    story: 'TODO ancestor-rites',
    sources: wiki('Veneration_of_the_dead'),
  },
  'sacred-waters': {
    name: 'Sacred Waters',
    effects: { growth: 12 },
    story: 'TODO sacred-waters',
    sources: wiki('Sacred_waters'),
  },
  'harvest-festivals': {
    name: 'Harvest Festivals',
    effects: { everywhere: { food: 1 } },
    story: 'TODO harvest-festivals',
    sources: wiki('Harvest_festival'),
  },
  pilgrimage: {
    name: 'Pilgrimage',
    effects: { routes: 1, everywhere: { gold: 1 } },
    story: 'TODO pilgrimage',
    sources: wiki('Pilgrimage'),
  },
  'sacred-texts': {
    name: 'Sacred Texts',
    effects: { everywhere: { science: 1 }, people: 10 },
    story: 'TODO sacred-texts',
    sources: wiki('Religious_text'),
  },
  almsgiving: {
    name: 'Giving to the Poor',
    effects: { happiness: 1 },
    story: 'TODO almsgiving',
    sources: wiki('Alms'),
  },
  'sacred-architecture': {
    name: 'Sacred Architecture',
    effects: { making: { wonder: 12 }, everywherePercent: { culture: 5 } },
    story: 'TODO sacred-architecture',
    sources: wiki('Sacred_architecture'),
  },
  'monastic-life': {
    name: 'Monastic Life',
    effects: { jobs: { scholar: { science: 1, culture: 1 } } },
    story: 'TODO monastic-life',
    sources: wiki('Monasticism'),
  },
  'sacred-art': {
    name: 'Sacred Art',
    effects: { treasures: 1, jobs: { artist: { culture: 1 } } },
    story: 'TODO sacred-art',
    sources: wiki('Religious_art'),
  },
  'guardian-spirits': {
    name: 'Guardian Spirits',
    effects: { defence: 8 },
    story: 'TODO guardian-spirits',
    sources: wiki('Tutelary_deity'),
  },
} as const satisfies Record<string, BeliefDef>;

export type BeliefId = keyof typeof DEFS;
export const BELIEFS: Record<BeliefId, BeliefDef> = DEFS;
export const BELIEF_IDS = Object.keys(DEFS) as BeliefId[];
