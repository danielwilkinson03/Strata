/**
 * Coalitions: countries that join forces against one that used a nuclear weapon or took a capital. These
 * functions only read the match, so the server, the bots and the app all get the same answers.
 */
import type { CallId } from './content/calls.ts';
import type { SpeedId } from './content/speeds.ts';
import { pactBetween } from './diplomacy.ts';
import { scaled } from './rules.ts';
import { hears } from './standing.ts';
import type { GameState, ViewCoalition } from './types.ts';
import { calendarEra } from './world/owners.ts';

export interface Coalition {
  against: number;
  why: CallId;
  /** The capital that was taken, and the country it was taken from. Left out for a nuclear attack. */
  city?: string;
  victim?: number;
  /** The turn of the attack, or once it has formed, the turn the coalition went to war. */
  since: number;
  /** The turn whose end it forms at. Once it has formed, the turn whose end its time runs out. */
  until: number;
  formed: boolean;
  members: number[];
}

/** It takes this many. Nobody goes to war alone because of a call that others ignored. */
export const LEAST_MEMBERS = 2;
/** Turns to decide about joining. */
export const joinTurns = (speed: SpeedId): number => Math.max(3, scaled(4, speed));
/** Turns a coalition has to reach its aim. */
export const coalitionTurns = (speed: SpeedId): number => Math.max(10, scaled(30, speed));
/** Gold for each member when it succeeds. */
export const coalitionPrize = (s: Pick<GameState, 'turn' | 'turnLimit' | 'speed'>): number =>
  scaled(100 + 60 * calendarEra(s.turn, s.turnLimit), s.speed);

export const callAgainst = (s: Pick<GameState, 'coalitions'>, seat: number): Coalition | undefined =>
  s.coalitions.find((c) => c.against === seat);
/** Whether a country knows of it: only one that has met everyone it is about. */
export const hearsCall = (state: GameState, seat: number, c: Coalition): boolean =>
  hears(state, seat, c.against, c.victim ?? null);

/** Whether a country could be a member. An alliance or a truce with the other side stands in the way. */
export const canJoin = (state: GameState, seat: number, c: Coalition): boolean =>
  !c.formed &&
  seat !== c.against &&
  state.players[seat]!.alive &&
  hearsCall(state, seat, c) &&
  !(['alliance', 'truce'] as const).some((kind) => pactBetween(state, seat, c.against, kind));

/** The coalitions one player knows about. Members they have not met are only counted. */
export function coalitionsFor(state: GameState, seat: number): ViewCoalition[] {
  const { met } = state.players[seat]!;
  return state.coalitions
    .filter((c) => hearsCall(state, seat, c))
    .map((c) => {
      const known = c.members.filter((m) => m === seat || met.includes(m));
      return {
        against: c.against,
        why: c.why,
        ...(c.city ? { city: c.city, cityName: state.cities[c.city]?.name ?? '' } : {}),
        ...(c.victim === undefined ? {} : { victim: c.victim }),
        since: c.since,
        until: c.until,
        formed: c.formed,
        members: known,
        others: c.members.length - known.length,
        open: canJoin(state, seat, c),
      };
    });
}
