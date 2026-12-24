import { isSeat, itemCost, ownerLook, type View, type ViewCity } from '@strata/engine';
import { type EntryId, ownerEntry } from '../../guide/book.ts';
import { itemName, signed } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Amount, Progress, Sheet, Yields } from '../../ui/Sheet.tsx';
import { itemBlurb, type Place, type Send, turnsLeft } from './shared.ts';
import { CardHead } from './UnitCard.tsx';

export function CityCard(props: {
  view: View;
  city: ViewCity;
  locked: boolean;
  onProduce: () => void;
  explain: (id: EntryId) => void;
  onClose: () => void;
}) {
  const { view, city } = props;
  const { own } = city;
  if (!own)
    return (
      <section className="card">
        <CardHead {...props} title={city.name} about={ownerEntry(view, city.owner)} />
        <p>
          {isSeat(city.owner) ? ownerLook(view, city.owner).name : 'Independent town'} · size {city.size} ·{' '}
          {city.hp}/{city.maxHp} health
        </p>
      </section>
    );
  const cost = own.making && itemCost(own.making, view.speed);
  return (
    <section className="card">
      <CardHead {...props} title={`${city.name}, size ${city.size}`} about="guide:cities" />
      <p className="numbers">
        <Amount icon="food" label="spare food" value={signed(own.surplus)} />
        <Yields of={{ ...own.yields, food: 0 }} />
      </p>
      <div className="meters">
        <span>Growth</span>
        <Progress
          share={own.food / own.foodNeeded}
          note={
            own.surplus > 0
              ? turnsLeft(own.foodNeeded, own.food, own.surplus)
              : own.surplus < 0
                ? 'shrinking'
                : 'steady'
          }
        />
        <span>{own.making ? itemName(own.making) : 'Nothing'}</span>
        {own.making && cost ? (
          <Progress
            share={(own.stock[own.making] ?? 0) / cost}
            note={turnsLeft(cost, own.stock[own.making] ?? 0, own.yields.production)}
          />
        ) : (
          <span className="note">Spare production becomes gold</span>
        )}
      </div>
      <div className="actions">
        <button type="button" className="gold" disabled={props.locked} onClick={props.onProduce}>
          {own.making ? 'Change production' : 'Choose production'}
        </button>
      </div>
    </section>
  );
}

export function Production({
  city,
  locked,
  send,
  ...place
}: Place & { city: ViewCity & { own: NonNullable<ViewCity['own']> }; locked: boolean; send: Send }) {
  const { own } = city;
  return (
    <Sheet {...place} title={`${city.name}: production`}>
      {own.options.map(({ item, cost }) => (
        <div key={item} className="pick">
          <button
            type="button"
            className="row"
            aria-pressed={own.making === item}
            disabled={locked}
            onClick={() => {
              void send({ type: 'produce', city: city.id, item });
              (place.onBack ?? place.onClose)();
            }}
          >
            <strong>{itemName(item)}</strong>
            <span>{turnsLeft(cost, own.stock[item] ?? 0, own.yields.production)}</span>
            <em>{itemBlurb(item)}</em>
          </button>
          <button
            type="button"
            className="icon"
            aria-label={`About ${itemName(item)}`}
            onClick={() => place.open({ at: 'entry', id: item })}
          >
            <Icon name="info" />
          </button>
        </div>
      ))}
    </Sheet>
  );
}
