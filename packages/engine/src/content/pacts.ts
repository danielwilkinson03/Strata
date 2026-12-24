/** Agreements between two countries. Every `story` states only what its `sources` say. */
import { wiki } from './effects.ts';
import type { TechId } from './techs.ts';

export interface PactDef {
  name: string;
  /** Both countries need this. */
  tech?: TechId;
  /** What it does, in one or two plain sentences. */
  blurb: string;
  /** The most a country can have at once. */
  most?: number;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  peace: {
    name: 'Peace',
    blurb: 'Ends the war as the turn ends. Neither side can declare war on the other again for a while.',
    story:
      'Around 1259 BC, Ramesses II of Egypt and Hattusili III of the Hittites swore not to invade each other. A copy of their treaty hangs at the headquarters of the United Nations.',
    sources: wiki('Egyptian%E2%80%93Hittite_peace_treaty'),
  },
  borders: {
    name: 'Open borders',
    tech: 'writing',
    blurb: "Units of both countries may cross each other's land, and both spread their culture faster.",
    story:
      'Belgium, France, West Germany, Luxembourg and the Netherlands signed the Schengen Agreement in 1985, to end checks at the borders between them. The checks stopped in 1995.',
    sources: wiki('Schengen_Agreement'),
  },
  research: {
    name: 'Shared research',
    tech: 'universities',
    blurb: 'Both countries make 8% more science for as long as it lasts.',
    most: 2,
    story:
      'Sixty-seven countries studied the Earth together in the International Geophysical Year of 1957 and 1958. Sputnik 1 and Explorer 1 were launched during it.',
    sources: wiki('International_Geophysical_Year'),
  },
  alliance: {
    name: 'Alliance',
    tech: 'law-codes',
    blurb:
      "Allies see what the other sees and may cross each other's land. Whoever attacks one is at war with both. Allies cannot attack or spy on each other.",
    most: 2,
    story:
      'In their treaty of about 1259 BC, Egypt and the Hittites also promised to help each other. If another enemy attacked Hatti, Egypt was to send troops and chariots.',
    sources: wiki('Egyptian%E2%80%93Hittite_peace_treaty'),
  },
} as const satisfies Record<string, PactDef>;

export type PactId = keyof typeof DEFS;
export const PACTS: Record<PactId, PactDef> = DEFS;
export const PACT_IDS = Object.keys(DEFS) as PactId[];

/** Percentage of science that each research agreement adds. */
export const RESEARCH_BONUS = 8;
