import { bury, cityStrength, damage, reportFight, targetAt, unitStrength } from '../combat.ts';
import { UNITS } from '../content/units.ts';
import { distance } from '../hex.ts';
import type { Rng } from '../rng.ts';
import type { GameState } from '../types.ts';
import { visibleTo } from '../vision.ts';

/** Every shot is worked out from the positions and health at the start, then all of them land together. */
export function resolveRanged(state: GameState, rng: Rng): void {
  const hits: (() => void)[] = [];
  const sight = new Map<number, Uint8Array>();
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'shoot') continue;
    const at = u.order.to;
    u.order = null;
    const ranged = UNITS[u.type].ranged;
    if (!ranged || distance(state.grid, u.at, at) > ranged.range) continue;
    if (!sight.has(u.owner)) sight.set(u.owner, visibleTo(state, u.owner));
    if (!sight.get(u.owner)![at]) continue;
    const target = targetAt(state, u.owner, at);
    if (!target) continue;
    const power = ranged.strength * (0.6 + 0.4 * (u.hp / 100));
    const dealt = target.city
      ? Math.round(damage(power, cityStrength(state, target.city), rng) * 0.7)
      : damage(power, unitStrength(state, target.unit!, true), rng);
    const seat = target.city?.owner ?? target.unit!.owner;
    hits.push(() => {
      if (target.city) target.city.hp = Math.max(0, target.city.hp - dealt);
      else target.unit!.hp -= dealt;
      const dead = !!target.unit && target.unit.hp <= 0;
      reportFight(
        state,
        { seat: u.owner, unit: u, dealt, dead: false },
        { seat, unit: target.unit ?? null, dealt: 0, dead },
        at,
      );
      if (dead) bury(state, target.unit!);
    });
  }
  for (const land of hits) land();
}
