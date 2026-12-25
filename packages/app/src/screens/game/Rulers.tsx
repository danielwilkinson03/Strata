import {
  heirsOf,
  nextSuccession,
  quarterOf,
  type Reign,
  RULERS,
  type RulerId,
  reignEffects,
  type View,
} from '@strata/engine';
import { reignText } from '../../guide/effects.ts';
import { Portrait } from '../../portraits/Portrait.tsx';
import { plural } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { Place, Send } from './shared.ts';

/** A ruler to choose, with what they would bring in one quarter of the match. */
export function RulerRow(props: {
  ruler: RulerId;
  stage: number;
  pressed: boolean;
  disabled?: boolean;
  onPick: () => void;
}) {
  const { name, years, title, story } = RULERS[props.ruler];
  return (
    <button
      type="button"
      className="row ruler"
      aria-pressed={props.pressed}
      disabled={props.disabled}
      onClick={props.onPick}
    >
      <Portrait ruler={props.ruler} silent />
      <strong>{name}</strong>
      <span>{years}</span>
      <em>
        {title}: {reignText(props.ruler, props.stage)}.
      </em>
      <small>{story}</small>
    </button>
  );
}

/** Who leads the player's country, who can follow, and who came before. */
export function Rulers({
  view,
  locked,
  send,
  open,
}: {
  view: View;
  locked: boolean;
  send: Send;
  open: Place['open'];
}) {
  const { reigns, heir } = view.you.society;
  const now = reigns.at(-1);
  if (!now) return null;
  const next = view.ending ? null : nextSuccession(view.turn, view.turnLimit);
  const heirs = heirsOf(view.players[view.seat]!.civ, reigns);
  const left = next === null ? 0 : next - view.turn + 1;
  const { used, limit } = view.you.routes;
  // Nobody who can follow is good at the same thing, so a route that this ruler brought ends with them.
  const routeLost = (reignEffects(now).routes ?? 0) > 0 && used >= limit;
  const about = (r: Reign) => open({ at: 'entry', id: `ruler:${r.ruler}` });
  return (
    <>
      <h4>Your ruler</h4>
      <article className="row now">
        <Portrait ruler={now.ruler} mood="pleased" silent />
        <div>
          <strong>{RULERS[now.ruler].name}</strong>
          <span>{RULERS[now.ruler].title}</span>
          <em>{reignText(now.ruler, now.stage)}.</em>
        </div>
        <button
          type="button"
          className="icon"
          aria-label={`About ${RULERS[now.ruler].name}`}
          onClick={() => about(now)}
        >
          <Icon name="info" />
        </button>
      </article>
      {next === null ? (
        <p className="note">
          {view.ending ? 'The match is over.' : 'Your ruler leads the country until the end of the match.'}
        </p>
      ) : (
        <>
          <h4>Who comes next</h4>
          <p className="note">
            {`Every country gets a new ruler when turn ${next} ends, in ${plural(left, 'turn')}. `}
            {heir
              ? `${RULERS[heir].name} will follow. You can change this until then, and nobody else can see it.`
              : `If you do not choose, ${RULERS[heirs[0]!].name} will follow. Nobody else can see your choice.`}
            {routeLost && ` Your country can then keep one trade route fewer, so one of yours will end.`}
          </p>
          {heirs.map((id) => (
            <RulerRow
              key={id}
              ruler={id}
              stage={quarterOf(next + 1, view.turnLimit)}
              pressed={heir === id}
              disabled={locked}
              onPick={() => void send({ type: 'heir', ruler: id })}
            />
          ))}
        </>
      )}
      {reigns.length > 1 && (
        <p className="note">
          Before:{' '}
          {reigns
            .slice(0, -1)
            .map((r) => `${RULERS[r.ruler].name} (from turn ${r.from})`)
            .join(', ')}
        </p>
      )}
    </>
  );
}
