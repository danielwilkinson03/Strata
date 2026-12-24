import { useMemo, useState } from 'react';
import type { Client } from './client/client.ts';
import { onlineClient } from './client/online.ts';
import { practiceClient } from './client/practice.ts';
import { Home } from './screens/Home.tsx';
import { Match } from './screens/Match.tsx';

/** Set when the app is built. Empty until the server is live, which hides online play. */
const SERVER = import.meta.env.VITE_SERVER_URL ?? '';
const params = new URLSearchParams(location.search);

export function App() {
  const clients = useMemo(() => {
    const seed = params.get('seed');
    const tester = params.get('as');
    return {
      practice: practiceClient(seed === null ? null : Number(seed)),
      // Real sign-in is piece 1 of docs/PLAN.md. Until then only a server on this computer accepts a name.
      online: SERVER && tester ? onlineClient(SERVER, async () => `dev.${tester}`) : null,
    };
  }, []);
  const [open, setOpen] = useState<{ client: Client; id: string } | null>(null);

  if (open) return <Match client={open.client} id={open.id} onLeave={() => setOpen(null)} />;
  return <Home {...clients} onOpen={(client, id) => setOpen({ client, id })} />;
}
