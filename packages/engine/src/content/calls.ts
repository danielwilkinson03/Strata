/** What makes the world join forces against a country. Every `story` states only what its `sources` say. */
import { wiki } from './effects.ts';

export interface CallDef {
  name: string;
  /** What the coalition has to do. */
  aim: string;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  capital: {
    name: 'A fallen capital',
    aim: 'Free the capital that was taken. A member that takes it hands it back to its country, if that is still in the match.',
    story:
      'When Napoleon returned to power in 1815, the great powers of Europe formed the Seventh Coalition against him. Each pledged 150,000 men. He lost at Waterloo on 18 June.',
    sources: wiki('Hundred_Days'),
  },
  nuke: {
    name: 'A nuclear attack',
    aim: 'Take any one city from the country that used a nuclear weapon.',
    story:
      'The treaty of 2017 that bans nuclear weapons covers their use and also the threat of using them. 122 countries voted for it, one voted against and one abstained.',
    sources: wiki('Treaty_on_the_Prohibition_of_Nuclear_Weapons'),
  },
} as const satisfies Record<string, CallDef>;

export type CallId = keyof typeof DEFS;
export const CALLS: Record<CallId, CallDef> = DEFS;
