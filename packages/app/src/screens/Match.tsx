import type { Action } from '@strata/engine';
import type { Update } from '@strata/match';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useChat } from '../chat/useChat.ts';
import type { Client, ClientError, Reply } from '../client/client.ts';
import { Lobby } from '../online/Lobby.tsx';
import { ERRORS } from '../text.ts';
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
  if (refused)
    return (
      <main className="home">
        <p role="alert">{ERRORS[refused]}</p>
        <button type="button" className="big" onClick={onLeave}>
          Back
        </button>
      </main>
    );
  const notice = message || (connected ? '' : 'Reconnecting…');
  return (
    <>
      {update?.kind === 'match' ? (
        <Game match={update} act={act} onLeave={onLeave} chat={chat} openChat={props.openChat} />
      ) : update ? (
        <Lobby
          lobby={update}
          note={props.lobbyNote}
          onBack={onLeave}
          onStart={() => void client.start(id).then(report)}
          onChange={(name, civ) => void client.join(id, { name, civ }).then(report)}
        />
      ) : (
        <main className="home">
          <p>Loading the match…</p>
          <button type="button" className="big quiet" onClick={onLeave}>
            Back
          </button>
        </main>
      )}
      {update?.kind === 'match' && update.away.includes(update.view.seat) && !update.view.ending && (
        <div className="returning" role="alert">
          <p>You left this match, so a bot is playing for you.</p>
          <button
            type="button"
            className="gold"
            onClick={() => void client.join(id, { name: 'Player', civ: null }).then(report)}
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
