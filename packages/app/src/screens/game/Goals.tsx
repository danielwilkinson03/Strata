import { AIM_SCORE, AIMS, type AimId, aimReward, countsUp, type View } from '@strata/engine';
import { effectText } from '../../guide/effects.ts';
import { deedText, plural } from '../../text.ts';
import { Progress } from '../../ui/Sheet.tsx';
import type { Send } from './shared.ts';

/** What a goal takes. Those counted from the moment they are chosen say so. */
const aimText = (id: AimId, from: number, to: number): string =>
  countsUp(id) ? `${deedText(AIMS[id].deed, to - from)} from now on` : deedText(AIMS[id].deed, to);

/** Personal goals: those on offer, the one being worked on, and those reached. */
export function Goals({ view, locked, send }: { view: View; locked: boolean; send: Send }) {
  const { offer, aim, stage, ends, next } = view.you.deeds;
  const { honours } = view.you.society;
  const left = ends - view.turn + 1;
  const time = `${plural(left, 'turn')} left, until turn ${ends} ends`;
  const start = aim && countsUp(aim.aim) ? aim.from : 0;
  return (
    <>
      {aim && !aim.open && (
        <section className="aim">
          <strong>{AIMS[aim.aim].name}</strong>
          <span>{aimText(aim.aim, aim.from, aim.to)}</span>
          <Progress
            share={(aim.have - start) / (aim.to - start)}
            note={`${aim.have - start} of ${aim.to - start}`}
          />
          <span>Reward for the rest of the match: {effectText(aimReward(aim.aim, stage))}</span>
          <span>{time}.</span>
        </section>
      )}
      {offer.length > 0 && (
        <>
          <p className="note">
            Take on one of these goals. You have {plural(left, 'turn')} for it, and what you earn lasts for
            the rest of the match. Your choice is settled when this turn ends.
          </p>
          {offer.map(({ aim: id, have, to }) => (
            <button
              key={id}
              type="button"
              className="row"
              aria-pressed={aim?.aim === id}
              disabled={locked}
              onClick={() => void send({ type: 'aim', aim: aim?.aim === id ? null : id })}
            >
              <strong>{AIMS[id].name}</strong>
              <span>
                {aimText(id, have, to)}
                {!countsUp(id) && ` · ${have} now`}
              </span>
              <em>
                {effectText(aimReward(id, stage))}, and {AIM_SCORE} points
              </em>
            </button>
          ))}
        </>
      )}
      {!aim && !offer.length && (
        <p className="note empty">
          {view.ending || next === null
            ? 'There are no more goals to come in this match.'
            : !view.cities.some((c) => c.own)
              ? 'Found a city, and your people will soon suggest goals to aim for.'
              : `New goals to choose from come on turn ${next}.`}
        </p>
      )}
      {honours.length > 0 && (
        <>
          <h4>Goals reached</h4>
          {honours.map((h) => (
            <div key={h.aim} className="aim" data-done>
              <strong>{AIMS[h.aim].name} ✓</strong>
              <span>
                {effectText(aimReward(h.aim, h.stage))}, and {AIM_SCORE} points · turn {h.turn}
              </span>
            </div>
          ))}
        </>
      )}
    </>
  );
}
