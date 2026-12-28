/** Ways to win besides conquest, and the space projects. Every `story` states only what `sources` say. */
import { wiki } from './effects.ts';
import type { TechId } from './techs.ts';

export interface VictoryDef {
  name: string;
  /** How to win this way. */
  blurb: string;
  story: string;
  sources: readonly string[];
}
const VICTORY_DEFS = {
  science: {
    name: 'Science victory',
    blurb: 'Be the first to land people on Mars. It takes four space projects, one after the other.',
    story:
      'Nobody has been to Mars yet. The flight takes about nine months one way, and the planets line up for it every 26 months. Fuel for the way home could be made there.',
    sources: wiki('Human_mission_to_Mars'),
  },
  culture: {
    name: 'Culture victory',
    blurb:
      'Once you have the Internet, make your culture the favourite in every other country still in the match.',
    story:
      'Joseph Nye made the term soft power popular in 1990. It means influencing others by attraction instead of force, through culture, values and policies.',
    sources: wiki('Soft_power'),
  },
  diplomacy: {
    name: 'Diplomatic victory',
    blurb: 'Be elected leader of the World Council twice in a row.',
    story:
      'The General Assembly of the United Nations first met in London on 10 January 1946, with 51 nations. Each member has one vote, and important questions need two thirds.',
    sources: wiki('United_Nations_General_Assembly'),
  },
} as const satisfies Record<string, VictoryDef>;
export type VictoryId = keyof typeof VICTORY_DEFS;
export const VICTORIES: Record<VictoryId, VictoryDef> = VICTORY_DEFS;
export const VICTORY_IDS = Object.keys(VICTORY_DEFS) as VictoryId[];

/**
 * Whether anyone can say how long a match will take. Science always moves on, so with it someone gets to Mars
 * sooner or later. Without it, countries can hold each other back for as long as they like.
 */
export const foreseeable = (wins: readonly VictoryId[]): boolean => wins.includes('science');

/** Checks a choice of victories that came from an app. Null if it is not one we know. */
export function parseVictories(v: unknown): VictoryId[] | null {
  if (!Array.isArray(v) || v.length > VICTORY_IDS.length) return null;
  return v.every((id) => (VICTORY_IDS as unknown[]).includes(id))
    ? VICTORY_IDS.filter((id) => v.includes(id))
    : null;
}

export interface ProjectDef {
  name: string;
  tech: TechId;
  cost: number;
  story: string;
  sources: readonly string[];
}
/** In the order they have to be done. */
const PROJECT_DEFS = {
  satellite: {
    name: 'First Satellite',
    tech: 'satellites',
    cost: 900,
    story:
      'Sputnik 1, a polished metal ball 58 cm across, reached orbit on 4 October 1957. It sent radio signals for 22 days and circled the Earth 1,440 times.',
    sources: wiki('Sputnik_1'),
  },
  moon: {
    name: 'Moon Landing',
    tech: 'spaceflight',
    cost: 1500,
    story:
      'Apollo 11 landed on 20 July 1969. Neil Armstrong and Buzz Aldrin walked on the Moon for about two and a half hours and brought back over 21 kg of rock and soil.',
    sources: wiki('Apollo_11'),
  },
  station: {
    name: 'Orbital Station',
    tech: 'reusable-rockets',
    cost: 2400,
    story:
      'The first part of the International Space Station was launched in 1998. People have lived aboard without a break since 2 November 2000.',
    sources: wiki('International_Space_Station'),
  },
  mars: {
    name: 'Mars Expedition',
    tech: 'mars-settlement',
    cost: 3600,
    story:
      'The farthest anyone has travelled is the Moon and the space around it. A crew for Mars would be on the way for about nine months.',
    sources: wiki('Human_mission_to_Mars'),
  },
} as const satisfies Record<string, ProjectDef>;
export type ProjectId = keyof typeof PROJECT_DEFS;
export const PROJECTS: Record<ProjectId, ProjectDef> = PROJECT_DEFS;
export const PROJECT_IDS = Object.keys(PROJECT_DEFS) as ProjectId[];
