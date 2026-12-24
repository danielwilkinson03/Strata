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
    story:
      'Many peoples honour their dead relatives. Families in China bring offerings to graves, Japan welcomes its ancestors at Obon, and in Madagascar the remains are wrapped in new cloth.',
    sources: wiki('Veneration_of_the_dead'),
  },
  'sacred-waters': {
    name: 'Sacred Waters',
    effects: { growth: 12 },
    story:
      'Rivers, lakes and springs are holy in many faiths. The Ganges is revered for its power to purify, and holy wells are visited in many countries.',
    sources: wiki('Sacred_waters'),
  },
  'harvest-festivals': {
    name: 'Harvest Festivals',
    effects: { everywhere: { food: 1 } },
    story:
      'People around the world celebrate the main harvest with a feast. India has Onam, Ethiopia Irreecha and China the Mid-Autumn Festival, each at its own time of year.',
    sources: wiki('Harvest_festival'),
  },
  pilgrimage: {
    name: 'Pilgrimage',
    effects: { routes: 1, everywhere: { gold: 1 } },
    story:
      'Pilgrims travel to a holy place, such as Mecca, Jerusalem, Varanasi, Bodh Gaya or Santiago de Compostela. In medieval Europe whole businesses grew up to serve them.',
    sources: wiki('Pilgrimage'),
  },
  'sacred-texts': {
    name: 'Sacred Texts',
    effects: { everywhere: { science: 1 }, people: 10 },
    story:
      'Among the oldest religious texts are the Kesh Temple Hymn from Sumer, of about 2600 BC, and the Rigveda, of about 1500 BC. Such texts guide belief, ritual and conduct.',
    sources: wiki('Religious_text'),
  },
  almsgiving: {
    name: 'Giving to the Poor',
    effects: { happiness: 1 },
    story:
      'Giving money, food or goods to people in need is a duty or a virtue in Buddhism, Christianity, Hinduism, Islam and Judaism.',
    sources: wiki('Alms'),
  },
  'sacred-architecture': {
    name: 'Sacred Architecture',
    effects: { making: { wonder: 12 }, everywherePercent: { culture: 5 } },
    story:
      'Temples, churches, mosques and stupas are among the most lasting buildings people have made. Some took centuries to build, and they were often the largest of their time.',
    sources: wiki('Sacred_architecture'),
  },
  'monastic-life': {
    name: 'Monastic Life',
    effects: { jobs: { scholar: { science: 1, culture: 1 } } },
    story:
      'Monks and nuns give up worldly aims to devote themselves to a spiritual life. Buddhism, Hinduism, Jainism and many Christian churches all have such communities.',
    sources: wiki('Monasticism'),
  },
  'sacred-art': {
    name: 'Sacred Art',
    effects: { treasures: 1, jobs: { artist: { culture: 1 } } },
    story:
      'Faith has inspired many kinds of art, from Christian icons used in private prayer to Islamic calligraphy and the sand mandalas that Tibetan monks build as an aid to meditation.',
    sources: wiki('Religious_art'),
  },
  'guardian-spirits': {
    name: 'Guardian Spirits',
    effects: { defence: 8 },
    story:
      'Many peoples have believed that a spirit or god watches over a place. Athena was the patron of Athens, and in China each city had a City God of its own.',
    sources: wiki('Tutelary_deity'),
  },
} as const satisfies Record<string, BeliefDef>;

export type BeliefId = keyof typeof DEFS;
export const BELIEFS: Record<BeliefId, BeliefDef> = DEFS;
export const BELIEF_IDS = Object.keys(DEFS) as BeliefId[];
