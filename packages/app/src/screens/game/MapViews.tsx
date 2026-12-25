/** Map views, and marks: a player's own notes and what allies want to show them. */
import { LONGEST_NOTE, MOST_PINS, PIN_KINDS, type PinKind, type View, type ViewPin } from '@strata/engine';
import { type CSSProperties, useEffect, useState } from 'react';
import { LENS_IDS, type Lens, type LensId, SHADES } from '../../map/lenses.ts';
import { PIN_LOOKS } from '../../map/pins.ts';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { recall, remember } from '../../ui/storage.ts';
import '../../map/views.css';
import type { Place, Send } from './shared.ts';

const VIEWS: Record<LensId, { name: string; about: string; icon: IconName }> = {
  resources: {
    name: 'Resources',
    about: 'Food, luxury and strategic resources. A tick means you already use it',
    icon: 'food',
  },
  sites: {
    name: 'City places',
    about: 'How good free land is for a new city. Stars mark the best',
    icon: 'city',
  },
  danger: { name: 'Danger', about: 'Where enemies you can see could strike next turn', icon: 'danger' },
  trade: {
    name: 'Trade',
    about: 'Your routes, and cities that could send one. Numbers show what the best route brings',
    icon: 'gold',
  },
  sea: {
    name: 'Rising sea',
    about: 'Low land, and how warm the world has to get before it floods',
    icon: 'storm',
  },
};

/** Real players allied with this one. Bots cannot read marks. */
const friendsOf = (view: View) =>
  view.players.filter(
    (p) =>
      p.kind === 'human' && p.seat !== view.seat && p.alive && p.pacts?.some((x) => x.kind === 'alliance'),
  );
export const pinTitle = (view: View, p: ViewPin): string =>
  `${PIN_LOOKS[p.kind].name}${p.by === view.seat ? '' : `, from ${view.players[p.by]!.name}`}`;

/** Which marks of allies this phone has already shown its player. Only the newest match is kept. */
interface Shown {
  match: string;
  keys: string[];
}
const keyOf = (p: ViewPin): string => JSON.stringify([p.by, p.at, p.kind, p.note]);
export function useNewPins(match: string, seat: number, pins: readonly ViewPin[], looking: boolean): number {
  const theirs = pins.filter((p) => p.by !== seat).map(keyOf);
  const [shown, setShown] = useState<Shown>(() => {
    const saved = recall<Partial<Shown> | null>('pins', null);
    return saved?.match === match && Array.isArray(saved.keys)
      ? { match, keys: saved.keys }
      : { match, keys: [] };
  });
  const fresh = theirs.filter((k) => shown.match !== match || !shown.keys.includes(k)).length;
  useEffect(() => {
    if (!looking || !fresh) return;
    const now = { match, keys: theirs };
    remember('pins', now);
    setShown(now);
  });
  return fresh;
}

export function MapButton({ on, fresh, onOpen }: { on: boolean; fresh: number; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="talk views"
      data-hint="map"
      data-on={on || undefined}
      aria-label={fresh ? `Map views and marks, ${fresh} new` : 'Map views and marks'}
      onClick={onOpen}
    >
      <Icon name="layers" size={22} />
      {fresh > 0 && <b>{fresh}</b>}
    </button>
  );
}

/** What the colours mean while a map view is on. */
export function Legend({ lens, onOff }: { lens: Lens & { id: LensId }; onOff: () => void }) {
  return (
    <section className="legend" aria-label={`Map view: ${VIEWS[lens.id].name}`}>
      <div>
        <strong>{VIEWS[lens.id].name}</strong>
        {lens.tiles.size ? (
          <ul>
            {lens.key.map(({ shade, name }) => (
              <li key={shade}>
                <i style={{ '--shade': SHADES[shade] } as CSSProperties} />
                {name}
              </li>
            ))}
          </ul>
        ) : (
          <p>{lens.empty}</p>
        )}
      </div>
      <button type="button" className="icon" aria-label="Turn off this map view" onClick={onOff}>
        ×
      </button>
    </section>
  );
}

export function MapViews({
  view,
  pins,
  lens,
  locked,
  onLens,
  onPlace,
  go,
  ...place
}: Place & {
  view: View;
  pins: readonly ViewPin[];
  lens: LensId | null;
  locked: boolean;
  onLens: (lens: LensId | null) => void;
  /** The next tap on the map says where the mark goes. */
  onPlace: () => void;
  go: (at: number) => void;
}) {
  const mine = pins.filter((p) => p.by === view.seat);
  const theirs = pins.filter((p) => p.by !== view.seat);
  const list = (title: string, some: readonly ViewPin[]) =>
    some.length > 0 && (
      <section>
        <h4>{title}</h4>
        {some.map((p) => (
          <button type="button" key={`${p.by}:${p.at}`} className="row withicon" onClick={() => go(p.at)}>
            <Icon name={PIN_LOOKS[p.kind].icon} />
            <span>
              <strong>{p.note || PIN_LOOKS[p.kind].name}</strong>
              <em>
                {pinTitle(view, p)}
                {sharedWith(view, p)}
              </em>
            </span>
          </button>
        ))}
      </section>
    );
  return (
    <Sheet
      {...place}
      title="Map"
      tall
      foot={
        <button type="button" className="big" disabled={locked || mine.length >= MOST_PINS} onClick={onPlace}>
          Put a mark on the map
        </button>
      }
    >
      <h4>Show on the map</h4>
      {LENS_IDS.filter((id) => id !== 'sea' || view.climate).map((id) => (
        <button
          type="button"
          key={id}
          className="row withicon"
          aria-pressed={lens === id}
          onClick={() => onLens(lens === id ? null : id)}
        >
          <Icon name={VIEWS[id].icon} />
          <span>
            <strong>{VIEWS[id].name}</strong>
            <em>{VIEWS[id].about}</em>
          </span>
        </button>
      ))}
      {list('From your allies', theirs)}
      {list('Your marks', mine)}
      {!mine.length && (
        <p className="note">
          Marks are notes on the map, such as where to build a city later. Only you see them, unless you show
          one to an ally.
        </p>
      )}
    </Sheet>
  );
}

function sharedWith(view: View, p: ViewPin): string {
  const names = friendsOf(view)
    .filter((o) => p.to?.includes(o.seat))
    .map((o) => o.name);
  return names.length ? ` · shown to ${new Intl.ListFormat('en-GB').format(names)}` : '';
}

/** Makes, changes or removes the player's own mark on one tile. */
export function PinSheet({
  view,
  at,
  locked,
  send,
  ...place
}: Place & { view: View; at: number; locked: boolean; send: Send }) {
  const old = view.pins.find((p) => p.at === at && p.by === view.seat);
  const friends = friendsOf(view);
  const [kind, setKind] = useState<PinKind>(old?.kind ?? 'note');
  const [note, setNote] = useState(old?.note ?? '');
  const [to, setTo] = useState<readonly number[]>(old?.to ?? []);
  const [busy, setBusy] = useState(false);
  const put = async (pin: { kind: PinKind; note: string; to: number[] } | null) => {
    setBusy(true);
    const done = await send({ type: 'pin', at, pin });
    setBusy(false);
    if (done) place.onClose();
  };
  // An alliance may have ended since the mark was made.
  const allies = friends.map((p) => p.seat).filter((s) => to.includes(s));
  return (
    <Sheet
      {...place}
      title={old ? 'Change mark' : 'New mark'}
      foot={
        <div className={old ? 'pair' : undefined}>
          {old && (
            <button
              type="button"
              className="big quiet"
              disabled={locked || busy}
              onClick={() => void put(null)}
            >
              Remove
            </button>
          )}
          <button
            type="button"
            className="big"
            disabled={locked || busy}
            onClick={() => void put({ kind, note, to: allies })}
          >
            Save mark
          </button>
        </div>
      }
    >
      <fieldset className="pinkinds" aria-label="Kind of mark">
        {PIN_KINDS.map((k) => (
          <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            <i style={{ '--shade': PIN_LOOKS[k].colour } as CSSProperties}>
              <Icon name={PIN_LOOKS[k].icon} />
            </i>
            {PIN_LOOKS[k].name}
          </button>
        ))}
      </fieldset>
      <label className="pinnote">
        Note, if you like
        <input
          value={note}
          maxLength={LONGEST_NOTE}
          enterKeyHint="done"
          placeholder="Harbour here once we have ships"
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </label>
      {friends.map((p) => (
        <button
          type="button"
          role="switch"
          key={p.seat}
          className="row switch"
          aria-checked={to.includes(p.seat)}
          onClick={() => setTo(to.includes(p.seat) ? to.filter((s) => s !== p.seat) : [...to, p.seat])}
        >
          <span>
            <strong>Show to {p.name}</strong>
          </span>
          <i />
        </button>
      ))}
      <p className="note">
        {allies.length
          ? 'They see it as soon as you save it, for as long as you are allied.'
          : 'Only you can see this mark.'}
      </p>
    </Sheet>
  );
}
