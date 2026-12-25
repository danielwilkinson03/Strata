import type { View } from '@strata/engine';
import type { MatchUpdate } from '@strata/match';
import { untilText } from '../../online/days.ts';
import { NightChoice, type SetNight } from '../../online/Night.tsx';
import { changeSettings } from '../../settings.ts';
import { plural } from '../../text.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { Countdown } from './Countdown.tsx';
import { fairLine } from './Fair.tsx';
import { momentNeeds, type Panel, type Place } from './shared.ts';
import { undecided } from './undecided.ts';

export function More({
  match,
  nights,
  onLeave,
  ...place
}: Place & { match: MatchUpdate; nights: boolean; onLeave: () => void }) {
  const { view, night } = match;
  const row = (icon: IconName, name: string, about: string, go: () => void) => (
    <button type="button" className="row withicon" onClick={go}>
      <Icon name={icon} />
      <span>
        <strong>{name}</strong>
        <em>{about}</em>
      </span>
    </button>
  );
  const to = (panel: Panel) => () => place.open(panel);
  return (
    <Sheet {...place} title="More">
      {match.deadline !== null && !view.ending && (
        <p className="lead">
          <Countdown deadline={match.deadline} /> left in this turn. After that, a bot finishes it for anyone
          who has not ended it.
        </p>
      )}
      {!view.ending && match.away.length > 0 && (
        <p className="note">
          {match.away
            .map((seat) => {
              const holiday = match.holidays.find((h) => h.seat === seat);
              const { name } = view.players[seat]!;
              return `A bot is playing for ${name}${holiday ? ` ${untilText(holiday.until)}` : ''}.`;
            })
            .join(' ')}
        </p>
      )}
      {nights &&
        row(
          'night',
          'Match night',
          night?.on
            ? `On, with ${plural(night.minutes, 'minute')} a turn`
            : night
              ? 'Waiting for everyone to agree'
              : 'Short turns while you all play together',
          to({ at: 'night' }),
        )}
      {view.ending && row('country', 'Final scores', 'Who won, and how the match went', to({ at: 'ending' }))}
      {row('news', 'What happened', 'News from the last few turns', to({ at: 'news', since: 0 }))}
      {row('wonder', 'Fairs and Games', fairLine(view), to({ at: 'fair' }))}
      {row(
        'culture',
        'Events from history',
        momentNeeds(view)
          ? 'One of them is waiting for your decision'
          : 'What you decided, and what is still to come of it',
        to({ at: 'moments' }),
      )}
      {row(
        'land',
        'Discoveries',
        'Rivers, mountains and wonders you have found, and their names',
        to({ at: 'places' }),
      )}
      {row(
        'book',
        'Encyclopedia',
        'How to play, and every unit, building and technology',
        to({ at: 'book' }),
      )}
      {row('settings', 'Settings', 'Text size, contrast, tips', to({ at: 'settings' }))}
      {row('leave', 'Close match', 'Your progress is saved. Come back any time', onLeave)}
    </Sheet>
  );
}

export function NightSheet({ match, onNight, ...place }: Place & { match: MatchUpdate; onNight: SetNight }) {
  const { view, night } = match;
  return (
    <Sheet {...place} title="Match night">
      <div className="night">
        <NightChoice
          night={night}
          you={view.seat}
          names={view.players.map((p) => p.name)}
          onNight={onNight}
        />
      </div>
    </Sheet>
  );
}

export function EndCheck({ view, onEnd, ...place }: Place & { view: View; onEnd: () => void }) {
  return (
    <Sheet
      {...place}
      title="End the turn now?"
      foot={
        <div className="pair">
          <button type="button" className="big quiet" onClick={place.onClose}>
            Keep playing
          </button>
          <button type="button" className="big" onClick={onEnd}>
            End turn anyway
          </button>
        </div>
      }
    >
      {undecided(view).map((t) => (
        <p key={t} className="lead">
          {t}
        </p>
      ))}
      <p className="note">An ended turn cannot be reopened.</p>
      <button
        type="button"
        className="quietlink"
        onClick={() => {
          changeSettings({ askEnd: false });
          onEnd();
        }}
      >
        End turn and stop asking me
      </button>
    </Sheet>
  );
}

export function Fallen({ onLeave, ...place }: Place & { onLeave: () => void }) {
  return (
    <Sheet
      {...place}
      title="Your country has fallen"
      foot={
        <div className="pair">
          <button type="button" className="big quiet" onClick={place.onClose}>
            Look at the map
          </button>
          <button type="button" className="big" onClick={onLeave}>
            Leave match
          </button>
        </div>
      }
    >
      <p className="lead">Your last city and settler are gone, so you are out of this match.</p>
    </Sheet>
  );
}
