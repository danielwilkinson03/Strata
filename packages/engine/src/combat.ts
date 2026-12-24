import { BUILDINGS } from './content/buildings.ts';
import { terrainDef } from './content/terrain.ts';
import { UNITS } from './content/units.ts';
import type { Rng } from './rng.ts';
import { atWar, eraOf, isMilitary, MAX_HP, unitsAt } from './rules.ts';
import type { City, GameEvent, GameState, Unit } from './types.ts';
import { isSeat, techsOf } from './world/owners.ts';

const BASE_DAMAGE = 30;
const FORTIFIED = 1.25;
const COVER = 1.25;

/** Damage one side deals. An even fight costs each side about a third of its health. */
export function damage(attack: number, defence: number, rng: Rng): number {
  const ratio = Math.max(0.2, Math.min(4, (attack / Math.max(defence, 1)) ** 1.4));
  return Math.max(1, Math.round(BASE_DAMAGE * ratio * (0.85 + rng() * 0.3)));
}

const health = (hp: number): number => 0.6 + 0.4 * (hp / MAX_HP);

export function unitStrength(state: GameState, u: Unit, defending: boolean): number {
  const def = UNITS[u.type];
  const tile = state.tiles[u.at]!;
  const atSea = def.domain === 'land' && terrainDef(tile.t).water;
  let s = (atSea ? 6 + 4 * eraOf(techsOf(state, u.owner)) : def.strength) * health(u.hp);
  if (defending && !atSea) {
    if (tile.h || tile.f) s *= COVER;
    if (u.order?.do === 'fortify') s *= FORTIFIED;
  }
  return s;
}

export function cityStrength(state: GameState, c: City): number {
  const garrison = Math.max(
    0,
    ...unitsAt(state, c.at)
      .filter(isMilitary)
      .map((u) => unitStrength(state, u, false)),
  );
  const walls = c.buildings.reduce((sum, b) => sum + (BUILDINGS[b].defence ?? 0), 0);
  return 12 + 6 * eraOf(techsOf(state, c.owner)) + c.size + walls + garrison * 0.5;
}

/** The enemy a seat would hit on this tile: a city first, then its best defender. */
export function targetAt(state: GameState, seat: number, at: number): { city?: City; unit?: Unit } | null {
  const city = Object.values(state.cities).find((c) => c.at === at && atWar(state, seat, c.owner));
  if (city) return { city };
  const enemies = unitsAt(state, at).filter((u) => atWar(state, seat, u.owner));
  if (!enemies.length) return null;
  enemies.sort((a, b) => unitStrength(state, b, true) - unitStrength(state, a, true));
  return { unit: enemies[0]! };
}

/** Adds to a player's news. Raiders and towns read no news. */
export function tell(state: GameState, seat: number, event: Omit<GameEvent, 'turn'>): void {
  if (isSeat(seat)) state.players[seat]!.events.push({ ...event, turn: state.turn } as GameEvent);
}

/** Removes a unit that has run out of health. */
export function bury(state: GameState, u: Unit): void {
  delete state.units[u.id];
}

/** Reports one fight to both sides. Each side only learns what it took part in. */
export function reportFight(
  state: GameState,
  a: { seat: number; unit: Unit | null; dealt: number; dead: boolean },
  b: { seat: number; unit: Unit | null; dealt: number; dead: boolean },
  at: number,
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
    } as Omit<GameEvent, 'turn'>);
}
