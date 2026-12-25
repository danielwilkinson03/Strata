/** The player's companies: what they earn, how near a monopoly is, and founding new ones. */
import {
  COMPANIES,
  COMPANY_SOURCES,
  COMPANY_TECHS,
  type CompanyReport,
  companyHomes,
  companyYields,
  type GoodId,
  isMonopoly,
  LARGEST_COMPANY,
  RESOURCES,
  techDef,
  type View,
} from '@strata/engine';
import { useState } from 'react';
import type { EntryId } from '../../guide/book.ts';
import { bonus } from '../../guide/effects.ts';
import { plural } from '../../text.ts';
import { Progress } from '../../ui/Sheet.tsx';
import type { Send } from './shared.ts';

interface Props {
  view: View;
  locked: boolean;
  send: Send;
  about: (id: EntryId) => void;
}

const earns = (y: CompanyReport['yields']): string => bonus(y).join(', ');
/** Sources it takes to hold more than half of all there are. */
const toRule = (world: number): number => Math.floor(world / 2) + 1;

export function Companies({ view, locked, send, about }: Props) {
  const { own, open, used, room, cost } = view.you.companies;
  const nextTech = COMPANY_TECHS[room];
  const { plan } = view.you;
  const name = (id: string) => view.cities.find((c) => c.id === id)?.name ?? '';
  return (
    <>
      <p className="note">
        {room === 0
          ? `Learn ${techDef(COMPANY_TECHS[0]!).name} to found a company. It trades in one luxury and earns more the longer it lasts.`
          : `Companies: ${used} of ${room}. ${
              nextTech ? `${techDef(nextTech).name} makes room for another. ` : ''
            }Each city adds its usual percentages to what a company brings.`}
      </p>
      {own.map((c) => (
        <Running key={c.good} {...{ view, locked, send, about, name }} company={c} />
      ))}
      {open.length > 0 && <h4>Luxuries without a company</h4>}
      {open.map(({ good, sources, world }) => {
        const chosen = plan.companies[good];
        const ready = sources >= COMPANY_SOURCES;
        const best = companyHomes(view)[0];
        const full = used >= room;
        const sole = isMonopoly(sources, world);
        const home = companyHomes(view).find((h) => h.city.id === (chosen as { city?: string })?.city);
        const first = companyYields({
          good,
          size: 1,
          sources,
          buyers: 0,
          market: (home ?? best)?.market ?? false,
          sole,
        });
        return (
          <section key={good} className="rival">
            <header>
              <div>
                <strong>{COMPANIES[good].name}</strong>
                <span>
                  {sources} of the world’s {plural(world, 'source')} in use on your land
                </span>
              </div>
            </header>
            {ready ? (
              <p>
                Begins with {earns(first)} a turn{sole ? ', as a monopoly' : ''}.
              </p>
            ) : (
              <p className="note">Needs {COMPANY_SOURCES} sources in use on your own land.</p>
            )}
            {chosen?.do === 'found' && (
              <p data-tone="good">
                Opens in {name(chosen.city)} when this turn ends, for {chosen.gold} gold.
              </p>
            )}
            {ready && room > 0 && (
              <div className="actions">
                {chosen ? (
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => send({ type: 'company', good, want: null })}
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    className="gold"
                    disabled={locked || full || !best}
                    onClick={() =>
                      best && send({ type: 'company', good, want: { do: 'found', city: best.city.id } })
                    }
                  >
                    {full ? 'No room for another' : `Found for ${cost} gold`}
                  </button>
                )}
                {chosen?.do === 'found' && (
                  <Homes
                    {...{ view, locked }}
                    now={chosen.city}
                    pick={(city) => send({ type: 'company', good, want: { do: 'found', city } })}
                  />
                )}
                <button type="button" onClick={() => about(`company:${good}`)}>
                  About
                </button>
              </div>
            )}
          </section>
        );
      })}
      {own.length + open.length === 0 && (
        <p className="note empty">
          You have no luxuries in use. Settle near some, such as silk or tea, and have a Worker improve them.
        </p>
      )}
      <div className="actions">
        <button type="button" onClick={() => about('guide:companies')}>
          How companies work
        </button>
      </div>
    </>
  );
}

function Running({
  view,
  locked,
  send,
  about,
  name,
  company: c,
}: Props & { company: CompanyReport; name: (id: string) => string }) {
  const chosen = view.you.plan.companies[c.good];
  const want = (what: { do: 'move'; city: string } | { do: 'close' } | null) =>
    void send({ type: 'company', good: c.good, want: what });
  const luxury = RESOURCES[c.good].name.toLowerCase();
  const working = c.sources >= COMPANY_SOURCES;
  return (
    <section className="rival">
      <header>
        <div>
          <strong>{COMPANIES[c.good].name}</strong>
          <span>
            {name(c.city)} · size {c.size} of {LARGEST_COMPANY}
          </span>
        </div>
        {c.sole && <em>★ Monopoly</em>}
      </header>
      {working ? (
        <p>
          <strong>{earns(c.yields)}</strong> a turn
        </p>
      ) : (
        <p data-tone="bad">
          At a standstill: it needs {COMPANY_SOURCES} sources of {luxury} in use on your own land.
        </p>
      )}
      <Progress
        share={c.sources / Math.max(1, c.world)}
        note={`${c.sources} of the world’s ${plural(c.world, 'source')}`}
      />
      <p className="note">
        {[
          c.sole
            ? 'You hold more than half of all there is, so it earns double.'
            : working && isMonopoly(c.sources, c.world)
              ? 'It becomes a monopoly when this turn ends.'
              : `A monopoly takes ${toRule(c.world)} sources.`,
          c.next !== null && working ? `Grows in ${plural(c.next, 'turn')}.` : '',
          c.buyers
            ? `${plural(c.buyers, 'country buys', 'countries buy')} ${luxury} from you.`
            : `Trade ${luxury} away in a deal, and it earns more.`,
          c.market ? '' : 'A Market Quarter in its city would help.',
        ]
          .filter(Boolean)
          .join(' ')}
      </p>
      {chosen?.do === 'move' && <p data-tone="good">Moves to {name(chosen.city)} when this turn ends.</p>}
      {chosen?.do === 'close' && <p data-tone="bad">Closes for good when this turn ends.</p>}
      <div className="actions">
        {chosen ? (
          <button type="button" disabled={locked} onClick={() => want(null)}>
            {chosen.do === 'close' ? 'Keep it open' : 'Stay where it is'}
          </button>
        ) : (
          <button type="button" className="danger" disabled={locked} onClick={() => want({ do: 'close' })}>
            Close
          </button>
        )}
        {chosen?.do !== 'close' && (
          <Homes
            {...{ view, locked }}
            now={chosen?.do === 'move' ? chosen.city : c.city}
            pick={(city) => want(city === c.city ? null : { do: 'move', city })}
          />
        )}
        <button type="button" onClick={() => about(`company:${c.good}`)}>
          About
        </button>
      </div>
    </section>
  );
}

/** Chooses the city a company is run from. */
function Homes({
  view,
  locked,
  now,
  pick,
}: {
  view: View;
  locked: boolean;
  now: string;
  pick: (city: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const homes = companyHomes(view);
  if (homes.length < 2) return null;
  return (
    <>
      <button type="button" disabled={locked} aria-expanded={open} onClick={() => setOpen(!open)}>
        Choose its city
      </button>
      {open &&
        homes.map(({ city, market }) => (
          <button
            type="button"
            key={city.id}
            className="row"
            disabled={locked}
            aria-pressed={city.id === now}
            onClick={() => {
              setOpen(false);
              if (city.id !== now) pick(city.id);
            }}
          >
            <strong>{city.name}</strong>
            <span>
              {market && 'Market Quarter · '}
              {city.own!.percent.gold >= 0 ? '+' : ''}
              {city.own!.percent.gold}% gold
            </span>
          </button>
        ))}
    </>
  );
}

/** Companies of a country in one line. */
export const companyLine = (list: readonly { good: GoodId; size: number; sole: boolean }[]): string =>
  list.map((c) => `${COMPANIES[c.good].name}, size ${c.size}${c.sole ? ', a monopoly' : ''}`).join(' · ');
