/** Soldiers for rent: who is on offer, for one city at a time. */
import { hireTurns, MOST_HIRED, UNITS, type View, type ViewCity } from '@strata/engine';
import { plural, strengthText } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { spareGold } from './Camps.tsx';
import type { Place, Send } from './shared.ts';

export function HireSheet({
  view,
  city,
  locked,
  send,
  ...place
}: Place & { view: View; city: ViewCity; locked: boolean; send: Send }) {
  const { options, used } = view.you.hire;
  const spare = spareGold(view);
  const coming = view.you.plan.hire;
  const turns = plural(hireTurns(view.speed), 'turn');
  return (
    <Sheet {...place} title={`Hire soldiers for ${city.name}`}>
      <p className="note">
        They arrive as this turn ends and serve for {turns}. They cost no upkeep and bring their own horses,
        iron and fuel. You have {used} of at most {MOST_HIRED}.
      </p>
      {coming.map((h, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: two of the same kind for one city are the same
        <div key={i} className="pick">
          <div className="row">
            <strong>{UNITS[h.unit].name}</strong>
            <span>{h.gold} gold</span>
            <em>On the way to {view.cities.find((c) => c.id === h.city)?.name}</em>
          </div>
          <button
            type="button"
            className="icon"
            aria-label={`Cancel the ${UNITS[h.unit].name}`}
            disabled={locked}
            onClick={() => send({ type: 'hire', city: h.city, unit: h.unit, on: false })}
          >
            <Icon name="remove" />
          </button>
        </div>
      ))}
      <h4>For hire</h4>
      {options.map(({ unit, cost }) => (
        <button
          type="button"
          key={unit}
          className="row"
          disabled={locked || used >= MOST_HIRED || spare < cost}
          onClick={() => send({ type: 'hire', city: city.id, unit, on: true })}
        >
          <strong>{UNITS[unit].name}</strong>
          <span>{cost} gold</span>
          <em>{strengthText(unit, false)}</em>
        </button>
      ))}
      <div className="actions">
        <button type="button" onClick={() => place.open({ at: 'entry', id: 'guide:hired-soldiers' })}>
          About hired soldiers
        </button>
      </div>
    </Sheet>
  );
}
