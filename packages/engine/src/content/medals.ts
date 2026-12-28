/**
 * Medals, handed out when a match is over. They are for fun: they add nothing to a score. How each one is
 * measured is in `medals.ts`.
 */
export interface MedalDef {
  name: string;
  /** What it is given for. */
  blurb: string;
  /** What the winner did, with the number where it says #. `one` is for the number 1. */
  many: string;
  one?: string;
  /**
   * Too little to be worth a medal. For Standard speed, if it is `paced`. Chosen so that a match between Hard
   * bots hands out between about four and twelve.
   */
  least: number;
  paced?: true;
  /** Counted in turns, so it can only be compared as a share of the match. */
  turns?: true;
  /** What the record for it is called in the hall of fame, if it keeps one. */
  record?: string;
}
const MEDAL_DEFS = {
  conqueror: {
    name: 'Conqueror',
    blurb: 'Captured the most cities',
    many: '# cities captured',
    least: 3,
    record: 'Most cities captured',
  },
  veteran: {
    name: 'Battle-Hardened',
    blurb: 'Won the most battles',
    many: '# battles won',
    least: 60,
    paced: true,
  },
  peace: {
    name: 'Long Peace',
    blurb: 'Went the longest without a war against another country, for at least half the match',
    many: '# turns of peace',
    least: 0.5,
    turns: true,
    record: 'Longest peace',
  },
  builder: {
    name: 'Master Builder',
    blurb: 'Finished the most world wonders',
    many: '# world wonders finished',
    least: 18,
    record: 'Most world wonders',
  },
  metropolis: {
    name: 'Great City',
    blurb: 'Ruled the largest city at the end',
    many: 'A city of # citizens',
    least: 32,
    record: 'Largest city',
  },
  pathfinder: {
    name: 'Pathfinder',
    blurb: 'Was the first to find the most rivers, mountains, deserts and natural wonders',
    many: '# places found first',
    least: 12,
  },
  pioneer: {
    name: 'Ahead of the Times',
    blurb: 'Was the first to enter the most eras',
    many: 'First into # eras',
    least: 6,
  },
  patron: {
    name: 'Friend of Genius',
    blurb: 'Attracted the most great people',
    many: '# great people',
    least: 12,
  },
  curator: {
    name: 'Curator',
    blurb: 'Owned the most treasures at the end',
    many: '# treasures',
    least: 12,
  },
  dealmaker: {
    name: 'Deal Maker',
    blurb: 'Made the most deals with other countries',
    many: '# deals made',
    least: 30,
    paced: true,
  },
  trusted: {
    name: 'Good Name',
    blurb: 'Was the most trusted country at the end',
    many: 'Trust of # out of 100',
    least: 85,
  },
  spymaster: {
    name: 'Spymaster',
    blurb: 'Completed the most spy missions',
    many: '# missions completed',
    least: 35,
    paced: true,
  },
  hunter: {
    name: 'Bane of Raiders',
    blurb: 'Cleared the most raider camps',
    many: '# raider camps cleared',
    least: 6,
    paced: true,
  },
  driven: {
    name: 'Driven',
    blurb: 'Reached the most personal goals',
    many: '# goals reached',
    least: 4,
  },
  thunder: {
    name: 'Thunder from the Sky',
    blurb: 'Launched the most nuclear weapons. Not everyone would be proud of it',
    one: '1 nuclear weapon launched',
    many: '# nuclear weapons launched',
    least: 1,
  },
  comeback: {
    name: 'From Last to First',
    blurb: 'Won the match after being in last place with more than a third of it gone',
    many: 'Still last on turn #',
    least: 1,
  },
  phoenix: {
    name: 'Phoenix',
    blurb: 'Lost at least three cities and still finished in the top two',
    many: '# cities lost along the way',
    least: 3,
  },
  finish: {
    name: 'Photo Finish',
    blurb: 'Won with a score no more than 3% away from the next country',
    one: '1 point apart',
    many: '# points apart',
    least: 0,
  },
} as const satisfies Record<string, MedalDef>;
export type MedalId = keyof typeof MEDAL_DEFS;
export const MEDALS: Record<MedalId, MedalDef> = MEDAL_DEFS;
export const MEDAL_IDS = Object.keys(MEDAL_DEFS) as MedalId[];

export const isMedal = (id: unknown): id is MedalId => typeof id === 'string' && Object.hasOwn(MEDALS, id);
export const medalText = (id: MedalId, n: number): string => {
  const { one, many } = MEDALS[id];
  return n === 1 && one ? one : many.replace('#', `${n}`);
};
