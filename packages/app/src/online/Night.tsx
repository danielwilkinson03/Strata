import { DEFAULT_NIGHT, NIGHT_MINUTES, type NightChange, type NightView } from '@strata/match';
import { useEffect, useState } from 'react';
import { plural } from '../text.ts';

export type SetNight = (change: NightChange) => void;
interface Props {
  night: NightView | null;
  /** The player looking at this. */
  you: number;
  /** Player names by seat. */
  names: readonly string[];
  onNight: SetNight;
}
const list = (seats: number[], names: readonly string[]): string =>
  new Intl.ListFormat('en-GB').format(seats.map((s) => names[s]!));

/** What a player is told when a match night begins, ends or is turned down. */
export function nightNews(before: NightView | null, now: NightView | null): string | null {
  if (now?.on && !before?.on) return `The match night has begun: ${plural(now.minutes, 'minute')} a turn.`;
  if (before?.on && !now) return 'The match night is over. From the next turn, everyone has 12 hours again.';
  if (before && !now) return 'The match night was called off.';
  return null;
}

/** Asks a player whether they join the match night someone proposed. */
export function NightOffer({ night, names, onNight }: Omit<Props, 'you'>) {
  return (
    <>
      <p>
        {list(night!.agreed, names) || 'A friend'} would like a match night:{' '}
        {plural(night!.minutes, 'minute')} a turn. It starts once everyone agrees.
      </p>
      <div className="pair">
        <button type="button" onClick={() => onNight({ do: 'stop', night: night!.id })}>
          Not now
        </button>
        <button type="button" className="gold" onClick={() => onNight({ do: 'agree', night: night!.id })}>
          Join in
        </button>
      </div>
    </>
  );
}

/** Everything about match nights in one place: choosing a length, agreeing, waiting and stopping. */
export function NightChoice(props: Props) {
  const { night, you, names, onNight } = props;
  const [minutes, setMinutes] = useState(DEFAULT_NIGHT);
  const [sure, setSure] = useState(false);
  // Someone else may end the night while the question is open.
  useEffect(() => {
    if (!night?.on) setSure(false);
  }, [night?.on]);
  if (night?.on)
    return (
      <>
        <p className="lead">
          A match night is on, with {plural(night.minutes, 'minute')} a turn. When time runs out, a bot
          finishes the turn.
        </p>
        {sure ? (
          <>
            <p className="note">
              This ends it for everyone. The turn being played keeps its time, and after that a turn has 12
              hours again.
            </p>
            <div className="pair">
              <button type="button" onClick={() => setSure(false)}>
                Keep playing
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => onNight({ do: 'stop', night: night.id })}
              >
                End it
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="big quiet" onClick={() => setSure(true)}>
            End match night
          </button>
        )}
      </>
    );
  if (night && !night.agreed.includes(you)) return <NightOffer {...props} />;
  if (night)
    return (
      <>
        <p className="lead">
          Match night with {plural(night.minutes, 'minute')} a turn.{' '}
          {night.asked.length
            ? `Waiting for ${list(night.asked, names)} to agree.`
            : 'It begins with the match.'}
        </p>
        <button type="button" className="big quiet" onClick={() => onNight({ do: 'stop', night: night.id })}>
          Call it off
        </button>
      </>
    );
  return (
    <>
      <p className="note">
        Playing together tonight? Choose how long a turn may take, instead of 12 hours. It starts once every
        player has agreed, within an hour, and anyone can end it.
      </p>
      <fieldset className="sizes remind">
        <legend>Minutes for each turn</legend>
        {NIGHT_MINUTES.map((m) => (
          <button
            type="button"
            key={m}
            aria-label={plural(m, 'minute')}
            aria-pressed={m === minutes}
            onClick={() => setMinutes(m)}
          >
            {m}
          </button>
        ))}
      </fieldset>
      <button type="button" className="big quiet" onClick={() => onNight({ do: 'propose', minutes })}>
        Suggest a match night
      </button>
    </>
  );
}
