/** What happens around a city under attack: enemy soldiers on its land, a full siege, and shots from its walls. */
import { bury, cityStrength, damage, reportFight, train, unitStrength } from '../combat.ts';
import { BUILDINGS } from '../content/buildings.ts';
import { roleDef } from '../content/roles.ts';
import { UNITS } from '../content/units.ts';
import { distance, neighbours } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import { roleNow } from '../roles.ts';
import { atWar, isAircraft, isMilitary } from '../rules.ts';
import type { City, GameState, Unit } from '../types.ts';
import { seesUnit, visibleTo } from '../vision.ts';
import { inTruce } from '../world/truces.ts';

const BESIEGERS = 3;
export const WALL_RANGE = 2;
/** Barracks help a city hold out, but only real fortifications have guns or archers on them. */
export function hasWalls(state: Pick<GameState, 'turn'>, city: City): boolean {
  const role = roleNow(city, state.turn);
  return (!!role && !!roleDef(role).fort) || city.buildings.some((b) => (BUILDINGS[b].defence ?? 0) >= 12);
}

/** Tiles an enemy soldier or ship stands on. Citizens cannot work them. A hidden submarine is not noticed. */
export function heldByEnemy(state: GameState, seat: number): Set<number> {
  const out = new Set<number>();
  for (const u of Object.values(state.units))
    if (atWar(state, seat, u.owner) && isMilitary(u) && !UNITS[u.type].hidden && !inTruce(state, u, seat))
      out.add(u.at);
  return out;
}

/** A city with three or more enemy units at its gates cannot repair itself. */
export function isBesieged(state: GameState, city: City): boolean {
  const held = heldByEnemy(state, city.owner);
  return neighbours(state.grid, city.at).filter((n) => held.has(n)).length >= BESIEGERS;
}

/** Cities with walls shoot once a turn at the weakest enemy within two tiles. */
export function resolveCityFire(state: GameState, rng: Rng): void {
  const hits: (() => void)[] = [];
  for (const city of Object.values(state.cities)) {
    if (city.hp <= 0 || !hasWalls(state, city)) continue;
    const near = Object.values(state.units).filter(
      (u) =>
        atWar(state, city.owner, u.owner) &&
        isMilitary(u) &&
        !isAircraft(u) &&
        !inTruce(state, u, city.owner) &&
        distance(state.grid, u.at, city.at) <= WALL_RANGE,
    );
    if (!near.length) continue;
    const seen = visibleTo(state, city.owner);
    const inSight = shuffle(
      rng,
      near.filter((u) => seesUnit(state, city.owner, u, seen)),
    );
    if (!inSight.length) continue;
    const u: Unit = inSight.reduce((a, b) => (b.hp < a.hp ? b : a));
    const shot = cityStrength(state, city) * 0.8;
    const dealt = Math.round(damage(shot, unitStrength(state, u, 'defend-shot', 'siege'), rng) * 0.6);
    hits.push(() => {
      u.hp -= dealt;
      const dead = u.hp <= 0;
      reportFight(
        state,
        { seat: city.owner, unit: null, dealt, dead: false },
        { seat: u.owner, unit: u, dealt: 0, dead },
        u.at,
      );
      if (dead) bury(state, u);
      else train(state, u, 1);
    });
  }
  for (const land of hits) land();
}
