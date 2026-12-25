import {
  bury,
  cityStrength,
  damage,
  reportFight,
  roleOf,
  targetAt,
  train,
  unitStrength,
  XP,
} from '../combat.ts';
import { UNITS } from '../content/units.ts';
import { isGeneral } from '../generals.ts';
import { distance } from '../hex.ts';
import type { Rng } from '../rng.ts';
import { isAircraft } from '../rules.ts';
import { rangeOf, SHOT_AT_CITY } from '../strength.ts';
import type { GameState, Unit } from '../types.ts';
import { seesUnit, visibleTo } from '../vision.ts';
import { resolveInterception } from './air.ts';
import { rout } from './generals.ts';

/**
 * Every shot and air strike. Defenders meet aircraft first. After that each shot is worked out from the
 * positions and health at that moment, and then all of them land together.
 */
export function resolveRanged(state: GameState, rng: Rng): void {
  const shots: { u: Unit; at: number }[] = [];
  const sight = new Map<number, Uint8Array>();
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'shoot') continue;
    const at = u.order.to;
    u.order = null;
    if (!UNITS[u.type].ranged || distance(state.grid, u.at, at) > rangeOf(u)) continue;
    if (!sight.has(u.owner)) sight.set(u.owner, visibleTo(state, u.owner));
    if (sight.get(u.owner)![at] && findTarget(state, u, at, sight)) shots.push({ u, at });
  }
  resolveInterception(
    state,
    shots.filter((s) => isAircraft(s.u)),
    rng,
  );

  const hits: (() => void)[] = [];
  for (const { u, at } of shots) {
    if (!state.units[u.id]) continue;
    const target = findTarget(state, u, at, sight);
    if (!target) continue;
    const power = unitStrength(state, u, 'shoot', target.city ? 'city' : roleOf(target.unit!));
    const dealt = target.city
      ? Math.round(damage(power, cityStrength(state, target.city), rng) * SHOT_AT_CITY)
      : damage(power, unitStrength(state, target.unit!, 'defend-shot', roleOf(u)), rng);
    const seat = target.city?.owner ?? target.unit!.owner;
    hits.push(() => {
      // Someone else's shot may already have driven this general off.
      if (target.unit && isGeneral(target.unit) && (target.unit.at !== at || !state.units[target.unit.id]))
        return;
      if (target.city) target.city.hp = Math.max(0, target.city.hp - dealt);
      else target.unit!.hp -= dealt;
      const dead = !!target.unit && target.unit.hp <= 0;
      reportFight(
        state,
        { seat: u.owner, unit: u, dealt, dead: false },
        { seat, unit: target.unit ?? null, dealt: 0, dead: dead && !isGeneral(target.unit!) },
        at,
      );
      if (dead && isGeneral(target.unit!)) rout(state, target.unit!, u.owner);
      else if (dead) bury(state, target.unit!);
      else if (target.unit) train(state, target.unit, 1);
      train(state, u, XP.shoot + (dead ? XP.kill : 0));
    });
  }
  for (const land of hits) land();
}

const findTarget = (state: GameState, u: Unit, at: number, sight: Map<number, Uint8Array>) =>
  targetAt(state, u.owner, at, (o) => seesUnit(state, u.owner, o, sight.get(u.owner)!));
