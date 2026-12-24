import {
  ageDef,
  DARK_FAME,
  ERAS,
  FOCUSES,
  GLORIES,
  GLORY_IDS,
  type GloryId,
  type VictoryId,
  type View,
} from '@strata/engine';
import { effectText } from '../../guide/effects.ts';
import { gloryRule, gloryText, plural } from '../../text.ts';
import { useBack } from '../../ui/back.ts';
import { Progress } from '../../ui/Sheet.tsx';
import type { Send } from './shared.ts';

/** Some great deeds belong to a way of winning, and that can be switched off for a match. */
const NEEDS: Partial<Record<GloryId, VictoryId>> = {
  project: 'science',
  favourite: 'culture',
  leader: 'diplomacy',
};
const possible = (view: View, id: GloryId): boolean => !NEEDS[id] || view.wins.includes(NEEDS[id]);

/** The age the country is in, its strengths, and the fame that decides the next one. */
export function Ages({ view, locked, send }: { view: View; locked: boolean; send: Send }) {
  const { ages, society } = view.you;
  const { kind, focus, era } = society.age;
  const def = ageDef(kind);
  const always = effectText(def.effects);
  const next = kind === 'dark' ? ageDef('renewal').name : ageDef('golden').name;
  const left = (ages.ends ?? 0) - view.turn + 1;
  return (
    <>
      <section className="aim age" data-kind={kind}>
        <strong>{def.name}</strong>
        <span>{def.blurb}</span>
        {always && <span>{always}</span>}
        {focus.map((id) => (
          <span key={id}>
            <b>{FOCUSES[id].name}.</b> {effectText(FOCUSES[id].effects(era))}
          </span>
        ))}
      </section>

      {ages.options.length > 0 && !view.ending && (
        <>
          <p className="note">
            Choose {ages.open > 1 ? `${ages.open} strengths` : 'a strength'} for this age. It is settled when
            this turn ends, and lasts as long as the age does.
          </p>
          {ages.options.map((id) => {
            const on = ages.picks.includes(id);
            const full = !on && ages.open > 1 && ages.picks.length >= ages.open;
            return (
              <button
                key={id}
                type="button"
                className="row"
                aria-pressed={on}
                disabled={locked || full}
                onClick={() => void send({ type: 'focus', focus: id, on: !on })}
              >
                <strong>{FOCUSES[id].name}</strong>
                <em>{effectText(FOCUSES[id].effects(era))}</em>
                <span>{FOCUSES[id].story}</span>
              </button>
            );
          })}
        </>
      )}

      <h4>The next age</h4>
      {!ages.high ? (
        <p className="note">Fame is new in this match. It starts to count when this turn ends.</p>
      ) : ages.ends === null ? (
        <p className="note">
          This is the last era, so no other age follows. Your great deeds are still remembered.
        </p>
      ) : (
        !view.ending && (
          <>
            <Progress share={ages.fame / Math.max(1, ages.high)} note={`${ages.fame} of ${ages.high} fame`} />
            <p className="note">
              {ages.fame >= ages.high
                ? `You have enough fame: ${next.toLowerCase()} begins on turn ${ages.ends + 1}.`
                : ages.fame >= ages.low
                  ? `${plural(ages.high - ages.fame, 'more point')} of fame bring${ages.high - ages.fame === 1 ? 's' : ''} ${next === 'Golden age' ? 'a golden age' : 'an age of renewal'}. You are safe from a dark age.`
                  : `With less than ${ages.low} fame, a dark age follows. ${ages.high} bring ${next === 'Golden age' ? 'a golden age' : 'an age of renewal'}.`}{' '}
              {plural(left, 'turn')} left in this era.
              {kind === 'dark' && ` In a dark age every great deed brings ${DARK_FAME} more.`}
            </p>
          </>
        )
      )}
      {ages.glories.length > 0 && (
        <>
          <h4>Great deeds of this era</h4>
          <dl className="parts">
            {[...ages.glories].reverse().map((g) => (
              <div key={`${g.id}:${g.of}`}>
                <dt>{gloryText(g, view)}</dt>
                <dd>+{g.fame}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <h4>What brings fame</h4>
      <dl className="parts">
        {GLORY_IDS.filter((id) => possible(view, id)).map((id) => (
          <div key={id}>
            <dt>{gloryRule(id, view.speed)}</dt>
            <dd>
              {GLORIES[id].fame + (ages.done.includes(id) ? 0 : (GLORIES[id].first ?? 0))}
              {ages.done.includes(id) && !GLORIES[id].steps && ' ✓'}
            </dd>
          </div>
        ))}
      </dl>
      <p className="note">Each of these counts once. The next wonder or city counts again.</p>
      {ages.past.length > 0 && (
        <>
          <h4>Your ages so far</h4>
          <dl className="parts">
            {ages.past.map((past, i) => {
              const at = era - ages.past.length + 1 + i;
              return (
                <div key={at}>
                  <dt>{ERAS[at]!.name}</dt>
                  <dd>{ageDef(past).name}</dd>
                </div>
              );
            })}
          </dl>
        </>
      )}
    </>
  );
}

/** A pause to mark the start of a golden or a dark age. */
export function AgeMoment({
  view,
  onClose,
  onChoose,
}: {
  view: View;
  onClose: () => void;
  onChoose: () => void;
}) {
  useBack(onClose);
  const def = ageDef(view.you.society.age.kind);
  const choose = view.you.ages.options.length > 0 && !view.you.confirmed;
  return (
    <div
      className="moment"
      role="dialog"
      aria-modal="true"
      aria-label={def.name}
      data-kind={view.you.society.age.kind}
    >
      <p>
        For your country, the {ERAS[view.you.society.age.era]!.name} is{' '}
        {view.you.society.age.kind === 'renewal' ? 'an' : 'a'}
      </p>
      <h2>{def.name}</h2>
      <p className="story">{def.blurb}</p>
      <p className="story">{effectText(def.effects)}</p>
      <button type="button" className="big" onClick={choose ? onChoose : onClose}>
        {choose ? 'Choose' : 'Continue'}
      </button>
      {choose && (
        <button type="button" className="more" onClick={onClose}>
          Later
        </button>
      )}
    </div>
  );
}
