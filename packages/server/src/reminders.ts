/** When to notify a player, and what the notification says. Nothing here sends anything. */
import { TURN_LIMIT_MS } from '@strata/engine';
import type { Summary } from '@strata/match';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A paused match has no time limit, so its reminders are rare and then stop. */
const PAUSED = [0, DAY, 3 * DAY, 7 * DAY];
/** A notification can go out late. A reminder due this soon after one is left out. */
const GAP = 30 * MINUTE;
/** The longest Google holds a message for a phone that is switched off. */
const MAX_WAIT = 28 * DAY;

/** The last whole hour of a turn at which a reminder still leaves time to play. */
const LAST_HOUR = TURN_LIMIT_MS / HOUR - 1;
const ALL_HOURS = Array.from({ length: LAST_HOUR }, (_, i) => i + 1);

export interface Choices {
  /** Whether to send anything at all. */
  on: boolean;
  /** Hours into a turn at which to remind someone who has not confirmed. Empty means no reminders. */
  hours: number[];
  /** Whether to say that a friend wrote something. */
  chat: boolean;
}
/** What is kept about them. */
export interface SavedChoices extends Choices {
  /** When each hour was chosen, so that one which had already gone by does not set off a reminder at once. */
  chosen: Record<number, number>;
}
/** Daniel chose these hours, at any time of day. */
export const DEFAULT_CHOICES: Choices = { on: true, hours: [1, 3, 6, 9, 11], chat: true };

/** Reads saved choices. The first version had three named paces instead of hours, and quiet hours. */
export function readChoices(saved: unknown): SavedChoices {
  const { on, hours, chat, chosen, pace } = (saved ?? {}) as Partial<SavedChoices> & { pace?: string };
  const old = pace === 'hourly' ? ALL_HOURS : pace === 'last' ? [LAST_HOUR] : DEFAULT_CHOICES.hours;
  return {
    on: on ?? DEFAULT_CHOICES.on,
    hours: hours ?? old,
    // Whoever had switched notifications off before there were messages wants none about them either.
    chat: chat ?? on ?? DEFAULT_CHOICES.chat,
    chosen: chosen ?? {},
  };
}

export function changeChoices(old: SavedChoices, change: Partial<Choices>, now: number): SavedChoices {
  const { on, hours, chat } = { ...old, ...change };
  const chosen = Object.fromEntries(
    hours.map((h) => [h, old.hours.includes(h) ? (old.chosen[h] ?? 0) : now]),
  );
  return { on, hours, chat, chosen };
}

export interface AlertChange extends Partial<Choices> {
  /** The address of the phone asking, so that notifications reach it. */
  phone?: string;
  /** A phone that should stop getting this player's notifications. */
  forget?: string;
  /** Asks for a test notification. */
  test?: boolean;
}

const isPhone = (v: unknown): v is string => typeof v === 'string' && /^[\w:-]{10,300}$/.test(v);
const isHours = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length <= LAST_HOUR && v.every((h) => ALL_HOURS.includes(h));

/** Rebuilds a request from its known parts, or returns null if any of them makes no sense. */
export function readAlertChange(body: Record<string, unknown> | null): AlertChange | null {
  // Older apps offer these two, which are gone. Refusing them shows a message instead of seeming to work.
  if (!body || 'pace' in body || 'quiet' in body) return null;
  const { on, hours, chat, phone, forget, test } = body;
  const change: AlertChange = {};
  if (on !== undefined) {
    if (typeof on !== 'boolean') return null;
    change.on = on;
  }
  if (chat !== undefined) {
    if (typeof chat !== 'boolean') return null;
    change.chat = chat;
  }
  if (hours !== undefined) {
    if (!isHours(hours)) return null;
    change.hours = [...new Set(hours)].sort((a, b) => a - b);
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
  /** Set when it is about messages, so that it does not take the place of a reminder. */
  chat?: true;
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
  choices: SavedChoices,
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
  // Turns are over in minutes on a match night, so there is nothing to remind anyone of.
  else if (s.night !== null) moments = [heard.since];
  else if (deadline === null)
    moments = (choices.hours.length > 0 ? PAUSED : [0]).map((after) => heard.since + after);
  else {
    const start = deadline - TURN_LIMIT_MS;
    const hours = choices.hours.filter((h) => start + h * HOUR >= (choices.chosen[h] ?? 0));
    moments = [0, ...hours].map((h) => start + h * HOUR);
  }
  const after = (sent: number) => moments.find((m) => m > now && m - sent >= GAP) ?? null;

  if (!moments.some((m) => m <= now && m - heard.last >= GAP))
    return { heard, note: null, next: after(heard.last) };
  return { heard: { ...heard, last: now }, note: write(s, heard.last === 0, now), next: after(now) };
}

function timeLeft(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE));
  const hours = Math.round(minutes / 60);
  const [n, unit] = minutes < 60 ? [minutes, 'minute'] : [hours, 'hour'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** Notifications show on locked phones, so they only say what everyone in the match knows. */
function write(s: Summary, first: boolean, now: number): Note {
  const names = new Intl.ListFormat('en-GB').format(s.players.filter((_, i) => i !== s.seat));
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
      ? `${s.night === null ? 'You have' : 'Match night: you have'} ${time} to play. ${match}.`
      : `${match} is waiting for you. When time runs out, a bot finishes your turn.`,
  };
}

/** Someone who is already reading along does not need a notification, so it waits this long first. */
export const CHAT_WAIT = 15_000;
/** While messages stay unread, a lively conversation sends no more than one notification in this time. */
const CHAT_GAP = 30 * MINUTE;

/**
 * Works out whether to tell a player about messages in a match. `last` is when they last were, or 0. The text never
 * says who wrote, or whether it was private: the phone may lie on a table between friends.
 */
export function planChat(
  match: string,
  waiting: { unread: boolean; readAt: number; players: string[] },
  last: number,
  now: number,
): { note: Note | null; last: number; next: number | null } {
  if (!waiting.unread) return { note: null, last, next: null };
  if (waiting.readAt <= last && now - last < CHAT_GAP) return { note: null, last, next: last + CHAT_GAP };
  const names = new Intl.ListFormat('en-GB').format(waiting.players);
  const note: Note = {
    title: 'New message',
    body: `There is something new to read in your match with ${names}.`,
    match,
    lasts: DAY,
    chat: true,
  };
  return { note, last: now, next: null };
}
