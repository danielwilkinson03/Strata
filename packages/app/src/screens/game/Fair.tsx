import {
  FAIR_IDS,
  FAIR_MEDALS,
  FAIR_PRIZES,
  FAIR_SCORE,
  FAIR_SHARES,
  FAIRS,
  type FairId,
  type FairMedal,
  HELP_STEP,
  MOST_HELP,
  partyTurns,
  type View,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { effectText } from '../../guide/effects.ts';
import { capital, landOf, listText, nameOf, plural } from '../../text.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import { Bar } from './Bar.tsx';
import type { Place, Send } from './shared.ts';

/** Early in a match, every tenth counts. */
const short = (n: number): number => (n < 20 ? Math.round(n * 10) / 10 : Math.round(n));

type Now = NonNullable<View['fairs']['now']>;

const prize = (fair: FairId, medal: FairMedal): string =>
  `${effectText(FAIR_PRIZES[FAIRS[fair].kind][medal])}. ${FAIR_SCORE[medal]} points for your score`;

/** World's Fairs and Olympic Games: the one going on, medals won, and when the next one is. */
export function FairSheet({
  view,
  locked,
  send,
  ...place
}: Place & { view: View; locked: boolean; send: Send }) {
  const { now, next, past } = view.fairs;
  // Bots go by their country, because their ruler may have changed since.
  const winner = (seat: number) => {
    const p = view.players[seat]!;
    return p.kind === 'bot' ? landOf(p.civ) : nameOf(view, seat);
  };
  const about = (id: EntryId) => place.open({ at: 'entry', id });
  return (
    <Sheet {...place} title={now ? FAIRS[now.fair].name : 'Fairs and Games'}>
      {now && <Open {...{ view, now, locked, send }} />}
      {!now && !view.ending && (
        <p className="lead">
          {next
            ? `${FAIRS[next.fair].name}: preparations begin on turn ${next.since}, ${plural(next.since - view.turn, 'turn')} from now. Every country can take part.`
            : 'There are no more events to come in this match.'}
        </p>
      )}
      <div className="actions">
        {now && (
          <button type="button" onClick={() => about(`fair:${now.fair}`)}>
            Its real history
          </button>
        )}
        <button type="button" onClick={() => about('guide:fairs')}>
          How it works
        </button>
      </div>
      {past.length > 0 && <h4>Past events</h4>}
      {[...past].reverse().map((h) => (
        <section key={h.fair} className="rival">
          <strong>{FAIRS[h.fair].name}</strong>
          <span>Turn {h.turn}</span>
          {FAIR_MEDALS.map((m) => {
            const won = h.places.filter((p) => p.medal === m);
            const strangers = won.filter((p) => p.seat === undefined).length;
            const names = [
              ...won.flatMap((p) => (p.seat === undefined ? [] : [winner(p.seat)])),
              ...(strangers
                ? [plural(strangers, 'country you have not met', 'countries you have not met')]
                : []),
            ];
            return (
              names.length > 0 && (
                <p key={m} className="note">
                  {capital(m)}: {listText(names)}
                </p>
              )
            );
          })}
          {!h.places.some((p) => p.medal) && <p className="note">Nobody gave enough for a medal.</p>}
        </section>
      ))}
    </Sheet>
  );
}

function Open({ view, now, locked, send }: { view: View; now: Now; locked: boolean; send: Send }) {
  const left = now.until - view.turn + 1;
  const { help: helping } = FAIRS[now.fair];
  const { silver, bronze } = now.marks;
  const works = [{ seat: view.seat, work: now.work }, ...now.others].sort((a, b) => b.work - a.work);
  const most = Math.max(silver, ...works.map((w) => w.work));
  /** Work a share brings each turn, as things are now. */
  const gain = (share: number) => (now.production * share * (100 + now.help)) / 10_000;
  const strangers = view.players.some((p) => p.alive && !p.met);
  return (
    <>
      <p className="lead">
        Give part of what your cities make, and win a medal.{' '}
        {left === 1 ? 'This is the last turn.' : `${plural(left, 'turn')} left, counting this one.`}
      </p>
      <h4>What you give each turn</h4>
      <div className="shares">
        {FAIR_SHARES.map((share) => (
          <button
            key={share}
            type="button"
            aria-pressed={now.share === share}
            disabled={locked}
            onClick={() => void send({ type: 'give', share })}
          >
            <strong>{share ? `${share}%` : 'Nothing'}</strong>
            <small>{share ? `+${short(gain(share))} work` : 'for now'}</small>
          </button>
        ))}
      </div>
      <p className="note">
        {now.share
          ? `By the end you would have about ${Math.round(now.work + gain(now.share) * left)} work. All your cities make ${now.share}% less until then, or until you change this.`
          : 'Your cities keep everything they make. You can start or change this on any turn.'}
      </p>
      <p className="note">
        {helping} adds {HELP_STEP}% to your work, up to {MOST_HELP}%. Now that is {now.help}%.
      </p>
      <h4>Work given so far</h4>
      <div className="meters">
        {works.map((w) => (
          <Bar
            key={w.seat}
            name={w.seat === view.seat ? 'You' : view.players[w.seat]!.name}
            share={w.work / most}
            note={`${short(w.work)}`}
          />
        ))}
      </div>
      {strangers && <p className="note">Countries you have not met may be giving work too.</p>}
      <h4>Medals</h4>
      {FAIR_MEDALS.map((m) => (
        <div key={m} className="row">
          <strong>
            {capital(m)}
            {m !== 'gold' && now.work >= now.marks[m] && ' ✓'}
          </strong>
          <span>
            {m === 'gold'
              ? 'The most work of all, and enough for silver'
              : `${m === 'silver' ? silver : bronze} work`}
          </span>
          <em>
            {prize(now.fair, m)}
            {m === 'gold' && ', and one more vote in the World Council'}
          </em>
        </div>
      ))}
      <p className="note">
        What you need for silver and bronze depends on the size of your own country. The effects last{' '}
        {plural(partyTurns(view.speed), 'turn')} after the end, and the points are for good.
      </p>
    </>
  );
}

/** One line for the menu. */
export function fairLine(view: View): string {
  const { now, next, past } = view.fairs;
  if (now) return `${FAIRS[now.fair].name}, until turn ${now.until} ends`;
  if (next && !view.ending) return `Next: ${FAIRS[next.fair].name}, from turn ${next.since}`;
  return `${past.length} of ${FAIR_IDS.length} held in this match`;
}
