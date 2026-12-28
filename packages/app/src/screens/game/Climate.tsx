/** A country's power, what it does to the air, and what all countries together do to the climate. */
import { FUEL_IDS, FUELS, type FuelId, SEA_STEPS, turnsAhead, UNPOWERED, type View } from '@strata/engine';
import { plural } from '../../text.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import type { Place } from './shared.ts';

/** Whether there is anything to tell yet. Nobody burns coal before the Industrial Revolution. */
export const hasClimate = (view: View): boolean => {
  const { climate, you } = view;
  const { need, clean, fuel, idle } = you.grid;
  return (
    !!climate &&
    (climate.warmth >= 0.05 || need + clean + fuel.coal + fuel.oil > 0 || Object.keys(idle).length > 0)
  );
};
export const degrees = (n: number): string => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)} °C`;

/** One line on the whole of it. */
export function climateLine(view: View): string {
  const { need, share } = view.you.grid;
  const power = !need
    ? ''
    : share < 1
      ? `${Math.round(share * 100)}% of the power you need · `
      : 'enough power · ';
  return `${power}the world is ${degrees(view.climate?.warmth ?? 0)} warmer`;
}

const tidy = (n: number): string => `${Math.round(n * 10) / 10}`;

/** Turns until the world is this warm, if it goes on warming as it did last turn. */
function turnsTo(view: View, warmth: number): number | null {
  const { warmth: now, change } = view.climate!;
  if (now >= warmth) return 0;
  if (change <= 0) return null;
  const turns = Math.ceil((warmth - now) / change);
  return turns <= turnsAhead(view) ? turns : null;
}

export function ClimateSheet({ view, onMap, ...place }: Place & { view: View; onMap: () => void }) {
  const { climate, you } = view;
  if (!climate) return null;
  const { need, clean, fuel, burnt, idle, share } = you.grid;
  const { carbon } = you;
  const made = clean + fuel.coal + fuel.oil;
  const next = SEA_STEPS[climate.sea as 0 | 1 | 2] as number | undefined;
  const soon = next === undefined ? null : turnsTo(view, next);
  const about = (id: 'guide:power' | 'guide:climate') => () => place.open({ at: 'entry', id });
  const line = (name: string, value: string | number) => (
    <div key={name}>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  );
  const parts = [
    ['Power stations', carbon.stations],
    ['Steam engines of factories without power', carbon.engines],
    ['Ships, tanks, aircraft and others that burn fuel', carbon.units],
    ['Taken back out of the air', -carbon.captured],
  ] as const;
  return (
    <Sheet {...place} title="Power and climate" tall>
      <h4>Your power</h4>
      <p data-tone={share < 1 ? 'bad' : undefined}>
        {!need
          ? 'Nothing you have built needs power yet.'
          : share < 1
            ? `You have ${Math.round(share * 100)}% of the power you need. Factories and other buildings that need it work at ${Math.round((UNPOWERED + (1 - UNPOWERED) * share) * 100)}%.`
            : 'Everything has the power it needs.'}
      </p>
      <dl className="parts">
        {line('Clean: water, wind, sun, atoms', clean)}
        {FUEL_IDS.filter((f) => fuel[f]).map((f) =>
          line(`${FUELS[f].name}, used only when clean power runs out`, `${tidy(burnt[f])} of ${fuel[f]}`),
        )}
        {line('Needed', need)}
      </dl>
      {(Object.entries(idle) as [FuelId, number][]).map(([f, n]) => (
        <p key={f} data-tone="bad">
          {FUELS[f].name} power stations that could make {n} stand idle. You have no{' '}
          {FUELS[f].name.toLowerCase()}. Put a mine on some, or trade for it.
        </p>
      ))}
      {need > made && (
        <p className="note">Any city can build a power station. All your cities share the power.</p>
      )}
      <button type="button" className="quietlink" onClick={about('guide:power')}>
        How power works
      </button>

      <h4>Your carbon each turn</h4>
      <dl className="parts">
        {parts.filter(([, n]) => n).map(([name, n]) => line(name, tidy(n)))}
        {line('Total', tidy(carbon.net))}
      </dl>

      <h4>The world: {degrees(climate.warmth)}</h4>
      <p data-tone={climate.rises === null ? undefined : 'bad'}>
        {climate.rises !== null
          ? `The sea rises when ${climate.rises === view.turn ? 'this turn' : `turn ${climate.rises}`} ends. Low land beside it will flood.`
          : next === undefined
            ? 'The sea has risen as far as it can.'
            : `The sea rises ${climate.sea ? 'again ' : ''}at +${next} °C.${
                soon ? ` At this pace that is ${plural(soon, 'turn')} from now.` : ''
              }`}
      </p>
      {climate.sea > 0 && (
        <p>
          It has risen {climate.sea} of {SEA_STEPS.length} steps so far.
        </p>
      )}
      {view.disasters && climate.warmth >= 0.1 && (
        <p>Floods, droughts and hurricanes come more often than they used to.</p>
      )}
      <p>
        <button type="button" className="quietlink" onClick={onMap}>
          Show low land on the map
        </button>
      </p>
      <button type="button" className="quietlink" onClick={about('guide:climate')}>
        How the climate works
      </button>

      <h4>Who gives off the carbon</h4>
      <table className="blame">
        <thead>
          <tr>
            <th>Country</th>
            <th>Last turn</th>
            <th>In all</th>
          </tr>
        </thead>
        <tbody>
          {[...climate.shares]
            .sort((a, b) => b.now - a.now || b.ever - a.ever)
            .map((s) => (
              <tr key={s.seat ?? 'others'} data-you={s.seat === view.seat || undefined}>
                <td>
                  {s.seat === null
                    ? 'Countries you have not met'
                    : s.seat === view.seat
                      ? 'You'
                      : view.players[s.seat]!.name}
                </td>
                <td>{s.now}%</td>
                <td>{s.ever}%</td>
              </tr>
            ))}
        </tbody>
      </table>
    </Sheet>
  );
}
