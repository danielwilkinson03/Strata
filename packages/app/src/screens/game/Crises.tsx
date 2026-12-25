/** A plague or peoples on the move: what is happening, what the player can do about it, and how it went. */
import {
  CRISES,
  type CrisisEra,
  type CrisisGrade,
  type CrisisKind,
  crisisGrade,
  distance,
  ERAS,
  type GameEvent,
  GRADES,
  RELIEF,
  type View,
  type ViewCity,
  type ViewUnit,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { effectText } from '../../guide/effects.ts';
import { crisisCount, lowerFirst, plural } from '../../text.ts';
import { useBack } from '../../ui/back.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { spareGold } from './Camps.tsx';
import type { Place, Send } from './shared.ts';

/** Shows a city or a unit on the map, and selects it. */
type Show = (what: { city: string } | { unit: string }, at: number) => void;
interface Props {
  view: View;
  locked: boolean;
  send: Send;
}

export const GRADE_NAMES: Record<CrisisGrade, string> = {
  well: 'handled well',
  fair: 'handled fairly well',
  poor: 'handled badly',
};
const aboutCrisis = (kind: CrisisKind, era: CrisisEra): EntryId => `crisis:${kind}-${era}`;
const lastTurns = (view: View, ends: number): string =>
  ends > view.turn ? `It lasts until turn ${ends} ends.` : 'This is its last turn.';

/** The crisis everyone lives through now, or null before it begins and after it ends. */
export const crisisOn = ({ crises, turn }: View): CrisisKind | null =>
  crises?.now && crises.now.starts <= turn ? crises.now.kind : null;

/** One line for the list of screens. */
export function crisisLine(view: View): string {
  const { now, past } = view.crises!;
  if (!now)
    return past.length ? 'None at the moment. See how the last one went' : 'Plagues, and peoples on the move';
  const { name } = CRISES[now.kind][now.era];
  return crisisOn(view) ? `${name}. ${lastTurns(view, now.ends)}` : `${name}, from turn ${now.starts}`;
}

const offers = (view: View) => view.you.plan.welcome;
/** Peoples the player could give a home and has not decided about. */
export const homeless = (view: View): ViewUnit[] =>
  view.units.filter(
    (u) => u.folk?.host && offers(view)[u.id] === undefined && spareGold(view) >= u.folk.price,
  );

/** What the player should be told first on returning: the end of a crisis, its beginning, or its coming. */
export function crisisNews(
  view: View,
  since: number,
): Extract<GameEvent, { type: 'crisis-omen' | 'crisis' | 'crisis-over' }> | null {
  for (const e of [...view.you.events].reverse()) {
    if (e.turn < since) continue;
    if (e.type === 'crisis-omen' || e.type === 'crisis' || e.type === 'crisis-over') return e;
  }
  return null;
}

/** A pause when a crisis is on its way, and when it is over. */
export function CrisisMoment({
  view,
  onClose,
  onMore,
}: {
  view: View;
  onClose: () => void;
  onMore: () => void;
}) {
  useBack(onClose);
  const { now, past } = view.crises!;
  const last = past.at(-1);
  const at = now ?? last;
  if (!at) return null;
  const { kind, era } = at;
  const { name, omen, story } = CRISES[kind][era];
  const grade = now ? null : last!.grade;
  const over = [...view.you.events].reverse().find((e) => e.type === 'crisis-over');
  const gain = grade && effectText(RELIEF[kind][grade]);
  const boon = view.you.society.boons.find((b) => 'crisis' in b && b.crisis === kind);
  return (
    <div
      className="moment"
      role="dialog"
      aria-modal="true"
      aria-label={name}
      data-kind={now ? 'dark' : grade === 'well' ? 'golden' : undefined}
    >
      <p>{now ? omen : 'It is over'}</p>
      <h2>{name}</h2>
      {now ? (
        <>
          <p className="story">{story}</p>
          <p className="story">
            {kind === 'plague'
              ? `A plague will reach every country on turn ${now.starts}. Healers will come to help you.`
              : `Peoples on the move will reach every country on turn ${now.starts}. Keep some gold to give them a home.`}
          </p>
        </>
      ) : (
        <>
          {over?.type === 'crisis-over' && <p className="story">{crisisCount(over)}</p>}
          <p className="story">
            {gain
              ? `Your people learned from it: ${lowerFirst(gain)}${boon ? `, until turn ${boon.until} ends` : ''}.`
              : grade === 'poor'
                ? 'Your people hoped for more. Nothing is held against you, and the next crisis is a new chance.'
                : 'It passed your country by.'}
          </p>
        </>
      )}
      <button type="button" className="big" onClick={onClose}>
        Continue
      </button>
      {now && (
        <button type="button" className="more" onClick={onMore}>
          What can I do?
        </button>
      )}
    </div>
  );
}

/** What a plague does to a city, and its gates. Shows nothing while all is well. */
export function CityHealth({ view, city, locked, send }: Props & { city: ViewCity }) {
  const plague = crisisOn(view) === 'plague';
  const { own } = city;
  if (!plague) return null;
  const ill = own?.ill;
  const lines = [
    ill
      ? ill.helped
        ? `Ill, and in good hands. Healthy again in ${plural(Math.ceil(ill.left / 2), 'turn')}.`
        : `Ill for ${plural(ill.left, 'more turn')}. Without Healers beside it, people will die.`
      : city.sick && 'This city is ill. Your Healers can help it, if you are not at war.',
    city.closed && 'Its gates are closed, so the plague cannot get in or out.',
  ].filter((t) => t);
  return (
    <>
      {lines.map((t) => (
        <p key={t as string} className="status" data-tone={ill && !ill.helped ? 'bad' : undefined}>
          {t}
        </p>
      ))}
      {own && (
        <div className="actions">
          <button
            type="button"
            data-hint="gates"
            aria-pressed={!!own.shut}
            disabled={locked}
            onClick={() => void send({ type: 'gates', city: city.id, shut: !own.shut })}
          >
            {own.shut
              ? city.closed
                ? 'Open the gates'
                : 'Keep the gates open'
              : city.closed
                ? 'Keep the gates closed'
                : 'Close the gates'}
          </button>
        </div>
      )}
      {own && !!own.shut !== !!city.closed && (
        <p className="note">The gates {own.shut ? 'close' : 'open'} when this turn ends.</p>
      )}
    </>
  );
}

/** A people on the move, and what the player can do for them. */
export function FolkCare({ view, unit, locked, send }: Props & { unit: ViewUnit }) {
  const folk = unit.folk!;
  const offer = offers(view)[unit.id];
  const host = view.cities.find((c) => c.id === folk.host);
  const short = spareGold(view) < folk.price;
  return (
    <>
      <p className="status" data-tone={folk.waiting ? 'bad' : undefined}>
        {folk.waiting
          ? `They can go no farther. In ${plural(folk.patience, 'turn')} without help they take up arms.`
          : 'They are looking for a place to live.'}
      </p>
      {host ? (
        <div className="actions">
          <button
            type="button"
            className={offer === undefined ? 'gold' : ''}
            disabled={locked || (offer === undefined && short)}
            onClick={() => void send({ type: 'welcome', unit: unit.id, on: offer === undefined })}
          >
            {offer === undefined
              ? `Offer a home in ${host.name} for ${folk.price} gold`
              : `Take back the offer of ${offer} gold`}
          </button>
        </div>
      ) : (
        <p className="note">They are too far from your cities to be given a home there.</p>
      )}
      <p className="note">
        {offer !== undefined
          ? 'They come when this turn ends. If a city closer to them offers a home too, they go there and you keep your gold.'
          : `${host ? 'Or let a soldier' : 'A soldier can still help: let one'} stand beside them for ${plural(folk.guide, 'turn')} to see them safely on.`}
      </p>
    </>
  );
}

function Plague(props: Props & { show: Show }) {
  const { view, show } = props;
  const mine = view.cities.filter((c) => c.own);
  const ill = mine.filter((c) => c.sick);
  const abroad = view.cities.filter((c) => c.sick && !c.own);
  const healers = view.units.filter((u) => u.type === 'healers' && u.owner === view.seat);
  return (
    <>
      <p className="lead">
        Send Healers into a city that is ill, or beside it: it gets well twice as fast and nobody dies. Closed
        gates keep the plague in or out, but cost the city its trade and a tenth of its work.
      </p>
      <h4>Your cities that are ill: {ill.length}</h4>
      {ill.length === 0 && <p className="note">All your cities are healthy.</p>}
      {ill.map((c) => (
        <section key={c.id} className="rival">
          <header>
            <strong>{c.name}</strong>
            <button type="button" onClick={() => show({ city: c.id }, c.at)}>
              Show
            </button>
          </header>
          <CityHealth {...props} city={c} />
        </section>
      ))}
      {healers.length > 0 && <h4>Your Healers</h4>}
      {healers.map((u) => {
        const near = mine
          .map((c) => ({ c, d: distance(view.grid, c.at, u.at) }))
          .sort((a, b) => a.d - b.d)[0];
        return (
          <button key={u.id} type="button" className="row" onClick={() => show({ unit: u.id }, u.at)}>
            <strong>Healers</strong>
            <span>
              {near
                ? near.d
                  ? `${plural(near.d, 'tile')} from ${near.c.name}`
                  : `In ${near.c.name}`
                : 'Abroad'}
            </span>
          </button>
        );
      })}
      {abroad.length > 0 && (
        <>
          <h4>Ill abroad</h4>
          <p className="note">Healing a city of another country counts for you too, and earns its trust.</p>
          {abroad.map((c) => (
            <button key={c.id} type="button" className="row" onClick={() => show({ city: c.id }, c.at)}>
              <strong>{c.name}</strong>
              <span>{view.players[c.owner]?.name}</span>
            </button>
          ))}
        </>
      )}
    </>
  );
}

function Peoples(props: Props & { show: Show }) {
  const { view, show } = props;
  const folk = view.units.filter((u) => u.folk);
  return (
    <>
      <p className="lead">
        Give them a home in a city near them, which grows by it, or let a soldier stand beside them until they
        are safely on their way. Whoever nobody helps lives off the land, and in the end takes up arms.
      </p>
      <h4>Peoples you can see: {folk.length}</h4>
      {folk.length === 0 && (
        <p className="note">Nobody is in sight. They may still be on their way, or be with someone else.</p>
      )}
      {folk.map((u) => {
        const near = view.cities
          .map((c) => ({ c, d: distance(view.grid, c.at, u.at) }))
          .sort((a, b) => a.d - b.d)[0];
        return (
          <section key={u.id} className="rival">
            <header>
              <strong>{near ? `${plural(near.d, 'tile')} from ${near.c.name}` : 'In the wild'}</strong>
              <button type="button" onClick={() => show({ unit: u.id }, u.at)}>
                Show
              </button>
            </header>
            <FolkCare {...props} unit={u} />
          </section>
        );
      })}
    </>
  );
}

const share = (n: number): string => (n > 0.5 ? 'two thirds' : 'one third');

/** Everything about the crisis of this era, and how the earlier ones went. */
export function CrisisSheet({ view, locked, send, show, ...place }: Place & Props & { show: Show }) {
  const { now, past } = view.crises!;
  const on = crisisOn(view);
  const about = (id: EntryId) => place.open({ at: 'entry', id });
  const def = now && CRISES[now.kind][now.era];
  const soFar = now && crisisGrade(now);
  return (
    <Sheet {...place} title={def?.name ?? 'Crises'} tall={!!on}>
      {now && !on && (
        <>
          <p className="lead">{def!.omen}</p>
          <p className="lead">
            {now.kind === 'plague'
              ? `A plague begins on turn ${now.starts}. An Aqueduct, Baths and later healthy buildings make a city less likely to catch it. Healers come to you by themselves.`
              : `Peoples on the move arrive on turn ${now.starts}. A home for one of them costs gold, so save some. Soldiers near your cities can help too.`}
          </p>
        </>
      )}
      {on && (
        <>
          <p className="note">
            {lastTurns(view, now!.ends)} So far: {lowerFirst(crisisCount(now!))}
          </p>
          {on === 'plague' ? (
            <Plague {...{ view, locked, send, show }} />
          ) : (
            <Peoples {...{ view, locked, send, show }} />
          )}
        </>
      )}
      {!now && (
        <p className="lead">
          {view.ending
            ? 'The match is over.'
            : 'Some eras end in a crisis that reaches every country: a plague, or peoples on the move. You are warned ahead, and whoever handles it well is rewarded.'}
        </p>
      )}
      {now && (
        <>
          <h4>What it can bring</h4>
          {(['well', 'fair'] as const).map((g) => (
            <div key={g} className="row">
              <strong>At least {share(GRADES[g])} go well</strong>
              <em>{effectText(RELIEF[now.kind][g])}</em>
              {on && soFar === g && <span>Where you stand now</span>}
            </div>
          ))}
          <p className="note">
            {now.kind === 'plague'
              ? 'A city goes well if nobody died there.'
              : 'A people goes well if it finds a home or an escort.'}{' '}
            Help given abroad counts as well. Doing badly has no punishment of its own.
          </p>
        </>
      )}
      <div className="links">
        {now && (
          <button type="button" onClick={() => about(aboutCrisis(now.kind, now.era))}>
            <Icon name="book" size={16} />
            What really happened
          </button>
        )}
        <button type="button" onClick={() => about('guide:crises')}>
          <Icon name="info" size={16} />
          How it works
        </button>
      </div>
      {past.length > 0 && <h4>Earlier in this match</h4>}
      {[...past].reverse().map((p) => (
        <button key={p.era} type="button" className="row" onClick={() => about(aboutCrisis(p.kind, p.era))}>
          <strong>{CRISES[p.kind][p.era].name}</strong>
          <span>
            {ERAS[p.era]!.name}, {p.grade ? GRADE_NAMES[p.grade] : 'passed you by'}
          </span>
        </button>
      ))}
    </Sheet>
  );
}
