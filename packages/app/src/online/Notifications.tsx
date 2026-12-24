import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { AlertChange, Alerts } from '../client/client.ts';
import { ERRORS } from '../text.ts';
import { useBack } from '../ui/back.ts';
import { ON_IPHONE } from '../web/browser.ts';
import type { Permission, PhoneAlerts } from './alerts.ts';
import { HomeScreen } from './HomeScreen.tsx';
import type { PhoneWidget } from './widget.ts';

/** A turn lasts 12 hours. The server also checks these. */
const HOURS = Array.from({ length: 11 }, (_, i) => i + 1);
const USUAL_HOURS = [1, 3, 6, 9, 11];

const FAILED = 'Could not switch on notifications. Check your connection and try again.';

/** Asks for permission. Shown where players wait for each other, until they have answered. */
export function OfferNotifications(props: {
  alerts: PhoneAlerts;
  onAnswer?: (permission: Permission) => void;
}) {
  const { alerts, onAnswer } = props;
  const [permission, setPermission] = useState<Permission | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    void alerts.permission().then(setPermission, () => {});
    void alerts.sync().catch(() => {});
  }, [alerts]);
  if (permission !== 'ask' && !problem) return null;
  return (
    <div className="offer">
      <p>Friends wait for each other every turn. Get a notification when it is your move.</p>
      <button
        type="button"
        className="big quiet"
        onClick={() => {
          setProblem('');
          void alerts.turnOn().then(
            (answer) => {
              setPermission(answer);
              onAnswer?.(answer);
            },
            () => setProblem(FAILED),
          );
        }}
      >
        Turn on notifications
      </button>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

/** The page for them outside a match. The same choices are in Settings. */
export function Notifications(props: { alerts: PhoneAlerts; widget: PhoneWidget; onBack: () => void }) {
  const { alerts, widget, onBack } = props;
  useBack(onBack);
  return (
    <main className="home">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={onBack}>
          ‹
        </button>
        <h2>Notifications</h2>
      </header>
      <NotificationChoices alerts={alerts} />
      <HomeScreen widget={widget} />
    </main>
  );
}

const inWords = (hours: number[]) =>
  `${new Intl.ListFormat('en-GB').format(hours.map(String))} ${hours.at(-1) === 1 ? 'hour' : 'hours'}`;

/** When and how often this player is notified. Kept on the server, so it is the same on all their phones. */
export function NotificationChoices({ alerts }: { alerts: PhoneAlerts }) {
  const [permission, setPermission] = useState<Permission | null>(null);
  const [now, setNow] = useState<Alerts | null>(null);
  const [problem, setProblem] = useState('');
  const [tested, setTested] = useState(false);
  const [outsider, setOutsider] = useState(false);
  /** What the server last said, to go back to if a change does not get through. */
  const saved = useRef<Alerts | null>(null);
  /** What to go back to when reminders are switched on again. */
  const usual = useRef(USUAL_HOURS);
  const waiting = useRef(0);
  useEffect(() => {
    // The player may come back from the phone's settings, having changed the permission there.
    const look = () => {
      if (document.visibilityState !== 'visible') return;
      void alerts.permission().then(setPermission, () => {});
      void alerts.sync().catch(() => {});
    };
    look();
    void alerts.choices().then((r) => {
      if (!r.ok) return r.error === 'not-invited' ? setOutsider(true) : setProblem(ERRORS[r.error]);
      saved.current = r.alerts;
      setNow(r.alerts);
    });
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [alerts]);

  /** Shows the change at once, then what the server made of it. */
  const change = async (what: AlertChange): Promise<boolean> => {
    setProblem('');
    const { on, hours, chat } = what;
    setNow(
      (old) =>
        old && {
          ...old,
          ...(on === undefined ? {} : { on }),
          ...(hours ? { hours } : {}),
          ...(chat === undefined ? {} : { chat }),
        },
    );
    waiting.current++;
    const reply = await alerts.choices(what);
    waiting.current--;
    if (reply.ok) saved.current = reply.alerts;
    else setProblem(ERRORS[reply.error]);
    // Later taps are still on their way, and their answers will settle it.
    if (waiting.current === 0) setNow(saved.current);
    return reply.ok;
  };
  const test = async () => {
    setTested(false);
    try {
      await alerts.sync();
    } catch {
      return setProblem(FAILED);
    }
    if (await change({ test: true })) setTested(true);
  };
  const toggle = (on: boolean, name: string, about: string, onTap: () => void) => (
    <button type="button" role="switch" className="row switch" aria-checked={on} onClick={onTap}>
      <span>
        <strong>{name}</strong>
        <em>{about}</em>
      </span>
      <i aria-hidden="true" />
    </button>
  );

  if (outsider)
    return (
      <p className="note">You can choose when you are notified once you have joined a friend’s match.</p>
    );
  return (
    <>
      {permission === 'ask' && <OfferNotifications alerts={alerts} onAnswer={setPermission} />}
      {permission === 'denied' && (
        <p>
          Your phone is blocking notifications from Strata. To allow them, open your phone’s settings, then{' '}
          {ON_IPHONE ? 'Notifications, Strata' : 'Apps, Strata, Notifications'}, and switch them on.
        </p>
      )}
      {permission === 'install' && (
        <p>
          {ON_IPHONE
            ? 'An iPhone only allows notifications from Strata once it is on your home screen. Tap the Share button, then “Add to Home Screen”, and open Strata from its new icon. This needs iOS 16.4 or newer.'
            : 'This browser cannot show notifications.'}
        </p>
      )}
      {now && !now.ready && <p>The game server cannot send notifications yet.</p>}
      {now && (
        <>
          {toggle(now.on, 'Tell me when it is my turn', 'And when a match ends', () =>
            change({ on: !now.on }),
          )}
          {now.on && (
            <>
              {toggle(
                now.hours.length > 0,
                'Reminders',
                now.hours.length > 0
                  ? `After ${inWords(now.hours)}, until you have played`
                  : 'Off. You only hear when a turn starts',
                () => {
                  if (now.hours.length > 0) usual.current = now.hours;
                  return change({ hours: now.hours.length > 0 ? [] : usual.current });
                },
              )}
              {now.hours.length > 0 && (
                <fieldset className="sizes remind">
                  <legend>Hours into a turn. A turn lasts 12.</legend>
                  {HOURS.map((hour) => {
                    const chosen = now.hours.includes(hour);
                    return (
                      <button
                        type="button"
                        key={hour}
                        aria-label={`Remind me after ${hour} ${hour === 1 ? 'hour' : 'hours'}`}
                        aria-pressed={chosen}
                        onClick={() =>
                          change({
                            hours: chosen
                              ? now.hours.filter((h) => h !== hour)
                              : [...now.hours, hour].sort((a, b) => a - b),
                          })
                        }
                      >
                        {hour}
                      </button>
                    );
                  })}
                </fieldset>
              )}
            </>
          )}
          {toggle(now.chat, 'Messages', 'When a friend writes to you, without saying what', () =>
            change({ chat: !now.chat }),
          )}
          {permission === 'granted' && now.ready && (
            <button type="button" className="big quiet" onClick={() => void test()}>
              Send me a test
            </button>
          )}
          {tested && <p role="status">On its way. Leave the app now, and it arrives in about 10 seconds.</p>}
        </>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

/** Lets Settings show these choices from anywhere in the game. Null when this app has no online play. */
export const OnlineAlerts = createContext<{
  alerts: PhoneAlerts;
  widget: PhoneWidget;
  signedIn: () => Promise<boolean>;
} | null>(null);

/** The part of Settings about notifications. */
export function NotificationSettings() {
  const online = useContext(OnlineAlerts);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    void online?.signedIn().then(setSignedIn, () => setSignedIn(false));
  }, [online]);
  if (!online || signedIn === null) return null;
  return (
    <>
      <h4>Notifications</h4>
      {signedIn ? (
        <>
          <NotificationChoices alerts={online.alerts} />
          <HomeScreen widget={online.widget} />
        </>
      ) : (
        <p className="note">Sign in under “Play with friends” to choose when you are notified.</p>
      )}
    </>
  );
}
