/**
 * What independent towns ask for. A request goes to every country that has met the town, and is the same for
 * all of them. Whoever does it before time runs out is thanked, however many others do it too, so nobody has
 * to be first. A town chooses from what lies around it and the calendar, never from what a country owns or
 * plans, so a request gives nothing away. Everything here is settled when the turn ends.
 */
import { tell } from '../combat.ts';
import { BUILDINGS, type BuildingId, buildingFor } from '../content/buildings.ts';
import { techDef } from '../content/techs.ts';
import { type ResourceId, resourceDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { distance } from '../hex.ts';
import { type Rng, randomInt } from '../rng.ts';
import { atWar, isMilitary, scaled } from '../rules.ts';
import { goodsOf } from '../supply.ts';
import type { Agreed } from '../turn/deals.ts';
import type { ActionError, GameState, Town, ViewTown } from '../types.ts';
import { calendarEra, townOf } from './owners.ts';

export type AskKind = 'trade' | 'camp' | 'goods' | 'building' | 'person' | 'guard';

/** What exactly is asked for. */
export type Wish =
  /** Run a trade route to the town. */
  | { kind: 'trade' }
  /** Clear this raider camp. Only one country can, so the request ends with the camp. */
  | { kind: 'camp'; at: number }
  /** Lend it a source of a luxury for a while. */
  | { kind: 'goods'; resource: ResourceId }
  /** Finish this building, or the country's own version of it, in any city, so the town can learn from it. */
  | { kind: 'building'; building: BuildingId }
  /** Welcome a great person. */
  | { kind: 'person' }
  /** Keep a soldier near the town for a few turns in a row. */
  | { kind: 'guard' };

export type Ask = Wish & {
  /** The last turn on which it can be done. */
  until: number;
  /** Seats that did it. Each is told only about itself. */
  done: number[];
  /** For `guard`: turns in a row each seat has kept watch. */
  watch: number[];
};

/** Standing for doing what a town asked. */
export const ASK_THANKS = 45;
/** How near the town a camp has to be to worry it, and a soldier to keep watch over it. */
export const CAMP_NEAR = 9;
export const GUARD_NEAR = 2;

const OPEN = 24;
const REST = 10;
const LOAN = 15;
const GRATEFUL = 30;
export const guardTurns = (speed: GameState['speed']): number => Math.max(2, scaled(4, speed));
export const loanTurns = (speed: GameState['speed']): number => scaled(LOAN, speed);

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function raise(t: Town, seat: number, by: number): void {
  t.standing[seat] = round1(t.standing[seat]! + by);
}

/** The turn until which a town remembers a country's help, or 0. Until then its goodwill fades half as fast. */
export const gratefulUntil = (state: Pick<GameState, 'speed' | 'turn'>, t: Town, seat: number): number => {
  const until = t.helped[seat]! + scaled(GRATEFUL, state.speed);
  return t.helped[seat]! > 0 && until >= state.turn ? until : 0;
};

/** The first turn after a match, or a rest, on which a town may ask for something. */
export const nextAsk = (state: Pick<GameState, 'speed' | 'turn'>, rng: Rng): number =>
  state.turn + scaled(REST, state.speed) + randomInt(rng, scaled(REST, state.speed) + 1);

/** Whether a request concerns this country: it knows the town, and the two are at peace. */
const concerns = (state: GameState, t: Town, seat: number): boolean =>
  state.players[seat]!.alive && t.met.includes(seat) && !atWar(state, seat, t.owner);

function thank(state: GameState, t: Town, seat: number): void {
  const ask = t.ask!;
  ask.done.push(seat);
  t.helped[seat] = state.turn;
  raise(t, seat, ASK_THANKS);
  tell(state, seat, {
    type: 'town-thanks',
    town: t.id,
    amount: ASK_THANKS,
    at: state.cities[t.city]!.at,
  } as never);
}

/** Called when a country clears a camp, for the towns that asked for just that. */
export function campCleared(state: GameState, seat: number, at: number): void {
  for (const t of state.towns)
    if (t.ask?.kind === 'camp' && t.ask.at === at && concerns(state, t, seat)) thank(state, t, seat);
}

/** Sources a country can still lend, after what it promised to other towns and in deals it took up. */
function toSpare(state: GameState, seat: number, resource: ResourceId, except: number): number {
  const { plan, proposals } = state.players[seat]!;
  const promised =
    plan.aid.filter((o) => {
      const ask = townOf(state, o)?.ask;
      return o !== except && ask?.kind === 'goods' && ask.resource === resource;
    }).length +
    Object.keys(plan.accept).filter((from) => proposals[Number(from)]?.take.resources.includes(resource))
      .length;
  return (goodsOf(state, seat)[resource] ?? 0) - promised;
}

/** Checks a player's plan to lend a town what it asks for. */
export function planAid(state: GameState, seat: number, owner: number, on: boolean): ActionError | null {
  const { plan } = state.players[seat]!;
  const t = townOf(state, owner);
  if (!t?.met.includes(seat)) return 'not-allowed';
  if (!on) {
    plan.aid = plan.aid.filter((o) => o !== owner);
    return null;
  }
  const { ask } = t;
  if (ask?.kind !== 'goods' || ask.done.includes(seat)) return 'not-allowed';
  if (!concerns(state, t, seat) || plan.declare.includes(owner)) return 'not-allowed';
  if (toSpare(state, seat, ask.resource, owner) < 1) return 'not-allowed';
  if (!plan.aid.includes(owner)) plan.aid.push(owner);
  return null;
}

/** Whether a country did what the town asked as this turn ends. */
function fulfilled(state: GameState, t: Town, ask: Ask, seat: number, peace: readonly Agreed[]): boolean {
  const p = state.players[seat]!;
  const news = p.events.filter((e) => e.turn === state.turn);
  switch (ask.kind) {
    case 'trade':
      return Object.values(state.cities).some((c) => c.owner === seat && c.route === t.city);
    case 'building':
      return news.some(
        (e) => e.type === 'built' && e.item === `building:${buildingFor(p.civ, ask.building)}`,
      );
    case 'person':
      return news.some((e) => e.type === 'person');
    case 'guard': {
      const { at } = state.cities[t.city]!;
      const here = Object.values(state.units).some(
        (u) =>
          u.owner === seat &&
          isMilitary(u) &&
          UNITS[u.type].domain === 'land' &&
          distance(state.grid, u.at, at) <= GUARD_NEAR,
      );
      ask.watch[seat] = here ? ask.watch[seat]! + 1 : 0;
      return ask.watch[seat]! >= guardTurns(state.speed);
    }
    case 'goods': {
      if (!p.plan.aid.includes(t.owner)) return false;
      // Deals go first, those that end a war included. They may have taken the last source.
      const promised = peace.filter((a) =>
        (a.from === seat ? a.deal.give : a.to === seat ? a.deal.take : null)?.resources.includes(
          ask.resource,
        ),
      ).length;
      if ((goodsOf(state, seat)[ask.resource] ?? 0) <= promised) {
        tell(state, seat, {
          type: 'aid-failed',
          town: t.id,
          resource: ask.resource,
          at: state.cities[t.city]!.at,
        } as never);
        return false;
      }
      const until = state.turn + loanTurns(state.speed);
      state.flows.push({ from: seat, to: t.owner, resource: ask.resource, since: state.turn, until });
      return true;
    }
    case 'camp':
      // Thanked at once, by `campCleared`.
      return false;
  }
}

/** Everything a town could ask for now. */
function wishes(state: GameState, t: Town, rng: Rng): Wish[] {
  const { at } = state.cities[t.city]!;
  const era = calendarEra(state.turn, state.turnLimit);
  const out: Wish[] = [{ kind: 'guard' }];
  const pick = <T>(list: readonly T[]): T | undefined => list[randomInt(rng, Math.max(1, list.length))];
  const camp = pick(state.camps.filter((c) => distance(state.grid, c.at, at) <= CAMP_NEAR));
  if (camp) out.push({ kind: 'camp', at: camp.at });
  const building = pick(
    (Object.keys(BUILDINGS) as BuildingId[]).filter((id) => {
      const { tech, coastal, civ } = BUILDINGS[id];
      const age = tech ? techDef(tech).era : 0;
      return !civ && !coastal && age <= era && age >= era - 1;
    }),
  );
  if (building) out.push({ kind: 'building', building });
  // Before that, hardly anyone has traders, spare luxuries or great people.
  if (era < 1) return out;
  out.push({ kind: 'trade' }, { kind: 'person' });
  const near = new Set<ResourceId>();
  state.tiles.forEach((tile, i) => {
    if (tile.r && tile.o !== t.owner && resourceDef(tile.r).kind === 'luxury')
      if (distance(state.grid, i, at) <= 16) near.add(tile.r);
  });
  const resource = pick([...near].sort());
  if (resource) out.push({ kind: 'goods', resource });
  return out;
}

/** Thanks those who helped this town, ends a request that ran out, and lets the town ask for something new. */
export function resolveAsk(state: GameState, t: Town, rng: Rng, peace: readonly Agreed[] = []): void {
  const { ask } = t;
  if (ask) {
    for (const { seat } of state.players) {
      if (ask.done.includes(seat)) continue;
      if (!concerns(state, t, seat)) ask.watch[seat] = 0;
      else if (fulfilled(state, t, ask, seat, peace)) thank(state, t, seat);
    }
    const gone = ask.kind === 'camp' && !state.camps.some((c) => c.at === ask.at);
    if (!gone && state.turn < ask.until) return;
    t.ask = null;
    t.asked = ask.kind;
    t.asksFrom = nextAsk(state, rng);
    return;
  }
  const known = state.players.filter((p) => concerns(state, t, p.seat));
  if (state.turn < t.asksFrom || !known.length) return;
  const options = wishes(state, t, rng);
  const fresh = options.filter((w) => w.kind !== t.asked);
  const wish = (fresh.length ? fresh : options)[randomInt(rng, fresh.length || options.length)]!;
  t.ask = {
    ...wish,
    until: state.turn + scaled(OPEN, state.speed),
    done: [],
    watch: state.players.map(() => 0),
  };
  for (const { seat } of known)
    tell(state, seat, { type: 'town-asks', town: t.id, wish, at: state.cities[t.city]!.at } as never);
}

/** What one player is told about a town's request and what the town thinks of its help. */
export function askFor(state: GameState, t: Town, seat: number): Pick<ViewTown, 'ask' | 'loan' | 'grateful'> {
  const { ask } = t;
  const loan = state.flows.find((f) => f.from === seat && f.to === t.owner);
  const grateful = gratefulUntil(state, t, seat);
  const out: ReturnType<typeof askFor> = {
    ...(loan?.resource ? { loan: { resource: loan.resource, until: loan.until } } : {}),
    ...(grateful ? { grateful } : {}),
  };
  if (!ask || atWar(state, seat, t.owner)) return out;
  const { done, watch, ...rest } = ask;
  out.ask = {
    ...rest,
    done: done.includes(seat),
    ...(ask.kind === 'guard' ? { kept: watch[seat]!, need: guardTurns(state.speed) } : {}),
  };
  return out;
}
