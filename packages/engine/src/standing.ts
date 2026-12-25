/**
 * Reputation: what countries remember of each other, whom they trust, and what counts as a reason for war.
 * These rules only read the match, so the server, the bots and the app all get the same answers. Nothing here
 * changes before a turn ends, so it can never give away what someone is planning.
 */
import { DEEDS, type DeedId } from './content/deeds.ts';
import type { SpeedId } from './content/speeds.ts';
import type { VowKey } from './content/vows.ts';
import { noticeTurns } from './diplomacy.ts';
import { atWar, scaled } from './rules.ts';
import type { GameState, View } from './types.ts';
import { inRace } from './world/owners.ts';

/** Something a country did. `to` is null for what was done to the whole world. */
export interface Deed {
  by: number;
  to: number | null;
  what: DeedId;
  turn: number;
  /** Countries that already went to war over it, or settled it in a peace deal. */
  used?: number[];
}
/** A promise in force. */
export interface Vow {
  by: number;
  to: number;
  what: VowKey;
  since: number;
  /** The turn whose end it is kept to. */
  until: number;
}
/** `by` allows no trade with `on`. */
export interface Embargo {
  by: number;
  on: number;
  since: number;
}
export type Say = 'praise' | 'condemn';
/** What a country last said about another in public. */
export interface Statement {
  by: number;
  on: number;
  say: Say;
  since: number;
  until: number;
}

// ---- Trust ----

export const START_TRUST = 50;
/** The most that good deeds can add, so trust cannot be collected by making many small deals. */
export const MOST_GOOD = 30;
export const PRAISE_TRUST = 5;
export const wordTurns = (speed: SpeedId): number => scaled(20, speed);

const met = (state: GameState, viewer: number, other: number): boolean =>
  viewer === other || state.players[viewer]!.met.includes(other);
/** Whether a country hears of something between two others: only if it has met both. */
export const hears = (state: GameState, viewer: number, a: number, b: number | null): boolean =>
  viewer === a || viewer === b || (met(state, viewer, a) && (b === null || met(state, viewer, b)));
const knows = (state: GameState, viewer: number, d: Deed): boolean =>
  DEEDS[d.what].quiet ? viewer === d.by || viewer === d.to : hears(state, viewer, d.by, d.to);

export const deedTurns = (what: DeedId, speed: SpeedId): number => scaled(DEEDS[what].turns, speed);
/** What a deed still adds or takes away. */
export const deedPoints = (state: Pick<GameState, 'turn' | 'speed'>, d: Deed): number =>
  DEEDS[d.what].trust * Math.max(0, 1 - (state.turn - d.turn) / deedTurns(d.what, state.speed));

/** What `viewer` knows a country has done. */
export const deedsOf = (state: GameState, seat: number, viewer: number): Deed[] =>
  state.deeds.filter((d) => d.by === seat && knows(state, viewer, d));

/** How far a country is trusted, from 0 to 100, by someone who knows only what `viewer` knows. */
export function trustOf(state: GameState, seat: number, viewer = seat): number {
  let good = 0;
  let sum = START_TRUST;
  for (const d of deedsOf(state, seat, viewer)) {
    const points = deedPoints(state, d);
    if (points > 0) good += points;
    else sum += points;
  }
  for (const w of state.statements)
    if (w.on === seat && hears(state, viewer, w.by, seat))
      sum += w.say === 'praise' ? PRAISE_TRUST : -PRAISE_TRUST;
  return Math.max(0, Math.min(100, Math.round(sum + Math.min(MOST_GOOD, good))));
}

export const TRUST_LEVELS = [
  { from: 75, name: 'Trusted' },
  { from: 45, name: 'Respected' },
  { from: 25, name: 'Doubted' },
  { from: 0, name: 'Distrusted' },
] as const;
export const trustLevel = (trust: number): string => TRUST_LEVELS.find((l) => trust >= l.from)!.name;

/** What foreign trade pays, compared with a country of average standing. */
export const merchantRate = (trust: number): number => 0.75 + trust / 200;
/** How fast goodwill in independent towns fades, compared with a country of average standing. */
export const townFade = (trust: number): number => 1.5 - trust / 100;

// ---- Trade ----

/** Whether neither of two countries refuses to trade with the other. War is another matter. */
export const tradeOpen = (state: Pick<GameState, 'embargoes'>, a: number, b: number): boolean =>
  !state.embargoes.some((e) => (e.by === a && e.on === b) || (e.by === b && e.on === a));
/** The same, from what a player is shown. */
export const tradeOpenIn = (view: Pick<View, 'players'>, a: number, b: number): boolean =>
  !view.players[a]?.embargoes?.includes(b) && !view.players[b]?.embargoes?.includes(a);

// ---- Reasons for war ----

/** Why a war would be forgiven sooner. `winning`: about to win the match. `defence`: attacked someone. */
export interface Reason {
  why: DeedId | 'winning' | 'defence';
  /** Whom they attacked, for `defence`. */
  whom?: number;
}
export const reasonTurns = (speed: SpeedId): number => scaled(40, speed);
/** Turns between condemning a country and being able to say that it was warned. */
export const warningTurns = noticeTurns;
/** Space projects at which everyone may act to stop a country from winning. */
export const WINNING_PROJECTS = 3;

/** Good reasons `seat` has to attack `other`, from what it knows. */
export function reasonsFor(state: GameState, seat: number, other: number): Reason[] {
  const out: Reason[] = [];
  const add = (r: Reason) => {
    if (!out.some((o) => o.why === r.why && o.whom === r.whom)) out.push(r);
  };
  const oldest = state.turn - reasonTurns(state.speed);
  for (const d of deedsOf(state, other, seat)) {
    if (d.turn < oldest || !DEEDS[d.what].reason || d.used?.includes(seat)) continue;
    if (d.to === null || d.to === seat) add({ why: d.what });
    else if (d.what === 'surprise-war' && state.players[d.to]!.alive && atWar(state, other, d.to))
      add({ why: 'defence', whom: d.to });
  }
  const { projects, ship } = state.players[other]!;
  if (inRace(state, other) && (ship || projects.length >= WINNING_PROJECTS)) add({ why: 'winning' });
  return out;
}

/** What a war begun now would be remembered as. */
export function warDeed(state: GameState, seat: number, other: number): DeedId {
  if (reasonsFor(state, seat, other).length) return 'just-war';
  const warned = state.statements.some(
    (w) =>
      w.by === seat &&
      w.on === other &&
      w.say === 'condemn' &&
      state.turn - w.since >= warningTurns(state.speed),
  );
  return warned ? 'warned-war' : 'surprise-war';
}

// ---- Promises ----

export const vowBetween = (
  state: Pick<GameState, 'vows'>,
  by: number,
  to: number,
  what: VowKey,
): Vow | undefined => state.vows.find((v) => v.by === by && v.to === to && v.what === what);

/** Whom the player promised to leave alone, but would be at war with after attacking `seat`: its allies join in. */
export const promisesAtRisk = (view: View, seat: number): number[] =>
  [seat, ...(view.players[seat]!.allies ?? [])].filter((other) => {
    const p = view.players[other]!;
    const spared = other !== seat && p.pacts?.some((x) => x.kind === 'alliance' || x.kind === 'truce');
    return !p.atWar && !spared && p.vows?.some((v) => v.mine && v.what === 'no-war');
  });
