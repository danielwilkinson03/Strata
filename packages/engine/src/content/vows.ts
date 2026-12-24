/** Promises one country can make to another in a deal. Every `story` states only what its `sources` say. */
import { wiki } from './effects.ts';

export interface VowDef {
  name: string;
  /** What it asks of whoever makes it, in one or two plain sentences. */
  blurb: string;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  'no-war': {
    name: 'No attack',
    blurb: 'A promise not to declare war. It can be broken, but everyone will remember.',
    story:
      'In Paris on 27 August 1928, fifteen countries signed the Kellogg–Briand Pact. They gave up war as a tool of national policy, and agreed to settle disputes only by peaceful means.',
    sources: wiki('Kellogg%E2%80%93Briand_Pact'),
  },
  'no-spies': {
    name: 'No spies',
    blurb: 'Spies come home and stay out of their cities. The promise is broken if one is caught there.',
    story:
      'In September 2015 the United States and China agreed that neither government would steal business secrets over computer networks to help its own companies.',
    sources: [
      'https://obamawhitehouse.archives.gov/the-press-office/2015/09/25/fact-sheet-president-xi-jinpings-state-visit-united-states',
    ],
  },
  embargo: {
    name: 'Join an embargo',
    blurb: 'Stops all trade with a third country, and does not start it again before the time is up.',
    story:
      'Around 432 BC, Athens shut the people of Megara out of the harbours and marketplaces of its empire. The ban was one of the disputes that came before the Peloponnesian War.',
    sources: wiki('Megarian_Decree'),
  },
} as const satisfies Record<string, VowDef>;

export type VowKind = keyof typeof DEFS;
export const VOWS: Record<VowKind, VowDef> = DEFS;
export const VOW_KINDS = Object.keys(DEFS) as VowKind[];

/** A promise as a deal names it. An embargo also says against which seat. */
export type VowKey = 'no-war' | 'no-spies' | `embargo:${number}`;
export const parseVow = (key: VowKey): { kind: VowKind; on?: number } =>
  key === 'no-war' || key === 'no-spies' ? { kind: key } : { kind: 'embargo', on: Number(key.slice(8)) };
