/**
 * Governors: how many a country may have, their rank, and what they do for their city. These rules only read
 * what they are given, so the server, the bots and the app all get the same answers.
 */
import {
  type GovernorId,
  governorDef,
  OFFICE_ERAS,
  type Post,
  RANK_TURNS,
  TRAVEL_TURNS,
} from './content/governors.ts';
import type { SpeedId } from './content/speeds.ts';
import { scaled } from './rules.ts';
import type { GameState } from './types.ts';

export interface Governor {
  id: GovernorId;
  /** The city they are in charge of, or on their way to. */
  city: string | null;
  /** The first turn on which they are in office there. */
  from: number;
  /** Turns spent in office, anywhere. */
  served: number;
}

/** How many governors a country may have in this era. */
export const officesIn = (era: number): number => OFFICE_ERAS.filter((e) => e <= era).length;
export const travelTurns = (speed: SpeedId): number => scaled(TRAVEL_TURNS, speed);

/** Turns in office it takes to reach a rank. Ranks count from 0. */
export const rankAt = (rank: number, speed: SpeedId): number =>
  rank ? scaled(RANK_TURNS[rank] ?? Number.POSITIVE_INFINITY, speed) : 0;
export const rankOf = (served: number, speed: SpeedId): number =>
  RANK_TURNS.findLastIndex((_, rank) => served >= rankAt(rank, speed));

export const postOf = (id: GovernorId, served: number, speed: SpeedId): Post =>
  governorDef(id).ranks[rankOf(served, speed)]!;

type Known = Pick<GameState, 'players' | 'turn' | 'speed'>;
/** Who is in office in a city this turn. */
export const governorIn = (state: Known, city: { id: string; owner: number }): Governor | undefined =>
  state.players[city.owner]?.governors.find((g) => g.city === city.id && g.from <= state.turn);
/** What the governor of a city does for it this turn. Nothing if it has none. */
export function postIn(state: Known, city: { id: string; owner: number }): Post {
  const g = governorIn(state, city);
  return g ? postOf(g.id, g.served, state.speed) : {};
}
