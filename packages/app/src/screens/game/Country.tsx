import { CIVS, MOODS, type ScoreParts, UNITS, type View } from '@strata/engine';
import { useState } from 'react';
import type { Selection } from '../../map/MapView.ts';
import { itemName, orderText, plural, signed } from '../../text.ts';
import { Amount, Sheet, Tabs } from '../../ui/Sheet.tsx';
import { Strengths } from '../Strengths.tsx';
import type { Place } from './shared.ts';

const PARTS: Record<keyof ScoreParts, string> = {
  technologies: 'Technologies',
  cities: 'Cities',
  citizens: 'Citizens',
  buildings: 'Buildings',
  wonders: 'Wonders',
  culture: 'Culture',
  land: 'Land',
};

export const ScoreTable = ({ parts }: { parts: ScoreParts }) => (
  <dl className="parts">
    {(Object.keys(parts) as (keyof ScoreParts)[]).map((k) => (
      <div key={k}>
        <dt>{PARTS[k]}</dt>
        <dd>{parts[k]}</dd>
      </div>
    ))}
    <div>
      <dt>Total</dt>
      <dd>{Object.values(parts).reduce((a, b) => a + b, 0)}</dd>
    </div>
  </dl>
);

/** Everything the player owns in lists, which also makes the game playable without reading the map. */
export function Country({
  view,
  go,
  ...place
}: Place & { view: View; go: (s: Selection, at: number) => void }) {
  const [tab, setTab] = useState<'cities' | 'units' | 'strengths' | 'score'>('cities');
  const { you } = view;
  const cities = view.cities.filter((c) => c.own);
  const units = view.units
    .filter((u) => u.owner === view.seat)
    .sort((a, b) => Number(!!a.order) - Number(!!b.order) || a.type.localeCompare(b.type));
  return (
    <Sheet
      {...place}
      title={CIVS[view.players[view.seat]!.civ].name}
      tall
      top={
        <>
          <div className="totals">
            <Amount named icon="gold" label="gold a turn" value={signed(you.income.gold)} />
            <Amount named icon="science" label="science a turn" value={signed(you.income.science)} />
            <Amount named icon="culture" label="culture a turn" value={signed(you.income.culture)} />
          </div>
          <Tabs
            label="Your country"
            now={tab}
            onPick={setTab}
            tabs={[
              ['cities', `Cities ${cities.length}`],
              ['units', `Units ${units.length}`],
              ['strengths', 'Strengths'],
              ['score', `Score ${view.players[view.seat]!.score ?? 0}`],
            ]}
          />
        </>
      }
    >
      {tab === 'cities' &&
        (cities.length ? (
          cities.map((c) => (
            <button type="button" key={c.id} className="row" onClick={() => go({ city: c.id }, c.at)}>
              <strong>
                {c.capital && '★ '}
                {c.name}
              </strong>
              <span>
                Size {c.size} · {MOODS[c.own!.happiness.mood].name.toLowerCase()} ·{' '}
                {c.hp < c.maxHp && `${c.hp}/${c.maxHp} health · `}
                {c.own!.making ? `making ${itemName(c.own!.making)}` : 'making nothing'}
              </span>
            </button>
          ))
        ) : (
          <p className="note empty">You have no cities yet. Use a Settler to found one.</p>
        ))}
      {tab === 'units' &&
        (units.length ? (
          units.map((u) => (
            <button type="button" key={u.id} className="row" onClick={() => go({ unit: u.id }, u.at)}>
              <strong>{UNITS[u.type].name}</strong>
              <span>
                {u.hp < 100 && `${u.hp}/100 health · `}
                {orderText(u.order)}
              </span>
            </button>
          ))
        ) : (
          <p className="note empty">You have no units. Your cities can make some.</p>
        ))}
      {tab === 'strengths' && (
        <Strengths civ={view.players[view.seat]!.civ} about={(id) => place.open({ at: 'entry', id })} />
      )}
      {tab === 'score' && (
        <>
          <ScoreTable parts={you.score} />
          {!view.ending && (
            <p className="note empty">
              {`After turn ${view.turnLimit}, the highest score wins. There ${
                view.turnLimit - view.turn + 1 === 1 ? 'is' : 'are'
              } ${plural(view.turnLimit - view.turn + 1, 'turn')} to go, counting this one.`}
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}
