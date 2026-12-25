import { cityDefence } from './cities.ts';
import type { CivId } from './content/civs.ts';
import { levelOf, MAX_XP } from './content/perks.ts';
import type { Might } from './content/power.ts';
import type { Prowess } from './content/strengths.ts';
import { type Role, UNITS } from './content/units.ts';
import { generalsBy, ledBy, lessonsOf } from './generals.ts';
import type { Rng } from './rng.ts';
import { prowessUnder, type Reign } from './rulers.ts';
import { atWar, eraOf, isAircraft, isMilitary, unitsAt } from './rules.ts';
import { damageAt, powerOf, type Stance } from './strength.ts';
import { isShort } from './supply.ts';
import type { City, GameEvent, GameState, Unit } from './types.ts';
import { isSeat, techsOf } from './world/owners.ts';
import { inTruce } from './world/truces.ts';

/** Experience for each kind of fight. */
export const XP = { attack: 5, defend: 4, shoot: 3, kill: 3 } as const;

export const damage = (attack: number, defence: number, rng: Rng): number => damageAt(attack, defence, rng());

/** What the soldiers of whoever owns them are good at. Raiders and towns have no country. */
export const prowessOf = (
  owner: { civ: CivId; reign?: Reign | undefined; power?: Might | null | undefined } | undefined,
): Prowess | undefined => owner && prowessUnder(owner.civ, owner.reign, owner.power);
const prowessIn = (state: GameState, owner: number): Prowess | undefined => {
  const p = state.players[owner];
  return prowessOf(p && { civ: p.civ, reign: p.society.reigns.at(-1), power: p.society.power });
};

const eraOfOwner = (state: GameState, owner: number): number => eraOf(techsOf(state, owner));
export const roleOf = (u: Unit): Role => UNITS[u.type].role;

export function unitStrength(state: GameState, u: Unit, stance: Stance, against?: Role | 'city'): number {
  const tile = state.tiles[u.at]!;
  const scene = {
    tile,
    era: eraOfOwner(state, u.owner),
    short: isShort(state, u),
    prowess: prowessIn(state, u.owner),
    home: tile.o === u.owner,
    led: ledBy(state, u),
  };
  return powerOf(u, scene, stance, against);
}

export function cityStrength(state: GameState, c: City): number {
  const garrison = Math.max(
    0,
    ...unitsAt(state, c.at)
      .filter((u) => isMilitary(u) && !isAircraft(u))
      .map((u) => unitStrength(state, u, 'attack')),
  );
  return 12 + 6 * eraOfOwner(state, c.owner) + c.size + cityDefence(state, c) + garrison * 0.5;
}

/** The enemy a seat would hit on this tile: a city first, then its best defender. */
export function targetAt(
  state: GameState,
  seat: number,
  at: number,
  seen?: (u: Unit) => boolean,
): { city?: City; unit?: Unit } | null {
  const city = Object.values(state.cities).find((c) => c.at === at && atWar(state, seat, c.owner));
  if (city) return { city };
  const best = unitsAt(state, at)
    .filter((u) => atWar(state, seat, u.owner) && !isAircraft(u) && (!seen || seen(u)))
    .filter((u) => !inTruce(state, u, seat))
    .map((u) => ({ u, s: unitStrength(state, u, 'defend') }))
    .sort((a, b) => b.s - a.s)[0];
  return best ? { unit: best.u } : null;
}

/** Adds to a player's news. Raiders and towns read no news. */
/** News of any kind, before the turn is added to it. */
export type Untold<E = GameEvent> = E extends unknown ? Omit<E, 'turn'> : never;
export function tell(state: GameState, seat: number, event: Untold): void {
  if (isSeat(seat)) state.players[seat]!.events.push({ ...event, turn: state.turn } as GameEvent);
}

/** Removes a unit that has run out of health, along with any aircraft aboard it. */
export function bury(state: GameState, u: Unit): void {
  delete state.units[u.id];
  if (!UNITS[u.type].carries || Object.values(state.cities).some((c) => c.at === u.at)) return;
  for (const plane of unitsAt(state, u.at)) if (isAircraft(plane)) delete state.units[plane.id];
}

/** Generals learn half of what the soldiers near them do. */
const TAUGHT = 2;

/** Gives experience for a fight, also to the generals nearby. */
export function train(state: GameState, u: Unit, xp: number): void {
  const near = generalsBy(state, u);
  gainXp(state, u, Math.round(xp * (1 + lessonsOf(near) / 100)));
  for (const g of near) gainXp(state, g, Math.floor(xp / TAUGHT));
}

/** Gives experience, and tells the player when the unit has earned a promotion. */
export function gainXp(state: GameState, u: Unit, xp: number): void {
  const before = levelOf(u.xp);
  u.xp = Math.min(MAX_XP, u.xp + xp);
  if (levelOf(u.xp) > before && u.hp > 0)
    tell(state, u.owner, {
      type: 'level',
      unit: u.type,
      at: u.at,
      ...(u.who ? { who: u.who } : {}),
    } as never);
}

/** Reports one fight to both sides. Each side only learns what it took part in. */
export function reportFight(
  state: GameState,
  a: { seat: number; unit: Unit | null; dealt: number; dead: boolean },
  b: { seat: number; unit: Unit | null; dealt: number; dead: boolean },
  at: number,
  flank = false,
): void {
  for (const [me, them] of [
    [a, b],
    [b, a],
  ] as const)
    tell(state, me.seat, {
      type: 'fight',
      at,
      mine: me.unit?.type ?? null,
      theirs: them.unit?.type ?? null,
      seat: them.seat,
      dealt: me.dealt,
      taken: them.dealt,
      won: them.dead,
      lost: me.dead,
      ...(flank ? { flank } : {}),
    } as Untold);
}
