import { useMemo, useState } from 'react';
import { useTitleMusic } from './audio/useSound.ts';
import type { Client } from './client/client.ts';
import { onlineClient } from './client/online.ts';
import { practiceClient } from './client/practice.ts';
import { Online } from './online/Online.tsx';
import { openSession } from './online/session.ts';
import { Home } from './screens/Home.tsx';
import { Match } from './screens/Match.tsx';

/** Set when the app is built. Empty when there is no server to talk to, which hides online play. */
const SERVER = import.meta.env.VITE_SERVER_URL ?? '';
/** Which rules this app was built with. The server asks apps with other rules to update. */
const RULES = import.meta.env.VITE_RULES_VERSION ?? '';
const params = new URLSearchParams(location.search);

export function App() {
  const { practice, online } = useMemo(() => {
    const seed = params.get('seed');
    const session = SERVER ? openSession(params.get('as')) : null;
    return {
      practice: practiceClient(seed === null ? null : Number(seed)),
      online: session && { session, client: onlineClient(SERVER, RULES, session.token) },
    };
  }, []);
  const [place, setPlace] = useState<'home' | 'online'>('home');
  const [open, setOpen] = useState<{ client: Client; id: string } | null>(null);
  useTitleMusic(open === null);

  if (open) return <Match client={open.client} id={open.id} onLeave={() => setOpen(null)} />;
  if (place === 'online' && online)
    return (
      <Online
        {...online}
        onOpen={(id) => setOpen({ client: online.client, id })}
        onBack={() => setPlace('home')}
      />
    );
  return (
    <Home
      practice={practice}
      onOpen={(id) => setOpen({ client: practice, id })}
      onOnline={online ? () => setPlace('online') : null}
    />
  );
}
