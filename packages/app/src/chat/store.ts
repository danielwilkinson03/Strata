/** What this phone knows of a match's messages. Everything in it came from the server, and can be fetched again. */
import type { ChatMessage, ChatNews, Mark } from '@strata/match';
import { CHAT_PAGE, conversationOf, unread } from '@strata/match';

export interface ChatState {
  /** Whether the server has sent everything once. */
  loaded: boolean;
  /** Oldest first. */
  messages: readonly ChatMessage[];
  /** Who reacted to which news, by topic and then by seat. */
  cheers: Readonly<Record<string, Readonly<Record<number, Mark>>>>;
  muted: readonly number[];
  seen: Readonly<Record<number, number>>;
  /** Conversations of which the server may hold older messages. It sends them a page at a time. */
  more: readonly number[];
  /** When the server sent the newest version of each thing, because an answer can arrive after later news. */
  stamps: ReadonlyMap<string, number>;
}
export const NO_CHAT: ChatState = {
  loaded: false,
  messages: [],
  cheers: {},
  muted: [],
  seen: {},
  more: [],
  stamps: new Map(),
};

/** Adds what the server sent at `at` to the player in `seat`. */
export function merge(old: ChatState, news: ChatNews, at: number, seat: number): ChatState {
  const stamps = new Map(old.stamps);
  const fresh = (key: string): boolean => {
    if (at < (stamps.get(key) ?? 0)) return false;
    stamps.set(key, at);
    return true;
  };
  // A full set replaces the rest, except for what was sent after it.
  const late = (key: string) => (old.stamps.get(key) ?? 0) > at;
  const messages = new Map(
    old.messages.filter((m) => !news.all || late(`m ${m.id}`)).map((m) => [m.id, m] as const),
  );
  for (const m of news.messages ?? []) if (fresh(`m ${m.id}`)) messages.set(m.id, m);

  const sizes = new Map<number, number>();
  if (news.all)
    for (const m of news.messages ?? []) {
      const where = conversationOf(m, seat);
      sizes.set(where, (sizes.get(where) ?? 0) + 1);
    }

  const cheers: Record<string, Record<number, Mark>> = {};
  for (const [topic, marks] of Object.entries(old.cheers))
    for (const [by, mark] of Object.entries(marks))
      if (!news.all || late(`c ${topic} ${by}`)) cheers[topic] = { ...cheers[topic], [by]: mark };
  for (const { topic, by, mark } of news.cheers ?? []) {
    if (!fresh(`c ${topic} ${by}`)) continue;
    const { [by]: _, ...rest } = cheers[topic] ?? {};
    cheers[topic] = mark ? { ...rest, [by]: mark } : rest;
  }
  return {
    loaded: old.loaded || !!news.all,
    messages: [...messages.values()].sort((a, b) => a.at - b.at),
    cheers,
    muted: news.muted && fresh('muted') ? news.muted : old.muted,
    seen: news.seen && fresh('seen') ? news.seen : old.seen,
    more: news.all ? [...sizes].filter(([, n]) => n >= CHAT_PAGE).map(([where]) => where) : old.more,
    stamps,
  };
}

export const waitingIn = (chat: ChatState, seat: number): Map<number, number> =>
  unread(chat.messages, seat, chat.muted, chat.seen);
/** One conversation, without what muted players wrote or marked. */
export const conversation = (chat: ChatState, seat: number, which: number): ChatMessage[] =>
  chat.messages.filter((m) => conversationOf(m, seat) === which && !chat.muted.includes(m.from));
export const marksOf = (
  marks: Readonly<Record<number, Mark>> | undefined,
  muted: readonly number[],
): [seat: number, mark: Mark][] =>
  Object.entries(marks ?? {})
    .map(([seat, mark]) => [Number(seat), mark] as [number, Mark])
    .filter(([seat]) => !muted.includes(seat));
