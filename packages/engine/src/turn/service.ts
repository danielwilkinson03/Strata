/** A soldier's career: pillaging, promotions and upgrades. */
import { tell } from '../combat.ts';
import { levelOf, PERK_IDS, PERKS, type PerkId } from '../content/perks.ts';
import { roadOf } from '../content/roads.ts';
import { UNITS, type UnitTypeId, upgradesOf } from '../content/units.ts';
import { isWreckable, wreckDistrict } from '../districts.ts';
import { atWar, isMilitary, MAX_HP, scaled } from '../rules.ts';
import { type Supply, supplyOf } from '../supply.ts';
import type { GameState, Player, Unit, View, ViewUnit } from '../types.ts';

type Career = Pick<Unit, 'type' | 'xp' | 'perks'>;

/** Promotions this unit may choose from now. Empty when it has none to choose. */
export function perkChoices(u: Career): PerkId[] {
  if (levelOf(u.xp) <= u.perks.length) return [];
  const { role, knows = [] } = UNITS[u.type];
  const has = (id: PerkId) => u.perks.includes(id) || knows.includes(id);
  return PERK_IDS.filter((id) => {
    const { roles, needs } = PERKS[id];
    return !has(id) && roles.includes(role) && (!needs || has(needs));
  });
}

/** Promotions take effect as the turn ends, so rivals learn nothing early. The rest does a unit good too. */
export function resolvePromotions(state: GameState): void {
  for (const u of Object.values(state.units)) {
    if (!u.pick) continue;
    // What it builds on was checked when it was chosen. A unit upgraded since may no longer know that by nature.
    const { roles } = PERKS[u.pick];
    const { role, knows } = UNITS[u.type];
    const known = u.perks.includes(u.pick) || knows?.includes(u.pick);
    if (levelOf(u.xp) > u.perks.length && roles.includes(role) && !known) {
      u.perks.push(u.pick);
      u.hp = Math.min(MAX_HP, u.hp + 20);
    }
    u.pick = null;
  }
}

export const upgradeCost = (from: UnitTypeId, to: UnitTypeId, speed: GameState['speed']): number =>
  scaled(15 + Math.max(0, UNITS[to].cost - UNITS[from].cost) * 0.6, speed);

type Needs = { civ: Player['civ']; techs: Player['techs']; supply: Supply; onOwnLand: boolean };

/** Everything this unit could become today. It must be on its own country's land or in port. */
export function upgradesFor(facts: Needs, type: UnitTypeId): UnitTypeId[] {
  if (!facts.onOwnLand) return [];
  return upgradesOf(type, facts.civ).filter((id) => {
    const { tech, resource } = UNITS[id];
    if (tech && !facts.techs.includes(tech)) return false;
    // A unit already using the resource only passes its share on.
    if (!resource || resource === UNITS[type].resource) return true;
    const s = facts.supply[resource];
    return !!s && s.used < s.have;
  });
}

type Ordered = readonly Pick<Unit | ViewUnit, 'type' | 'order'>[];
const upgrades = (units: Ordered) =>
  units.flatMap((u) => (u.order?.do === 'upgrade' ? [{ from: u.type, into: u.order.into }] : []));

/** What is left once the upgrades already ordered this turn have taken their share. */
export function supplyLeft(units: Ordered, supply: Supply): Supply {
  const out = structuredClone(supply);
  for (const { from, into } of upgrades(units)) {
    const s = out[UNITS[into].resource as keyof Supply];
    if (s && UNITS[into].resource !== UNITS[from].resource) s.used += 1;
  }
  return out;
}

/** Gold not yet promised to a town, to another country or to an upgrade. `units` are the player's own. */
export const freeGold = (
  p: { gold: number; plan: Player['plan'] },
  units: Ordered,
  speed: GameState['speed'],
): number =>
  p.gold -
  Object.values(p.plan.gifts).reduce((sum, g) => sum + g, 0) -
  Object.values(p.plan.accept).reduce((sum, g) => sum + g, 0) -
  Object.values(p.plan.deals).reduce((sum, d) => sum + d.give.gold, 0) -
  p.plan.pledged -
  Object.values(p.plan.camps).reduce((sum, c) => sum + c.gold, 0) -
  p.plan.hire.reduce((sum, h) => sum + h.gold, 0) -
  Object.values(p.plan.stay).reduce((sum, g) => sum + g, 0) -
  Object.values(p.plan.welcome).reduce((sum, g) => sum + g, 0) -
  Object.values(p.plan.companies).reduce((sum, c) => sum + (c.do === 'found' ? c.gold : 0), 0) -
  Object.values(p.plan.roles).reduce((sum, r) => sum + r.gold, 0) -
  Object.values(p.plan.parks).reduce((sum, r) => sum + r.gold, 0) -
  upgrades(units).reduce((sum, { from, into }) => sum + upgradeCost(from, into, speed), 0);

/** For the app and the bots: what an upgrade would give and cost, from what the player is shown. */
export function upgradeOffer(
  view: View,
  u: ViewUnit,
): { to: UnitTypeId; cost: number; affordable: boolean } | null {
  if (u.until !== undefined) return null;
  const others = view.units.filter((o) => o.owner === view.seat && o.id !== u.id);
  const to = upgradesFor(
    {
      civ: view.players[view.seat]!.civ,
      techs: view.you.techs,
      supply: supplyLeft(others, view.you.supply),
      onOwnLand: view.tiles[u.at]?.o === view.seat,
    },
    u.type,
  ).at(-1);
  if (!to) return null;
  const cost = upgradeCost(u.type, to, view.speed);
  return { to, cost, affordable: freeGold(view.you, others, view.speed) >= cost };
}

export function resolveUpgrades(state: GameState): void {
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'upgrade') continue;
    const to = u.order.into;
    u.order = null;
    const p = state.players[u.owner];
    if (!p) continue;
    const facts = {
      civ: p.civ,
      techs: p.techs,
      supply: supplyOf(state, u.owner),
      onOwnLand: state.tiles[u.at]!.o === u.owner,
    };
    const cost = upgradeCost(u.type, to, state.speed);
    if (!upgradesFor(facts, u.type).includes(to) || p.gold < cost) {
      tell(state, u.owner, { type: 'upgrade-failed', unit: u.type, at: u.at } as never);
      continue;
    }
    p.gold = Math.round((p.gold - cost) * 10) / 10;
    tell(state, u.owner, { type: 'upgraded', from: u.type, to, at: u.at } as never);
    // What a unit learned stays with it, as long as it still makes sense in its new role.
    // What its new kind always knows need not be learned, so that promotion can be chosen again.
    u.perks = u.perks.filter(
      (id) => PERKS[id].roles.includes(UNITS[to].role) && !UNITS[to].knows?.includes(id),
    );
    u.type = to;
  }
}

/** Soldiers may wreck what an enemy built on the land they stand on, and forts nobody owns. City streets cannot be wrecked. */
export const canPillage = (state: GameState, u: Unit): boolean => {
  const tile = state.tiles[u.at]!;
  return (
    isMilitary(u) &&
    UNITS[u.type].domain === 'land' &&
    (tile.o === undefined
      ? tile.i === 'fort'
      : (isWreckable(tile) || (!!tile.rd && !Object.values(state.cities).some((c) => c.at === u.at))) &&
        atWar(state, u.owner, tile.o))
  );
};

export function resolvePillage(state: GameState): void {
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'pillage') continue;
    u.order = null;
    if (!canPillage(state, u)) continue;
    const tile = state.tiles[u.at]!;
    // Whatever stands there goes first, and the road the next time. There is nothing to loot on a road.
    const district = tile.q && !tile.qw ? tile.q : undefined;
    const what = district ?? tile.i ?? roadOf(tile.rd!);
    const seat = tile.o;
    // There is nothing to gain from forts on nobody's land, or people would build them to loot them.
    const loot = isWreckable(tile) && seat !== undefined;
    const gold = loot ? scaled(district ? 40 : 25, state.speed) : 0;
    if (loot) u.hp = Math.min(MAX_HP, u.hp + 20);
    if (district) wreckDistrict(state, tile);
    else if (tile.i) delete tile.i;
    else delete tile.rd;
    delete tile.w;
    const p = state.players[u.owner];
    if (p) p.gold = Math.round((p.gold + gold) * 10) / 10;
    tell(state, u.owner, {
      type: 'wrecked',
      what,
      at: u.at,
      ...(seat === undefined ? {} : { seat }),
      gold,
    } as never);
    if (seat !== undefined) tell(state, seat, { type: 'lost-land', what, at: u.at, seat: u.owner } as never);
  }
}
