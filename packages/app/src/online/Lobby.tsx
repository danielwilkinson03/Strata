import {
  CIVS,
  type CivId,
  DIFFICULTIES,
  firstTurn,
  foreseeable,
  RULERS,
  type RulerId,
  SEATS,
  SPEEDS,
  startQuarter,
  VICTORIES,
} from '@strata/engine';
import type { Lobby as LobbyState } from '@strata/match';
import { type ReactNode, useState } from 'react';
import { Countries } from '../screens/Setup.tsx';
import { lengthText, rulesText } from '../text.ts';
import { useBack } from '../ui/back.ts';
import { invite } from './invite.ts';
import { NightChoice, type SetNight } from './Night.tsx';

/** Where players gather before a match starts. */
export function Lobby(props: {
  lobby: LobbyState;
  onStart: () => void;
  onBack: () => void;
  onChange: (name: string, civ: CivId | null, ruler: RulerId | null) => void;
  onNight?: SetNight | undefined;
  /** Shown below the seats, such as the offer to turn on notifications. */
  note?: ReactNode;
}) {
  const { lobby } = props;
  const [choosing, setChoosing] = useState(false);
  useBack(() => (choosing ? setChoosing(false) : props.onBack()));
  const [copied, setCopied] = useState(false);
  const me = lobby.seats[lobby.you]!;

  if (choosing)
    return (
      <main className="home">
        <header className="bar">
          <button type="button" className="icon" aria-label="Back" onClick={() => setChoosing(false)}>
            ‹
          </button>
          <h2>Change country or ruler</h2>
        </header>
        <Countries
          chosen={me.civ}
          ruler={me.ruler}
          power={lobby.rules.power}
          stage={startQuarter(lobby.rules, SPEEDS[lobby.speed].turns)}
          taken={lobby.seats.flatMap((s, i) => (s.civ && i !== lobby.you ? [s.civ] : []))}
          onChoose={(civ, ruler) => props.onChange(me.name, civ, ruler)}
        />
        <button type="button" className="big" onClick={() => setChoosing(false)}>
          Done
        </button>
      </main>
    );
  const expected = SPEEDS[lobby.speed].turns;
  const turns = expected - firstTurn(lobby.rules, expected) + 1;
  return (
    <main className="home">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={props.onBack}>
          ‹
        </button>
        <h2>Waiting for players</h2>
      </header>
      <p>
        {SPEEDS[lobby.speed].name}, {foreseeable(lobby.wins) && `about ${turns} turns, `}
        {DIFFICULTIES[lobby.bots].name.toLowerCase()} bots.{' '}
        {foreseeable(lobby.wins) && `${lengthText(turns)}. `}
        {lobby.wins.length
          ? `Ways to win besides conquest: ${lobby.wins.map((w) => VICTORIES[w].name.toLowerCase()).join(', ')}.`
          : 'Only conquest wins.'}{' '}
        {lobby.disasters ? 'With natural disasters.' : 'No natural disasters.'}
        {rulesText(lobby.rules, SPEEDS[lobby.speed].turns).map((t) => ` ${t}`)} Friends join with this code:
      </p>
      <p className="code">{lobby.id}</p>
      <button type="button" className="big quiet" onClick={() => void invite(lobby.id).then(setCopied)}>
        {copied ? 'Invitation copied' : 'Invite friends'}
      </button>
      <div>
        {Array.from({ length: SEATS }, (_, i) => lobby.seats[i]).map((s, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a seat is its position
          <div key={i} className="row">
            <strong>
              {s ? s.name : 'Empty seat'}
              {i === lobby.you && ' (you)'}
            </strong>
            <span>
              {s
                ? s.civ
                  ? CIVS[s.civ].name + (s.ruler ? `, led by ${RULERS[s.ruler].name}` : '')
                  : 'Surprise country'
                : 'A bot plays if nobody joins'}
            </span>
          </div>
        ))}
      </div>
      <button type="button" className="big quiet" onClick={() => setChoosing(true)}>
        Change country or ruler
      </button>
      {lobby.host ? (
        <button type="button" className="big" onClick={props.onStart}>
          Start match
        </button>
      ) : (
        <p className="note">{lobby.seats[0]!.name} starts the match.</p>
      )}
      {props.onNight && (
        <section className="night">
          <h3>Match night</h3>
          <NightChoice
            night={lobby.night}
            you={lobby.you}
            names={lobby.seats.map((s) => s.name)}
            onNight={props.onNight}
          />
        </section>
      )}
      {props.note}
    </main>
  );
}
