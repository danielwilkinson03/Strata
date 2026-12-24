/** A soldier's career: pillaging, promotions and upgrades. */
import { tell } from '../combat.ts';
import { levelOf, PERK_IDS, PERKS, type PerkId } from '../content/perks.ts';
import { UNITS, type UnitTypeId, upgradesOf } from '../content/units.ts';
import { atWar, isMilitary, MAX_HP, scaled } from '../rules.ts';
import { type Supply, supplyOf } from '../supply.ts';
import type { GameState, Player, Unit, View, ViewUnit } from '../types.ts';

type Career = Pick<Unit, 'type' | 'xp' | 'perks'>;

/** Promotions this unit may choose from now. Empty when it has none to choose. */
export function perkChoices(u: Career): PerkId[] {
  if (levelOf(u.xp) <= u.perks.length) return [];
  const { role } = UNITS[u.type];
  return PERK_IDS.filter((id) => {
    const { roles, needs } = PERKS[id];
    return !u.perks.includes(id) && roles.includes(role) && (!needs || u.perks.includes(needs));
  });
}

/** Promotions take effect as the turn ends, so rivals learn nothing early. The rest does a unit good too. */
export function resolvePromotions(state: GameState): void {
  for (const u of Object.values(state.units)) {
    if (!u.pick) continue;
    if (perkChoices(u).includes(u.pick)) {
      u.perks.push(u.pick);
      u.hp = Math.min(MAX_HP, u.hp + 20);
    }
    u.pick = null;
  }
}

export const upgradeCost = (from: UnitTypeId, to: UnitTypeId, speed: GameState['speed']): number =>
  scaled(15 + Math.max(0, UNITS[to].cost - UNITS[from].cost) * 0.6, speed);

/** The best unit this one could become today, or null. It must be on its own country's land or in port. */
export function upgradeFor(
  facts: { techs: Player['techs']; supply: Supply; onOwnLand: boolean },
  type: UnitTypeId,
): UnitTypeId | null {
  if (!facts.onOwnLand) return null;
  const ready = upgradesOf(type).filter((id) => {
    const { tech, resource } = UNITS[id];
    if (tech && !facts.techs.includes(tech)) return false;
    // A unit already using the resource only passes its share on.
    if (!resource || resource === UNITS[type].resource) return true;
    const s = facts.supply[resource];
    return !!s && s.used < s.have;
  });
  return ready.at(-1) ?? null;
}

/** What is left once the upgrades already ordered this turn have taken their gold and resources. */
export function afterUpgrades(
  units: readonly Pick<Unit | ViewUnit, 'type' | 'order'>[],
  techs: Player['techs'],
  have: { supply: Supply; gold: number },
  speed: GameState['speed'],
): { supply: Supply; gold: number } {
  const supply = structuredClone(have.supply);
  let { gold } = have;
  for (const u of units) {
    if (u.order?.do !== 'upgrade') continue;
    const to = upgradeFor({ techs, supply, onOwnLand: true }, u.type);
    if (!to) continue;
    gold -= upgradeCost(u.type, to, speed);
    const { resource } = UNITS[to];
    if (resource && resource !== UNITS[u.type].resource) supply[resource]!.used += 1;
  }
  return { supply, gold };
}

/** For the app and the bots: what an upgrade would give and cost, from what the player is shown. */
export function upgradeOffer(
  view: View,
  u: ViewUnit,
): { to: UnitTypeId; cost: number; affordable: boolean } | null {
  const others = view.units.filter((o) => o.owner === view.seat && o.id !== u.id);
  const left = afterUpgrades(others, view.you.techs, view.you, view.speed);
  const to = upgradeFor(
    { techs: view.you.techs, supply: left.supply, onOwnLand: view.tiles[u.at]?.o === view.seat },
    u.type,
  );
  if (!to) return null;
  const cost = upgradeCost(u.type, to, view.speed);
  return { to, cost, affordable: left.gold >= cost };
}

export function resolveUpgrades(state: GameState): void {
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'upgrade') continue;
    u.order = null;
    const p = state.players[u.owner];
    if (!p) continue;
    const to = upgradeFor(
      {
        techs: p.techs,
        supply: supplyOf(state, u.owner),
        onOwnLand: state.tiles[u.at]!.o === u.owner,
      },
      u.type,
    );
    const cost = to && upgradeCost(u.type, to, state.speed);
    if (!to || cost === null || p.gold < cost) {
      tell(state, u.owner, { type: 'upgrade-failed', unit: u.type, at: u.at } as never);
      continue;
    }
    p.gold = Math.round((p.gold - cost) * 10) / 10;
    tell(state, u.owner, { type: 'upgraded', from: u.type, to, at: u.at } as never);
    // What a unit learned stays with it, as long as it still makes sense in its new role.
    u.perks = u.perks.filter((id) => PERKS[id].roles.includes(UNITS[to].role));
    u.type = to;
  }
}

/** Soldiers may wreck what an enemy built on the land they stand on. */
export const canPillage = (state: GameState, u: Unit): boolean => {
  const tile = state.tiles[u.at]!;
  return (
    isMilitary(u) &&
    UNITS[u.type].domain === 'land' &&
    !!tile.i &&
    tile.o !== undefined &&
    atWar(state, u.owner, tile.o)
  );
};

export function resolvePillage(state: GameState): void {
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'pillage') continue;
    u.order = null;
    if (!canPillage(state, u)) continue;
    const tile = state.tiles[u.at]!;
    const [what, seat] = [tile.i!, tile.o!];
    const gold = scaled(25, state.speed);
    delete tile.i;
    delete tile.w;
    u.hp = Math.min(MAX_HP, u.hp + 20);
    const p = state.players[u.owner];
    if (p) p.gold = Math.round((p.gold + gold) * 10) / 10;
    tell(state, u.owner, { type: 'pillaged', what, at: u.at, seat, gold } as never);
    tell(state, seat, { type: 'lost-land', what, at: u.at, seat: u.owner } as never);
  }
}
