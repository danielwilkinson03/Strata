/**
 * Checks and applies what a player asks for. Requests come from an app that may have been altered, so
 * nothing is trusted: `parseAction` rebuilds each request from known parts, and `applyAction` checks it
 * against what that player may do and see. A rejected request changes nothing.
 */
import { buyPrice, inRange, type Jobs, jobsFit, routeLimit, tradeRange } from './cities.ts';
import { BELIEFS } from './content/beliefs.ts';
import { BUILDINGS } from './content/buildings.ts';
import { GOVERNMENTS, type GovernmentId } from './content/governments.ts';
import { PEOPLE } from './content/people.ts';
import { PERKS, type PerkId } from './content/perks.ts';
import { POLICIES, POLICY_IDS, type PolicyId } from './content/policies.ts';
import { SPECIALIST_IDS } from './content/specialists.ts';
import { TECHS, type TechId } from './content/techs.ts';
import { IMPROVEMENTS, type ImprovementId, terrainDef } from './content/terrain.ts';
import { TREASURES } from './content/treasures.ts';
import { UNITS, type UnitTypeId } from './content/units.ts';
import { WONDERS } from './content/wonders.ts';
import { disc, distance, inGrid } from './hex.ts';
import { atWar, CITY_SPACING, canImprove, canMake, canStudy, isAircraft, itemCost } from './rules.ts';
import {
  beliefOptions,
  effectsOf,
  governmentOptions,
  policyOptions,
  treasureRoom,
  treasuresIn,
} from './society.ts';
import { rangeOf } from './strength.ts';
import { supplyOf } from './supply.ts';
import { canRebase } from './turn/air.ts';
import { planPath } from './turn/movement.ts';
import { canPillage, freeGold, perkChoices, supplyLeft, upgradeCost, upgradesFor } from './turn/service.ts';
import type {
  Action,
  ActionError,
  ActionResult,
  City,
  GameState,
  Item,
  Order,
  Player,
  Unit,
} from './types.ts';
import { seesUnit, visibleTo } from './vision.ts';
import { canDig } from './world/digs.ts';
import { isTown } from './world/owners.ts';
import { planTown } from './world/towns.ts';

const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{1,16}$/.test(v);
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e6;
const isKey = <T extends object>(table: T, v: unknown): v is keyof T & string =>
  typeof v === 'string' && Object.hasOwn(table, v);

function parseOrder(o: Record<string, unknown>): Order | null {
  switch (o.do) {
    case 'move':
    case 'shoot':
    case 'nuke':
      return isCount(o.to) ? { do: o.do, to: o.to } : null;
    case 'improve':
      return isKey(IMPROVEMENTS, o.what) ? { do: 'improve', what: o.what as ImprovementId } : null;
    case 'upgrade':
      return isKey(UNITS, o.into) ? { do: 'upgrade', into: o.into as UnitTypeId } : null;
    case 'found':
    case 'dig':
    case 'fortify':
    case 'patrol':
    case 'pillage':
    case 'wait':
    case 'disband':
      return { do: o.do };
    default:
      return null;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Turns an untrusted request into an action, or null if it is not a valid one. */
export function parseAction(a: unknown): Action | null {
  if (!isRecord(a)) return null;
  switch (a.type) {
    case 'research':
      return isKey(TECHS, a.tech) ? { type: 'research', tech: a.tech as TechId } : null;
    case 'produce': {
      if (!isId(a.city)) return null;
      if (a.item === null) return { type: 'produce', city: a.city, item: null };
      if (typeof a.item !== 'string') return null;
      const [kind, id, extra] = a.item.split(':');
      const known =
        (kind === 'unit' && isKey(UNITS, id)) ||
        (kind === 'building' && isKey(BUILDINGS, id)) ||
        (kind === 'wonder' && isKey(WONDERS, id));
      return known && extra === undefined ? { type: 'produce', city: a.city, item: a.item as Item } : null;
    }
    case 'order': {
      if (!isId(a.unit)) return null;
      if (a.order === null) return { type: 'order', unit: a.unit, order: null };
      const order = isRecord(a.order) ? parseOrder(a.order) : null;
      return order && { type: 'order', unit: a.unit, order };
    }
    case 'promote':
      if (!isId(a.unit) || !(a.perk === null || isKey(PERKS, a.perk))) return null;
      return { type: 'promote', unit: a.unit, perk: a.perk as PerkId | null };
    case 'buy':
      return isId(a.city) && typeof a.on === 'boolean' ? { type: 'buy', city: a.city, on: a.on } : null;
    case 'specialists': {
      if (!isId(a.city) || !isRecord(a.jobs)) return null;
      const jobs: Jobs = {};
      for (const k of SPECIALIST_IDS) {
        const n = Object.hasOwn(a.jobs, k) ? a.jobs[k] : 0;
        if (!isCount(n)) return null;
        if (n) jobs[k] = n;
      }
      return { type: 'specialists', city: a.city, jobs };
    }
    case 'trade':
      if (!isId(a.city) || !(a.to === null || isId(a.to))) return null;
      return { type: 'trade', city: a.city, to: a.to };
    case 'declare-war':
    case 'offer-peace':
      return isCount(a.seat) && typeof a.on === 'boolean' ? { type: a.type, seat: a.seat, on: a.on } : null;
    case 'gift':
      return isCount(a.town) && isCount(a.gold) ? { type: 'gift', town: a.town, gold: a.gold } : null;
    case 'government':
      if (!(a.government === null || isKey(GOVERNMENTS, a.government))) return null;
      return { type: 'government', government: a.government as GovernmentId | null };
    case 'learn-policy':
      return isKey(POLICIES, a.policy) ? { type: 'learn-policy', policy: a.policy } : null;
    case 'policies': {
      if (!Array.isArray(a.active) || a.active.length > POLICY_IDS.length) return null;
      const active = a.active.filter((id): id is PolicyId => isKey(POLICIES, id));
      return new Set(active).size === a.active.length ? { type: 'policies', active } : null;
    }
    case 'belief':
      return isKey(BELIEFS, a.belief) ? { type: 'belief', belief: a.belief } : null;
    case 'person': {
      if (!isKey(PEOPLE, a.person)) return null;
      const { person } = a;
      if (a.use === null) return { type: 'person', person, use: null };
      if (!isRecord(a.use)) return null;
      const { do: what, city } = a.use;
      if (what === 'settle' && isId(city)) return { type: 'person', person, use: { do: what, city } };
      if (what === 'gift' && (city === null || isId(city)))
        return { type: 'person', person, use: { do: what, city } };
      return null;
    }
    case 'display':
      if (!isKey(TREASURES, a.treasure) || !(a.city === null || isId(a.city))) return null;
      return { type: 'display', treasure: a.treasure, city: a.city };
    case 'confirm':
      return { type: 'confirm' };
    default:
      return null;
  }
}

const no = (error: ActionError): ActionResult => ({ ok: false, error });
const OK: ActionResult = { ok: true };

export function applyAction(state: GameState, seat: number, turn: number, action: Action): ActionResult {
  const p = state.players[seat];
  if (!p) return no('bad-request');
  if (state.ending) return no('match-over');
  if (!p.alive) return no('eliminated');
  if (turn !== state.turn) return no('wrong-turn');
  if (p.confirmed) return no('already-confirmed');

  switch (action.type) {
    case 'confirm':
      p.confirmed = true;
      return OK;
    case 'research':
      if (!canStudy(p, action.tech)) return no('not-allowed');
      p.research = action.tech;
      return OK;
    case 'produce': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      if (action.item && !canMake(state, city, action.item)) return no('not-allowed');
      if (city.making !== action.item) refund(state, city);
      city.making = action.item;
      return OK;
    }
    case 'buy': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      if (!action.on) {
        refund(state, city);
        return OK;
      }
      if (city.paid || !city.making || !canMake(state, city, city.making)) return no('not-allowed');
      const price = buyPrice(city.making, itemCost(city.making, state.speed), city.stock[city.making] ?? 0);
      if (price === null) return no('not-allowed');
      if (price > freeGold(p, ownUnits(state, seat), state.speed)) return no('too-poor');
      p.gold = Math.round((p.gold - price) * 10) / 10;
      city.paid = price;
      return OK;
    }
    case 'specialists': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      if (!jobsFit(city, action.jobs)) return no('not-allowed');
      city.specialists = { ...action.jobs };
      return OK;
    }
    case 'trade': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      const error = action.to && checkTrade(state, city, action.to);
      if (error) return no(error);
      city.trade = action.to;
      return OK;
    }
    case 'order': {
      const unit = state.units[action.unit];
      if (unit?.owner !== seat) return no('not-yours');
      const error = action.order && checkOrder(state, unit, action.order);
      if (error) return no(error);
      unit.order = action.order;
      return OK;
    }
    case 'promote': {
      const unit = state.units[action.unit];
      if (unit?.owner !== seat) return no('not-yours');
      if (action.perk && !perkChoices(unit).includes(action.perk)) return no('not-allowed');
      unit.pick = action.perk;
      return OK;
    }
    case 'government':
    case 'learn-policy':
    case 'policies':
    case 'belief':
    case 'person':
    case 'display': {
      const error = planSociety(state, p, action);
      return error ? no(error) : OK;
    }
    case 'gift':
    case 'declare-war':
    case 'offer-peace': {
      if (action.type === 'gift' || isTown(action.seat)) {
        const error = planTown(state, seat, action);
        return error ? no(error) : OK;
      }
      const list = action.type === 'declare-war' ? p.plan.declare : p.plan.peace;
      const war = atWar(state, seat, action.seat);
      if (action.on) {
        // Whether a met rival is still in the match is public, so this reveals nothing new.
        if (!p.met.includes(action.seat) || !state.players[action.seat]?.alive) return no('not-allowed');
        if (war === (action.type === 'declare-war')) return no('not-allowed');
        if (!list.includes(action.seat)) list.push(action.seat);
      } else if (list.includes(action.seat)) list.splice(list.indexOf(action.seat), 1);
      return OK;
    }
  }
}

type SocietyAction = Extract<
  Action,
  { type: 'government' | 'learn-policy' | 'policies' | 'belief' | 'person' | 'display' }
>;

/** How the country is run. Everything but the place of a treasure waits until the turn ends. */
function planSociety(state: GameState, p: Player, action: SocietyAction): ActionError | null {
  const s = p.society;
  switch (action.type) {
    case 'government':
      if (action.government && !governmentOptions(p.techs, s.government).includes(action.government))
        return 'not-allowed';
      s.next = action.government;
      return null;
    case 'learn-policy':
      if (!policyOptions(p.techs, s.policies).includes(action.policy)) return 'not-allowed';
      s.goal = action.policy;
      return null;
    case 'policies':
      if (action.active.some((id) => !s.policies.includes(id))) return 'not-allowed';
      // Fewer than before is always fine, so a player moving to a smaller government can choose what to drop.
      if (
        action.active.length > GOVERNMENTS[s.next ?? s.government].slots &&
        !(action.active.length < s.chosen.length && action.active.every((id) => s.chosen.includes(id)))
      )
        return 'no-room';
      s.chosen = [...action.active];
      return null;
    case 'belief':
      if (!beliefOptions(s.beliefs).includes(action.belief)) return 'not-allowed';
      s.belief = action.belief;
      return null;
    case 'person': {
      const guest = s.guests.find((g) => g.id === action.person);
      if (!guest) return 'not-yours';
      const { use } = action;
      const city = use?.city ? state.cities[use.city] : undefined;
      if (use?.city && city?.owner !== p.seat) return 'not-yours';
      // An engineer's work goes into something a city is making. Nobody else's gift needs a city.
      if (use?.do === 'gift' && (PEOPLE[guest.id].kind === 'engineer' ? !city?.making || city.paid : city))
        return 'not-allowed';
      guest.use = use && { ...use };
      return null;
    }
    case 'display': {
      const held = state.treasures[action.treasure];
      if (held?.owner !== p.seat) return 'not-yours';
      if (action.city !== null) {
        const city = state.cities[action.city];
        if (city?.owner !== p.seat) return 'not-yours';
        const full = treasuresIn(state, city.id).length >= treasureRoom(city);
        if (held.city !== city.id && full) return 'no-room';
      }
      held.city = action.city;
      return null;
    }
  }
}

const ownUnits = (state: GameState, seat: number): Unit[] =>
  Object.values(state.units).filter((u) => u.owner === seat);

/** Gives back gold paid for an item that will not be finished this turn after all. */
function refund(state: GameState, city: City): void {
  const p = state.players[city.owner]!;
  p.gold = Math.round((p.gold + (city.paid ?? 0)) * 10) / 10;
  delete city.paid;
}

/** Judges the other city by what the player last saw of it, never by what is hidden. */
function checkTrade(state: GameState, from: City, to: string): ActionError | null {
  const p = state.players[from.owner]!;
  const at = p.known.findIndex((k) => k && k.city?.id === to);
  const seen = p.known[at];
  if (!seen || !seen.city || to === from.id || !state.players[seen.city.owner]) return 'not-allowed';
  if (atWar(state, p.seat, seen.city.owner)) return 'not-allowed';
  if (!inRange(state.grid, from.at, at, tradeRange(p.techs))) return 'cannot-reach';
  const cities = Object.values(state.cities).filter((c) => c.owner === p.seat);
  const used = cities.filter((c) => c.trade !== null && c.id !== from.id).length;
  return used < routeLimit(p.techs, cities, effectsOf(p.society, state.turn).routes) ? null : 'no-routes';
}

/** Uses only what the player can see, so a refusal never gives away something hidden. */
function checkOrder(state: GameState, u: Unit, order: Order): ActionError | null {
  const def = UNITS[u.type];
  const p = state.players[u.owner]!;
  const tile = state.tiles[u.at]!;
  switch (order.do) {
    case 'move': {
      if (!inGrid(state.grid, order.to) || order.to === u.at) return 'cannot-reach';
      if (isAircraft(u)) return canRebase(state, u, order.to) ? null : 'cannot-reach';
      const known = p.known[order.to];
      const seen = visibleTo(state, u.owner);
      const owners = Object.values(state.units).filter(
        (o) => o.at === order.to && o.owner !== u.owner && seesUnit(state, u.owner, o, seen),
      );
      if (known && known.city && known.city.owner !== u.owner) {
        if (!atWar(state, u.owner, known.city.owner)) return 'at-peace';
        if (def.kind === 'civilian') return 'not-allowed';
      }
      if (owners.some((o) => !atWar(state, u.owner, o.owner))) return 'at-peace';
      if (owners.length && def.kind === 'civilian') return 'not-allowed';
      return planPath(state, u, order.to, seen)?.length ? null : 'cannot-reach';
    }
    case 'shoot': {
      if (!def.ranged) return 'not-allowed';
      if (!inGrid(state.grid, order.to) || distance(state.grid, u.at, order.to) > rangeOf(u))
        return 'cannot-reach';
      const seen = visibleTo(state, u.owner);
      if (!seen[order.to]) return 'no-target';
      const enemy =
        Object.values(state.units).some(
          (o) =>
            o.at === order.to &&
            atWar(state, u.owner, o.owner) &&
            !isAircraft(o) &&
            seesUnit(state, u.owner, o, seen),
        ) || Object.values(state.cities).some((c) => c.at === order.to && atWar(state, u.owner, c.owner));
      return enemy ? null : 'no-target';
    }
    case 'found': {
      if (!def.can?.includes('found') || terrainDef(tile.t).water) return 'not-allowed';
      if (tile.o !== undefined && tile.o !== u.owner) return 'not-allowed';
      // A city the player has not discovered is not mentioned here. The order simply fails at turn end.
      const close = disc(state.grid, u.at, CITY_SPACING - 1).some((i) => {
        const k = p.known[i];
        return !!k && !!k.city;
      });
      return close ? 'not-allowed' : null;
    }
    case 'improve': {
      const inCity = Object.values(state.cities).some((c) => c.at === u.at);
      const fine =
        def.can?.includes('improve') &&
        tile.o === u.owner &&
        !inCity &&
        canImprove(tile, order.what, p.techs);
      return fine ? null : 'not-allowed';
    }
    case 'dig':
      // Someone standing here can see for themselves whether anything is still buried.
      return canDig(state, u) ? null : 'not-allowed';
    case 'nuke':
      return checkNuke(state, u, order.to);
    case 'fortify':
      return def.kind === 'military' ? null : 'not-allowed';
    case 'patrol':
      return isAircraft(u) && def.guardsAir ? null : 'not-allowed';
    case 'pillage':
      return canPillage(state, u) ? null : 'not-allowed';
    case 'upgrade': {
      // Gold and resources already promised elsewhere this turn are spoken for.
      const others = ownUnits(state, u.owner).filter((o) => o !== u);
      const supply = supplyLeft(others, supplyOf(state, u.owner));
      const options = upgradesFor({ techs: p.techs, supply, onOwnLand: tile.o === u.owner }, u.type);
      if (!options.includes(order.into)) return 'not-allowed';
      const cost = upgradeCost(u.type, order.into, state.speed);
      return freeGold(p, others, state.speed) >= cost ? null : 'too-poor';
    }
    case 'wait':
    case 'disband':
      return null;
  }
}

/** A nuclear weapon needs an enemy in its blast, and may not touch anyone the player is at peace with. */
function checkNuke(state: GameState, u: Unit, to: number): ActionError | null {
  const { nuke } = UNITS[u.type];
  if (!nuke) return 'not-allowed';
  if (!inGrid(state.grid, to) || distance(state.grid, u.at, to) > nuke.range) return 'cannot-reach';
  const p = state.players[u.owner]!;
  if (!p.known[to]) return 'no-target';
  const seen = visibleTo(state, u.owner);
  const blast = new Set(disc(state.grid, to, nuke.blast));
  const owners = new Set<number>();
  for (const at of blast) {
    const k = p.known[at];
    if (k && k.o !== undefined) owners.add(k.o);
    if (k && k.city) owners.add(k.city.owner);
  }
  for (const o of Object.values(state.units))
    if (blast.has(o.at) && seesUnit(state, u.owner, o, seen)) owners.add(o.owner);
  owners.delete(u.owner);
  if ([...owners].some((o) => !atWar(state, u.owner, o))) return 'at-peace';
  return owners.size ? null : 'no-target';
}
