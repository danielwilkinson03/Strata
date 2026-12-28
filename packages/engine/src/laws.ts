/**
 * The World Council's votes on rules, and what the rules in force do. These functions only read the match, so
 * the server, the bots and the app all get the same answers.
 */
import { LAW_NUMBERS, type LawId } from './content/laws.ts';
import { resourceDef } from './content/terrain.ts';
import { sourcesOf } from './supply.ts';
import type { GameState } from './types.ts';
import { calendarEra, firstFrom } from './world/owners.ts';

export interface LawVote {
  seat: number;
  /** Null for a country that did not take part. */
  yes: boolean | null;
  count: number;
}
export interface LawResult {
  law: LawId;
  /** The vote was on ending a law in force. */
  repeal: boolean;
  passed: boolean;
  votes: LawVote[];
}
export interface Laws {
  /** What the council votes on next, and on which turn. Everyone hears it well ahead, to bargain for votes. */
  agenda: { turn: number; laws: LawId[] } | null;
  active: { law: LawId; since: number }[];
  /** The last vote. Everyone may read it. */
  last: { turn: number; results: LawResult[] } | null;
}
export const noLaws = (): Laws => ({ agenda: null, active: [], last: null });

type InForce = { laws: Pick<Laws, 'active'> };
export const lawOn = (s: InForce, law: LawId): boolean => s.laws.active.some((l) => l.law === law);

/** How long before a vote everyone hears what it is about, as a share of the expected turns. */
const AHEAD = 0.08;
/** Proposals in each vote. */
export const PROPOSALS = 2;
/** An offer takes two turns to be made and accepted, so less notice than this would leave no time for one. */
const LEAST_NOTICE = 3;

/**
 * The council votes on rules from halfway through the expected turns on, and then after every 8 in 100 of them,
 * for as long as the match goes on. `n` counts the votes from 0.
 */
export const lawTurn = (turnLimit: number, n: number): number => Math.round((turnLimit * (25 + 4 * n)) / 50);
/** The next vote for which there is still time to bargain. */
export const nextSession = (s: Pick<GameState, 'turn' | 'turnLimit'>): number =>
  firstFrom((n) => lawTurn(s.turnLimit, n), s.turn + LEAST_NOTICE);
/** Whether it is time to say what the next vote is about. */
export const isAnnounced = (s: Pick<GameState, 'turn' | 'turnLimit'>, session: number): boolean =>
  session - s.turn <= Math.round(s.turnLimit * AHEAD);

/** Prices follow the calendar, which is the same for everyone and gives nothing away. */
export const lawScale = (s: Pick<GameState, 'turn' | 'turnLimit'>): number =>
  1 + 0.4 * calendarEra(s.turn, s.turnLimit);

/** What a country pays into the carbon tax, less its share of what everyone pays. Below zero, it gains. */
export function carbonDues(
  carbon: readonly number[],
  seat: number,
  { players }: Pick<GameState, 'players'>,
): number {
  const alive = players.filter((p) => p.alive).map((p) => p.seat);
  const owed = (s: number) => Math.max(0, carbon[s]!) * LAW_NUMBERS.carbon;
  return owed(seat) - alive.reduce((sum, s) => sum + owed(s), 0) / Math.max(1, alive.length);
}

/** Gold a country pays each turn because of the laws in force. */
export function lawDues(state: GameState, seat: number): number {
  let sum = 0;
  if (lawOn(state, 'relief')) sum += LAW_NUMBERS.reliefDues;
  if (lawOn(state, 'open-science')) sum += LAW_NUMBERS.scienceDues;
  if (lawOn(state, 'luxury-tax')) {
    const sources = sourcesOf(state, seat);
    for (const [r, n] of Object.entries(sources))
      if (n > 0 && resourceDef(r as keyof typeof sources).kind === 'luxury') sum += LAW_NUMBERS.luxuryTax;
  }
  if (lawOn(state, 'carbon-tax') && state.climate) sum += carbonDues(state.climate.carbon, seat, state);
  return Math.round(sum * lawScale(state) * 10) / 10;
}

/** What foreign trade pays under the laws in force, compared with a world without them. */
export const lawTrade = (s: InForce): number => (lawOn(s, 'free-trade') ? 1 + LAW_NUMBERS.trade / 100 : 1);
/** Science each country gains from what the world shares. */
export const lawScience = (s: InForce & Pick<GameState, 'turn' | 'turnLimit'>): number =>
  lawOn(s, 'open-science') ? Math.round(LAW_NUMBERS.scienceGift * lawScale(s)) : 0;
