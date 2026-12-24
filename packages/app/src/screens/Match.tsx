import type { Action } from '@strata/engine';
import type { Lobby as LobbyState, Update } from '@strata/match';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Client } from '../client/client.ts';
import { ERRORS } from '../text.ts';
import { useBack } from '../ui/back.ts';
import { Game } from './Game.tsx';

/** Keeps one match in step with the server and shows its lobby or its game. */
export function Match({ client, id, onLeave }: { client: Client; id: string; onLeave: () => void }) {
  useBack(onLeave);
  const [update, setUpdate] = useState<Update | null>(null);
  const [connected, setConnected] = useState(true);
  const [message, setMessage] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => client.watch(id, setUpdate, setConnected), [client, id]);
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
        if (!reply.ok) setMessage(ERRORS[reply.error]);
        return reply.ok;
      });
      queue.current = sent.catch(() => {});
      return sent;
    },
    [client, id],
  );

  const notice = message || (connected ? '' : 'Reconnecting…');
  return (
    <>
      {update?.kind === 'match' ? (
        <Game match={update} act={act} onLeave={onLeave} />
      ) : update ? (
        <Lobby
          lobby={update}
          onLeave={onLeave}
          onStart={() => client.start(id).then((r) => !r.ok && setMessage(ERRORS[r.error]))}
        />
      ) : (
        <main className="home">
          <p>Loading the match…</p>
          <button type="button" className="big quiet" onClick={onLeave}>
            Back
          </button>
        </main>
      )}
      <div className="toast" role="status" data-show={!!notice}>
        {notice}
      </div>
    </>
  );
}

function Lobby({ lobby, onStart, onLeave }: { lobby: LobbyState; onStart: () => void; onLeave: () => void }) {
  return (
    <main className="home">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={onLeave}>
          ‹
        </button>
        <h2>Waiting for players</h2>
      </header>
      <p>Friends can join with this code:</p>
      <p className="code">{lobby.id}</p>
      {Array.from({ length: 5 }, (_, i) => lobby.seats[i]).map((s, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a seat is its position
        <div key={i} className="row">
          <strong>{s?.name ?? 'Empty seat'}</strong>
          <span>{s ? (i === lobby.you ? 'You' : 'Ready') : 'A bot plays if nobody joins'}</span>
        </div>
      ))}
      {lobby.host ? (
        <button type="button" className="big" onClick={onStart}>
          Start match
        </button>
      ) : (
        <p className="note">{lobby.seats[0]!.name} starts the match.</p>
      )}
    </main>
  );
}
