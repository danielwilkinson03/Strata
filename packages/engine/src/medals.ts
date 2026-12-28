/** Who earned which medal in a match that is over. These rules only read the match, and chance plays no part. */
import { firstTurn } from './content/matchrules.ts';
import { MEDAL_IDS, MEDALS, type MedalId } from './content/medals.ts';
import { featCounter, scaledCount } from './feats.ts';
import { trustOf } from './standing.ts';
import { isWhole, longestPeace, type Moment } from './story.ts';
import type { GameState } from './types.ts';
import { inRace } from './world/owners.ts';

export interface Award {
  medal: MedalId;
  seat: number;
  /** What it was given for, in number. See `medalText`. */
  value: number;
}

/** A feat that more countries than this share is not unusual enough for a medal. */
const MOST_SHARED = 2;
/** How much of the match has to be gone before being last counts for a comeback. */
const COMEBACK_FROM = 1 / 3;
const CLOSE = 0.03;

/** How many turns the match was expected to last. */
const lengthOf = (s: Pick<GameState, 'rules' | 'turnLimit'>): number =>
  s.turnLimit - firstTurn(s.rules, s.turnLimit) + 1;

/** Every seat, best first. The winner comes first whatever the scores say, and towns come after countries. */
export function placesOf(state: Pick<GameState, 'ending' | 'players' | 'cities'>): number[] {
  const { winner, scores } = state.ending!;
  return state.players
    .map((p) => p.seat)
    .sort(
      (a, b) =>
        Number(b === winner) - Number(a === winner) ||
        Number(inRace(state, b)) - Number(inRace(state, a)) ||
        scores[b]! - scores[a]!,
    );
}

/** What each country did for each medal. Null where that is not known, or where it does not count. */
export type Marks = Record<MedalId, (number | null)[]>;

export function marksOf(state: GameState): Marks {
  const { players, story, history, turn, turnLimit } = state;
  const ending = state.ending!;
  const start = firstTurn(state.rules, turnLimit);
  const whole = isWhole(story, start);
  const counts = players.map((p) => featCounter(state, p.seat));
  const each = (of: (seat: number) => number | null) => players.map((p) => of(p.seat));
  /** Counts moments. Half a story would say too little about a country, so then there is no answer. */
  const moments = (is: (m: Moment, seat: number) => boolean) =>
    each((seat) => (whole ? story.moments.filter((m) => is(m, seat)).length : null));
  /** A match from before stories may also have begun before these were counted, and half a count is no count. */
  const tallied = (feat: Parameters<(typeof counts)[number]>[0]) =>
    each((seat) => (whole ? counts[seat]!(feat) : null));
  const peace = longestPeace(state);
  const places = placesOf(state);

  /** The last turn on which the winner was behind every other country still in the match. */
  const lastAsLast = (): number | null => {
    const first = turn - history.length + 1;
    for (let i = history.length - 1; i >= 0 && first + i - start + 1 > lengthOf(state) * COMEBACK_FROM; i--) {
      const scores = history[i]!;
      const others = scores.filter((s, seat) => seat !== ending.winner && s > 0);
      if (others.length > 1 && others.every((s) => s > scores[ending.winner]!)) return first + i;
    }
    return null;
  };
  const gap = (): number | null => {
    const [best, next] = places.map((seat) => ending.scores[seat]!);
    // Whoever wins may well have the lower score.
    const by = Math.abs(best! - next!);
    return by <= Math.max(best!, next!) * CLOSE ? by : null;
  };

  return {
    conqueror: tallied('conquests'),
    veteran: tallied('battles'),
    peace: each((s) => (peace && players[s]!.alive ? peace[s]! : null)),
    builder: each((s) => Object.values(state.wonders).filter((w) => w.seat === s).length),
    metropolis: each((s) => counts[s]!('metropolis')),
    pathfinder: each((s) => (state.places ?? []).filter((p) => p.by === s && p.found).length),
    pioneer: moments((m, s) => m.what === 'era' && m.seat === s),
    patron: each((s) => counts[s]!('people')),
    curator: each((s) => counts[s]!('treasures')),
    dealmaker: tallied('deals'),
    trusted: each((s) => (players[s]!.alive ? trustOf(state, s) : null)),
    spymaster: tallied('missions'),
    hunter: tallied('camps'),
    driven: each((s) => players[s]!.society.honours.length),
    thunder: moments((m, s) => m.what === 'nuke' && m.seat === s),
    comeback: each((s) => (s === ending.winner ? lastAsLast() : null)),
    phoenix: moments((m, s) => m.what === 'took' && m.from === s).map((n, s) =>
      players[s]!.alive && places.indexOf(s) < 2 ? n : null,
    ),
    finish: each((s) => (s === ending.winner ? gap() : null)),
  };
}

/** The medals of a match, or none while it is still being played. */
export function medalsOf(state: GameState): Award[] {
  if (!state.ending) return [];
  const marks = marksOf(state);
  return MEDAL_IDS.flatMap((medal) => {
    const { least, paced, turns } = MEDALS[medal];
    const enough = turns ? least * lengthOf(state) : paced ? scaledCount(least, state.speed) : least;
    const best = Math.max(...marks[medal].map((n) => n ?? -1));
    if (best < enough || best < 0) return [];
    const winners = marks[medal].flatMap((n, seat) => (n === best ? [{ medal, seat, value: n }] : []));
    return winners.length > MOST_SHARED ? [] : winners;
  });
}
