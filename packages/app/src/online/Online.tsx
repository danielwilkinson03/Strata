import type { Holiday, Summary } from '@strata/match';
import { useCallback, useEffect, useState } from 'react';
import type { ClientError, OnlineClient } from '../client/client.ts';
import { replays } from '../map/playback.ts';
import { Setup } from '../screens/Setup.tsx';
import { ERRORS, turnText } from '../text.ts';
import { useBack } from '../ui/back.ts';
import { IN_BROWSER } from '../web/browser.ts';
import type { PhoneAlerts } from './alerts.ts';
import { untilText } from './days.ts';
import { Fame } from './Fame.tsx';
import { HolidayPage, holidayText } from './Holiday.tsx';
import { DOWNLOAD } from './invite.ts';
import { Notifications, OfferNotifications } from './Notifications.tsx';
import { People } from './People.tsx';
import type { Session } from './session.ts';
import type { PhoneWidget } from './widget.ts';

type State =
  | { is: 'loading' | 'signed-out' }
  | { is: 'refused'; error: ClientError }
  | { is: 'ready'; member: boolean; owner: boolean; holiday: Holiday | null; matches: Summary[] };

const REFRESH_MS = 60_000;
const failedSignIn = (error: unknown) => `Signing in did not work. ${(error as Error)?.message ?? ''}`;

/** Everything about playing with friends outside a match: signing in, the player's matches, and the friends list. */
export function Online(props: {
  session: Session;
  client: OnlineClient;
  alerts: PhoneAlerts;
  widget: PhoneWidget;
  onOpen: (id: string) => void;
  onBack: () => void;
}) {
  const { session, client, alerts, widget, onOpen, onBack } = props;
  useBack(onBack);
  const [state, setState] = useState<State>({ is: 'loading' });
  const [page, setPage] = useState<
    'create' | 'join' | 'people' | 'notifications' | 'holiday' | 'fame' | null
  >(null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');

  const refresh = useCallback(async () => {
    const failed = (error: unknown) => {
      setProblem(failedSignIn(error));
      return false;
    };
    if (!(await session.signedIn().catch(failed))) return setState({ is: 'signed-out' });
    void session.suggestedName().then(setName, () => {});
    const reply = await client.overview();
    if (reply.ok) {
      // Only friends get a key. It is tried again each time the app is opened.
      if (reply.me.member) void widget.sync().catch(() => {});
      return setState({ is: 'ready', ...reply.me, matches: reply.matches });
    }
    if (reply.error === 'sign-in-needed') return setState({ is: 'signed-out' });
    // A dropped connection must not wipe a list that is already on screen.
    setState((old) =>
      old.is === 'ready' && reply.error === 'offline' ? old : { is: 'refused', error: reply.error },
    );
  }, [session, client, widget]);
  useEffect(() => {
    const look = () => document.visibilityState === 'visible' && void refresh();
    look();
    const timer = setInterval(look, REFRESH_MS);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [refresh]);

  const signIn = async () => {
    setProblem('');
    try {
      if (!(await session.signIn())) return;
      alerts.reset();
      await widget.reset().catch(() => {});
      setState({ is: 'loading' });
      await refresh();
    } catch (error) {
      setProblem(failedSignIn(error));
    }
  };
  const open = async (match: Summary) => {
    if (match.away) {
      const back = await client.join(match.id, { name: name || 'Player', civ: null, ruler: null });
      if (!back.ok) return setProblem(ERRORS[back.error]);
    }
    onOpen(match.id);
  };
  const leave = async (match: Summary) => {
    const reply = await client.leave(match.id);
    // "Not a member" means an earlier try got through but its answer was lost.
    setProblem(reply.ok || reply.error === 'not-a-member' ? '' : ERRORS[reply.error]);
    await refresh();
  };

  if (page === 'people') return <People client={client} onBack={() => setPage(null)} />;
  if (page === 'fame') return <Fame client={client} onBack={() => setPage(null)} />;
  if (page === 'notifications')
    return <Notifications alerts={alerts} widget={widget} onBack={() => setPage(null)} />;
  if (page === 'holiday' && state.is === 'ready')
    return (
      <HolidayPage
        client={client}
        holiday={state.holiday}
        onChange={(holiday) => {
          setState((old) => (old.is === 'ready' ? { ...old, holiday } : old));
          void refresh();
        }}
        onBack={() => setPage(null)}
      />
    );
  if (page === 'create' || page === 'join')
    return (
      <Setup kind={page} client={client} suggested={name} onDone={onOpen} onBack={() => setPage(null)} />
    );
  return (
    <main className="home">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={onBack}>
          ‹
        </button>
        <h2>Play with friends</h2>
      </header>
      {state.is === 'loading' && <p>Loading your matches…</p>}
      {state.is === 'signed-out' && (
        <>
          <p>Sign in so that your matches are yours on any phone. Friends only see the name you choose.</p>
          <button type="button" className="big" onClick={signIn}>
            Sign in with Google
          </button>
        </>
      )}
      {state.is === 'refused' && (
        <>
          <p role="alert">{ERRORS[state.error]}</p>
          {state.error === 'update-needed' ? (
            <button
              type="button"
              className="big"
              onClick={() => (IN_BROWSER ? location.reload() : window.open(DOWNLOAD, '_blank'))}
            >
              Get the newest version
            </button>
          ) : (
            <button type="button" className="big" onClick={() => void refresh()}>
              Try again
            </button>
          )}
        </>
      )}
      {state.is === 'ready' && (
        <>
          {!state.member && <p>Ask a friend who already plays for a match code. It lets you in.</p>}
          {state.member && <OfferNotifications alerts={alerts} />}
          {state.matches.map((m) => (
            <MatchRow key={m.id} match={m} onOpen={() => void open(m)} onLeave={() => void leave(m)} />
          ))}
          {state.member && (
            <button type="button" className="big" onClick={() => setPage('create')}>
              New match
            </button>
          )}
          <button
            type="button"
            className={state.member ? 'big quiet' : 'big'}
            onClick={() => setPage('join')}
          >
            Join with a code
          </button>
          {state.member && (
            <button type="button" className="big quiet" onClick={() => setPage('fame')}>
              Hall of fame
              <small>Wins, medals and records of all your friends</small>
            </button>
          )}
          {state.member && (
            <button type="button" className="big quiet" onClick={() => setPage('notifications')}>
              Notifications
            </button>
          )}
          {state.member && (
            <button type="button" className="big quiet" onClick={() => setPage('holiday')}>
              Days away
              <small>{holidayText(state.holiday)}</small>
            </button>
          )}
          {state.owner && (
            <button type="button" className="big quiet" onClick={() => setPage('people')}>
              Friends list
            </button>
          )}
          <button
            type="button"
            className="big quiet"
            onClick={() =>
              void alerts
                .forget()
                .then(() => widget.leave(session.signOut))
                .then(
                  () => {
                    replays.clear();
                    refresh();
                  },
                  () => setProblem('Signing out did not work. Check your connection and try again.'),
                )
            }
          >
            Sign out
          </button>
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

function timeLeft(deadline: number): string {
  const minutes = Math.max(0, Math.round((deadline - Date.now()) / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h left` : `${minutes} min left`;
}

function describe(m: Summary): string {
  if (m.status === 'lobby') return 'Waiting to start';
  if (m.status === 'finished') return 'Finished';
  const turn = `${turnText(m.turn, m.turnLimit)}${m.night ? ', match night' : ''}`;
  if (m.away) return `${turn}. A bot is playing for you. Tap to come back.`;
  if (m.holidayUntil !== null) return `${turn}. A bot is playing for you ${untilText(m.holidayUntil)}.`;
  if (!m.yourMove)
    return `${turn}. Waiting for ${m.waitingFor.length ? new Intl.ListFormat('en-GB').format(m.waitingFor) : 'others'}.`;
  return `${turn}. Your move${m.deadline ? `, ${timeLeft(m.deadline)}` : ''}.`;
}

function MatchRow({ match, onOpen, onLeave }: { match: Summary; onOpen: () => void; onLeave: () => void }) {
  const [sure, setSure] = useState(false);
  const lobby = match.status === 'lobby';
  return (
    <div>
      <button type="button" className="row" onClick={onOpen}>
        <strong>{match.players.join(', ')}</strong>
        <span>{describe(match)}</span>
      </button>
      {match.status !== 'finished' && !match.away && (
        <div className="actions">
          {sure ? (
            <>
              <span className="note">
                {lobby ? 'Give up your seat?' : 'A bot will play for you until you come back.'}
              </span>
              <button type="button" className="danger" onClick={onLeave}>
                Leave
              </button>
              <button type="button" onClick={() => setSure(false)}>
                Stay
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setSure(true)}>
              Leave match
            </button>
          )}
        </div>
      )}
    </div>
  );
}
