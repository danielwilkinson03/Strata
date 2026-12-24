/**
 * Match nights and days away: the two ways in which a turn does not take 12 hours. The rules for both are
 * here, and `room.ts` decides when they apply.
 */

/** Minutes for a turn that players can choose for a match night. */
export const NIGHT_MINUTES: readonly number[] = [2, 3, 5, 10, 15, 30];
/** What is offered first. Daniel chose it. */
export const DEFAULT_NIGHT = 5;
/**
 * How long everyone has to agree. Someone who said yes in the afternoon must not find out the next day that
 * the others started without them.
 */
export const NIGHT_OFFER_MS = 60 * 60_000;
/** After missing this many turns in a row, a player has probably gone, and the night ends for their sake. */
export const MISSED_BEFORE_END = 3;

/** A match night that is going on, or that someone has proposed. */
export interface Night {
  /** So that a late answer is never taken for an answer to another proposal. */
  id: string;
  minutes: number;
  /** Accounts that agreed. */
  agreed: string[];
  on: boolean;
  /** When a proposal lapses. */
  until: number;
  /** How many turns in a row each account let run out. */
  missed: Record<string, number>;
}
/** What everyone in the match may see of it. */
export interface NightView {
  id: string;
  minutes: number;
  on: boolean;
  agreed: number[];
  /** Players who still have to agree. */
  asked: number[];
  until: number;
}

/** What a player can do about a match night. `stop` turns down a proposal, or ends a night that is on. */
export type NightChange = { do: 'propose'; minutes: number } | { do: 'agree' | 'stop'; night: string };

/** Rebuilds a request from its known parts, or returns null if it makes no sense. */
export function parseNightChange(v: unknown): NightChange | null {
  if (typeof v !== 'object' || v === null) return null;
  const { do: what, minutes, night } = v as Record<string, unknown>;
  if (what === 'propose')
    return typeof minutes === 'number' && NIGHT_MINUTES.includes(minutes) ? { do: what, minutes } : null;
  return (what === 'agree' || what === 'stop') && typeof night === 'string' ? { do: what, night } : null;
}

/** Days on which a bot plays for someone, from one moment up to another, in milliseconds. */
export interface Holiday {
  from: number;
  to: number;
}
const DAY = 24 * 60 * 60_000;
/** How far ahead days away can be planned. */
export const HOLIDAY_AHEAD_MS = 366 * DAY;

/** Rebuilds days away from a request, or returns undefined if they make no sense. Null means none. */
export function parseHoliday(v: unknown, now: number): Holiday | null | undefined {
  if (v === null) return null;
  if (typeof v !== 'object') return undefined;
  const { from, to } = v as Record<string, unknown>;
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to)) return undefined;
  const days = { from: from as number, to: to as number };
  return days.from >= 0 && days.from < days.to && days.to > now && days.to <= now + HOLIDAY_AHEAD_MS
    ? days
    : undefined;
}
export const sameHoliday = (a: Holiday | null, b: Holiday | null): boolean =>
  a?.from === b?.from && a?.to === b?.to;
