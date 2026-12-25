/** Choosing where a district goes, and what one on the map does. */
import {
  canPlot,
  DISTRICT_IDS,
  type DistrictId,
  districtDef,
  districtGains,
  helpersOf,
  hostOf,
  type Item,
  itemCost,
  paceOf,
  parseItem,
  placeParts,
  plotOf,
  tileYields,
  type View,
  type ViewCity,
  type ViewTile,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { bonus, gainsText, partText } from '../../guide/effects.ts';
import { plural, workName } from '../../text.ts';
import { type Send, turnsLeft } from './shared.ts';
import { CardHead } from './UnitCard.tsx';

export interface Plotting {
  city: string;
  district: DistrictId;
  at: number | undefined;
  /** Work begins as soon as the place is chosen. Otherwise only the place is noted. */
  start: boolean;
}

const placeOf = (view: View, c: ViewCity, id: DistrictId): number | undefined =>
  plotOf(view, { ...hostOf(c), plots: c.own?.plots ?? {} }, id, view.you.techs);
/** The place to begin with: what the player chose before, or else the best. */
export const firstPlot = placeOf;

export const canPlotAt = (view: View, p: Plotting, at: number): boolean => {
  const c = view.cities.find((o) => o.id === p.city);
  return !!c && canPlot(view, hostOf(c), p.district, at, view.you.techs);
};

/** What a district would bring this city where it would go now. */
export function districtHere(view: View, c: ViewCity, item: Item): string | undefined {
  const { district } = parseItem(item);
  const at = district && placeOf(view, c, district);
  if (!district || at === undefined) return;
  const { upkeep } = districtDef(district);
  const gains = gainsText(districtGains(view, hostOf(c), district, at, view.you.techs));
  return `${gains} in the best place${upkeep ? `, costs ${upkeep} gold a turn` : ''}`;
}

/** Shown under the map while the player looks for a place. */
export function PlotCard({
  view,
  plotting,
  locked,
  send,
  explain,
  onClose,
}: {
  view: View;
  plotting: Plotting;
  locked: boolean;
  send: Send;
  explain: (id: EntryId) => void;
  onClose: () => void;
}) {
  const { district, at, start } = plotting;
  const city = view.cities.find((c) => c.id === plotting.city);
  if (!city?.own) return null;
  const { own } = city;
  const { techs } = view.you;
  const host = hostOf(city);
  const def = districtDef(district);
  const item: Item = `district:${district}`;
  const tile = at === undefined ? null : view.tiles[at];
  const parts = at === undefined ? [] : placeParts(view, host, district, at, techs);
  const helpers = helpersOf(host, district);
  const other = DISTRICT_IDS.find((d) => d !== district && at !== undefined && own.plots[d] === at);
  const lost = tile ? bonus(tileYields(tile, techs)).map((t) => t.slice(1)) : [];
  const confirm = async () => {
    if (at === undefined) return;
    onClose();
    if (!(await send({ type: 'plot', city: city.id, district, at }))) return;
    if (start) await send({ type: 'produce', city: city.id, item });
  };
  return (
    <section className="card" aria-live="polite">
      <CardHead
        title={`${def.name} of ${city.name}`}
        about={`district:${district}`}
        {...{ explain, onClose }}
      />
      {tile && at !== undefined ? (
        <>
          <p>
            <strong>{gainsText(districtGains(view, host, district, at, techs))}</strong>
          </p>
          <p className="status">
            {[
              ...parts.map(partText),
              ...(helpers
                ? [`${plural(helpers, 'building')} ${helpers === 1 ? 'belongs' : 'belong'} to it`]
                : []),
            ].join(' · ') || 'Nothing around it helps here.'}
          </p>
          {other && (
            <p className="status">
              You meant this place for the {districtDef(other).name}, which would go elsewhere.
            </p>
          )}
          {lost.length > 0 && (
            <p className="status">
              Takes the place of {tile.i ? `a ${workName(tile.i).toLowerCase()}` : 'land'} that can give{' '}
              {lost.join(', ')}.
            </p>
          )}
        </>
      ) : (
        <p>There is no free tile for it now.</p>
      )}
      <p className="note">Tap a coloured tile to compare places. The number is what the place adds.</p>
      <div className="actions">
        <button type="button" className="gold" disabled={locked || at === undefined} onClick={confirm}>
          {start
            ? `Build here, ${turnsLeft(itemCost(item, view.speed), own.stock[item] ?? 0, paceOf(own.yields.production, item, view.you.making))}`
            : 'Put it here'}
        </button>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </section>
  );
}

/** What a district on the map does. */
export function DistrictNote({
  view,
  tile,
  at,
  id,
}: {
  view: View;
  tile: ViewTile;
  at: number;
  id: DistrictId;
}) {
  const city = view.cities.find((c) => c.own && c.id === tile.c);
  if (tile.fl) return <p data-tone="bad">Under water, and gives nothing until the land is dry again.</p>;
  if (tile.qw)
    return (
      <p data-tone="bad">
        In ruins, and gives nothing.
        {city && ` ${city.name} needs ${plural(tile.qw, 'more turn')} to repair it.`}
      </p>
    );
  if (!city) return null;
  return (
    <p>
      {city.name} gains {gainsText(districtGains(view, hostOf(city), id, at, view.you.techs))}.
    </p>
  );
}
