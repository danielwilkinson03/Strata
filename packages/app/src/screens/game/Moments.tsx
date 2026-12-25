import {
  type Answered,
  answerDef,
  answerPrice,
  answersOf,
  type Boon,
  boonEffects,
  CIVS,
  DILEMMAS,
  type Dilemma,
  type DilemmaId,
  defaultAnswer,
  echoTurns,
  freeGold,
  gainOf,
  twiceFor,
  type View,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { effectText, gainText } from '../../guide/effects.ts';
import { inPlace, lowerFirst, plural, twiceText } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { GRADE_NAMES } from './Crises.tsx';
import type { Place, Send } from './shared.ts';

const aboutMoment = (id: DilemmaId): EntryId => `moment:${id}`;

/** What doubles the later part of an answer, and how far the country is with it. */
function Twice({ view, id, answer, have }: { view: View; id: DilemmaId; answer: string; have?: number }) {
  const twice = twiceFor(answerDef(id, answer), view.speed);
  if (!twice) return null;
  const now = have ?? 0;
  return (
    <span>
      Twice as much if you do this by then: {twiceText(id, answer, view)}
      {now >= twice.n ? ' (done ✓)' : ` (${now} of ${twice.n})`}.
    </span>
  );
}

function AnswerRow(props: {
  view: View;
  open: Dilemma;
  answer: string;
  locked: boolean;
  gold: number;
  send: Send;
}) {
  const { view, open, answer, gold, send } = props;
  const { name, text, now, later } = answerDef(open.id, answer);
  const { speed } = view;
  const price = answerPrice(open.id, answer, open.era, speed);
  const chosen = open.answer === answer;
  const atOnce = gainText(gainOf(now, open.era, speed));
  const short = price > gold;
  return (
    <button
      type="button"
      className="row answer"
      aria-pressed={chosen}
      disabled={props.locked || short}
      onClick={() => void send({ type: 'answer', dilemma: open.id, answer: chosen ? null : answer })}
    >
      <strong>{name}</strong>
      <span>{inPlace(text, open, view)}</span>
      {price > 0 && (
        <em data-short={short || undefined}>
          Costs {price} gold{short && `, and you can spend ${Math.max(0, Math.floor(gold))}`}
        </em>
      )}
      {atOnce && <em>Now: {atOnce}</em>}
      {later && (
        <>
          <em>
            {plural(echoTurns(later.after, speed), 'turn')} later:{' '}
            {gainText(gainOf(later.gives, open.era, speed))}
          </em>
          <Twice {...{ view, answer }} id={open.id} have={view.you.fate.have[answer] ?? 0} />
        </>
      )}
    </button>
  );
}

/** The moment from history that waits for a decision, with everything each answer brings. */
export function MomentSheet({
  view,
  locked,
  send,
  ...place
}: Place & { view: View; locked: boolean; send: Send }) {
  const { open } = view.you.fate;
  if (!open) return null;
  const def = DILEMMAS[open.id];
  const left = open.until - view.turn + 1;
  const units = view.units.filter((u) => u.owner === view.seat);
  const gold = freeGold(view.you, units, view.speed) + open.paid;
  const free = answerDef(open.id, defaultAnswer(open.id)).name;
  return (
    <Sheet
      {...place}
      title={def.name}
      tall
      foot={
        <button type="button" className={open.answer ? 'big' : 'big quiet'} onClick={place.onClose}>
          {open.answer ? 'Done' : locked ? 'Close' : 'Decide later'}
        </button>
      }
    >
      <p className="note">{inPlace(def.why, open, view)}</p>
      <p className="lead">{inPlace(def.scene, open, view)}</p>
      {answersOf(open.id).map((answer) => (
        <AnswerRow key={answer} {...{ view, open, answer, locked, gold, send }} />
      ))}
      <p className="note">
        {open.answer
          ? 'Your decision is final once this turn ends. Until then you can change it.'
          : `You have ${plural(left, 'turn')} to decide, counting this one. If you do not, this happens: ${lowerFirst(free)}.`}{' '}
        Nobody else can see it before the match is over.
      </p>
      <h4>What really happened</h4>
      <p className="lead">{def.story}</p>
      <div className="links">
        <button type="button" onClick={() => place.open({ at: 'entry', id: aboutMoment(open.id) })}>
          <Icon name="book" size={16} />
          Sources
        </button>
      </div>
    </Sheet>
  );
}

const boonName = (b: Boon): string =>
  'crisis' in b
    ? `A crisis ${GRADE_NAMES[b.grade]}`
    : `${DILEMMAS[b.id].name}: ${answerDef(b.id, b.answer).name}`;

/** Everything history asked of the player, with what still counts and what is to come. */
export function Moments({ view, ...place }: Place & { view: View }) {
  const { fate, society } = view.you;
  const { open, coming } = fate;
  /** Nothing more happens to a country that has fallen, or after the match. */
  const going = !view.ending && view.players[view.seat]!.alive;
  const running = society.boons.filter((b) => b.until >= view.turn);
  const past = [...fate.past].reverse();
  const pastRow = (seat: number) => (p: Answered) => (
    <button
      type="button"
      key={`${seat}${p.id}`}
      className="row"
      onClick={() => place.open({ at: 'entry', id: aboutMoment(p.id) })}
    >
      <strong>{DILEMMAS[p.id].name}</strong>
      <span>
        {answerDef(p.id, p.answer).name} · turn {p.turn}
      </span>
    </button>
  );
  return (
    <Sheet {...place} title="Events from history" tall>
      {!past.length && !(going && (open || coming.length || running.length)) && (
        <p className="note empty">
          {!going
            ? 'History asked nothing of your country in this match.'
            : 'Now and then, something from real history happens in your country, and you decide what to do about it. The first one is still to come.'}
        </p>
      )}
      {open && going && (
        <>
          <h4>Waiting for you</h4>
          <button type="button" className="row" onClick={() => place.open({ at: 'moment' })}>
            <strong>{DILEMMAS[open.id].name}</strong>
            <span>
              {open.answer
                ? `You chose: ${lowerFirst(answerDef(open.id, open.answer).name)}. This becomes final when the turn ends.`
                : `${plural(open.until - view.turn + 1, 'turn')} left to decide`}
            </span>
          </button>
        </>
      )}
      {coming.length > 0 && going && (
        <>
          <h4>Still to come</h4>
          {[...coming]
            .sort((a, b) => a.due - b.due)
            .map((e) => (
              <div key={e.id} className="row">
                <strong>
                  {DILEMMAS[e.id].name}: {answerDef(e.id, e.answer).name}
                </strong>
                <em>
                  When turn {e.due} ends:{' '}
                  {gainText(gainOf(answerDef(e.id, e.answer).later?.gives, e.era, view.speed))}
                </em>
                <Twice {...{ view }} id={e.id} answer={e.answer} have={e.have ?? 0} />
              </div>
            ))}
        </>
      )}
      {running.length > 0 && going && (
        <>
          <h4>Counts now</h4>
          {running.map((b) => (
            <div key={'crisis' in b ? `${b.crisis}${b.until}` : `${b.id}${b.later}`} className="row">
              <strong>{boonName(b)}</strong>
              <em>{effectText(boonEffects(b))}</em>
              <span>Until turn {b.until} ends</span>
            </div>
          ))}
        </>
      )}
      {past.length > 0 && (
        <>
          <h4>What you decided</h4>
          {past.map(pastRow(view.seat))}
        </>
      )}
      {view.pasts?.map((list, seat) => {
        const p = view.players[seat]!;
        return seat === view.seat || !list.length ? null : (
          <section key={p.seat}>
            <h4>
              What {p.name} of {CIVS[p.civ].name} decided
            </h4>
            {list.map(pastRow(seat))}
          </section>
        );
      })}
    </Sheet>
  );
}
