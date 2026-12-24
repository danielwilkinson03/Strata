import type { Holiday } from '@strata/match';
import { useState } from 'react';
import type { OnlineClient } from '../client/client.ts';
import { ERRORS } from '../text.ts';
import { useBack } from '../ui/back.ts';
import { dayOf, daysAway, dayText, lastDay, untilText } from './days.ts';

/** How things stand, in one line. */
export const holidayText = (holiday: Holiday | null): string =>
  !holiday
    ? 'A bot plays for you while you are away'
    : holiday.from > Date.now()
      ? `Away from ${dayText(holiday.from)} ${untilText(holiday.to)}`
      : `A bot plays for you ${untilText(holiday.to)}`;

/** Where a player sets the days on which a bot plays for them. */
export function HolidayPage(props: {
  client: OnlineClient;
  holiday: Holiday | null;
  onChange: (holiday: Holiday | null) => void;
  onBack: () => void;
}) {
  const { client, holiday } = props;
  useBack(props.onBack);
  const today = dayOf(Date.now());
  const [first, setFirst] = useState(holiday ? dayOf(holiday.from) : today);
  const [last, setLast] = useState(holiday ? lastDay(holiday.to) : '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const days = daysAway(first, last, Date.now());
  const save = async (wanted: Holiday | null) => {
    setBusy(true);
    setProblem('');
    const reply = await client.holiday(wanted);
    setBusy(false);
    if (!reply.ok)
      return setProblem(
        reply.error === 'bad-request' ? 'Choose days within the next year.' : ERRORS[reply.error],
      );
    props.onChange(reply.holiday);
    props.onBack();
  };
  return (
    <main className="home">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={props.onBack}>
          ‹
        </button>
        <h2>Days away</h2>
      </header>
      <p>
        On these days a bot plays for you, carefully, in all your matches with friends. Nobody has to wait for
        you, and you get no reminders.
      </p>
      <label>
        First day
        <input type="date" value={first} onChange={(e) => setFirst(e.target.value)} />
      </label>
      <label>
        Last day
        <input
          type="date"
          value={last}
          min={[first, today].sort()[1]}
          onChange={(e) => setLast(e.target.value)}
        />
      </label>
      {first && last && !days && (
        <p role="status">The last day has to be today or later, and not before the first.</p>
      )}
      <p className="note">
        {days && days.from <= Date.now()
          ? 'The bot takes over as soon as you save, and finishes the turn you are playing now.'
          : 'If a turn is being played when your days begin, the bot finishes it. What you already chose is kept.'}{' '}
        From the next turn after your last day, you play again. While you are away, friends in your matches
        can see until when.
      </p>
      <button type="button" className="big" disabled={!days || busy} onClick={() => void save(days)}>
        Save
      </button>
      {holiday && (
        <button type="button" className="big quiet" disabled={busy} onClick={() => void save(null)}>
          {holiday.from > Date.now() ? 'I am not going away' : 'I’m back'}
        </button>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </main>
  );
}
