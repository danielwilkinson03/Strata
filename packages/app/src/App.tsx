import { useEffect, useMemo, useState } from 'react';
import { useTitleMusic } from './audio/useSound.ts';
import type { Client } from './client/client.ts';
import { onlineClient } from './client/online.ts';
import { practiceClient } from './client/practice.ts';
import { type Arrived, PhoneAlerts } from './online/alerts.ts';
import { OfferNotifications, OnlineAlerts } from './online/Notifications.tsx';
import { Online } from './online/Online.tsx';
import { openSession } from './online/session.ts';
import { PhoneWidget } from './online/widget.ts';
import { Home } from './screens/Home.tsx';
import { Match } from './screens/Match.tsx';

/** Set when the app is built. Empty when there is no server to talk to, which hides online play. */
const SERVER = import.meta.env.VITE_SERVER_URL ?? '';
/** Which rules this app was built with. The server asks apps with other rules to update. */
const RULES = import.meta.env.VITE_RULES_VERSION ?? '';
const params = new URLSearchParams(location.search);

function connect() {
  const seed = params.get('seed');
  const session = SERVER ? openSession(params.get('as')) : null;
  const client = session && onlineClient(SERVER, RULES, session.token);
  return {
    practice: practiceClient(seed === null ? null : Number(seed)),
    online: session &&
      client && {
        session,
        client,
        alerts: new PhoneAlerts(params.get('as'), client),
        widget: new PhoneWidget(params.get('as'), client, SERVER),
      },
  };
}

export function App() {
  const { practice, online } = useMemo(connect, []);
  const forSettings = useMemo(
    () =>
      online && { alerts: online.alerts, widget: online.widget, signedIn: () => online.session.signedIn() },
    [online],
  );
  return (
    <OnlineAlerts value={forSettings}>
      <Places practice={practice} online={online} />
    </OnlineAlerts>
  );
}

function Places({ practice, online }: ReturnType<typeof connect>) {
  const [place, setPlace] = useState<'home' | 'online'>(online?.session.returned ? 'online' : 'home');
  const [open, setOpen] = useState<{ client: Client; id: string; chat?: number | undefined } | null>(null);
  useTitleMusic(open === null);

  const [arrived, setArrived] = useState<Arrived | null>(null);
  const openId = open && open.client === online?.client ? open.id : null;

  useEffect(() => {
    if (!online) return;
    const go = (match: string, chat = false) => {
      setPlace('online');
      setArrived(null);
      if (match) setOpen({ client: online.client, id: match, chat: chat ? Date.now() : undefined });
    };
    online.alerts.listen(go, setArrived);
    online.widget.listen(go);
    const sync = async () => {
      if (document.visibilityState === 'visible' && (await online.session.signedIn()))
        await Promise.all([online.alerts.sync(), online.widget.sync()]);
    };
    // Not being able to is harmless: it is tried again each time the app is opened.
    const trySync = () => void sync().catch(() => {});
    trySync();
    document.addEventListener('visibilitychange', trySync);
    return () => document.removeEventListener('visibilitychange', trySync);
  }, [online]);
  useEffect(() => {
    if (!openId) return;
    // Someone looking at a match no longer needs its notification.
    const clear = () => {
      if (document.visibilityState === 'visible') void online?.alerts.clear(openId).catch(() => {});
    };
    clear();
    document.addEventListener('visibilitychange', clear);
    return () => document.removeEventListener('visibilitychange', clear);
  }, [online, openId]);
  useEffect(() => {
    if (!arrived) return;
    // A browser shows the notification even while its match is on screen.
    if (arrived.match === openId) void online?.alerts.clear(arrived.match).catch(() => {});
    const timer = setTimeout(() => setArrived(null), 8000);
    return () => clearTimeout(timer);
  }, [arrived, online, openId]);

  /** News about another match while the app is open. The phone shows nothing itself in that case. */
  const news = arrived && arrived.match !== openId && (
    <button
      type="button"
      className="news-bar"
      onClick={() => {
        setArrived(null);
        if (!arrived.match || !online) return;
        setPlace('online');
        setOpen({ client: online.client, id: arrived.match, chat: arrived.chat ? Date.now() : undefined });
      }}
    >
      <strong>{arrived.title}</strong>
      {arrived.match && <span>Tap to open that match</span>}
    </button>
  );
  if (open)
    return (
      <>
        <Match
          key={open.id}
          client={open.client}
          id={open.id}
          openChat={open.chat}
          onLeave={() => setOpen(null)}
          lobbyNote={openId && online && <OfferNotifications alerts={online.alerts} />}
        />
        {news}
      </>
    );
  if (place === 'online' && online)
    return (
      <>
        <Online
          {...online}
          onOpen={(id) => setOpen({ client: online.client, id })}
          onBack={() => setPlace('home')}
        />
        {news}
      </>
    );
  return (
    <>
      <Home
        practice={practice}
        onOpen={(id) => setOpen({ client: practice, id })}
        onOnline={online ? () => setPlace('online') : null}
      />
      {news}
    </>
  );
}
