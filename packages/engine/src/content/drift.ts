/**
 * Cities that change sides. A city that is unhappy, and lives closer to a stronger culture than to its own,
 * may join that country without a fight. What draws a city is worked out in `drift.ts`.
 */

/** Cities draw each other from this many tiles away. */
export const DRIFT_REACH = 10;
/** What a wonder adds to how strongly a city draws others, counted in citizens. */
export const WONDER_DRAW = 3;
/** How much more a capital draws, in percent. */
export const CAPITAL_DRAW = 50;
/** The city's own people count for this much of their size. They are the ones who can be won over. */
export const OWN_SHARE = 0.5;
/** Happiness a city loses for each quarter that a foreign culture is stronger than its own, and the most it can lose. */
export const LURE = { each: 0.25, most: 6 } as const;
/** How much stronger the ties to its own country are while soldiers of that country stand in the city, in percent. */
export const GUARD_TIES = 25;
/**
 * Turns an unhappy city takes to leave, at standard speed. It takes half as long in unrest, and never less than
 * `LEAST_DRIFT` steps, so that a warning always comes in time.
 */
export const DRIFT_TURNS = 15;
export const LEAST_DRIFT = 5;
/** Steps towards leaving in a turn, by mood. A happy city takes `CALM` steps back. */
export const DRIFT_STEPS = { unhappy: 1, unrest: 2 } as const;
export const CALM = 2;

/** Cities that really chose their country. States only what `sources` say. */
export const DRIFT_STORY =
  'It has happened. Mulhouse was tied to the Swiss Confederation, with France all around it. On 4 January 1798 its citizens voted, and the city became part of France. In 1955 the people of the Saar turned down a plan to stand apart from their neighbours. On 1 January 1957 the Saarland became a state of West Germany.';
export const DRIFT_SOURCES = [
  'https://en.wikipedia.org/wiki/Mulhouse',
  'https://en.wikipedia.org/wiki/1955_Saar_Statute_referendum',
] as const;
