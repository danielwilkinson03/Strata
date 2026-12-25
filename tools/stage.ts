/**
 * Matches that bots have played on for a while, as the start of a staged scene. Which map comes out, and who does
 * well on it, changes with nearly every rule, so nothing here may count on luck.
 */
import { createMatch, DEFAULT_RULES, type GameState, nextStep, runStep, seededRng } from '@strata/engine';

/** How many maps to try before the scene itself must be at fault. */
const TRIES = 8;

/** Something this map does not have, while the next one may. */
export class Unsuitable extends Error {}

/** What a scene needs from its map, or the next map is tried. */
export function need<T>(found: T | null | undefined | false, what: string): T {
  if (found === undefined || found === null || found === false)
    throw new Unsuitable(`The scene needs ${what}`);
  return found;
}

/**
 * Lets bots play a quick match up to a turn, at peace, so that all five countries are still there. The scene then
 * sets its own wars and treaties. Only a map without what the scene needs is passed over: any other error counts.
 */
export function stageMatch<T>(
  seed: number,
  turn: (s: GameState) => number,
  scene: (s: GameState, rng: () => number) => T,
): T {
  for (let n = 0; ; n++) {
    const rng = seededRng(seed + n);
    // A crisis opens a panel of its own, and has its own play-through.
    const s = createMatch({ speed: 'quick', seats: [], rules: { ...DEFAULT_RULES, crises: false } }, rng);
    // A truce is the game's own rule that nobody may declare war.
    s.pacts = s.players.flatMap(({ seat: b }) =>
      Array.from({ length: b }, (_, a) => ({
        kind: 'truce' as const,
        pair: [a, b] as [number, number],
        since: 1,
        until: s.turnLimit + 1,
      })),
    );
    const until = turn(s);
    while (s.turn < until && !s.ending) runStep(s, nextStep(s)!, rng);
    try {
      need(!s.ending && s.players.every((p) => p.alive), 'five countries in a match that goes on');
      s.pacts = [];
      return scene(s, rng);
    } catch (error) {
      if (!(error instanceof Unsuitable) || n + 1 >= TRIES) throw error;
      console.log(`Map ${seed + n} does not suit: ${error.message}. Trying another.`);
    }
  }
}
