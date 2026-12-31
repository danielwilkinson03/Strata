import type { Action, View } from '@strata/engine';
import type { NightChange, Update } from '@strata/match';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useChat } from '../chat/useChat.ts';
import type { Client, ClientError, Reply } from '../client/client.ts';
import { untilText } from '../online/days.ts';
import { Lobby } from '../online/Lobby.tsx';
import { nightNews } from '../online/Night.tsx';
import { GetNewest } from '../online/Update.tsx';
import { ERRORS, instantNews } from '../text.ts';
import { feel } from '../touch.ts';
import { useBack } from '../ui/back.ts';
import { Game } from './Game.tsx';

/** Keeps one match in step with the server and shows its lobby or its game. */
export function Match(props: {
  client: Client;
  id: string;
  onLeave: () => void;
  lobbyNote?: ReactNode;
  /** Set when a notification about messages was tapped. A new number opens them again. */
  openChat?: number | undefined;
}) {
  const { client, id, onLeave } = props;
  useBack(onLeave);
  const [update, setUpdate] = useState<Update | null>(null);
  const [connected, setConnected] = useState(true);
  const [refused, setRefused] = useState<ClientError | null>(null);
  const [message, setMessage] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const { chat, hear, seat } = useChat(client, id, (error) => setMessage(ERRORS[error]));
  useEffect(
    () =>
      client.watch(
        id,
        (now) => {
          seat.current = now.kind === 'match' ? now.view.seat : now.you;
          setUpdate(now);
        },
        setConnected,
        setRefused,
        hear,
      ),
    [client, id, hear, seat],
  );
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  const night = update?.night ?? null;
  const nightBefore = useRef<typeof night | undefined>(undefined);
  useEffect(() => {
    if (!update) return;
    const before = nightBefore.current;
    nightBefore.current = night;
    // Opening a match is not news about it.
    const over = update.kind === 'match' && !!update.view.ending;
    const news = before === undefined || over ? null : nightNews(before, night);
    if (news) setMessage(news);
  }, [update, night]);

  // Whoever is watching their own move hears at once how it went. Everything else waits for the next turn's news.
  const seenView = useRef<View | null>(null);
  useEffect(() => {
    const now = update?.kind === 'match' ? update.view : null;
    const before = seenView.current;
    seenView.current = now;
    const text = now && before && instantNews(before, now);
    if (text) setMessage(text);
  }, [update]);

  const act = useCallback(
    (turn: number, action: Action): Promise<boolean> => {
      // One at a time, so quick taps reach the server in the order they were made.
      const sent = queue.current.then(async () => {
        const reply = await client.act(id, turn, action);
        if (!reply.ok) {
          setMessage(ERRORS[reply.error]);
          feel('refused');
        }
        return reply.ok;
      });
      queue.current = sent.catch(() => {});
      return sent;
    },
    [client, id],
  );

  const report = (reply: Reply) => {
    if (!reply.ok) setMessage(ERRORS[reply.error]);
  };
  const setNight = client.night
    ? (change: NightChange) => void client.night!(id, change).then(report)
    : undefined;
  const mine = update?.kind === 'match' && !update.view.ending ? update.view.seat : null;
  const holiday =
    update?.kind === 'match' && mine !== null ? update.holidays.find((h) => h.seat === mine) : undefined;
  const left = update?.kind === 'match' && mine !== null && !holiday && update.away.includes(mine);
  if (refused)
    return (
      <main className="home">
        <p role="alert">{ERRORS[refused]}</p>
        {refused === 'update-needed' && <GetNewest />}
        <button type="button" className={refused === 'update-needed' ? 'big quiet' : 'big'} onClick={onLeave}>
          Back
        </button>
      </main>
    );
  const notice = message || (connected ? '' : 'Reconnecting…');
  return (
    <>
      {update?.kind === 'match' ? (
        <Game
          match={update}
          act={act}
          onLeave={onLeave}
          onNight={setNight}
          chat={chat}
          openChat={props.openChat}
        />
      ) : update ? (
        <Lobby
          lobby={update}
          note={props.lobbyNote}
          onNight={setNight}
          onBack={onLeave}
          onStart={() => void client.start(id).then(report)}
          onChange={(name, civ, ruler) => void client.join(id, { name, civ, ruler }).then(report)}
        />
      ) : (
        <main className="home">
          <p>Loading the match…</p>
          <button type="button" className="big quiet" onClick={onLeave}>
            Back
          </button>
        </main>
      )}
      {holiday && client.holiday && (
        <div className="returning" role="alert">
          <p>You have days away, so a bot is playing for you {untilText(holiday.until)}.</p>
          <button
            type="button"
            className="gold"
            onClick={() =>
              void client.holiday!(null).then((reply) => {
                if (!reply.ok) setMessage(ERRORS[reply.error]);
              })
            }
          >
            I’m back in all my matches
          </button>
        </div>
      )}
      {left && (
        <div className="returning" role="alert">
          <p>You left this match, so a bot is playing for you.</p>
          <button
            type="button"
            className="gold"
            onClick={() => void client.join(id, { name: 'Player', civ: null, ruler: null }).then(report)}
          >
            Come back
          </button>
        </div>
      )}
      <div className="toast" role="status" data-show={!!notice}>
        {notice}
      </div>
    </>
  );
}
