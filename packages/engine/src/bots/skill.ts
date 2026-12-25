/**
 * How well bots play, chosen when a match is made. A harder bot thinks better. It never gets extra gold,
 * cheaper goods or a look at anything hidden, so every level plays by the same rules as a person.
 */
export interface Skill {
  name: string;
  blurb: string;
  /** How far it misjudges what something is worth: 0 is never, 1 is wildly. */
  noise: number;
  /** How keen it is to settle new land. */
  growth: number;
  /** How much it values a place for a city close by, over a better one far away. Low values make Settlers wander. */
  haste: number;
  /** Share of its spare gold it puts to use each turn. */
  spending: number;
  /** Plans several units together: shared targets, gathering before an attack, guards for settlers. */
  teamwork: boolean;
  /** Works out what a discovery leads to, and gives every building time to pay for itself. */
  foresight: boolean;
  /** Multiplies how readily it starts a war. */
  daring: number;
}

export const DIFFICULTIES = {
  easy: {
    name: 'Easy',
    blurb: 'Slow to grow, careless in battle and seldom starts a war. Good for a first match.',
    noise: 0.9,
    growth: 0.45,
    haste: 1.2,
    spending: 0.25,
    teamwork: false,
    foresight: false,
    daring: 0.25,
  },
  normal: {
    name: 'Normal',
    blurb: 'Builds steadily and defends itself, but wastes some chances.',
    noise: 0.6,
    growth: 0.6,
    haste: 3,
    spending: 0.4,
    teamwork: true,
    foresight: false,
    daring: 0.6,
  },
  hard: {
    name: 'Hard',
    blurb: 'Settles quickly, plans ahead and attacks together when it sees a weakness.',
    noise: 0.1,
    growth: 1,
    haste: 6,
    spending: 1,
    teamwork: true,
    foresight: true,
    daring: 1,
  },
} as const satisfies Record<string, Skill>;

export type Difficulty = keyof typeof DIFFICULTIES;
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as Difficulty[];
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';
export const isDifficulty = (v: unknown): v is Difficulty =>
  typeof v === 'string' && Object.hasOwn(DIFFICULTIES, v);
