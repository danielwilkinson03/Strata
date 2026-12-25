/**
 * What fame a country has earned in this era, and the age that brings. These rules only read the match, so the
 * server, the bots and the app all get the same answers. `turn/ages.ts` changes things as the turn ends.
 */
import {
  type AgeKind,
  ageDef,
  DARK_FAME,
  DARK_SHARE,
  EXPECTED_SHARE,
  FAME_AFTER,
  FAME_PER_CITY,
  FOCUS_IDS,
  FOCUSES,
  type FocusId,
  GLORIES,
  type GloryId,
  GOLDEN_FAME,
} from './content/ages.ts';
import type { Effects } from './content/effects.ts';
import { ERAS } from './content/eras.ts';
import type { SpeedId } from './content/speeds.ts';
import { lastBefore, scaledCount } from './feats.ts';
import type { GameState, Player } from './types.ts';
import { calendarEra } from './world/owners.ts';

/** The age a country is in. It is part of how the country is run, so `effectsOf` reads it from there. */
export interface CountryAge {
  kind: AgeKind;
  /** The era of the calendar it belongs to. */
  era: number;
  /** Strengths chosen for it and in force. */
  focus: FocusId[];
}
/** A great deed. `of` says which one, such as the wonder, so that the same one never counts twice. */
export interface Glory {
  id: GloryId;
  of: string;
  turn: number;
  /** Zero if it was done before anyone kept count. */
  fame: number;
}
/** A country's own record. Rivals only see which age it is in. */
export interface Ages {
  /** The era fame is being earned in, or null in a match that began before there were ages, until its next turn ends. */
  era: number | null;
  /** All great deeds since the match began, oldest first. */
  glories: Glory[];
  /** Fame below `low` brings a dark age when the era ends, and fame from `high` on a golden one. */
  low: number;
  high: number;
  /** Strengths chosen this turn. They count, for good, once it ends. */
  picks: FocusId[];
  /** Strengths of the last golden age. The next one has to be remembered for something else. */
  last: FocusId[];
  /** Every age since the first, oldest first. */
  past: AgeKind[];
}

export const newAge = (era = 0): CountryAge => ({ kind: 'steady', era, focus: [] });
/** A match that starts in a later era has empty land in it, so its first era cannot end in a dark age. */
export const newAges = (era = 0, cities = 0): Ages => ({
  era,
  glories: [],
  ...fameNeeded(era, { kind: 'steady', fame: null, cities }),
  ...(era ? { low: 0 } : {}),
  picks: [],
  last: [],
  past: [],
});

/** The last turn of an era. */
export const eraEnds = (era: number, turnLimit: number): number => lastBefore(era + 1, turnLimit);
/** Ages follow eras, so nothing comes after the last one. */
export const lastAge = (era: number): boolean => era >= ERAS.length - 1;

/** What a country's people compare a new era with. */
export interface Past {
  kind: AgeKind;
  /** Fame earned in the era before, or null if nobody kept count. */
  fame: number | null;
  cities: number;
}
/** Fame a country needs in an era. It is settled as the era begins, so it can be planned for. */
export function fameNeeded(era: number, past: Past): { low: number; high: number } {
  const usual = (e: number) => GOLDEN_FAME[Math.min(e, GOLDEN_FAME.length - 1)]!;
  const before = era && past.fame !== null ? past.fame / usual(era - 1) : 1;
  const expected = usual(era) * (1 + EXPECTED_SHARE * (Math.min(before, 2) - 1));
  const high = Math.round(expected + past.cities * FAME_PER_CITY + FAME_AFTER[past.kind]);
  return { low: Math.round(high * DARK_SHARE), high };
}

/** Fame earned in an era. */
export const fameIn = (ages: Pick<Ages, 'glories'>, era: number, turnLimit: number): number =>
  ages.glories.reduce((sum, g) => sum + (calendarEra(g.turn, turnLimit) === era ? g.fame : 0), 0);

/** What a great deed is worth to a country now. */
export function fameOf(id: GloryId, done: readonly Glory[], now: AgeKind): number {
  const { fame, first = 0 } = GLORIES[id];
  return fame + (first && !done.some((g) => g.id === id) ? first : 0) + (now === 'dark' ? DARK_FAME : 0);
}

/** How many of something a step of a great deed takes at this speed. */
export const stepAt = (id: GloryId, step: number, speed: SpeedId): number =>
  scaledCount(GLORIES[id].steps!.at[step]!, speed);

export function ageAfter(fame: number, { low, high }: Pick<Ages, 'low' | 'high'>, now: AgeKind): AgeKind {
  if (fame >= high) return now === 'dark' ? 'renewal' : 'golden';
  return fame < low ? 'dark' : 'steady';
}

/** How many strengths can still be chosen for this age, counting those chosen this turn. */
export const picksOpen = (age: CountryAge): number => ageDef(age.kind).picks - age.focus.length;
/**
 * Strengths a country can choose from now. A choice counts from the next turn on, so there is none on the last
 * turn of an age.
 */
export const focusOptions = (
  { turn, turnLimit }: Pick<GameState, 'turn' | 'turnLimit'>,
  { society: { age }, ages }: Pick<Player, 'society' | 'ages'>,
): FocusId[] =>
  picksOpen(age) < 1 || calendarEra(turn + 1, turnLimit) > age.era
    ? []
    : FOCUS_IDS.filter(
        (id) =>
          FOCUSES[id].for === (age.kind === 'dark' ? 'dark' : 'bright') &&
          !age.focus.includes(id) &&
          !ages.last.includes(id),
      );

/** Everything the age does for the country. */
export const ageEffects = (age: CountryAge): Effects[] => [
  ageDef(age.kind).effects,
  ...age.focus.map((id) => FOCUSES[id].effects(age.era)),
];
