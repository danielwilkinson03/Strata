/**
 * What a fight would probably look like, worked out only from what the player is shown. Whether a rival is
 * dug in is secret, so the ranges allow for it.
 */
import { prowessOf } from './combat.ts';
import { ERAS } from './content/eras.ts';
import { techDef } from './content/techs.ts';
import { UNITS, type UnitTypeId } from './content/units.ts';
import { ledIn } from './generals.ts';
import { officesIn, postOf } from './governors.ts';
import { distance } from './hex.ts';
import { CITY_HP_PER_DEFENCE } from './rules.ts';
import {
  airDefencePower,
  airGuardPower,
  damageAt,
  inTrench,
  isWalled,
  powerOf,
  SHOT_AT_CITY,
  type Stance,
} from './strength.ts';
import { flankBonus, flankersSeen } from './tactics.ts';
import type { View, ViewCity, ViewUnit } from './types.ts';
import { calendarEra, isTown, RAIDERS } from './world/owners.ts';
import { crossing } from './world/rivers.ts';

export interface Preview {
  target: { unit?: ViewUnit; city?: ViewCity };
  /** Least and most damage the target takes, and this unit takes. */
  dealt: [number, number];
  taken: [number, number];
  /** The target cannot survive this, or this unit may not. */
  wins: boolean;
  /** Settlers and workers are captured unharmed by whoever walks in. */
  captures: boolean;
  risky: boolean;
  /** Friends on other sides of the target, who make this attack stronger. */
  flank: number;
  /** What shelters the target, if that can be seen. */
  shelter: 'fort' | 'trench' | null;
  /** Generals who help this unit, and its target. */
  led: { mine: boolean; theirs: boolean };
}

export type Enemies = ReadonlySet<number>;
/** Every owner this player may attack: countries and towns at war with them, and raiders always. */
export const enemiesOf = (view: View): Enemies =>
  new Set([
    RAIDERS,
    ...view.players.filter((p) => p.atWar && p.alive).map((p) => p.seat),
    ...view.towns.filter((t) => t.atWar).map((t) => t.owner),
  ]);

/** What a unit would hit on a tile, as far as this player can see: a city first, then the best defender. */
export function visibleTarget(
  view: View,
  at: number,
  enemies: Enemies = enemiesOf(view),
): Preview['target'] | null {
  const city = view.cities.find((c) => c.at === at && enemies.has(c.owner));
  if (city) return { city };
  const best = view.units
    .filter((u) => u.at === at && enemies.has(u.owner) && !u.truce && UNITS[u.type].domain !== 'air')
    .map((unit) => ({ unit, s: powerOf(unit, sceneOf(view, unit), 'defend') }))
    .sort((a, b) => b.s - a.s)[0];
  return best ? { unit: best.unit } : null;
}

/** A rival's era is not shown, so their transports are assumed to be as good as yours. */
const sceneOf = (view: View, u: ViewUnit, onFoot = false) => {
  const { resource } = UNITS[u.type];
  const s = u.owner === view.seat && resource ? view.you.supply[resource] : undefined;
  const tile = view.tiles[u.at] ?? { t: 'grassland' as const };
  return {
    tile,
    era: view.you.era,
    short: !!s && u.until === undefined && s.used > s.have,
    led: ledIn(view, u, onFoot),
    prowess: prowessOf(view.players[u.owner]),
    home: 'o' in tile && tile.o === u.owner,
  };
};

/**
 * Least and most strength a city may have. Its owner's era is secret, so this allows for one more or less
 * than the player's own, and for at least the era of the soldiers seen guarding it. A governor who defends it
 * is secret too.
 */
function cityPower(view: View, c: ViewCity): [number, number] {
  const guards = view.units.filter(
    (u) => u.at === c.at && UNITS[u.type].kind === 'military' && UNITS[u.type].domain !== 'air',
  );
  const garrison = Math.max(0, ...guards.map((u) => powerOf(u, sceneOf(view, u), 'attack')));
  const known = 12 + c.size + (c.maxHp - 100) / 3 + garrison * 0.5;
  const at = (era: number) => known + 6 * Math.min(ERAS.length - 1, Math.max(0, era));
  // Towns keep up with the calendar, which everyone knows.
  if (isTown(c.owner)) return [at(townEra(view)), at(townEra(view))];
  const shown = Math.max(0, ...guards.map((u) => eraOfUnit(u.type)));
  const low = Math.max(view.you.era - 1, shown);
  return [at(low), at(Math.max(view.you.era + 1, low)) + hiddenDefence(view, c)];
}
/** The most that a governor nobody else knows of could add to a rival's city by now. */
function hiddenDefence(view: View, c: ViewCity): number {
  if (isTown(c.owner) || c.owner === view.seat || c.small || !officesIn(view.you.era + 1)) return 0;
  return postOf('defender', view.turn, view.speed).gains?.defence ?? 0;
}
/** Health a target may have. A city that looks unharmed may have more than is shown, thanks to its governor. */
const mostHealth = (view: View, { city, unit }: Preview['target']): number =>
  city ? city.hp + (city.hp >= city.maxHp ? hiddenDefence(view, city) * CITY_HP_PER_DEFENCE : 0) : unit!.hp;
const townEra = (view: View): number => calendarEra(view.turn, view.turnLimit) - 1;
const eraOfUnit = (type: UnitTypeId): number => {
  const { tech } = UNITS[type];
  return tech ? techDef(tech).era : 0;
};

export function previewFight(view: View, u: ViewUnit, at: number, enemies?: Enemies): Preview | null {
  const target = visibleTarget(view, at, enemies);
  const def = UNITS[u.type];
  if (!target || def.kind === 'civilian' || def.nuke) return null;
  const shooting = !!def.ranged && u.order?.do !== 'move';
  if (target.unit && UNITS[target.unit.type].kind === 'civilian' && !shooting)
    return {
      target,
      dealt: [0, 0],
      taken: [0, 0],
      wins: true,
      captures: true,
      risky: false,
      flank: 0,
      shelter: null,
      led: { mine: false, theirs: false },
    };
  const scene = sceneOf(view, u, !shooting);
  const role = target.unit && UNITS[target.unit.type].role;
  const river = shooting ? 1 : crossing(view.grid, u, at, view.tiles[u.at], view.tiles[at]);
  const flank = shooting || !target.unit ? 0 : flankersSeen(view, u, at, target.unit.owner);
  const strength = (home: boolean) =>
    powerOf(u, { ...scene, home }, shooting ? 'shoot' : 'attack', role ?? 'city') * river * flankBonus(flank);
  // From further away it fights from the last tile on its way there, which may be on either side of a border.
  const walks = !shooting && def.domain !== 'air' && distance(view.grid, u.at, at) > 1;
  const least = strength(scene.home && !walks);
  const most = strength(scene.home || walks);
  const stance: Stance = shooting ? 'defend-shot' : 'defend';
  let [weak, strong] = target.city ? cityPower(view, target.city) : [0, 0];
  if (target.unit) {
    const foe = { ...target.unit };
    const foeScene = sceneOf(view, foe);
    weak = powerOf({ ...foe, order: null }, foeScene, stance, def.role);
    strong = powerOf({ ...foe, order: { do: 'fortify' } }, foeScene, stance, def.role);
  }
  const share = shooting && target.city ? SHOT_AT_CITY : 1;
  const dealt: [number, number] = [
    Math.round(damageAt(least, strong, 0) * share),
    Math.round(damageAt(most, weak, 1) * share),
  ];
  const taken: [number, number] = shooting ? [0, 0] : [damageAt(weak, most, 0), damageAt(strong, least, 1)];
  if (def.domain === 'air') taken[1] = airRisk(view, u, at, enemies ?? enemiesOf(view));
  const land = !!target.unit && UNITS[target.unit.type].domain === 'land';
  const shelter =
    land && view.tiles[at] && isWalled(view.tiles[at], target.unit!.owner)
      ? 'fort'
      : land && inTrench(target.unit!)
        ? 'trench'
        : null;
  return {
    target,
    dealt,
    taken,
    wins: dealt[0] >= mostHealth(view, target),
    captures: false,
    risky: taken[1] >= u.hp,
    flank,
    shelter,
    led: { mine: !!scene.led, theirs: !!target.unit && !!ledIn(view, target.unit) },
  };
}

/** The most damage visible anti-air crews and fighters in reach could do. Patrols are secret. */
function airRisk(view: View, u: ViewUnit, at: number, enemies: Enemies): number {
  let total = 0;
  const def = UNITS[u.type];
  for (const g of view.units) {
    const { guardsAir, role } = UNITS[g.type];
    if (!guardsAir || !enemies.has(g.owner) || distance(view.grid, g.at, at) > guardsAir.range) continue;
    total += damageAt(airGuardPower(g, def.role), airDefencePower(u, role), 1);
  }
  return Math.min(100, total);
}
