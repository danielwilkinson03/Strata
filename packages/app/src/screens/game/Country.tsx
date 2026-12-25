import { CIVS, MOODS, POWER_NAMES, roleDef, type ScoreParts, type View } from '@strata/engine';
import { useState } from 'react';
import { powerText } from '../../guide/effects.ts';
import type { Selection } from '../../map/MapView.ts';
import { itemName, plural, rulesText, signed, unitName, unitText } from '../../text.ts';
import { Amount, Sheet, Tabs } from '../../ui/Sheet.tsx';
import { Strengths } from '../Strengths.tsx';
import { Ages } from './Ages.tsx';
import { climateLine, hasClimate } from './Climate.tsx';
import { Companies } from './Companies.tsx';
import { Goals } from './Goals.tsx';
import { Rulers } from './Rulers.tsx';
import { ageNeeds, aimNeeds, type CountryTab, heirNeeds, type Place, type Send } from './shared.ts';
import { governorNeeds, officesText } from './Towns.tsx';

const PARTS: Record<keyof ScoreParts, string> = {
  technologies: 'Technologies',
  cities: 'Cities',
  citizens: 'Citizens',
  buildings: 'Buildings',
  wonders: 'Wonders',
  culture: 'Culture',
  land: 'Land',
  goals: 'Goals reached',
  medals: 'Fairs and Games',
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
  locked,
  send,
  first,
  ...place
}: Place & {
  view: View;
  locked: boolean;
  send: Send;
  first: CountryTab;
  go: (s: Selection, at: number) => void;
}) {
  const [tab, setTab] = useState(first);
  const { you } = view;
  const cities = view.cities.filter((c) => c.own);
  const { power } = view.players[view.seat]!;
  const rules = rulesText(view.rules, view.turnLimit);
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
              ['companies', 'Companies'],
              ['goals', aimNeeds(view) ? 'Goals !' : 'Goals'],
              ['age', ageNeeds(view) ? 'Age !' : 'Age'],
              ['strengths', heirNeeds(view) ? 'Strengths !' : 'Strengths'],
              ['score', 'Score'],
            ]}
          />
        </>
      }
    >
      {tab === 'cities' && cities.length > 0 && (
        <button type="button" className="row" onClick={() => place.open({ at: 'governors' })}>
          <strong>Governors{governorNeeds(view) && ' !'}</strong>
          <span>{you.offices ? officesText(view) : 'From the Classical era on'}</span>
        </button>
      )}
      {tab === 'cities' && hasClimate(view) && (
        <button type="button" className="row" onClick={() => place.open({ at: 'climate' })}>
          <strong>Power and climate</strong>
          <span data-tone={you.grid.share < 1 ? 'bad' : undefined}>{climateLine(view)}</span>
        </button>
      )}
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
                {c.own!.small
                  ? roleDef(c.own!.small.role).name.toLowerCase()
                  : c.own!.making
                    ? `making ${itemName(c.own!.making)}`
                    : 'making nothing'}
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
              <strong>{unitName(u)}</strong>
              <span>
                {u.hp < 100 && `${u.hp}/100 health · `}
                {unitText(u)}
              </span>
            </button>
          ))
        ) : (
          <p className="note empty">You have no units. Your cities can make some.</p>
        ))}
      {tab === 'companies' && (
        <Companies {...{ view, locked, send }} about={(id) => place.open({ at: 'entry', id })} />
      )}
      {tab === 'strengths' && (
        <>
          <Rulers {...{ view, locked, send }} open={place.open} />
          {power && (
            <>
              <h4>Power in this era</h4>
              <button
                type="button"
                className="row"
                onClick={() => place.open({ at: 'entry', id: 'guide:realistic-power' })}
              >
                <strong>{POWER_NAMES[power.level]}</strong>
                <span>{powerText(power)}</span>
              </button>
            </>
          )}
          <h4>Your country</h4>
          <Strengths
            climate={!!view.climate}
            civ={view.players[view.seat]!.civ}
            about={(id) => place.open({ at: 'entry', id })}
          />
        </>
      )}
      {tab === 'goals' && <Goals {...{ view, locked, send }} />}
      {tab === 'age' && <Ages {...{ view, locked, send }} />}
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
          {rules.length > 0 && (
            <>
              <h4>Rules of this match</h4>
              {rules.map((r) => (
                <p key={r} className="note">
                  {r}
                </p>
              ))}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
