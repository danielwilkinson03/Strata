/** Promises one country can make to another in a deal. Every `story` states only what its `sources` say. */
import { wiki } from './effects.ts';
import type { LawId } from './laws.ts';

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
  vote: {
    name: 'A vote on a rule',
    blurb: 'A promise to vote a certain way when the World Council next decides about rules.',
    story:
      'Over dinner in New York around 20 June 1790, Alexander Hamilton and James Madison struck a bargain. The states’ war debts would be taken over, and the capital would move to the Potomac.',
    sources: wiki('Compromise_of_1790'),
  },
  elect: {
    name: 'A vote for a leader',
    blurb: 'A promise to vote for one country when the World Council next elects its leader.',
    story:
      'Before the vote for Holy Roman Emperor in 1519, Charles of Spain and Francis I of France tried to outdo each other in bribing the electors. Charles was elected unanimously.',
    sources: wiki('1519_imperial_election'),
  },
} as const satisfies Record<string, VowDef>;

export type VowKind = keyof typeof DEFS;
export const VOWS: Record<VowKind, VowDef> = DEFS;
export const VOW_KINDS = Object.keys(DEFS) as VowKind[];

/**
 * A promise as a deal names it. An embargo also says against which seat, a vote for a leader names the seat to
 * elect, and a vote on a rule names the proposal and whether to vote for or against it.
 */
export type VowKey =
  'no-war' | 'no-spies' | `embargo:${number}` | `elect:${number}` | `yes:${LawId}` | `no:${LawId}`;
export const parseVow = (key: VowKey): { kind: VowKind; on?: number; law?: LawId; yes?: boolean } => {
  const [kind, about] = key.split(':') as [string, string | undefined];
  if (kind === 'yes' || kind === 'no') return { kind: 'vote', law: about as LawId, yes: kind === 'yes' };
  return about === undefined ? { kind: kind as VowKind } : { kind: kind as VowKind, on: Number(about) };
};
/** Whether two promises are about the same vote, so that nobody can make both. */
export function sameVote(a: VowKey, b: VowKey): boolean {
  const [x, y] = [parseVow(a), parseVow(b)];
  return x.kind === y.kind && (x.kind === 'elect' || (x.kind === 'vote' && x.law === y.law));
}
