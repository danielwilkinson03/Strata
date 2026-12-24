import { ownerLook, type PlaceKind, placeTitle, type View, type ViewPlace } from '@strata/engine';
import { middleOf } from '../../map/places.ts';
import { PLACE_KINDS, plural } from '../../text.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import type { Place, Send } from './shared.ts';

export const nameOf = (p: ViewPlace): string =>
  p.name ? placeTitle({ kind: p.kind, name: p.name }) : PLACE_KINDS[p.kind];

/** Who found a place first, as far as this player can know. */
export function creditOf(view: View, p: ViewPlace): string {
  const since = p.found ? ` on turn ${p.found}` : '';
  if (p.by === view.seat) return `Your people found it first${since}`;
  if (p.by !== undefined) return `First found by ${ownerLook(view, p.by).name}${since}`;
  if (p.found === 0) return 'Found before anyone kept count';
  return p.real ? 'First found by a country you have not met' : 'Named by a country you have not met';
}

const ORDER: readonly [PlaceKind, string][] = [
  ['wonder', 'Natural wonders'],
  ['river', 'Rivers'],
  ['range', 'Mountain ranges'],
  ['desert', 'Deserts'],
];

/** Every place with a name that this player has come across. */
export function Places({ view, ...place }: Place & { view: View }) {
  const mine = view.places.filter((p) => p.by === view.seat).length;
  return (
    <Sheet {...place} title="Discoveries" tall>
      <p className="lead">
        {view.places.length
          ? `You know ${plural(view.places.length, 'place')} with a name, and were the first to find ${mine}.`
          : 'Nothing with a name yet. Send a Scout out to find rivers, mountains, deserts and natural wonders.'}
      </p>
      {ORDER.map(([kind, title]) => {
        const list = view.places
          .filter((p) => p.kind === kind)
          .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
        return list.length ? (
          <section key={kind}>
            <h4>{title}</h4>
            {list.map((p) => (
              <button
                type="button"
                key={p.id}
                className="row"
                onClick={() => place.open({ at: 'place', id: p.id })}
              >
                <strong>{p.name ? nameOf(p) : 'Name not known'}</strong>
                <span>
                  {creditOf(view, p)}
                  {p.options && p.options.length > 1 && ' · you can name it'}
                </span>
              </button>
            ))}
          </section>
        ) : null;
      })}
    </Sheet>
  );
}

/** One place: who found it, and for its finder a choice of names. */
export function PlaceSheet({
  view,
  id,
  locked,
  send,
  go,
  ...place
}: Place & { view: View; id: string; locked: boolean; send: Send; go: (at: number) => void }) {
  const p = view.places.find((x) => x.id === id);
  if (!p) return null;
  const planned = view.you.plan.names[p.id];
  const now = planned ?? p.name;
  return (
    <Sheet
      {...place}
      title={nameOf(p)}
      foot={
        <button type="button" className="big quiet" onClick={() => go(middleOf(view, p))}>
          Show on the map
        </button>
      }
    >
      <p className="lead">
        {p.name ? `${PLACE_KINDS[p.kind]}. ` : ''}
        {creditOf(view, p)}.
      </p>
      {p.options && p.options.length > 1 && (
        <>
          <p className="note">
            Choose its name. The others see it when the turn ends, and after that it stays for good.
          </p>
          {p.options.map((name) => (
            <button
              type="button"
              key={name}
              className="row"
              aria-pressed={name === now}
              disabled={locked}
              onClick={() => void send({ type: 'name', place: p.id, name: name === planned ? null : name })}
            >
              <strong>{placeTitle({ kind: p.kind, name })}</strong>
            </button>
          ))}
        </>
      )}
    </Sheet>
  );
}
