import {
  BUILDINGS,
  CITIZENS_PER_DISTRICT,
  CIVS,
  COMPANIES,
  DISTRICTS,
  type DistrictId,
  districtGains,
  districtRoom,
  districtsOf,
  FAIRS,
  type Happiness,
  HOST_CULTURE,
  HOST_GOLD,
  hostOf,
  type Item,
  isPast,
  isSeat,
  itemCost,
  type Jobs,
  LIST_LIMIT,
  MOODS,
  ownerLook,
  PEOPLE,
  paceOf,
  parseItem,
  roleDef,
  runsAt,
  SETTINGS,
  SHARED_FROM,
  SPECIALIST_IDS,
  SPECIALISTS,
  shareIn,
  specialistYields,
  TREASURES,
  tradePartners,
  tradeRange,
  upgradesOf,
  type View,
  type ViewCity,
  WONDER_IDS,
  WONDERS,
  type WonderDef,
  type WonderId,
  type Yields as YieldSet,
} from '@strata/engine';
import { Fragment, useState } from 'react';
import { type EntryId, ownerEntry } from '../guide/book.ts';
import { bonus, gainsText, itemBlurb, wonderEffects } from '../guide/effects.ts';
import { coloursOf } from '../map/owners.ts';
import { itemName, plural, signed } from '../text.ts';
import { Icon } from '../ui/Icon.tsx';
import { MapSign } from '../ui/MapSign.tsx';
import { Amount, Progress, Sheet, Tabs, Yields } from '../ui/Sheet.tsx';
import { AskAdvisor } from './game/Advisor.tsx';
import { CityHealth } from './game/Crises.tsx';
import { districtHere } from './game/Districts.tsx';
import { CityPark, DriftNote, parkOpen } from './game/Parks.tsx';
import { type CityTab, type Place, type Send, turnsLeft } from './game/shared.ts';
import { CityGovernor, TownCard, whyNot } from './game/Towns.tsx';
import { CardHead } from './game/UnitCard.tsx';

type Own = NonNullable<ViewCity['own']>;

/** The strip at the bottom of the map when a city is selected. */
export function CityCard(props: {
  view: View;
  city: ViewCity;
  locked: boolean;
  send: Send;
  onOpen: (tab: CityTab) => void;
  onHire: () => void;
  /** Choosing what a small town lives from. */
  onRole: () => void;
  /** Lets the player point out where a district goes. */
  onPlot: (district: DistrictId) => void;
  /** Lets the player point out where a national park goes. */
  onPark: () => void;
  explain: (id: EntryId) => void;
  onClose: () => void;
}) {
  const { view, city, locked, send, onOpen } = props;
  const { own } = city;
  if (!own)
    return (
      <section className="card">
        <CardHead {...props} title={city.name} about={ownerEntry(view, city.owner)} />
        <p>
          {isSeat(city.owner) ? ownerLook(view, city.owner).name : 'Independent town'} ·{' '}
          {city.small ? `${roleDef(city.small).name.toLowerCase()} · ` : ''}size {city.size} · {city.hp}/
          {city.maxHp} health
        </p>
        <CityHealth {...{ view, city, locked, send }} />
        {city.wonders && <p className="status">{city.wonders.map((w) => WONDERS[w].name).join(', ')}</p>}
        {city.followers && (
          <p className="status">{Math.round(shareIn(view, city))}% of its people share your beliefs.</p>
        )}
        {city.drawn !== undefined && (
          <p className="status" data-tone="good">
            Its people are unhappy and want to join you. They are {city.drawn}% of the way there.
          </p>
        )}
        {city.spied && (
          <>
            <p className="status">
              Your spy reports:{' '}
              {city.spied.making
                ? `making ${itemName(city.spied.making)}, ${Math.floor((city.spied.done / city.spied.cost) * 100)}% done`
                : 'making nothing'}
              . {plural(city.spied.buildings.length, 'building')}.
              {city.spied.treasures.length > 0 &&
                ` On display: ${city.spied.treasures.map((id) => TREASURES[id].name).join(', ')}.`}
            </p>
            <p className="numbers">
              <Yields of={city.spied.yields} />
            </p>
          </>
        )}
      </section>
    );
  const moodButton = (
    <button
      type="button"
      className="mood"
      data-mood={own.happiness.mood}
      onClick={() => onOpen(own.small ? 'about' : 'people')}
    >
      {MOODS[own.happiness.mood].name} {signed(own.happiness.total)}
    </button>
  );
  const parkButton = parkOpen(view, city) && (
    <button type="button" data-hint="park" disabled={locked} onClick={props.onPark}>
      Open a national park
    </button>
  );
  const hireButton = view.you.hire.options.length > 0 && (
    <button type="button" data-hint="hire" onClick={props.onHire}>
      Hire soldiers
    </button>
  );
  if (own.small)
    return (
      <section className="card">
        <CardHead {...props} title={`${city.name}, size ${city.size}`} about="guide:small-towns" />
        <TownCard {...{ view, locked, send }} city={{ ...city, own }} onJob={props.onRole} />
        <CityHealth {...{ view, city, locked, send }} />
        <DriftNote view={view} city={{ ...city, own }} />
        <div className="actions">
          {parkButton}
          {hireButton}
          {moodButton}
        </div>
      </section>
    );
  const plan = view.you.plan.roles[city.id];
  /** A young settlement can stay small. Later, the choice is under Overview. */
  const canStaySmall = !own.obstacles.length && (!!plan || (!own.making && !own.buildings.length));
  const cost = own.making && itemCost(own.making, view.speed);
  const done = own.making ? (own.stock[own.making] ?? 0) : 0;
  const district = own.making && parseItem(own.making).district;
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
            share={own.paid ? 1 : done / cost}
            note={
              own.paid
                ? 'paid for, ready next turn'
                : turnsLeft(cost, done, paceOf(own.yields.production, own.making, own.helps))
            }
          />
        ) : (
          <span className="note">Spare production becomes gold</span>
        )}
      </div>
      {own.given > 0 && view.fairs.now && (
        <p className="note">
          {own.given} production goes to the {FAIRS[view.fairs.now.fair].name} each turn.
        </p>
      )}
      {own.queue.length > 0 && (
        <p className="status oneline">Then: {own.queue.map((i) => itemName(i)).join(', ')}</p>
      )}
      <CityHealth {...{ view, city, locked, send }} />
      <DriftNote view={view} city={{ ...city, own }} />
      <div className="actions">
        <button type="button" className="gold" disabled={locked} onClick={() => onOpen('build')}>
          {own.making ? 'Change' : 'Choose production'}
        </button>
        {own.paid > 0 ? (
          <button
            type="button"
            disabled={locked}
            onClick={() => send({ type: 'buy', city: city.id, on: false })}
          >
            Undo: {own.paid} gold back
          </button>
        ) : (
          own.price !== null && (
            <button
              type="button"
              disabled={locked || own.price > view.you.gold}
              onClick={() => send({ type: 'buy', city: city.id, on: true })}
            >
              Buy for {own.price} gold
            </button>
          )
        )}
        {district && (
          <button type="button" disabled={locked} onClick={() => props.onPlot(district)}>
            Choose its place
          </button>
        )}
        {hireButton}
        {canStaySmall && (
          <button type="button" data-hint="role" disabled={locked} onClick={props.onRole}>
            {plan && plan.to !== 'city' ? `${roleDef(plan.to).name} next turn` : 'Keep it a small town'}
          </button>
        )}
        {parkButton}
        {moodButton}
      </div>
    </section>
  );
}

const TABS: readonly (readonly [CityTab, string])[] = [
  ['build', 'Build'],
  ['people', 'People'],
  ['trade', 'Trade'],
  ['about', 'Overview'],
];

/** Everything about running one city. */
export function CitySheet({
  view,
  city,
  first,
  locked,
  send,
  canFilm,
  onPlot,
  onPark,
  ...place
}: Place & {
  view: View;
  city: ViewCity & { own: Own };
  first: CityTab;
  locked: boolean;
  send: Send;
  canFilm: (wonder: WonderId) => boolean;
  /** Lets the player point out where a district goes, to start on it now or for later. */
  onPlot: (district: DistrictId, start: boolean) => void;
  onPark: () => void;
}) {
  const [picked, setTab] = useState(first);
  const { own } = city;
  // A small town has nothing to choose here, so all there is to know is on one page.
  const tab = own.small ? 'about' : picked;
  const shared = { view, city, own, locked, send };
  return (
    <Sheet
      {...place}
      title={city.name}
      tall
      top={own.small ? undefined : <Tabs label={city.name} now={tab} onPick={setTab} tabs={TABS} />}
    >
      {tab === 'build' && (
        <Build
          {...{ view, city, own, locked, onPlot }}
          about={(id) => place.open({ at: 'entry', id })}
          ask={() => place.open({ at: 'advisor', about: { city: city.id } })}
          pick={(item) => {
            void send({ type: 'produce', city: city.id, item });
            (place.onBack ?? place.onClose)();
          }}
          list={(items) => send({ type: 'queue', city: city.id, items })}
        />
      )}
      {tab === 'people' && <People {...shared} />}
      {tab === 'trade' && <Trade {...shared} />}
      {own.small && <Mood {...{ view, city }} />}
      {tab === 'about' && (
        <CityGovernor {...{ view, city }} onOpen={() => place.open({ at: 'governors', city: city.id })} />
      )}
      {tab === 'about' && <CityPark {...{ view, city, locked, send, onPark }} />}
      {tab === 'about' && (
        <About
          view={view}
          city={city}
          own={own}
          canFilm={canFilm}
          film={(id) => place.open({ at: 'wonder', ids: [id] })}
        />
      )}
      {tab === 'about' && !own.small && (
        <>
          <h4>Small town</h4>
          <p className="note">
            {own.obstacles.length
              ? `${city.name} cannot become a small town, because ${whyNot(own)}.`
              : 'A small town does one job and needs no care.'}
          </p>
          {own.obstacles.length === 0 && (
            <div className="actions">
              <button type="button" onClick={() => place.open({ at: 'role', city: city.id })}>
                Make it a small town
              </button>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

/** Marks finishing a wonder, with its true story. */
export const WonderSheet = ({ ids, ...place }: Place & { ids: readonly WonderId[] }) => (
  <Sheet {...place} title="You finished a world wonder">
    {ids.map((id) => (
      <Landmark key={id} id={id} />
    ))}
  </Sheet>
);

const KINDS = [
  ['project', 'Space projects'],
  ['district', 'Districts'],
  ['building', 'Buildings'],
  ['wonder', 'World wonders'],
  ['unit', 'Units'],
] as const;

function Build(props: {
  view: View;
  city: ViewCity;
  onPlot: (district: DistrictId, start: boolean) => void;
  own: Own;
  locked: boolean;
  pick: (i: Item) => void;
  list: (items: Item[]) => Promise<boolean>;
  about: (id: EntryId) => void;
  /** Asks the advisor about this city. */
  ask: () => void;
}) {
  const { view, city, own, about } = props;
  /** A district first asks where it should stand. */
  const pick = (item: Item) => {
    const { district } = parseItem(item);
    if (district && own.making !== item) props.onPlot(district, true);
    else props.pick(item);
  };
  const standing = districtsOf(view, city).length;
  const room = districtRoom(city.size);
  // Each request holds the whole list, so the next one waits for the answer to this one.
  const [busy, setBusy] = useState(false);
  const locked = props.locked || busy;
  const list = async (items: Item[]) => {
    setBusy(true);
    await props.list(items);
    setBusy(false);
  };
  /** A city makes one of everything except units. */
  const listed = (item: Item) =>
    !item.startsWith('unit:') && (own.making === item || own.queue.includes(item));
  const full = own.queue.length >= LIST_LIMIT;
  const add = (item: Item) => (
    <button
      type="button"
      className="icon"
      aria-label={`Add ${itemName(item)} to the list`}
      disabled={locked || full || listed(item)}
      onClick={() => void list([...own.queue, item])}
    >
      <Icon name="add" />
    </button>
  );
  const built = new Map(view.wonders.map((w) => [w.id, w]));
  const offered = new Set(own.options.map((o) => o.item));
  const elsewhere = WONDER_IDS.filter((id) => !isPast(id, view.rules)).filter(
    (id) => view.you.techs.includes(WONDERS[id].tech) && !offered.has(`wonder:${id}`),
  );
  return (
    <>
      {own.queue.length > 0 ? (
        <Queue {...{ view, own, locked, list }} onPlot={(d) => props.onPlot(d, false)} />
      ) : (
        <p className="note">Tap an item to make it now, or + to line it up for later.</p>
      )}
      <AskAdvisor onAsk={props.ask} />
      {full && <p className="note">The list is full.</p>}
      {own.later.length > 0 && (
        <div>
          <h4>After the list</h4>
          <p className="note">These can be lined up, but not started yet.</p>
          {own.later.map(({ item, cost }) => (
            <div key={item} className="pick">
              <div className="row">
                <strong>{itemName(item)}</strong>
                <span>
                  {turnsLeft(cost, own.stock[item] ?? 0, paceOf(own.yields.production, item, own.helps))}
                </span>
                <em>{itemBlurb(item, !!view.climate)}</em>
              </div>
              {add(item)}
            </div>
          ))}
        </div>
      )}
      {KINDS.map(([kind, title]) => {
        const rows = own.options.filter((o) => o.item.startsWith(`${kind}:`));
        if (!rows.length) return null;
        return (
          <div key={kind}>
            <h4>{title}</h4>
            {kind === 'wonder' && (
              <p className="note">
                Only one country can finish each wonder. If you miss it, you get half back as gold.
              </p>
            )}
            {kind === 'district' && (
              <p className="note">
                Each takes a tile outside the city, and works better in the right place. {city.name} has{' '}
                {standing} of {room}, and room for another at size {room * CITIZENS_PER_DISTRICT}.
              </p>
            )}
            {kind === 'project' && (
              <p className="note">Every country hears when one is finished. They cannot be bought.</p>
            )}
            {rows.map(({ item, cost }) => (
              <div key={item} className="pick">
                <button
                  type="button"
                  className="row"
                  data-kind={kind}
                  aria-pressed={own.making === item}
                  disabled={locked}
                  onClick={() => pick(item)}
                >
                  <strong className={kind === 'unit' ? 'signed' : undefined}>
                    {kind === 'unit' && (
                      <MapSign of={item as `unit:${string}`} colours={coloursOf(view, view.seat)} />
                    )}
                    {itemName(item)}
                  </strong>
                  <span>
                    {turnsLeft(cost, own.stock[item] ?? 0, paceOf(own.yields.production, item, own.helps))}
                  </span>
                  <em>{districtHere(view, city, item) ?? itemBlurb(item, !!view.climate)}</em>
                </button>
                {add(item)}
                <button
                  type="button"
                  className="icon"
                  aria-label={`About ${itemName(item)}`}
                  onClick={() => about(item)}
                >
                  <Icon name="info" />
                </button>
              </div>
            ))}
          </div>
        );
      })}
      {elsewhere.length > 0 && (
        <details>
          <summary>Wonders you cannot build here</summary>
          {elsewhere.map((id) => {
            const w: WonderDef = WONDERS[id];
            const done = built.get(id);
            return (
              <div key={id} className="row">
                <strong>{w.name}</strong>
                <span>
                  {done
                    ? `Built by ${done.seat === undefined ? 'a country you have not met' : done.seat === view.seat ? 'you' : view.players[done.seat]!.name} on turn ${done.turn}`
                    : `Needs ${w.near ? SETTINGS[w.near].text : ''} within 2 tiles of the city`}
                </span>
              </div>
            );
          })}
        </details>
      )}
    </>
  );
}

/** What the city makes next, in order. */
function Queue(props: {
  view: View;
  own: Own;
  locked: boolean;
  list: (items: Item[]) => Promise<void>;
  onPlot: (district: DistrictId) => void;
}) {
  const { view, own, locked, list } = props;
  const { queue, making } = own;
  const ready = new Set(own.options.map((o) => o.item));
  /** The newer unit that takes the place of an outdated one. */
  const newer = (item: Item): Item | undefined => {
    const { unit } = parseItem(item);
    const next =
      unit && upgradesOf(unit, view.players[view.seat]!.civ).findLast((u) => ready.has(`unit:${u}`));
    return next ? `unit:${next}` : undefined;
  };
  return (
    <div>
      <h4>Lined up</h4>
      <p className="note">{making ? `After ${itemName(making)}, this city makes:` : 'This city makes:'}</p>
      <ol className="queue">
        {queue.map((item, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the same unit can be on the list twice
          <li key={n}>
            <strong>{itemName(item)}</strong>
            <span>
              {ready.has(item)
                ? turnsLeft(
                    itemCost(item, view.speed),
                    own.stock[item] ?? 0,
                    paceOf(own.yields.production, item, own.helps),
                  )
                : newer(item)
                  ? `made as a ${itemName(newer(item)!)}`
                  : 'waits until it is possible'}
            </span>
            {parseItem(item).district && (
              <button
                type="button"
                className="icon"
                aria-label={`Choose a place for ${itemName(item)}`}
                disabled={locked}
                onClick={() => props.onPlot(parseItem(item).district!)}
              >
                <Icon name="land" />
              </button>
            )}
            {n > 0 && (
              <button
                type="button"
                className="icon"
                aria-label={`Move ${itemName(item)} up`}
                disabled={locked}
                onClick={() => void list(queue.with(n - 1, item).with(n, queue[n - 1]!))}
              >
                <Icon name="up" />
              </button>
            )}
            <button
              type="button"
              className="icon"
              aria-label={`Take ${itemName(item)} off the list`}
              disabled={locked}
              onClick={() => void list(queue.filter((_, i) => i !== n))}
            >
              <Icon name="remove" />
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

const PARTS: Record<keyof Happiness['parts'], string> = {
  base: 'A place to call home',
  luxuries: 'Luxuries',
  buildings: 'Buildings and districts',
  wonders: 'Wonders',
  people: 'Crowding',
  empire: 'Running many cities',
  war: 'Tired of war',
  society: 'Government, policies, beliefs, towns',
  laws: 'Rules of the World Council',
  governor: 'Its governor',
  abroad: 'Drawn to a stronger culture abroad',
};
const EFFECT: Record<Happiness['mood'], string> = {
  joyful: 'The city works 10% better and grows 20% faster.',
  content: 'The city works as normal.',
  unhappy: 'The city works 15% worse and grows at half speed.',
  unrest: 'The city works 35% worse and does not grow.',
};

function Mood({ view, city }: { view: View; city: ViewCity & { own: Own } }) {
  const { own } = city;
  return (
    <>
      <h4>
        Happiness: {MOODS[own.happiness.mood].name} ({signed(own.happiness.total)})
      </h4>
      <p className="note">{EFFECT[own.happiness.mood]}</p>
      <dl className="parts">
        {(Object.keys(PARTS) as (keyof Happiness['parts'])[])
          .filter((k) => own.happiness.parts[k])
          .map((k) => (
            <div key={k}>
              <dt>{PARTS[k]}</dt>
              <dd>{signed(own.happiness.parts[k])}</dd>
            </div>
          ))}
        <div>
          <dt>Total</dt>
          <dd>{signed(own.happiness.total)}</dd>
        </div>
      </dl>
      <DriftNote {...{ view, city }} />
    </>
  );
}

function People(props: { view: View; city: ViewCity; own: Own; locked: boolean; send: Send }) {
  const { view, city, own, send } = props;
  // Each request holds every job in the city, so the next one waits for the answer to this one.
  const [busy, setBusy] = useState(false);
  const locked = props.locked || busy;
  const working = SPECIALIST_IDS.reduce((n, k) => n + (own.specialists[k] ?? 0), 0);
  const asked = SPECIALIST_IDS.reduce((n, k) => n + (own.chosen[k] ?? 0), 0);
  const set = async (jobs: Jobs) => {
    setBusy(true);
    await send({ type: 'specialists', city: city.id, jobs });
    setBusy(false);
  };
  const open = SPECIALIST_IDS.filter((k) => own.slots[k]);
  return (
    <>
      <Mood view={view} city={{ ...city, own }} />
      <h4>Citizens: {city.size}</h4>
      <p className="note">
        {city.size - working - own.idle} on the land, {working} in jobs
        {own.idle > 0 && `, ${own.idle} with nothing to do`}. When the land is full, people fill open jobs by
        themselves.
      </p>
      {open.length === 0 && (
        <p className="note">A library or a market gives your citizens their first jobs.</p>
      )}
      {open.map((k) => {
        const n = own.chosen[k] ?? 0;
        const now = own.specialists[k] ?? 0;
        return (
          <div key={k} className="row stepper">
            <div>
              <strong>{SPECIALISTS[k].plural}</strong>
              <span>{bonus(specialistYields(k, view.you.era)).join(', ')} each</span>
              <em>
                {now} of {own.slots[k]} jobs filled
              </em>
            </div>
            <button
              type="button"
              aria-label={`Fewer ${SPECIALISTS[k].plural.toLowerCase()}`}
              disabled={locked || n === 0}
              onClick={() => set({ ...own.chosen, [k]: n - 1 })}
            >
              −
            </button>
            <output>{n}</output>
            <button
              type="button"
              aria-label={`More ${SPECIALISTS[k].plural.toLowerCase()}`}
              disabled={locked || n >= own.slots[k]! || asked >= city.size}
              onClick={() => set({ ...own.chosen, [k]: n + 1 })}
            >
              +
            </button>
          </div>
        );
      })}
    </>
  );
}

function Trade(props: { view: View; city: ViewCity; own: Own; locked: boolean; send: Send }) {
  const { view, city, own, locked, send } = props;
  const { used, limit } = view.you.routes;
  const total = (y: Partial<YieldSet>) => Object.values(y).reduce((a, b) => a + b, 0);
  const partners = tradePartners(view, city).sort((a, b) => total(b.yields) - total(a.yields));
  const full = used >= limit && own.trade === null;
  return (
    <>
      <h4>
        Trade routes in use: {used} of {limit}
      </h4>
      <p className="note">
        {limit === 0
          ? 'Learn Currency to open your first trade route.'
          : full
            ? 'All your routes are in use. End one in another city, or build a harbour or caravanserai.'
            : 'Each city can send one route. Foreign trade brings gold and science. Trade at home brings food and production.'}
      </p>
      {own.incoming > 0 && (
        <p className="note">
          {plural(own.incoming, 'foreign route')} ending here: +{own.incoming * HOST_GOLD} gold.
        </p>
      )}
      {partners.length === 0 && (
        <p className="note">No known city at peace with you is within {tradeRange(view.you.techs)} tiles.</p>
      )}
      {partners.map(({ city: to, foreign, road, yields }) => {
        const chosen = own.trade === to.id;
        return (
          <button
            type="button"
            key={to.id}
            className="row"
            aria-pressed={chosen}
            disabled={locked || full}
            onClick={() => send({ type: 'trade', city: city.id, to: chosen ? null : to.id })}
          >
            <strong>{to.name}</strong>
            <span>
              {foreign
                ? isSeat(to.owner)
                  ? CIVS[view.players[to.owner]!.civ].name
                  : 'Independent town'
                : 'Your own city'}
              {road > 0 && `, by ${road === 2 ? 'railway' : 'road'}`}
            </span>
            <em>
              {bonus(yields).join(', ')}
              {chosen && (own.route === to.id ? ' · trading, tap to end' : ' · starts when the turn ends')}
              {!chosen && own.route === to.id && ' · ends when the turn ends'}
            </em>
          </button>
        );
      })}
    </>
  );
}

function About({
  view,
  city,
  own,
  canFilm,
  film,
}: {
  view: View;
  city: ViewCity;
  own: Own;
  canFilm: (id: WonderId) => boolean;
  film: (id: WonderId) => void;
}) {
  const quarters = districtsOf(view, city);
  return (
    <>
      <p className="note">
        {city.hp}/{city.maxHp} health
        {city.capital && ' · your capital'}
      </p>
      {city.wonders?.map((id) => (
        <Fragment key={id}>
          <Landmark id={id} />
          {canFilm(id) && (
            <button type="button" className="quietlink" onClick={() => film(id)}>
              Watch {WONDERS[id].name} rise again
            </button>
          )}
        </Fragment>
      ))}
      {(own.received.food > 0 || own.received.production > 0) && (
        <p className="note">Your small towns send {gainsText({ ...own.received })} here each turn.</p>
      )}
      <div className="meters">
        <span>Borders</span>
        <Progress
          share={own.culture / own.cultureNeeded}
          note={turnsLeft(own.cultureNeeded, own.culture, own.yields.culture)}
        />
      </div>
      {view.you.companies.own
        .filter((c) => c.city === city.id)
        .map((c) => (
          <p key={c.good} className="note">
            The {COMPANIES[c.good].name} is run from here: {bonus(c.yields).join(', ') || 'at a standstill'}.
          </p>
        ))}
      {own.people.length > 0 && (
        <p className="note">Home of {own.people.map((id) => PEOPLE[id].name).join(', ')}.</p>
      )}
      {own.treasures.length > 0 && (
        <p className="note">On display: {own.treasures.map((id) => TREASURES[id].name).join(', ')}.</p>
      )}
      {city.followers?.map((f, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: several countries not met yet look the same
        <p key={n} className="note">
          {Math.round(f.share)}% of the people follow beliefs from{' '}
          {f.seat === null ? 'a country you have not met' : ownerLook(view, f.seat).name}.
          {f.share >= SHARED_FROM && ` That brings the city ${HOST_CULTURE} culture.`}
        </p>
      ))}
      {quarters.length > 0 && <h4>Districts: {quarters.length}</h4>}
      {quarters.map((d) => (
        <div key={d.id} className="row">
          <strong>{DISTRICTS[d.id].name}</strong>
          <em>
            {d.runs
              ? gainsText(districtGains(view, hostOf(city), d.id, d.at, view.you.techs))
              : view.tiles[d.at]?.fl
                ? 'Under water'
                : 'In ruins, and being repaired'}
          </em>
        </div>
      ))}
      <h4>Buildings: {own.buildings.length}</h4>
      {own.buildings.length === 0 && <p className="note">Nothing built yet.</p>}
      {own.buildings.map((b) => (
        <div key={b} className="row">
          <strong>{BUILDINGS[b].name}</strong>
          <em>
            {itemBlurb(`building:${b}`, !!view.climate)}
            {BUILDINGS[b].uses && view.you.grid.share < 1 && (
              <>. Works at {Math.round(runsAt(b, view.you.grid.share) * 100)}% for lack of power</>
            )}
          </em>
        </div>
      ))}
    </>
  );
}

/** A wonder with its true story. */
const Landmark = ({ id }: { id: WonderId }) => (
  <article className="row landmark">
    <strong>{WONDERS[id].name}</strong>
    <span>{WONDERS[id].place}</span>
    <p>{WONDERS[id].story}</p>
    <em>{wonderEffects(id)}</em>
  </article>
);
