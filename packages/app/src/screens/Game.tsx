import {
  type Action,
  BUILDINGS,
  CIVS,
  canImprove,
  ERAS,
  IMPROVEMENTS,
  type ImprovementId,
  itemCost,
  movesOf,
  parseItem,
  researchCost,
  TECHS,
  terrainDef,
  UNITS,
  type View,
  type ViewCity,
  type ViewUnit,
} from '@strata/engine';
import type { MatchUpdate } from '@strata/match';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapView, type Selection } from '../map/MapView.ts';
import { targets } from '../map/reach.ts';
import { itemName, newsFor, orderText, plural, signed, yearText } from '../text.ts';
import { ServiceOrders, strengthText, UnitService } from './game/UnitService.tsx';

type Panel = 'research' | 'production' | 'players' | 'news' | null;
interface Props {
  match: MatchUpdate;
  act: (turn: number, action: Action) => Promise<boolean>;
  onLeave: () => void;
}

const needsOrders = (view: View): ViewUnit[] => view.units.filter((u) => u.owner === view.seat && !u.order);
const studyTime = (view: View, cost: number, done: number): string =>
  view.you.income.science > 0
    ? turnsLeft(cost, done, view.you.income.science)
    : 'starts with your first city';
const turnsLeft = (cost: number, done: number, rate: number): string =>
  rate <= 0 ? 'stopped' : plural(Math.max(1, Math.ceil((cost - done) / rate)), 'turn');

export function Game({ match, act, onLeave }: Props) {
  const { view } = match;
  const { you } = view;
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapView | null>(null);
  const seenTurn = useRef(0);
  const [selection, setSelection] = useState<Selection>({});
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);
  const locked = you.confirmed || !!view.ending || busy;

  const send = useCallback((action: Action) => act(view.turn, action), [act, view.turn]);

  const unit = view.units.find((u) => u.id === selection.unit);
  const city = view.cities.find((c) => c.id === selection.city);
  const mine = unit?.owner === view.seat ? unit : undefined;

  // The map keeps one tap handler for its whole life, so it reads the latest state through this.
  const tap = useRef<(tile: number) => void>(() => {});
  tap.current = (tile) => {
    if (mine && !locked && tile !== mine.at) {
      const own =
        view.units.some((u) => u.owner === view.seat && u.at === tile) ||
        view.cities.some((c) => c.own && c.at === tile);
      if (!own) {
        const shoot = targets(view, mine).includes(tile);
        const how = !shoot ? 'move' : UNITS[mine.type].nuke ? 'nuke' : 'shoot';
        void send({ type: 'order', unit: mine.id, order: { do: how, to: tile } });
        return;
      }
    }
    // Tapping the same place again steps through everything standing there.
    const here: Selection[] = [
      ...view.units.filter((u) => u.at === tile).map((u) => ({ unit: u.id })),
      ...view.cities.filter((c) => c.at === tile).map((c) => ({ city: c.id })),
    ];
    if (here.length > 1 && view.cities.some((c) => c.at === tile)) here.unshift(here.pop()!);
    const now = here.findIndex((s) => (s.unit ?? s.city) === (selection.unit ?? selection.city));
    setPrevious(mine && here.length ? mine.id : null);
    setSelection(here[(now + 1) % here.length] ?? {});
  };
  /** The unit that was selected before tapping a friendly tile, so it can still be sent there. */
  const [previous, setPrevious] = useState<string | null>(null);

  useEffect(() => {
    const m = new MapView(host.current!, (tile) => tap.current(tile));
    map.current = m;
    // A fresh map has not been pointed at anything yet.
    seenTurn.current = 0;
    if (new URLSearchParams(location.search).has('test'))
      Object.assign(window, {
        strataTest: { screenOf: (t: number) => m.screenOf(t), view: () => latest.current },
      });
    return () => m.destroy();
  }, []);
  const latest = useRef(view);
  latest.current = view;
  useEffect(() => map.current?.show(view, selection), [view, selection]);

  const focus = useCallback((s: Selection, at: number) => {
    setSelection(s);
    setPrevious(null);
    map.current?.centreOn(at);
  }, []);

  // A new turn opens on whatever needs attention, with the news of what happened.
  useEffect(() => {
    if (seenTurn.current === view.turn) return;
    const first = seenTurn.current === 0;
    seenTurn.current = view.turn;
    const next = needsOrders(view)[0];
    const home = view.cities.find((c) => c.own) ?? view.units.find((u) => u.owner === view.seat);
    if (next) focus({ unit: next.id }, next.at);
    else if (first && home) focus({}, home.at);
    else setSelection({});
    setPanel(null);
  }, [view, focus]);

  const news = useMemo(
    () => you.events.filter((e) => e.turn === view.turn - 1).flatMap((e) => newsFor(e, view) ?? []),
    [you.events, view],
  );
  const [read, setRead] = useState(0);
  const showNews = news.length > 0 && read !== view.turn && panel === null;

  const idle = needsOrders(view);
  const idleCity = view.cities.find((c) => c.own && !c.own.making);
  const others = idle.filter((u) => u.id !== mine?.id);
  const waiting = match.waitingFor.filter((s) => s !== view.seat).map((s) => view.players[s]!.name);

  const next = (() => {
    if (view.ending) return { text: 'Match over', go: undefined };
    if (you.confirmed)
      return { text: waiting.length ? `Waiting for ${waiting.join(', ')}` : 'Ending turn…', go: undefined };
    if (!you.research && you.choices.length)
      return { text: 'Choose research', go: () => setPanel('research') };
    if (idleCity)
      return {
        text: 'Choose production',
        go: () => {
          focus({ city: idleCity.id }, idleCity.at);
          setPanel('production');
        },
      };
    const unitNext = others[0] ?? idle[0];
    if (unitNext) return { text: 'Next unit', go: () => focus({ unit: unitNext.id }, unitNext.at) };
    return {
      text: 'End turn',
      primary: true,
      go: async () => {
        setBusy(true);
        await send({ type: 'confirm' });
        setBusy(false);
      },
    };
  })();
  const canEnd = !you.confirmed && !view.ending && next.text !== 'End turn';

  return (
    <div className="game">
      <div className="map" ref={host} />
      <header className="top">
        <button type="button" className="icon" aria-label="Leave match" onClick={onLeave}>
          ‹
        </button>
        <div className="when">
          <strong>{yearText(view.year)}</strong>
          <span>
            Turn {view.turn}/{view.turnLimit}
          </span>
        </div>
        <Stat label="Gold" value={Math.floor(you.gold)} change={you.income.gold} />
        <Stat label="Science" value={signed(you.income.science)} />
        <button type="button" className="chip" onClick={() => setPanel('players')}>
          Rivals
        </button>
      </header>
      <button type="button" className="research" onClick={() => setPanel('research')}>
        {you.research ? (
          <>
            <span>{TECHS[you.research].name}</span>
            <Progress
              share={(you.progress[you.research] ?? 0) / researchCost(you.research, view.speed)}
              note={studyTime(view, researchCost(you.research, view.speed), you.progress[you.research] ?? 0)}
            />
          </>
        ) : (
          <span>{you.choices.length ? 'No research chosen' : 'All research complete'}</span>
        )}
      </button>

      {showNews && (
        <section className="news">
          <header>
            <h3>Since last turn</h3>
            <button type="button" className="icon" aria-label="Close news" onClick={() => setRead(view.turn)}>
              ×
            </button>
          </header>
          <ul>
            {news.slice(0, 4).map((n, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: news never reorders within a turn
              <li key={i} data-tone={n.tone}>
                <button
                  type="button"
                  disabled={n.at === undefined}
                  onClick={() => map.current?.centreOn(n.at!)}
                >
                  {n.text}
                </button>
              </li>
            ))}
          </ul>
          {news.length > 4 && (
            <button type="button" className="more" onClick={() => setPanel('news')}>
              {news.length - 4} more
            </button>
          )}
        </section>
      )}

      <footer className="bottom">
        {mine && !view.ending && (
          <UnitCard
            key={mine.id}
            view={view}
            unit={mine}
            locked={locked}
            send={send}
            onClose={() => setSelection({})}
          />
        )}
        {unit && !mine && (
          <section className="card">
            <h3>{UNITS[unit.type].name}</h3>
            <p>
              {view.players[unit.owner]!.name} · {CIVS[view.players[unit.owner]!.civ].name} · {unit.hp}/100
              health
            </p>
          </section>
        )}
        {city && (
          <CityCard view={view} city={city} locked={locked} onProduce={() => setPanel('production')} />
        )}
        {previous && previous !== unit?.id && (unit || city) && !locked && (
          <button
            type="button"
            className="chip send"
            onClick={() => {
              void send({ type: 'order', unit: previous, order: { do: 'move', to: (unit ?? city)!.at } });
              setPrevious(null);
            }}
          >
            Send {UNITS[view.units.find((u) => u.id === previous)?.type ?? 'warrior'].name} here
          </button>
        )}
        <div className="end">
          {canEnd && (
            <button type="button" className="chip" disabled={busy} onClick={() => send({ type: 'confirm' })}>
              End turn now
            </button>
          )}
          <button
            type="button"
            className={next.primary ? 'next primary' : 'next'}
            disabled={!next.go || busy}
            onClick={next.go}
          >
            {next.text}
          </button>
        </div>
      </footer>

      {panel === 'research' && (
        <Sheet title="Research" onClose={() => setPanel(null)}>
          {you.choices.map((c) => (
            <button
              type="button"
              key={c.tech}
              className="row"
              aria-pressed={you.research === c.tech}
              disabled={locked}
              onClick={() => {
                void send({ type: 'research', tech: c.tech });
                setPanel(null);
              }}
            >
              <strong>{TECHS[c.tech].name}</strong>
              <span>
                {ERAS[TECHS[c.tech].era]!.name} · {studyTime(view, c.cost, you.progress[c.tech] ?? 0)}
              </span>
              <em>{unlocks(c.tech)}</em>
            </button>
          ))}
        </Sheet>
      )}
      {panel === 'production' && city?.own && (
        <Sheet title={`${city.name}: production`} onClose={() => setPanel(null)}>
          {city.own.options.map(({ item, cost }) => (
            <button
              type="button"
              key={item}
              className="row"
              aria-pressed={city.own!.making === item}
              disabled={locked}
              onClick={() => {
                void send({ type: 'produce', city: city.id, item });
                setPanel(null);
              }}
            >
              <strong>{itemName(item)}</strong>
              <span>{turnsLeft(cost, city.own!.stock[item] ?? 0, city.own!.yields.production)}</span>
              <em>{itemBlurb(item)}</em>
            </button>
          ))}
        </Sheet>
      )}
      {panel === 'news' && (
        <Sheet title="Since last turn" onClose={() => setPanel(null)}>
          {news.map((n, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: news never reorders within a turn
            <p key={i} className="line" data-tone={n.tone}>
              {n.text}
            </p>
          ))}
        </Sheet>
      )}
      {panel === 'players' && (
        <Sheet title="Rivals" onClose={() => setPanel(null)}>
          <Players view={view} locked={locked} send={send} />
        </Sheet>
      )}
      {view.ending && panel === null && (
        <Sheet title={view.ending.winner === view.seat ? 'Victory' : 'The match is over'} onClose={onLeave}>
          <p>
            {view.players[view.ending.winner]!.name} of {CIVS[view.players[view.ending.winner]!.civ].name}{' '}
            {view.ending.reason === 'time' ? 'has the highest score.' : 'is the last country standing.'}
          </p>
          {[...view.players]
            .sort((a, b) => view.ending!.scores[b.seat]! - view.ending!.scores[a.seat]!)
            .map((p) => (
              <div key={p.seat} className="row">
                <strong>{p.name}</strong>
                <span>
                  {CIVS[p.civ].name} · {view.ending!.scores[p.seat]}
                </span>
              </div>
            ))}
        </Sheet>
      )}
    </div>
  );
}

function unlocks(tech: string): string {
  const names = [...Object.values(UNITS), ...Object.values(BUILDINGS), ...Object.values(IMPROVEMENTS)]
    .filter((d) => d.tech === tech)
    .map((d) => d.name);
  return names.length ? `Unlocks ${names.join(', ')}` : 'Leads to later discoveries';
}
function itemBlurb(item: Parameters<typeof itemCost>[0]): string {
  const { unit, building } = parseItem(item);
  if (unit) {
    const u = UNITS[unit];
    if (u.can?.includes('found')) return 'Founds a new city. Uses 1 citizen.';
    if (u.can?.includes('improve')) return 'Improves the land around your cities.';
    const text = strengthText(unit);
    return `${text[0]!.toUpperCase()}${text.slice(1)}${u.moves ? `, ${plural(u.moves, 'move')}` : ''}`;
  }
  const b = BUILDINGS[building!];
  const parts = [
    ...Object.entries(b.yields ?? {}).map(([k, n]) => `+${n} ${k}`),
    ...Object.entries(b.percent ?? {}).map(([k, n]) => `+${n}% ${k}`),
    ...(b.defence ? [`+${b.defence} defence`] : []),
    ...(b.upkeep ? [`costs ${b.upkeep} gold a turn`] : []),
  ];
  return parts.join(', ');
}

const Stat = ({ label, value, change }: { label: string; value: number | string; change?: number }) => (
  <div className="stat">
    <span>{label}</span>
    <strong>
      {value}
      {change !== undefined && <small>{signed(Math.round(change))}</small>}
    </strong>
  </div>
);
const Progress = ({ share, note }: { share: number; note: string }) => (
  <span className="progress">
    <i style={{ width: `${Math.min(100, share * 100)}%` }} />
    <b>{note}</b>
  </span>
);

function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="sheet" role="dialog" aria-label={title}>
      <button type="button" className="backdrop" aria-label="Close" onClick={onClose} />
      <section>
        <header>
          <h3>{title}</h3>
          <button type="button" className="icon" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="list">{children}</div>
      </section>
    </div>
  );
}

function UnitCard(props: {
  view: View;
  unit: ViewUnit;
  locked: boolean;
  send: (a: Action) => Promise<boolean>;
  onClose: () => void;
}) {
  const { view, unit, locked } = props;
  const def = UNITS[unit.type];
  const tile = view.tiles[unit.at]!;
  const [sure, setSure] = useState(false);
  const order = (o: Extract<Action, { type: 'order' }>['order']) =>
    props.send({ type: 'order', unit: unit.id, order: o });
  const inCity = view.cities.some((c) => c.at === unit.at);
  const jobs =
    def.can?.includes('improve') && tile.o === view.seat && !inCity
      ? (Object.keys(IMPROVEMENTS) as ImprovementId[]).filter((k) => canImprove(tile, k, view.you.techs))
      : [];
  return (
    <section className="card">
      <h3>{def.name}</h3>
      <p>
        {unit.hp}/100 health
        {def.moves > 0 && ` · ${plural(movesOf(unit), 'move')}`}
        {def.kind === 'military' && ` · ${strengthText(unit.type)}`}
      </p>
      <p className="status">{orderText(unit.order)}</p>
      {tile.x && (
        <p data-tone="bad">Nuclear fallout: 10 damage a turn here, for {plural(tile.x, 'more turn')}.</p>
      )}
      <UnitService view={view} unit={unit} locked={locked} send={props.send} />
      <div className="actions">
        {unit.order ? (
          <button type="button" disabled={locked} onClick={() => order(null)}>
            Cancel
          </button>
        ) : (
          <>
            {def.can?.includes('found') && !terrainDef(tile.t).water && (
              <button type="button" className="gold" disabled={locked} onClick={() => order({ do: 'found' })}>
                Found city
              </button>
            )}
            {jobs.map((k) => (
              <button
                type="button"
                key={k}
                className="gold"
                disabled={locked}
                onClick={() => order({ do: 'improve', what: k })}
              >
                Build {IMPROVEMENTS[k].name.toLowerCase()}
              </button>
            ))}
            <ServiceOrders view={view} unit={unit} locked={locked} order={order} />
            <button type="button" disabled={locked} onClick={() => order({ do: 'wait' })}>
              Wait
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={() => (sure ? order({ do: 'disband' }) : setSure(true))}
            >
              {sure ? 'Tap again to dismiss' : 'Dismiss'}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function CityCard({
  view,
  city,
  locked,
  onProduce,
}: {
  view: View;
  city: ViewCity;
  locked: boolean;
  onProduce: () => void;
}) {
  const { own } = city;
  if (!own)
    return (
      <section className="card">
        <h3>{city.name}</h3>
        <p>
          {CIVS[view.players[city.owner]!.civ].name} · size {city.size} · {city.hp}/{city.maxHp} health
        </p>
      </section>
    );
  const cost = own.making && itemCost(own.making, view.speed);
  return (
    <section className="card">
      <h3>
        {city.name} <small>size {city.size}</small>
      </h3>
      <p>
        Food {signed(own.surplus)} · Production {own.yields.production} · Science {own.yields.science} · Gold{' '}
        {own.yields.gold}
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
        <button type="button" className="gold" disabled={locked} onClick={onProduce}>
          {own.making ? 'Change production' : 'Choose production'}
        </button>
      </div>
    </section>
  );
}

function Players({
  view,
  locked,
  send,
}: {
  view: View;
  locked: boolean;
  send: (a: Action) => Promise<boolean>;
}) {
  const { declare, peace } = view.you.plan;
  const me = view.players[view.seat]!;
  return (
    <>
      <div className="row">
        <strong>{me.name} (you)</strong>
        <span>
          {CIVS[me.civ].name} · score {me.score}
        </span>
      </div>
      {view.players
        .filter((p) => p.seat !== view.seat)
        .map((p) => {
          const war = declare.includes(p.seat);
          const offered = peace.includes(p.seat);
          return (
            <div key={p.seat} className="row">
              <strong>
                {p.name}
                {p.kind === 'bot' && ' · bot'}
              </strong>
              <span>
                {CIVS[p.civ].name} ·{' '}
                {!p.alive ? 'out of the match' : p.met ? `score ${p.score}` : 'not met yet'}
              </span>
              {p.met && p.alive && !view.ending && (
                <div className="actions">
                  <em>{p.atWar ? (p.offersPeace ? 'At war, offers peace' : 'At war') : 'At peace'}</em>
                  {p.atWar ? (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => send({ type: 'offer-peace', seat: p.seat, on: !offered })}
                    >
                      {offered ? 'Withdraw offer' : p.offersPeace ? 'Accept peace' : 'Offer peace'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={war ? '' : 'danger'}
                      disabled={locked}
                      onClick={() => send({ type: 'declare-war', seat: p.seat, on: !war })}
                    >
                      {war ? 'Cancel declaration' : 'Declare war'}
                    </button>
                  )}
                </div>
              )}
              {war && <em>War starts when this turn ends. They get one turn of warning.</em>}
              {offered && <em>They will see your offer when this turn ends.</em>}
            </div>
          );
        })}
    </>
  );
}
