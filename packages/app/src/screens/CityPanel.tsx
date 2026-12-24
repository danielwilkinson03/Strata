import {
  type Action,
  BUILDINGS,
  CIVS,
  type Happiness,
  HOST_GOLD,
  type Item,
  type Jobs,
  MOODS,
  parseItem,
  SETTINGS,
  SPECIALIST_IDS,
  SPECIALISTS,
  specialistYields,
  tradePartners,
  tradeRange,
  UNITS,
  type View,
  type ViewCity,
  WONDER_IDS,
  WONDERS,
  type WonderDef,
  type WonderId,
  type Yields,
} from '@strata/engine';
import { itemName, plural, signed } from '../text.ts';

type Send = (a: Action) => Promise<boolean>;
type Own = NonNullable<ViewCity['own']>;
export type CityTab = 'build' | 'people' | 'trade' | 'about';

const turnsLeft = (cost: number, done: number, rate: number): string =>
  done >= cost
    ? 'ready'
    : rate <= 0
      ? 'stopped'
      : plural(Math.max(1, Math.ceil((cost - done) / rate)), 'turn');
const bonus = (y: Partial<Yields> | undefined, mark = ''): string[] =>
  Object.entries(y ?? {}).map(([k, n]) => `+${n}${mark} ${k}`);

export function itemBlurb(item: Item): string {
  const { unit, building, wonder } = parseItem(item);
  if (unit) {
    const u = UNITS[unit];
    if (u.can?.includes('found')) return 'Founds a new city. Uses 1 citizen.';
    if (u.can?.includes('improve')) return 'Improves the land around your cities.';
    return `Strength ${u.strength}${u.ranged ? `, ranged ${u.ranged.strength}` : ''}, moves ${u.moves}`;
  }
  if (wonder) return wonderEffects(wonder);
  const b = BUILDINGS[building!];
  return [
    ...bonus(b.yields),
    ...bonus(b.percent, '%'),
    ...(b.happiness ? [`+${b.happiness} happiness`] : []),
    ...(b.defence ? [`+${b.defence} defence`] : []),
    ...(b.routes ? [`+${plural(b.routes, 'trade route')}`] : []),
    ...SPECIALIST_IDS.flatMap((k) =>
      b.slots?.[k] ? [`room for ${plural(b.slots[k], SPECIALISTS[k].name.toLowerCase())}`] : [],
    ),
    ...(b.upkeep ? [`costs ${b.upkeep} gold a turn`] : []),
  ].join(', ');
}

export function wonderEffects(id: WonderId): string {
  const w: WonderDef = WONDERS[id];
  const everywhere = [
    ...bonus(w.everywhere),
    ...bonus(w.everywherePercent, '%'),
    ...(w.happinessEverywhere ? [`+${w.happinessEverywhere} happiness`] : []),
    ...(w.defenceEverywhere ? [`+${w.defenceEverywhere} defence`] : []),
    ...(w.growth ? [`${w.growth}% faster growth`] : []),
  ];
  return [
    ...bonus(w.yields),
    ...bonus(w.percent, '%'),
    ...(w.happiness ? [`+${w.happiness} happiness`] : []),
    ...(w.defence ? [`+${w.defence} defence`] : []),
    ...(w.routes ? [`+${plural(w.routes, 'trade route')}`] : []),
    ...(w.gift?.science ? ['a leap in research'] : []),
    ...(w.gift?.gold ? ['a gift of gold'] : []),
    ...(everywhere.length ? [`in every city: ${everywhere.join(', ')}`] : []),
  ].join(', ');
}

/** The strip at the bottom of the map when a city is selected. */
export function CityCard(props: {
  view: View;
  city: ViewCity;
  locked: boolean;
  send: Send;
  onOpen: (tab: CityTab) => void;
}) {
  const { view, city, locked, send, onOpen } = props;
  const { own } = city;
  if (!own)
    return (
      <section className="card">
        <h3>{city.name}</h3>
        <p>
          {view.players[city.owner] && `${CIVS[view.players[city.owner]!.civ].name} · `}size {city.size} ·{' '}
          {city.hp}/{city.maxHp} health
        </p>
        {city.wonders && <p className="status">{city.wonders.map((w) => WONDERS[w].name).join(', ')}</p>}
      </section>
    );
  const y = own.yields;
  const cost = own.options.find((o) => o.item === own.making)?.cost;
  const done = own.making ? (own.stock[own.making] ?? 0) : 0;
  return (
    <section className="card">
      <h3>
        {city.name} <small>size {city.size}</small>{' '}
        <button
          type="button"
          className="mood"
          data-mood={own.happiness.mood}
          onClick={() => onOpen('people')}
        >
          {MOODS[own.happiness.mood].name} {signed(own.happiness.total)}
        </button>
      </h3>
      <p>
        Food {signed(own.surplus)} · Production {y.production} · Gold {y.gold} · Science {y.science} · Culture{' '}
        {y.culture}
      </p>
      <div className="meters">
        <span>Growth</span>
        <Meter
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
          <Meter
            share={own.paid ? 1 : done / cost}
            note={own.paid ? 'paid for, ready next turn' : turnsLeft(cost, done, y.production)}
          />
        ) : (
          <span className="note">Spare production becomes gold</span>
        )}
      </div>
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
        <button type="button" onClick={() => onOpen('about')}>
          City
        </button>
      </div>
    </section>
  );
}

const Meter = ({ share, note }: { share: number; note: string }) => (
  <span className="progress">
    <i style={{ width: `${Math.min(100, share * 100)}%` }} />
    <b>{note}</b>
  </span>
);

const TABS: [CityTab, string][] = [
  ['build', 'Build'],
  ['people', 'People'],
  ['trade', 'Trade'],
  ['about', 'Overview'],
];

/** Everything about running one city. Goes inside a sheet. */
export function CityPanel(props: {
  view: View;
  city: ViewCity;
  own: Own;
  tab: CityTab;
  onTab: (tab: CityTab) => void;
  locked: boolean;
  send: Send;
  onClose: () => void;
}) {
  const { view, city, own, tab, onTab, locked, send, onClose } = props;
  return (
    <>
      <div className="tabs" role="tablist">
        {TABS.map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => onTab(id)}>
            {name}
          </button>
        ))}
      </div>
      {tab === 'build' && (
        <Build
          view={view}
          city={city}
          own={own}
          locked={locked}
          pick={(item) => {
            void send({ type: 'produce', city: city.id, item });
            onClose();
          }}
        />
      )}
      {tab === 'people' && <People view={view} city={city} own={own} locked={locked} send={send} />}
      {tab === 'trade' && <Trade view={view} city={city} own={own} locked={locked} send={send} />}
      {tab === 'about' && <About city={city} own={own} />}
    </>
  );
}

const KINDS = [
  ['building', 'Buildings'],
  ['wonder', 'World wonders'],
  ['unit', 'Units'],
] as const;

function Build(props: { view: View; city: ViewCity; own: Own; locked: boolean; pick: (i: Item) => void }) {
  const { view, own, locked, pick } = props;
  const built = new Map(view.wonders.map((w) => [w.id, w]));
  const offered = new Set(own.options.map((o) => o.item));
  const elsewhere = WONDER_IDS.filter(
    (id) => view.you.techs.includes(WONDERS[id].tech) && !offered.has(`wonder:${id}`),
  );
  return (
    <>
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
            {rows.map(({ item, cost }) => (
              <button
                type="button"
                key={item}
                className="row"
                data-kind={kind}
                aria-pressed={own.making === item}
                disabled={locked}
                onClick={() => pick(item)}
              >
                <strong>{itemName(item)}</strong>
                <span>{turnsLeft(cost, own.stock[item] ?? 0, own.yields.production)}</span>
                <em>{itemBlurb(item)}</em>
              </button>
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

const PARTS: Record<keyof Happiness['parts'], string> = {
  base: 'A place to call home',
  luxuries: 'Luxuries on your land',
  buildings: 'Buildings',
  wonders: 'Wonders',
  people: 'Crowding',
  empire: 'Running many cities',
  war: 'Tired of war',
};
const EFFECT: Record<Happiness['mood'], string> = {
  joyful: 'The city works 10% better and grows 20% faster.',
  content: 'The city works as normal.',
  unhappy: 'The city works 15% worse and grows at half speed.',
  unrest: 'The city works 35% worse and does not grow.',
};

function People(props: { view: View; city: ViewCity; own: Own; locked: boolean; send: Send }) {
  const { view, city, own, locked, send } = props;
  const working = SPECIALIST_IDS.reduce((n, k) => n + (own.specialists[k] ?? 0), 0);
  const asked = SPECIALIST_IDS.reduce((n, k) => n + (own.chosen[k] ?? 0), 0);
  const set = (jobs: Jobs) => send({ type: 'specialists', city: city.id, jobs });
  const open = SPECIALIST_IDS.filter((k) => own.slots[k]);
  return (
    <>
      <h4>
        Happiness: {MOODS[own.happiness.mood].name} ({signed(own.happiness.total)})
      </h4>
      <p className="note">{EFFECT[own.happiness.mood]}</p>
      <dl className="sums">
        {(Object.keys(PARTS) as (keyof Happiness['parts'])[])
          .filter((k) => own.happiness.parts[k])
          .map((k) => (
            <div key={k}>
              <dt>{PARTS[k]}</dt>
              <dd>{signed(own.happiness.parts[k])}</dd>
            </div>
          ))}
      </dl>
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
  const total = (y: Partial<Yields>) => Object.values(y).reduce((a, b) => a + b, 0);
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
      {partners.map(({ city: to, foreign, yields }) => {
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
            <span>{foreign ? CIVS[view.players[to.owner]!.civ].name : 'Your own city'}</span>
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

function About({ city, own }: { city: ViewCity; own: Own }) {
  return (
    <>
      <p className="note">
        {city.hp}/{city.maxHp} health
        {city.capital && ' · your capital'}
      </p>
      {city.wonders?.map((id) => (
        <Landmark key={id} id={id} />
      ))}
      <h4>Buildings: {own.buildings.length}</h4>
      {own.buildings.length === 0 && <p className="note">Nothing built yet.</p>}
      {own.buildings.map((b) => (
        <div key={b} className="row">
          <strong>{BUILDINGS[b].name}</strong>
          <em>{itemBlurb(`building:${b}`)}</em>
        </div>
      ))}
    </>
  );
}

/** A wonder with its true story. */
export const Landmark = ({ id }: { id: WonderId }) => (
  <article className="row landmark">
    <strong>{WONDERS[id].name}</strong>
    <span>{WONDERS[id].place}</span>
    <p>{WONDERS[id].story}</p>
    <em>{wonderEffects(id)}</em>
  </article>
);
