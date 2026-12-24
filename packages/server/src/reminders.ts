/** When to notify a player, and what the notification says. Nothing here sends anything. */
import { TURN_LIMIT_MS } from '@strata/engine';
import type { Summary } from '@strata/match';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Hours into a turn at which someone who has not confirmed hears about it. */
const PACES = {
  few: [0, 1, 3, 6, 9, 11],
  hourly: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  last: [0, 11],
};
/** A paused match has no time limit, so its reminders are rare and then stop. */
const PAUSED = [0, DAY, 3 * DAY, 7 * DAY];
/** Two notifications about one turn are never closer together than this. */
const GAP = 30 * MINUTE;
/** Always leaves some of a 12-hour turn outside quiet hours. */
export const MAX_QUIET_HOURS = 11;
/** The longest Google holds a message for a phone that is switched off. */
const MAX_WAIT = 28 * DAY;

export type Pace = keyof typeof PACES;
/** Whole hours of the day, in the player's own time zone. */
export interface Quiet {
  from: number;
  to: number;
}
export interface Choices {
  on: boolean;
  pace: Pace;
  quiet: Quiet | null;
  /** Such as "Europe/London", as reported by the phone. */
  zone: string;
}
export const DEFAULT_CHOICES: Choices = {
  on: true,
  pace: 'few',
  quiet: { from: 22, to: 8 },
  zone: 'UTC',
};

export interface AlertChange extends Partial<Choices> {
  /** The address of the phone asking, so that notifications reach it. */
  phone?: string;
  /** A phone that should stop getting this player's notifications. */
  forget?: string;
  /** Asks for a test notification. */
  test?: boolean;
}

const isHour = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 24;
const isPhone = (v: unknown): v is string => typeof v === 'string' && /^[\w:-]{10,300}$/.test(v);
const isZone = (v: unknown): v is string => {
  if (typeof v !== 'string' || v.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: v });
    return true;
  } catch {
    return false;
  }
};
function isQuiet(v: unknown): v is Quiet | null {
  if (v === null) return true;
  if (typeof v !== 'object') return false;
  const { from, to } = v as Record<string, unknown>;
  if (!isHour(from) || !isHour(to)) return false;
  const length = (to - from + 24) % 24;
  return length > 0 && length <= MAX_QUIET_HOURS;
}

/** Rebuilds a request from its known parts, or returns null if any of them makes no sense. */
export function readAlertChange(body: Record<string, unknown> | null): AlertChange | null {
  if (!body) return null;
  const { on, pace, quiet, zone, phone, forget, test } = body;
  const change: AlertChange = {};
  if (on !== undefined) {
    if (typeof on !== 'boolean') return null;
    change.on = on;
  }
  if (pace !== undefined) {
    if (typeof pace !== 'string' || !Object.hasOwn(PACES, pace)) return null;
    change.pace = pace as Pace;
  }
  if (quiet !== undefined) {
    if (!isQuiet(quiet)) return null;
    change.quiet = quiet && { from: quiet.from, to: quiet.to };
  }
  if (zone !== undefined) {
    if (!isZone(zone)) return null;
    change.zone = zone;
  }
  if (phone !== undefined) {
    if (!isPhone(phone)) return null;
    change.phone = phone;
  }
  if (forget !== undefined) {
    if (!isPhone(forget)) return null;
    change.forget = forget;
  }
  if (test !== undefined) {
    if (typeof test !== 'boolean') return null;
    change.test = test;
  }
  return change;
}

/** When the current quiet hours end, or null if it is not quiet now. */
export function quietUntil({ quiet, zone }: Choices, now: number): number | null {
  if (!quiet) return null;
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: zone,
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const minutes = part('hour') * 60 + part('minute');
  const since = (minutes - quiet.from * 60 + 1440) % 1440;
  const length = ((quiet.to - quiet.from + 24) % 24) * 60;
  if (since >= length) return null;
  return Math.floor(now / MINUTE) * MINUTE + (length - since) * MINUTE;
}

/** What `newsKey` calls the end of a match, after which there is no more news. */
export const OVER = 'over';

/**
 * Names the thing a player should hear about, or null if nothing needs them. It changes with every new turn,
 * and when a paused match starts moving again.
 */
export function newsKey(s: Summary): string | null {
  if (s.away) return null;
  if (s.status === 'finished') return OVER;
  return s.yourMove ? `${s.turn}.${s.deadline}` : null;
}

export interface Note {
  title: string;
  body: string;
  /** The match to open. A newer notification about the same match replaces an older one. */
  match: string;
  /** How long it is still worth delivering, in milliseconds. */
  lasts: number;
}
/** What a player has already heard about one match. */
export interface Heard {
  about: string | null;
  /** When they were due to hear the first of it. */
  since: number;
  /** When they last heard about it, or 0. */
  last: number;
}

/** Works out whether to notify a player about a match right now, and when to look again. */
export function plan(
  s: Summary,
  before: Heard,
  choices: Choices,
  now: number,
): { heard: Heard; note: Note | null; next: number | null } {
  const about = newsKey(s);
  if (!about) return { heard: before, note: null, next: null };
  const heard = before.about === about ? before : { about, since: now, last: 0 };
  const { deadline } = s;
  const over = s.status === 'finished';
  if (!over && deadline !== null && now >= deadline) return { heard, note: null, next: null };

  let moments: number[];
  if (over) moments = [heard.since];
  else if (deadline === null) moments = PAUSED.map((after) => heard.since + after);
  else moments = PACES[choices.pace].map((h) => deadline - TURN_LIMIT_MS + h * HOUR);
  const after = (time: number) => moments.find((m) => m >= time) ?? null;

  if (!moments.some((m) => m <= now && m > heard.last))
    return { heard, note: null, next: after(Math.max(now + 1, heard.last + GAP)) };
  const quietEnd = quietUntil(choices, now);
  if (quietEnd !== null) {
    const tooLate = !over && deadline !== null && quietEnd >= deadline;
    return { heard, note: null, next: tooLate ? null : quietEnd };
  }
  return { heard: { ...heard, last: now }, note: write(s, heard.last === 0, now), next: after(now + GAP) };
}

function timeLeft(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE));
  const hours = Math.round(minutes / 60);
  const [n, unit] = minutes < 60 ? [minutes, 'minute'] : [hours, 'hour'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** Notifications show on locked phones, so they only say what everyone in the match knows. */
function write(s: Summary, first: boolean, now: number): Note {
  const others = s.players.filter((_, i) => i !== s.seat);
  const names = new Intl.ListFormat('en-GB').format(others);
  const match = names ? `Your match with ${names}` : 'Your match against the bots';
  const note = { match: s.id, lasts: MAX_WAIT };
  if (s.status === 'finished')
    return { ...note, title: 'The match is over', body: `${match} has ended. See how it turned out.` };
  if (s.deadline === null)
    return { ...note, title: 'A match is waiting for you', body: `${match} is paused at turn ${s.turn}.` };
  const left = s.deadline - now;
  const time = timeLeft(left);
  return {
    ...note,
    lasts: left,
    title: first ? `Turn ${s.turn}: your move` : `${time} left for turn ${s.turn}`,
    body: first
      ? `${match} has a new turn. You have ${time}.`
      : `${match} is waiting for you. When time runs out, a bot finishes your turn.`,
  };
}
