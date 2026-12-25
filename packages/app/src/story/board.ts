/**
 * Plans the film of a finished match: which moments it stops at, and when each turn passes. Everything is worked
 * out from the story alone, so the same match always gives the same film and any second of it can be drawn by itself.
 */
import type { Moment, View } from '@strata/engine';

/** What the film needs from a finished match. */
export type Finished = Pick<View, 'grid' | 'players' | 'turn' | 'turnLimit' | 'speed' | 'world' | 'seat'> & {
  story: NonNullable<View['story']>;
  history: NonNullable<View['history']>;
  medals: NonNullable<View['medals']>;
  ending: NonNullable<View['ending']>;
};
export const finished = (view: View): Finished | null =>
  view.story?.frames.length && view.history && view.medals && view.ending ? (view as Finished) : null;

/** A stop at one turn, with the moments that belong to it. The most important comes first. */
export interface Beat {
  turn: number;
  /** When it starts and when the calendar moves on again, in milliseconds. */
  from: number;
  to: number;
  moments: Moment[];
}
export interface Board {
  length: number;
  first: number;
  last: number;
  beats: Beat[];
  /** From here on, the film shows how the match ended. */
  end: number;
}

const LONGEST = 60_000;
const OPENING = 1_600;
export const ENDING = 5_000;
const HOLD = 1_700;
const MOST_BEATS = 20;
/** The most time a turn without a stop takes, so that a short story is not dragged out. */
const SLOWEST_TURN = 220;

const WEIGHT: Record<Moment['what'], number> = {
  fallen: 10,
  nuke: 9,
  coalition: 8,
  return: 7,
  took: 6,
  leader: 5,
  war: 5,
  project: 5,
  era: 4,
  given: 4,
  joined: 6,
  wonder: 4,
  capital: 3,
  peace: 3,
  natural: 2,
};
const weightOf = (m: Moment): number =>
  WEIGHT[m.what] + (m.what === 'project' && m.project === 'mars' ? 4 : 0);

/** Picks the moments worth a stop: the greatest ones, of different kinds, spread out, and some of every country. */
function choose(all: readonly Moment[], first: number, last: number): number[] {
  const gap = Math.max(1, Math.floor((last - first) / (MOST_BEATS * 1.6)));
  const turns: number[] = [];
  const seen = new Map<string, number>();
  const fits = (m: Moment) =>
    m.turn >= first && m.turn <= last && turns.every((t) => t !== m.turn && Math.abs(t - m.turn) >= gap);
  const worth = (m: Moment) => weightOf(m) / (1 + 0.4 * (seen.get(m.what) ?? 0));
  const take = (from: readonly Moment[]): boolean => {
    const best = from.filter(fits).reduce<Moment | null>((a, b) => (a && worth(a) >= worth(b) ? a : b), null);
    if (!best) return false;
    turns.push(best.turn);
    seen.set(best.what, (seen.get(best.what) ?? 0) + 1);
    return true;
  };
  const opening = all.find((m) => m.what === 'capital');
  if (opening) take([opening]);
  for (let round = 0; round < 2; round++)
    for (const seat of new Set(all.map((m) => m.seat))) take(all.filter((m) => m.seat === seat));
  while (turns.length < MOST_BEATS && take(all));
  return turns.sort((a, b) => a - b);
}

export function plan({ story, turn: last }: Pick<Finished, 'story' | 'turn'>): Board {
  const first = story.frames[0]!.t;
  const turns = choose(story.moments, first, last);
  const travel = Math.min(
    LONGEST - OPENING - ENDING - turns.length * HOLD,
    Math.max(1, last - first) * SLOWEST_TURN,
  );
  const perTurn = travel / Math.max(1, last - first);
  const beats = turns.map((turn, i) => {
    const from = OPENING + (turn - first) * perTurn + i * HOLD;
    const moments = story.moments.filter((m) => m.turn === turn).sort((a, b) => weightOf(b) - weightOf(a));
    return { turn, from, to: from + HOLD, moments };
  });
  const end = OPENING + travel + turns.length * HOLD;
  return { length: end + ENDING, first, last, beats, end };
}

/** The turn at a time in the film, with the part of it that has passed. */
export function turnAt(board: Board, ms: number): number {
  const { first, last, beats, end } = board;
  if (ms >= end) return last;
  let [turn, from] = [first, OPENING];
  for (const b of beats) {
    if (ms < b.from) {
      const share = Math.max(0, ms - from) / Math.max(1, b.from - from);
      return turn + (b.turn - turn) * share;
    }
    if (ms <= b.to) return b.turn;
    [turn, from] = [b.turn, b.to];
  }
  return turn + ((last - turn) * Math.max(0, ms - from)) / Math.max(1, end - from);
}

/** A caption stays readable while the calendar already moves on, until the next one or for this long. */
const LINGER = 1_100;
export function beatAt(board: Board, ms: number): Beat | null {
  if (ms >= board.end) return null;
  const at = board.beats.findLastIndex((b) => b.from <= ms);
  const beat = board.beats[at];
  return beat && ms < beat.to + LINGER ? beat : null;
}

/** Everyone's score on a turn, best first. Null where no score was kept. */
export function scoresAt(
  { history, turn: last, ending, players }: Pick<Finished, 'history' | 'turn' | 'ending' | 'players'>,
  turn: number,
): { seat: number; score: number | null }[] {
  const now = Math.floor(turn);
  const kept = now >= last ? ending.scores : history[now - (last - history.length + 1)];
  // In the final order the winner comes first, and whoever only led a town comes after the countries.
  const place = (seat: number) =>
    now < last ? 0 : seat === ending.winner ? -1 : Number(!!players[seat]!.outOfRace);
  return ending.scores
    .map((_, seat) => ({ seat, score: kept?.[seat] ?? null }))
    .sort((a, b) => place(a.seat) - place(b.seat) || (b.score ?? 0) - (a.score ?? 0) || a.seat - b.seat);
}

/** The times in the film that make good pictures: its greatest moments and how it ended. */
export function pictureTimes(board: Board, most = 6): number[] {
  const best = [...board.beats]
    .sort((a, b) => weightOf(b.moments[0]!) - weightOf(a.moments[0]!))
    .slice(0, most - 1)
    .sort((a, b) => a.turn - b.turn);
  return [...best.map((b) => b.from + HOLD * 0.75), board.length];
}
