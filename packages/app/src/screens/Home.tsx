import { SPEEDS } from '@strata/engine';
import type { Summary } from '@strata/match';
import { useEffect, useState } from 'react';
import type { Client } from '../client/client.ts';
import { UpdateNotice } from '../online/Update.tsx';
import { lowerFirst, turnText } from '../text.ts';
import { InstallHint } from '../web/InstallHint.tsx';
import { Find, Skyline } from './Earth.tsx';
import { HomeHelp } from './HomeHelp.tsx';
import { Setup } from './Setup.tsx';
import './home.css';

/** What lies in each layer of the menu, from the top. The deeper, the older. */
const BURIED = ['cog', 'column', 'jar'] as const;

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
  const [match] = saved;
  const choices: { name: string; about: string; go: (() => void) | null }[] = [
    {
      name: 'New practice match',
      about: 'You against four bots, saved on this phone',
      go: () => setSetup(true),
    },
    {
      name: 'Play with friends',
      about: onOnline ? 'Online matches, saved on the game server' : 'Opens once the game server is set up',
      go: onOnline,
    },
  ];
  if (match)
    choices.unshift({
      name: 'Continue practice',
      about: `${SPEEDS[match.speed].name}, ${lowerFirst(turnText(match.turn, match.turnLimit))}`,
      go: () => onOpen(match.id),
    });
  return (
    <main className="earth">
      <header>
        <Skyline />
        <h1>Strata</h1>
        <p>Lead a country from its first city to the stars.</p>
      </header>
      {choices.map((c, i) => (
        <button
          type="button"
          key={c.name}
          className="layer"
          data-layer={i}
          disabled={!c.go}
          onClick={() => c.go?.()}
        >
          <span>
            {c.name}
            <small>{c.about}</small>
          </span>
          <Find of={BURIED[i]!} />
        </button>
      ))}
      <div className="layer bedrock">
        <UpdateNotice />
        <HomeHelp />
        <InstallHint />
      </div>
    </main>
  );
}
