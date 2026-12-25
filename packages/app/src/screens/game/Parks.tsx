/** National parks, and cities whose people look to another country. */
import {
  beautyOf,
  DRIFT_STEPS,
  lureOf,
  ownerLook,
  parkAt,
  parkGains,
  parkOf,
  parkPlots,
  parkPrice,
  SCENERY,
  type SceneryKind,
  sceneryOf,
  type View,
  type ViewCity,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { gainsText } from '../../guide/effects.ts';
import { capital, landOf, listText, parkName, plural } from '../../text.ts';
import { spareGold } from './Camps.tsx';
import type { Send } from './shared.ts';
import type { OwnCity } from './Towns.tsx';
import { CardHead } from './UnitCard.tsx';

/** The player is choosing where a city's national park goes. */
export interface Parking {
  park: true;
  city: string;
  at: number | undefined;
}

const plotsOf = (view: View, c: ViewCity) => parkPlots(view, c, view.you.techs);
const planOf = (view: View, id: string) => view.you.plan.parks[id];

export const canParkAt = (view: View, p: Parking, at: number): boolean => {
  const c = view.cities.find((o) => o.id === p.city);
  return !!c && !!parkAt(view, c, at, view.you.techs);
};
/** The place to begin with: what the player chose before, or else the most beautiful. */
export const firstPark = (view: View, c: ViewCity): Parking => ({
  park: true,
  city: c.id,
  at: planOf(view, c.id)?.at ?? plotsOf(view, c)[0]?.at,
});
/** Whether this city could open a park and has not yet chosen one. */
export const parkOpen = (view: View, c: ViewCity): boolean =>
  !!c.own && !planOf(view, c.id) && plotsOf(view, c).length > 0;

const benefits = (view: View, tiles: readonly number[]): string =>
  gainsText(parkGains(view, tiles, view.you.techs));

/** "2 mountains, 3 forests and other wild land" */
function sights(view: View, tiles: readonly number[]): string {
  const count = new Map<SceneryKind, number>();
  for (const i of tiles) {
    const kind = sceneryOf(view.tiles[i]!) ?? 'sea';
    count.set(kind, (count.get(kind) ?? 0) + 1);
  }
  return listText(
    (Object.keys(SCENERY) as SceneryKind[]).flatMap((k) => {
      const n = count.get(k);
      if (!n) return [];
      if (k === 'wild') return [plural(n, 'tile of wild land', 'tiles of wild land')];
      return [
        k === 'sea' ? plural(n, 'tile of sea', 'tiles of sea') : plural(n, SCENERY[k].one, SCENERY[k].many),
      ];
    }),
  );
}

/** Shown under the map while the player looks for a place. */
export function ParkCard({
  view,
  parking,
  locked,
  send,
  explain,
  onClose,
}: {
  view: View;
  parking: Parking;
  locked: boolean;
  send: Send;
  explain: (id: EntryId) => void;
  onClose: () => void;
}) {
  const { at } = parking;
  const city = view.cities.find((c) => c.id === parking.city);
  if (!city?.own) return null;
  const plan = planOf(view, city.id);
  const tiles = at === undefined ? null : parkAt(view, city, at, view.you.techs);
  const price = tiles ? parkPrice(beautyOf(view, tiles), view.speed) : 0;
  const spare = spareGold(view) + (plan?.gold ?? 0);
  return (
    <section className="card" aria-live="polite">
      <CardHead title={`National park of ${city.name}`} about="guide:parks" {...{ explain, onClose }} />
      {tiles ? (
        <>
          <p>
            <strong>{benefits(view, tiles)}</strong>
          </p>
          <p className="status">{capital(sights(view, tiles))}.</p>
          <p className="status">
            This land stays wild for good. Nothing can ever be built on it, not even a road.
          </p>
          {price > spare && (
            <p className="status" data-tone="bad">
              It costs {price} gold, and you have {Math.max(0, Math.floor(spare))} to spare.
            </p>
          )}
        </>
      ) : (
        <p>There is no land for it now.</p>
      )}
      <p className="note">
        Tap a numbered tile to compare places. The number is how beautiful the park would be.
      </p>
      <div className="actions">
        <button
          type="button"
          className="gold"
          disabled={locked || !tiles || price > spare}
          onClick={() => {
            onClose();
            void send({ type: 'park', city: city.id, at: at! });
          }}
        >
          Open it for {price} gold
        </button>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </section>
  );
}

/** The park a city has, will have or could have, on its Overview. */
export function CityPark({
  view,
  city,
  locked,
  send,
  onPark,
}: {
  view: View;
  city: OwnCity;
  locked: boolean;
  send: Send;
  onPark: () => void;
}) {
  const tiles = parkOf(view, city);
  const plan = planOf(view, city.id);
  if (tiles.length)
    return (
      <>
        <h4>National park</h4>
        <div className="row">
          <strong>{parkName(view, tiles, city.name)}</strong>
          <em>{benefits(view, tiles) || 'Closed to visitors because of fallout'}</em>
        </div>
      </>
    );
  if (!plan && !parkOpen(view, city)) return null;
  return (
    <>
      <h4>National park</h4>
      <p className="note">
        {plan
          ? `Opens when the turn ends, for ${plan.gold} gold.`
          : 'There is land near this city that is worth protecting.'}
      </p>
      <div className="actions">
        <button type="button" disabled={locked} onClick={onPark}>
          {plan ? 'Choose another place' : 'Choose its place'}
        </button>
        {plan && (
          <button
            type="button"
            disabled={locked}
            onClick={() => send({ type: 'park', city: city.id, at: null })}
          >
            Do not open it
          </button>
        )}
      </div>
    </>
  );
}

/** What a tile of a park says about itself. */
export function ParkNote({ view, at }: { view: View; at: number }) {
  const city = view.cities.find((c) => c.id === view.tiles[at]?.c);
  const tiles = city ? parkOf(view, city) : [at];
  return (
    <p data-tone="good">
      Part of {parkName(view, tiles, city?.name)}. Nothing can be built here.
      {city?.own && ` It brings ${city.name} ${benefits(view, tiles) || 'nothing while there is fallout'}.`}
    </p>
  );
}

/** Tells an owner that a city looks abroad, what it means and what helps. */
export function DriftNote({ view, city }: { view: View; city: OwnCity }) {
  const { drift, happiness } = city.own;
  if (!drift) return null;
  const { to, pull, n, need } = drift;
  const civ = view.players[to]!.civ;
  const leaving = happiness.mood === 'unhappy' || happiness.mood === 'unrest';
  const drawn = pull > 100;
  if (!drawn || !leaving)
    return (
      <p className="status">
        {drawn
          ? `The culture of ${landOf(civ)} is stronger here than yours, which costs ${plural(lureOf({ hold: 100, pull, to }), 'point')} of happiness. ${city.name} stays with you as long as it is content.`
          : `${city.name} wanted to join ${landOf(civ)}, but is calming down.`}
      </p>
    );
  const turns = Math.max(1, Math.ceil((need - n) / DRIFT_STEPS[happiness.mood as keyof typeof DRIFT_STEPS]));
  return (
    <p className="status" data-tone="bad">
      Unhappy, and drawn to the culture of {landOf(civ)}. {city.name} joins {ownerLook(view, to).name} in
      about {plural(turns, 'turn')}, unless you make it content. Soldiers in the city and more culture help
      too.
    </p>
  );
}
