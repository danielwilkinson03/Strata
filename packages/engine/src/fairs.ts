/**
 * World's Fairs and Olympic Games: when they are held, and what a country's work is worth. These rules only
 * read the match, so the server, the bots and the app all get the same answers. `turn/fairs.ts` changes things
 * as the turn ends.
 */
import {
  FAIR_IDS,
  FAIR_MARKS,
  FAIRS,
  type FairId,
  type FairMedal,
  type FairShare,
  HELP_STEP,
  MOST_HELP,
} from './content/fairs.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import { featCounter } from './feats.ts';
import type { GameState } from './types.ts';

/** An event that countries are giving work to. */
export interface OpenFair {
  fair: FairId;
  /** The first turn on which work can be given, and the last. */
  since: number;
  until: number;
  /** What each seat's cities could make in a turn when it began. */
  base: number[];
  /** Work each seat has given so far. */
  work: number[];
}
export interface FairPlace {
  seat: number;
  work: number;
  medal: FairMedal | null;
}
export interface FairResult {
  fair: FairId;
  turn: number;
  /** Everyone who gave something, best first. */
  places: FairPlace[];
}
export interface Fairs {
  open: OpenFair | null;
  held: FairResult[];
}
/** A medal a country won. What it does stops after a while, but it counts for the score for good. */
export interface FairWin {
  fair: FairId;
  medal: FairMedal;
  /** The last turn of the celebrations. */
  until: number;
}
export const noFairs = (): Fairs => ({ open: null, held: [] });

/** The first and last turn on which work can be given to an event. */
export const fairTurns = (id: FairId, turnLimit: number): { since: number; until: number } => ({
  since: Math.round(FAIRS[id].from * turnLimit) + 1,
  until: Math.round(FAIRS[id].to * turnLimit),
});
/** How many turns a medal's effects last. */
export const partyTurns = (speed: SpeedId): number => Math.round(SPEEDS[speed].turns * 0.1);

/**
 * The event that begins next, and when. A match that started before there were any joins one that is already
 * under way only if at least half of its turns are left.
 */
export function nextFair(
  s: Pick<GameState, 'turn' | 'turnLimit' | 'fairs'>,
): { fair: FairId; since: number; until: number } | null {
  for (const fair of FAIR_IDS) {
    if (s.fairs.open?.fair === fair || s.fairs.held.some((h) => h.fair === fair)) continue;
    const { since, until } = fairTurns(fair, s.turnLimit);
    const from = Math.max(since, s.turn + 1);
    if ((until - from + 1) * 2 >= until - since + 1) return { fair, since: from, until };
  }
  return null;
}

/** Percentage added to a country's work by what it has done. */
export function helpFor(state: GameState, seat: number, fair: FairId): number {
  const { feat, step } = FAIRS[fair];
  return Math.min(MOST_HELP, Math.floor(featCounter(state, seat)(feat) / step) * HELP_STEP);
}

/** The work it takes for each medal, except that gold also has to be the most. */
export function medalMarks(open: OpenFair, seat: number): { silver: number; bronze: number } {
  const all = open.base[seat]! * (open.until - open.since + 1);
  return { silver: Math.ceil(all * FAIR_MARKS.silver), bronze: Math.ceil(all * FAIR_MARKS.bronze) };
}

/** The part of its production a country gives now, in percent. */
export const givenShare = (state: GameState, seat: number): FairShare =>
  state.fairs.open ? (state.players[seat]?.giving ?? 0) : 0;
