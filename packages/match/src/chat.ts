/**
 * What players write to each other during a match. It is kept apart from the match itself: nothing here can change
 * a match, bots never see it, and a message holds only what its author typed. The server and the app share this file.
 */
import type { GameEvent } from '@strata/engine';

export const MARKS = ['👍', '❤️', '😂', '😮', '😢', '😡'] as const;
export type Mark = (typeof MARKS)[number];
export const isMark = (v: unknown): v is Mark => MARKS.includes(v as Mark);

export const LONGEST_MESSAGE = 500;
/** How many messages of each conversation the server sends at once. */
export const CHAT_PAGE = 40;
/** The conversation with everyone. The others are named by the seat of the other player. */
export const EVERYONE = -1;

export interface ChatMessage {
  id: string;
  /** The author's seat. */
  from: number;
  /** The seat it is for, or `EVERYONE`. */
  to: number;
  at: number;
  /** Null once the author deleted it. */
  text: string | null;
  /** One reaction from each player, by seat. */
  marks: Record<number, Mark>;
}
/** A reaction to something that happened. */
export interface Cheer {
  topic: string;
  by: number;
  /** Null when it was taken back. */
  mark: Mark | null;
}
/** What changed, or everything when a connection opens. Holds only what this player may read. */
export interface ChatNews {
  /** Set when this replaces all the app knew. */
  all?: true;
  messages?: ChatMessage[];
  cheers?: Cheer[];
  /** Seats this player does not want to hear from. Nobody else is told. */
  muted?: number[];
  /** Up to when this player has read each conversation. */
  seen?: Record<number, number>;
}

export type ChatRequest =
  /** `id` makes a repeated request harmless. */
  | { do: 'say'; id: string; to: number; text: string }
  | { do: 'mark'; message: string; mark: Mark | null }
  | { do: 'cheer'; topic: string; mark: Mark | null }
  | { do: 'delete'; message: string }
  | { do: 'mute'; seat: number; on: boolean }
  | { do: 'seen'; message: string }
  /** The page of messages before this one, in the same conversation. */
  | { do: 'earlier'; message: string };

/**
 * One line, without characters that are invisible or turn text around. The joiners inside some emoji stay. Null if
 * nothing readable is left, or if it is too long.
 */
export function cleanMessage(text: unknown): string | null {
  if (typeof text !== 'string' || text.length > LONGEST_MESSAGE * 2) return null;
  const clean = text
    .normalize('NFC')
    .replace(/[\p{Zl}\p{Zp}\s]+/gu, ' ')
    .replace(/[\p{Cc}\p{Co}\p{Cs}\u061C\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, '')
    .trim();
  return clean.length <= LONGEST_MESSAGE && /[^\s\p{C}\p{M}]/u.test(clean) ? clean : null;
}

const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{8,70}$/.test(v);
const isSeatNumber = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/** Rebuilds a request from its known parts, or returns null if any of them makes no sense. */
export function parseChat(body: Record<string, unknown>): ChatRequest | null {
  const { id, to, text, message, topic, seat, on } = body;
  const mark = body.mark === null || isMark(body.mark) ? body.mark : undefined;
  switch (body.do) {
    case 'say': {
      const clean = cleanMessage(text);
      return isId(id) && (to === EVERYONE || isSeatNumber(to)) && clean !== null
        ? { do: 'say', id, to, text: clean }
        : null;
    }
    case 'mark':
      return isId(message) && mark !== undefined ? { do: 'mark', message, mark } : null;
    case 'cheer':
      return typeof topic === 'string' && topic.length <= 100 && mark !== undefined
        ? { do: 'cheer', topic, mark }
        : null;
    case 'mute':
      return isSeatNumber(seat) && typeof on === 'boolean' ? { do: 'mute', seat, on } : null;
    case 'delete':
    case 'seen':
    case 'earlier':
      return isId(message) ? { do: body.do, message } : null;
    default:
      return null;
  }
}

/** Which conversation a message belongs to, for the player in `seat`. */
export const conversationOf = (m: ChatMessage, seat: number): number =>
  m.to === EVERYONE ? EVERYONE : m.from === seat ? m.to : m.from;

/** How many new messages wait in each conversation. */
export function unread(
  messages: readonly ChatMessage[],
  seat: number,
  muted: readonly number[],
  seen: Readonly<Record<number, number>>,
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const m of messages) {
    const where = conversationOf(m, seat);
    if (m.from === seat || m.text === null || muted.includes(m.from) || m.at <= (seen[where] ?? 0)) continue;
    counts.set(where, (counts.get(where) ?? 0) + 1);
  }
  return counts;
}

/**
 * Names a piece of news that players can react to, or null if it is this player's own business. Two players get the
 * same name only for the same event, and it holds nothing that one of them was not told: a wonder's builder may be
 * someone a player has not met. A reaction is passed on only to players who have that event in their own news.
 */
export function topicOf(e: GameEvent, seat: number): string | null {
  const both = (other: number) => [seat, other].sort((a, b) => a - b).join('-');
  switch (e.type) {
    case 'wonder-built':
      return `${e.turn}.wonder.${e.wonder}`;
    case 'project':
      return `${e.turn}.project.${e.project}`;
    case 'ship-lost':
    case 'council':
    case 'agenda':
      return `${e.turn}.${e.type}`;
    case 'law':
      return `${e.turn}.law.${e.law}`;
    case 'call':
      return `${e.turn}.call.${e.against}`;
    case 'coalition':
      return `${e.turn}.coalition.${e.against}`;
    case 'nuke':
      return `${e.turn}.nuke.${e.by}`;
    case 'age':
      // A steady one is only told to the country itself.
      return e.kind === 'steady' ? null : `${e.turn}.age.${e.seat}`;
    case 'eliminated':
      return `${e.turn}.eliminated.${e.seat}`;
    case 'took-city':
    case 'lost-city':
      return `${e.turn}.city.${e.at}`;
    case 'ally-war':
      // The same war as the attacker hears of.
      return `${e.turn}.war.${both(e.seat)}`;
    case 'war':
    case 'peace':
    case 'deal':
      return `${e.turn}.${e.type}.${both(e.seat)}`;
    case 'pact':
      return `${e.turn}.pact.${e.pact}.${both(e.seat)}`;
    default:
      return null;
  }
}
