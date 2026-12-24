import { CHAT_PAGE, type ChatNews, type ChatRequest } from '@strata/match';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { Client, ClientError } from '../client/client.ts';
import { type ChatState, merge, NO_CHAT } from './store.ts';

export interface Chat extends ChatState {
  /** Sends something, and says whether it worked. Problems are shown to the player by themselves. */
  send: (request: ChatRequest) => Promise<boolean>;
  /** Fetches older messages of a conversation, given its oldest one. */
  earlier: (which: number, message: string) => Promise<boolean>;
  /** What the player has typed but not sent, by conversation. The id makes sending it again harmless. */
  drafts: Map<number, { text: string; id: string }>;
}

/** The messages of one match, or null where there is nobody to write to, such as in practice. */
export function useChat(client: Client, match: string, onProblem: (error: ClientError) => void) {
  const [state, setState] = useState(NO_CHAT);
  const drafts = useRef(new Map<number, { text: string; id: string }>());
  /** The player's own seat, which is only known once the match has arrived. */
  const seat = useRef(-1);
  const problem = useRef(onProblem);
  problem.current = onProblem;

  const hear = useCallback(
    (news: ChatNews, at: number, asked = false) =>
      setState((old) => merge(old, news, at, seat.current, asked)),
    [],
  );
  const ask = useCallback(
    async (request: ChatRequest): Promise<ChatNews | null> => {
      const reply = await client.chat!(match, request);
      if (!reply.ok) {
        // Nobody asked for this one, so its failure is nobody's business. It is sent again with the next connection.
        if (request.do !== 'seen') problem.current(reply.error);
        return null;
      }
      hear(reply.chat, reply.at, request.do === 'earlier');
      return reply.chat;
    },
    [client, match, hear],
  );
  const send = useCallback(async (request: ChatRequest) => (await ask(request)) !== null, [ask]);
  const earlier = useCallback(
    async (which: number, message: string) => {
      const news = await ask({ do: 'earlier', message });
      if (news && (news.messages?.length ?? 0) < CHAT_PAGE)
        setState((old) => ({ ...old, more: old.more.filter((w) => w !== which) }));
      return news !== null;
    },
    [ask],
  );
  const chat = useMemo<Chat | null>(
    () => (client.chat ? { ...state, send, earlier, drafts: drafts.current } : null),
    [client, state, send, earlier],
  );
  return { chat, hear, seat };
}
