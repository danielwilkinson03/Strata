/**
 * How strong a unit is in a given fight. The server uses this to settle fights and the app uses it to
 * preview them, so the two can never disagree. It only reads what it is given.
 */
import { PERKS, type PerkDef, type PerkId } from './content/perks.ts';
import type { Prowess } from './content/strengths.ts';
import { terrainDef } from './content/terrain.ts';
import { type Role, UNITS, type UnitDef, type UnitTypeId } from './content/units.ts';
import type { Tile, Unit, ViewTile, ViewUnit } from './types.ts';

export const MAX_HP = 100;
const BASE_DAMAGE = 30;
/** What digging in is worth in defence: at once, once the trenches are finished, and inside a fort. */
export const FORTIFIED = 1.25;
export const IN_TRENCH = 1.5;
export const IN_FORT = 1.6;
/** Turns of digging in that it takes to finish trenches. */
export const TRENCH_TURNS = 2;
/** Riders, tanks and helicopters do not dig. */
const DIGGERS: readonly Role[] = ['recon', 'melee', 'spear', 'ranged', 'siege', 'antiair'];
const COVER = 1.25;
/** A unit whose country has lost the resource it runs on. */
export const SHORT_OF_SUPPLY = 0.75;

type Skilled = { type: UnitTypeId; perks: readonly PerkId[] };
export type AnyUnit = Unit | ViewUnit;

/** Everything a unit is trained in: what its kind always knows, and what it has learned. */
export const perksOf = (u: Skilled): readonly PerkId[] => {
  const { knows } = UNITS[u.type];
  return knows ? [...new Set([...knows, ...u.perks])] : u.perks;
};
const multiply = (u: Skilled, key: 'attack' | 'defend' | 'cover' | 'city' | 'air'): number =>
  perksOf(u).reduce((total, p) => total * ((PERKS[p] as PerkDef)[key] ?? 1), 1);
const add = (u: Skilled, key: 'moves' | 'sight' | 'range' | 'heals' | 'medic'): number =>
  perksOf(u).reduce((total, p) => total + ((PERKS[p] as PerkDef)[key] ?? 0), 0);
export const hasPerk = (u: Skilled, key: 'tireless' | 'amphibious'): boolean =>
  perksOf(u).some((p) => !!(PERKS[p] as PerkDef)[key]);

export const movesOf = (u: Skilled): number => UNITS[u.type].moves + add(u, 'moves');
export const sightOf = (u: Skilled): number => UNITS[u.type].sight + add(u, 'sight');
export const healingOf = (u: Skilled): number => add(u, 'heals');
export const medicOf = (u: Skilled): number => add(u, 'medic');
/** How far a unit can shoot or strike, or 0 if it cannot. */
export const rangeOf = (u: Skilled): number => {
  const def = UNITS[u.type];
  return def.nuke?.range ?? (def.ranged ? def.ranged.range + add(u, 'range') : 0);
};

export interface Scene {
  /** Where the unit is. */
  tile: Tile | ViewTile;
  /** The era of the country that owns it, which decides how well its transports are armed. */
  era: number;
  short?: boolean;
  /** What a general nearby adds. */
  led?: Lead | undefined;
  /** What its country's soldiers are good at, and whether it stands on its country's own land. */
  prowess?: Prowess | undefined;
  home?: boolean;
}
/** Multiplies strength in attack, in defence, and once more against cities. See `generals.ts`. */
export interface Lead {
  attack: number;
  defend: number;
  city: number;
}
export type Stance = 'attack' | 'shoot' | 'defend' | 'defend-shot';

const health = (hp: number): number => 0.6 + 0.4 * (hp / MAX_HP);

/** Soldiers on the water are aboard transports, and fight as those. */
export const isAboard = (def: Pick<UnitDef, 'domain'>, tile: Tile | ViewTile): boolean =>
  def.domain === 'land' && !!terrainDef(tile.t).water;

export const digsTrenches = (type: UnitTypeId): boolean => DIGGERS.includes(UNITS[type].role);
export const inTrench = (u: Pick<AnyUnit, 'type' | 'dug'>): boolean =>
  (u.dug ?? 0) >= TRENCH_TURNS && digsTrenches(u.type);

/** Whether a unit of this country is inside walls here: any fort, or one of its own garrisons. */
export const isWalled = (tile: Tile | ViewTile, owner: number): boolean =>
  tile.i === 'fort' || (tile.q === 'garrison' && !tile.qw && !tile.fl && tile.o === owner);

/** What a land unit gains from whatever it stands in. Only the best of them counts. */
function shelter(u: AnyUnit, tile: Tile | ViewTile): number {
  if (isWalled(tile, u.owner)) return IN_FORT;
  if (inTrench(u)) return IN_TRENCH;
  return u.order?.do === 'fortify' ? FORTIFIED : 1;
}

export function powerOf(u: AnyUnit, scene: Scene, stance: Stance, against?: Role | 'city'): number {
  const def = UNITS[u.type];
  const defending = stance === 'defend' || stance === 'defend-shot';
  const aboard = isAboard(def, scene.tile) && !(hasPerk(u, 'amphibious') && !defending);
  let s = stance === 'shoot' ? (def.ranged?.strength ?? 0) : def.strength;
  if (aboard) s = Math.min(s, 6 + 5 * scene.era);
  s *= health(u.hp);
  if (scene.prowess && def.domain !== 'air') {
    const { attack = 0, defend = 0, home = 0 } = scene.prowess;
    s *= 1 + ((defending ? defend : attack) + (scene.home ? home : 0)) / 100;
  }
  if (scene.short) s *= SHORT_OF_SUPPLY;
  if (against) s *= def.against?.[against] ?? 1;
  const led = aboard ? undefined : scene.led;
  if (!defending) {
    if (led) s *= led.attack * (against === 'city' ? led.city : 1);
    return s * multiply(u, 'attack') * (against === 'city' ? multiply(u, 'city') : 1);
  }
  if (led) s *= led.defend;
  s *= multiply(u, 'defend');
  if (stance === 'defend-shot') s *= multiply(u, 'cover');
  if (def.domain === 'land' && !aboard) {
    if (scene.tile.h || scene.tile.f) s *= COVER;
    s *= shelter(u, scene.tile);
  }
  return s;
}

/** Strength of a fighter or an anti-air crew shooting at an aircraft. */
export function airGuardPower(u: AnyUnit, against: Role, short = false): number {
  const def = UNITS[u.type];
  const s = (def.guardsAir?.strength ?? 0) * health(u.hp) * multiply(u, 'air');
  return s * (def.against?.[against] ?? 1) * (short ? SHORT_OF_SUPPLY : 1);
}
/** Strength of an aircraft holding off whoever intercepts it. */
export function airDefencePower(u: AnyUnit, against: Role, short = false): number {
  const def = UNITS[u.type];
  const s =
    def.strength * health(u.hp) * multiply(u, 'defend') * (def.role === 'fighter' ? multiply(u, 'air') : 1);
  return s * (def.against?.[against] ?? 1) * (short ? SHORT_OF_SUPPLY : 1);
}

/** Damage one side deals. `luck` runs from 0 to 1. An even fight costs each side about a third of its health. */
export function damageAt(attack: number, defence: number, luck: number): number {
  const ratio = Math.max(0.2, Math.min(4, (attack / Math.max(defence, 1)) ** 1.4));
  return Math.max(1, Math.round(BASE_DAMAGE * ratio * (0.85 + luck * 0.3)));
}
/** Shots at a city's walls do less than shots at soldiers. */
export const SHOT_AT_CITY = 0.7;
