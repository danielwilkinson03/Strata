/** The advisor: what to watch out for, build and study, each with the reason. It is there only when asked. */
import {
  adviseFor,
  type DistrictId,
  isIdleCity,
  type Order,
  paceOf,
  parseItem,
  TECHS,
  type View,
  type ViewCity,
  type Warning,
} from '@strata/engine';
import { useMemo, useState } from 'react';
import { buildReason, studyReasons, warningText } from '../../guide/advice.ts';
import { itemBlurb } from '../../guide/effects.ts';
import './advisor.css';
import type { Selection } from '../../map/MapView.ts';
import { itemName, plural } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { districtHere } from './Districts.tsx';
import { type AdviceOn, type Panel, type Place, type Send, studyTime, turnsLeft } from './shared.ts';

export const AdvisorButton = ({ onOpen }: { onOpen: () => void }) => (
  <button
    type="button"
    className="talk advise"
    data-hint="advisor"
    aria-label="Ask the advisor"
    onClick={onOpen}
  >
    <Icon name="advice" size={22} />
  </button>
);

/** Asks for advice from a screen where the player is about to choose something. */
export const AskAdvisor = ({ onAsk }: { onAsk: () => void }) => (
  <div className="links">
    <button type="button" onClick={onAsk}>
      <Icon name="advice" size={16} />
      Ask the advisor
    </button>
  </div>
);

/** Warnings shown at once. More than this would only worry a player. */
const SHOWN = 5;

export function AdvisorSheet({
  view,
  about = 'all',
  locked,
  send,
  show,
  ask,
  onPlot,
  ...place
}: Place & {
  view: View;
  /** What the player asked about. Left out, it is everything. */
  about?: AdviceOn | undefined;
  locked: boolean;
  send: Send;
  /** Shows a place on the map, and selects what stands there. */
  show: (what: Selection, at: number) => void;
  /** Asks the player to confirm an order for this unit. */
  ask: (unit: string, order: Order) => void;
  /** Lets the player point out where a new district goes. */
  onPlot: (city: ViewCity, district: DistrictId) => void;
}) {
  const asked = typeof about === 'object' ? about.city : null;
  // Cities stay on the list once they have something to do, so that the player sees what they chose.
  const [cities] = useState(() =>
    asked ? [asked] : view.cities.filter((c) => isIdleCity(view, c)).map((c) => c.id),
  );
  const [all, setAll] = useState(false);
  const advice = useMemo(() => adviseFor(view, cities), [view, cities]);
  const danger = all ? advice.danger : advice.danger.slice(0, SHOWN);
  const builds = cities.flatMap((id) => {
    const city = view.cities.find((c) => c.id === id);
    const plan = advice.build.find((b) => b.city === id);
    return city?.own && plan ? [{ city, own: city.own, picks: plan.picks }] : [];
  });
  const whole = about === 'all';
  return (
    <Sheet {...place} title="Your advisor" tall>
      <p className="note">
        Suggestions, from what your country can see. The choice is always yours.
        {view.you.confirmed && ' You have ended this turn, so nothing can be changed now.'}
      </p>
      {whole && (
        <>
          <h4>Watch out for</h4>
          {!danger.length && <p className="lead">Nothing you can see threatens you now.</p>}
          {danger.map((w, i) => {
            const { title, advice: text } = warningText(view, w);
            const go = whereTo(view, w);
            return (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: the list is made anew each time
                key={i}
                type="button"
                className="row withicon"
                onClick={() => ('panel' in go ? place.open(go.panel) : show(go.what, go.at))}
              >
                <Icon name={w.level > 1 ? 'danger' : 'info'} />
                <span>
                  <strong data-tone={w.level === 3 ? 'bad' : undefined}>{title}</strong>
                  <em>{text}</em>
                </span>
              </button>
            );
          })}
          {advice.danger.length > danger.length && (
            <button type="button" className="quietlink" onClick={() => setAll(true)}>
              {advice.danger.length - danger.length} more
            </button>
          )}
        </>
      )}
      {whole && advice.settle.length > 0 && (
        <>
          <h4>New cities</h4>
          {advice.settle.map(({ unit, at, away, to, poor }) => (
            <div key={unit} className="rival">
              <p>
                {away
                  ? `The best land for your Settler to found a city is ${plural(away, 'tile')} away.`
                  : poor
                    ? 'The land here is poor, but your Settler can reach nothing better that you know of.'
                    : 'Your Settler stands on good land. Found a city here.'}
                {to !== at && ' The straight way there is dangerous, so go around. Ask again next turn.'}
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="gold"
                  disabled={locked}
                  onClick={() => {
                    show({ unit }, at);
                    ask(unit, away ? { do: 'move', to } : { do: 'found' });
                  }}
                >
                  {away ? 'Send the Settler' : 'Found city'}
                </button>
                <button type="button" onClick={() => show({ unit }, at)}>
                  Show
                </button>
              </div>
            </div>
          ))}
        </>
      )}
      {(whole || asked) && (
        <>
          <h4>Build</h4>
          {!builds.length && (
            <p className="note">
              {view.cities.some((c) => c.own)
                ? 'All your cities are busy. To ask about one of them, open what it makes.'
                : 'Found a city first. Then you can choose what it makes.'}
            </p>
          )}
          {builds.map(({ city, own, picks }) => (
            <div key={city.id}>
              {!asked && <p className="lead">{city.name}</p>}
              {asked && <p className="lead">What {city.name} could make:</p>}
              {!picks.length && <p className="note">Nothing stands out for this city now.</p>}
              {picks.map(({ item, cost, reasons }) => {
                const { district } = parseItem(item);
                return (
                  <div key={item} className="pick">
                    <button
                      type="button"
                      className="row"
                      {...(district ? { 'data-kind': 'district' } : {})}
                      aria-pressed={own.making === item}
                      disabled={locked}
                      onClick={() =>
                        district && own.making !== item
                          ? onPlot(city, district)
                          : void send({ type: 'produce', city: city.id, item })
                      }
                    >
                      <strong>{itemName(item)}</strong>
                      <em className="why">{reasons.map((r) => buildReason(city, item, r)).join(' ')}</em>
                      <span>
                        {turnsLeft(
                          cost,
                          own.stock[item] ?? 0,
                          paceOf(own.yields.production, item, own.helps),
                        )}
                        {' · '}
                        {districtHere(view, city, item) ?? itemBlurb(item, !!view.climate)}
                      </span>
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
                );
              })}
            </div>
          ))}
        </>
      )}
      {(whole || about === 'study') && (
        <>
          <h4>Study</h4>
          {!advice.study.length && <p className="note">Your people have learned everything there is.</p>}
          {advice.study.map(({ tech, cost, reasons }) => (
            <div key={tech} className="pick">
              <button
                type="button"
                className="row"
                aria-pressed={view.you.research === tech}
                disabled={locked}
                onClick={() => void send({ type: 'research', tech })}
              >
                <strong>{TECHS[tech].name}</strong>
                <em className="why">{studyReasons(reasons)}</em>
                <span>{studyTime(view, cost, view.you.progress[tech] ?? 0)}</span>
              </button>
              <button
                type="button"
                className="icon"
                aria-label={`About ${TECHS[tech].name}`}
                onClick={() => place.open({ at: 'entry', id: `tech:${tech}` })}
              >
                <Icon name="info" />
              </button>
            </div>
          ))}
        </>
      )}
    </Sheet>
  );
}

/** Where a tap on a warning leads: the place on the map, or the screen that deals with it. */
export function whereTo(view: View, w: Warning): { panel: Panel } | { what: Selection; at: number } {
  switch (w.kind) {
    case 'broke':
      return { panel: { at: 'country' } };
    case 'crisis':
      return { panel: { at: 'crises' } };
    case 'winning':
      return { panel: { at: 'rivals', tab: 'winning' } };
    case 'treaty':
      return { panel: { at: 'talk', seat: w.seat } };
    case 'wounded':
    case 'folk':
      return { what: { unit: w.unit }, at: w.at };
    case 'enemies':
    case 'ships': {
      const foe = view.units.find((u) => u.at === w.at && u.owner !== view.seat);
      return { what: foe ? { unit: foe.id } : {}, at: w.at };
    }
    case 'alone':
    case 'fallout':
      return { what: { unit: w.units[0]! }, at: w.at };
    case 'disaster': {
      const [unit] = w.units;
      return { what: unit ? { unit } : { city: w.cities[0]! }, at: w.at };
    }
    case 'unguarded':
      return { what: { city: w.cities[0]! }, at: w.at };
    case 'leaving':
    case 'unhappy':
    case 'plague':
      return { what: { city: w.city }, at: w.at };
    case 'camp':
    case 'sea':
      return { what: {}, at: w.at };
  }
}
