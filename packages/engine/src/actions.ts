/**
 * Checks and applies what a player asks for. Requests come from an app that may have been altered, so
 * nothing is trusted: `parseAction` rebuilds each request from known parts, and `applyAction` checks it
 * against what that player may do and see. A rejected request changes nothing.
 */
import { BUILDINGS } from './content/buildings.ts';
import { PERKS, type PerkId } from './content/perks.ts';
import { TECHS, type TechId } from './content/techs.ts';
import { IMPROVEMENTS, type ImprovementId, terrainDef } from './content/terrain.ts';
import { UNITS } from './content/units.ts';
import { disc, distance, inGrid } from './hex.ts';
import { atWar, CITY_SPACING, canImprove, canMake, canStudy, isAircraft } from './rules.ts';
import { rangeOf } from './strength.ts';
import { supplyOf } from './supply.ts';
import { canRebase } from './turn/air.ts';
import { planPath } from './turn/movement.ts';
import { afterUpgrades, canPillage, perkChoices, upgradeCost, upgradeFor } from './turn/service.ts';
import type { Action, ActionError, ActionResult, GameState, Item, Order, Unit } from './types.ts';
import { seesUnit, visibleTo } from './vision.ts';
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
    case 'found':
    case 'fortify':
    case 'patrol':
    case 'pillage':
    case 'upgrade':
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
      const known = kind === 'unit' ? isKey(UNITS, id) : kind === 'building' && isKey(BUILDINGS, id);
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
    case 'declare-war':
    case 'offer-peace':
      return isCount(a.seat) && typeof a.on === 'boolean' ? { type: a.type, seat: a.seat, on: a.on } : null;
    case 'gift':
      return isCount(a.town) && isCount(a.gold) ? { type: 'gift', town: a.town, gold: a.gold } : null;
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
      city.making = action.item;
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
    case 'nuke':
      return checkNuke(state, u, order.to);
    case 'fortify':
      return def.kind === 'military' ? null : 'not-allowed';
    case 'patrol':
      return isAircraft(u) && def.guardsAir ? null : 'not-allowed';
    case 'pillage':
      return canPillage(state, u) ? null : 'not-allowed';
    case 'upgrade': {
      // Gold and resources already promised to other upgrades this turn are spoken for.
      const others = Object.values(state.units).filter((o) => o.owner === u.owner && o !== u);
      const have = { supply: supplyOf(state, u.owner), gold: p.gold };
      const { supply, gold } = afterUpgrades(others, p.techs, have, state.speed);
      const to = upgradeFor({ techs: p.techs, supply, onOwnLand: tile.o === u.owner }, u.type);
      if (!to) return 'not-allowed';
      return gold >= upgradeCost(u.type, to, state.speed) ? null : 'too-expensive';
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
