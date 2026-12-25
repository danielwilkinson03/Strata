/**
 * Moments from history that ask a country for a decision: which ones fit, what an answer brings, and what is
 * still to come of it. These rules only read the match, so the server, the bots and the app all get the same
 * answers. `turn/dilemmas.ts` changes things as the turn ends.
 */
import { empireOf, happinessOf } from './cities.ts';
import { type BuildingId, hasBuilding } from './content/buildings.ts';
import { type CrisisGrade, type CrisisKind, RELIEF } from './content/crises.ts';
import {
  AMOUNT_KEYS,
  AMOUNTS,
  type Amount,
  type AnswerDef,
  DILEMMA_IDS,
  DILEMMAS,
  DILEMMAS_EACH,
  type DilemmaId,
  type Gives,
  type Need,
  QUIET_START,
  TIME_TO_ANSWER,
} from './content/dilemmas.ts';
import type { Effects } from './content/effects.ts';
import type { Feat } from './content/feats.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import { terrainDef } from './content/terrain.ts';
import { featCounter, scaledCount } from './feats.ts';
import { neighbours } from './hex.ts';
import { atWar, eraOf, scaled } from './rules.ts';
import type { City, GameState } from './types.ts';

/** Where and with whom it happens. Texts name both. */
export interface Occasion {
  /** The name of the city, as it was then. */
  city: string;
  /** The other country it is about. */
  seat?: number;
}
/** A dilemma waiting for an answer. */
export interface Dilemma extends Occasion {
  id: DilemmaId;
  /** The era of the country when it came, which sets the size of all it brings. */
  era: number;
  /** The last turn to answer in. */
  until: number;
  /** Chosen this turn. It is final once the turn ends. */
  answer: string | null;
  /** Gold set aside for that answer. */
  paid: number;
}
/** What is still to come of an earlier answer. */
export interface Echo extends Occasion {
  id: DilemmaId;
  era: number;
  answer: string;
  /** The turn whose end it comes on. */
  due: number;
}
export interface Answered extends Occasion {
  id: DilemmaId;
  answer: string;
  turn: number;
}
/** A country's own dilemmas. Rivals never see any of it before the match is over. */
export interface Fate {
  /** The last part of the match in which one came, or -1. */
  part: number;
  open: Dilemma | null;
  coming: Echo[];
  past: Answered[];
}
export const newFate = (): Fate => ({ part: -1, open: null, coming: [], past: [] });

/** Something that lasts for a while: what an answer brought, or a crisis that was handled well. */
export type Boon = (
  | {
      id: DilemmaId;
      answer: string;
      /** Whether it came at once, or later. */
      later: boolean;
    }
  | { crisis: CrisisKind; grade: CrisisGrade }
) & {
  /** The last turn on which it counts. */
  until: number;
};

export const answersOf = (id: DilemmaId): string[] => Object.keys(DILEMMAS[id].answers);
/** What happens if nobody chooses. It costs nothing. */
export const defaultAnswer = (id: DilemmaId): string => answersOf(id).at(-1)!;
export const answerDef = (id: DilemmaId, answer: string): AnswerDef => DILEMMAS[id].answers[answer]!;
export const boonEffects = (boon: Boon): Effects => {
  if ('crisis' in boon) return RELIEF[boon.crisis][boon.grade];
  const { id, answer, later } = boon;
  const def = answerDef(id, answer);
  return (later ? def.later?.gives : def.now)?.effects ?? {};
};
/** Those that still count on a turn. */
export const boonsOn = (boons: readonly Boon[], turn: number): Boon[] => boons.filter((b) => b.until >= turn);

export const answerTurns = (speed: SpeedId): number => Math.max(2, scaled(TIME_TO_ANSWER, speed));

/** Large amounts are rounded, because 455 tells a player no more than 460 does. */
const neat = (n: number): number => {
  const step = Math.abs(n) >= 200 ? 10 : Math.abs(n) >= 50 ? 5 : 1;
  return Math.round(n / step) * step;
};
export interface Gain extends Partial<Record<Amount, number>> {
  towns?: number;
  effects?: Effects;
  /** Turns that the effects last. */
  turns?: number;
}
/** What an answer brings in numbers, for a country that was in `era` when it was asked. */
export function gainOf(gives: Gives | undefined, era: number, speed: SpeedId, twice = false): Gain {
  const times = twice ? 2 : 1;
  const out: Gain = {};
  if (!gives) return out;
  for (const k of AMOUNT_KEYS)
    if (gives[k]) out[k] = neat(gives[k] * AMOUNTS[k][era]! * SPEEDS[speed].cost * times);
  if (gives.towns) out.towns = gives.towns * times;
  if (gives.effects)
    Object.assign(out, { effects: gives.effects, turns: scaled(gives.turns!, speed) * times });
  return out;
}
/** Gold an answer takes. */
export const answerPrice = (id: DilemmaId, answer: string, era: number, speed: SpeedId): number =>
  Math.max(0, -(gainOf(answerDef(id, answer).now, era, speed).gold ?? 0));
export const echoTurns = (after: number, speed: SpeedId): number => scaled(after, speed);
/** The feat that doubles what comes later, and how many it takes at this speed. */
export function twiceFor(def: AnswerDef, speed: SpeedId): { feat: Feat; n: number } | null {
  const twice = def.later?.twice;
  return twice ? { feat: twice[0], n: scaledCount(twice[1], speed) } : null;
}

// ---- When one comes, and which ----

/** The last part of the match in which none begin, so that there is time for what comes later. */
const QUIET_END = 0.1;
/** Each comes in the first stretch of its part, so that it is answered before the next. */
const EARLY = 0.65;

/** The part of the match a turn belongs to, and the turn by which its dilemma should have come. */
export function partOf(turn: number, turnLimit: number): { part: number; by: number } | null {
  const start = turnLimit * QUIET_START;
  const length = (turnLimit * (1 - QUIET_START - QUIET_END)) / DILEMMAS_EACH;
  const part = Math.floor((turn - 1 - start) / length);
  if (part < 0 || part >= DILEMMAS_EACH) return null;
  return { part, by: Math.floor(start + (part + EARLY) * length) + 1 };
}

/** How many a need takes at this speed. What a text calls "several" is never fewer than two. */
export const neededCount = (n: number, speed: SpeedId): number =>
  Math.max(Math.min(n, 2), scaledCount(n, speed));

/** Those that suit a country now, with their setting. It only depends on what that country knows. */
export function fittingDilemmas(
  state: GameState,
  seat: number,
): { id: DilemmaId; weight: number; cities: City[]; seats: number[] }[] {
  const p = state.players[seat]!;
  const mine = Object.values(state.cities).filter((c) => c.owner === seat);
  if (!mine.length) return [];
  const count = featCounter(state, seat);
  const era = eraOf(p.techs);
  const known = p.met.filter((s) => state.players[s]!.alive);
  const foes = known.filter((s) => atWar(state, seat, s));
  const taken = new Set(p.events.flatMap((e) => (e.type === 'took-city' ? [e.city] : [])));
  const empire = empireOf(state, seat);
  const byWater = (c: City) => neighbours(state.grid, c.at).some((n) => terrainDef(state.tiles[n]!.t).water);
  const home = mine.find((c) => c.capital) ?? mine[0]!;
  const largest = mine.reduce((a, b) => (b.size > a.size ? b : a));

  /** Cities a need is about, or null if it is not met. Empty if any city will do. */
  const placesFor = (need: Need): City[] | null => {
    const some = (cities: City[]) => (cities.length ? cities : null);
    switch (need) {
      case 'war':
        return foes.length ? [] : null;
      case 'peace':
        return known.length > foes.length ? [] : null;
      case 'rich':
        return p.gold >= 2.2 * AMOUNTS.gold[era]! * SPEEDS[state.speed].cost ? [] : null;
      case 'unhappy':
        return some(mine.filter((c) => happinessOf(c, empire).total < 0));
      case 'raising-wonder':
        return some(mine.filter((c) => c.making?.startsWith('wonder:')));
      case 'river':
        return some(mine.filter((c) => state.tiles[c.at]!.rv));
      case 'conquered':
        return some(mine.filter((c) => taken.has(c.name)));
    }
    const [feat, n] = need;
    if (count(feat) < neededCount(n, state.speed)) return null;
    if (feat === 'metropolis') return [largest];
    if (feat === 'coasts') return mine.filter(byWater);
    const [kind, id] = feat.split(':');
    return kind === 'building' ? mine.filter((c) => hasBuilding(c.buildings, id as BuildingId)) : [];
  };

  return DILEMMA_IDS.flatMap((id) => {
    const { eras, needs, answers } = DILEMMAS[id];
    if (era < eras[0] || era > eras[1] || p.fate.past.some((x) => x.id === id)) return [];
    // Whatever comes later has to come before the match is over.
    const longest = Math.max(0, ...Object.values(answers).map((a) => a.later?.after ?? 0));
    if (state.turn + answerTurns(state.speed) + echoTurns(longest, state.speed) >= state.turnLimit) return [];
    let cities: City[] = [];
    for (const need of needs) {
      const places = placesFor(need);
      if (!places) return [];
      const both = cities.filter((c) => places.includes(c));
      cities = both.length ? both : places.length ? places : cities;
    }
    const seats = needs.includes('war')
      ? foes
      : needs.includes('peace')
        ? known.filter((s) => !foes.includes(s))
        : [];
    return [{ id, weight: weightOf(needs), cities: cities.length ? cities : [home], seats }];
  });
}

/** What is happening right now comes before what is true for most of a match. */
const weightOf = (needs: readonly Need[]): number =>
  needs.some((n) => ['war', 'unhappy', 'raising-wonder', 'conquered', 'rich'].includes(n as string))
    ? 5
    : needs.length
      ? 2
      : 1;

/** What a player is told about their own dilemmas, with how far they are with the feats that matter. */
export interface ViewFate extends Fate {
  /** For each answer whose later part a feat can double, how many the country has now. */
  have: Record<string, number>;
  coming: (Echo & { have?: number })[];
}
export function fateFor(state: GameState, seat: number): ViewFate {
  const { fate } = state.players[seat]!;
  const count = featCounter(state, seat);
  const have = (id: DilemmaId, answer: string): number | undefined => {
    const twice = twiceFor(answerDef(id, answer), state.speed);
    return twice ? count(twice.feat) : undefined;
  };
  const out: ViewFate = { ...structuredClone(fate), have: {} };
  if (fate.open)
    for (const a of answersOf(fate.open.id)) {
      const n = have(fate.open.id, a);
      if (n !== undefined) out.have[a] = n;
    }
  for (const e of out.coming) {
    const n = have(e.id, e.answer);
    if (n !== undefined) e.have = n;
  }
  return out;
}
