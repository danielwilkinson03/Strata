import { SPEEDS } from '@strata/engine';
import type { Summary } from '@strata/match';
import { useEffect, useState } from 'react';
import type { Client } from '../client/client.ts';
import { InstallHint } from '../web/InstallHint.tsx';
import { HomeHelp } from './HomeHelp.tsx';
import { Setup } from './Setup.tsx';

interface Props {
  practice: Client;
  onOpen: (id: string) => void;
  /** Opens online play, or null when this version of the app has no server to talk to. */
  onOnline: (() => void) | null;
}

export function Home({ practice, onOpen, onOnline }: Props) {
  const [saved, setSaved] = useState<Summary[]>([]);
  const [setup, setSetup] = useState(false);
  useEffect(() => {
    void practice.list().then(setSaved);
  }, [practice]);

  if (setup)
    return (
      <Setup
        kind="practice"
        client={practice}
        replaces={saved.length > 0 && saved[0]!.status !== 'finished'}
        onDone={onOpen}
        onBack={() => setSetup(false)}
      />
    );
  return (
    <main className="home">
      <header>
        <h1>Strata</h1>
        <p>Lead a country from its first city to the stars.</p>
      </header>
      {saved[0] && (
        <button type="button" className="big" onClick={() => onOpen(saved[0]!.id)}>
          Continue practice
          <small>
            {SPEEDS[saved[0].speed].name}, turn {saved[0].turn} of {saved[0].turnLimit}
          </small>
        </button>
      )}
      <button type="button" className={saved[0] ? 'big quiet' : 'big'} onClick={() => setSetup(true)}>
        New practice match
        <small>You against four bots, saved on this phone</small>
      </button>
      <button
        type="button"
        className="big quiet"
        disabled={!onOnline}
        onClick={() => {
          onOnline?.();
        }}
      >
        Play with friends
        <small>
          {onOnline ? 'Online matches, saved on the game server' : 'Opens once the game server is set up'}
        </small>
      </button>
      <InstallHint />
      <HomeHelp />
    </main>
  );
}
