import { useEffect, useState } from 'react';
import type { AlertChange, Alerts } from '../client/client.ts';
import { ERRORS } from '../text.ts';
import { useBack } from '../ui/back.ts';
import { ON_IPHONE } from '../web/browser.ts';
import type { Permission, PhoneAlerts } from './alerts.ts';

const PACES = [
  ['few', 'Every few hours'],
  ['hourly', 'Every hour'],
  ['last', 'Last hour only'],
] as const;
/** The server refuses more, so that quiet hours never hide a whole 12-hour turn. */
const MAX_QUIET_HOURS = 11;
const hourName = (hour: number) =>
  new Date(2000, 0, 1, hour).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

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

/** When and how often this player is notified. Kept on the server, so it is the same on all their phones. */
export function Notifications({ alerts, onBack }: { alerts: PhoneAlerts; onBack: () => void }) {
  useBack(onBack);
  const [permission, setPermission] = useState<Permission | null>(null);
  const [now, setNow] = useState<Alerts | null>(null);
  const [problem, setProblem] = useState('');
  const [tested, setTested] = useState(false);
  useEffect(() => {
    // The player may come back from the phone's settings, having changed the permission there.
    const look = () => {
      if (document.visibilityState !== 'visible') return;
      void alerts.permission().then(setPermission, () => {});
      void alerts.sync().catch(() => {});
    };
    look();
    void alerts.choices().then((r) => (r.ok ? setNow(r.alerts) : setProblem(ERRORS[r.error])));
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [alerts]);

  const change = async (what: AlertChange): Promise<boolean> => {
    setProblem('');
    const reply = await alerts.choices(what);
    if (reply.ok) setNow(reply.alerts);
    else setProblem(ERRORS[reply.error]);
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
  const quiet = now?.quiet;
  const quietLength = quiet ? (quiet.to - quiet.from + 24) % 24 : 0;

  return (
    <main className="home">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={onBack}>
          ‹
        </button>
        <h2>Notifications</h2>
      </header>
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
              <fieldset className="sizes">
                <legend>Remind me until I have played</legend>
                {PACES.map(([id, name]) => (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={now.pace === id}
                    onClick={() => change({ pace: id })}
                  >
                    {name}
                  </button>
                ))}
              </fieldset>
              {toggle(!!quiet, 'Quiet hours', 'Anything you missed arrives when they end', () =>
                change({ quiet: quiet ? null : { from: 22, to: 8 } }),
              )}
              {quiet && (
                <div className="hours">
                  <label>
                    From
                    <select
                      value={quiet.from}
                      onChange={(e) => {
                        const from = Number(e.target.value);
                        void change({ quiet: { from, to: (from + quietLength) % 24 } });
                      }}
                    >
                      {HOURS.map((hour) => (
                        <option key={hour} value={hour}>
                          {hourName(hour)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Until
                    <select
                      value={quiet.to}
                      onChange={(e) => change({ quiet: { from: quiet.from, to: Number(e.target.value) } })}
                    >
                      {HOURS.slice(1, MAX_QUIET_HOURS + 1).map((length) => {
                        const hour = (quiet.from + length) % 24;
                        return (
                          <option key={hour} value={hour}>
                            {hourName(hour)}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>
              )}
            </>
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
    </main>
  );
}
