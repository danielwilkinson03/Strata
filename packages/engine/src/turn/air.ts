/**
 * Aircraft. They live in a city or on a carrier, strike from there and return. Moving one means giving it
 * a new base. Fighters on patrol and anti-air crews meet enemy aircraft before they can drop anything.
 */
import { bury, damage, reportFight, roleOf, tell, train, XP } from '../combat.ts';
import { UNITS, type UnitTypeId } from '../content/units.ts';
import { distance } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import { isAircraft, unitsAt } from '../rules.ts';
import { airDefencePower, airGuardPower, rangeOf } from '../strength.ts';
import { isShort } from '../supply.ts';
import type { GameState, Unit } from '../types.ts';
import { mayFight } from '../world/truces.ts';

export const CITY_AIR_SPACE = 5;

/** Whether one more aircraft fits at this city or carrier. Nuclear weapons need a city. */
export function hasAirRoom(state: GameState, owner: number, at: number, type: UnitTypeId): boolean {
  const here = unitsAt(state, at).filter((u) => u.owner === owner);
  const planes = here.filter(isAircraft).length;
  const city = Object.values(state.cities).find((c) => c.at === at);
  if (city) return city.owner === owner && planes < CITY_AIR_SPACE;
  if (UNITS[type].nuke) return false;
  return planes < Math.max(0, ...here.map((u) => UNITS[u.type].carries ?? 0));
}

/** How far an aircraft can fly to a new base. */
export const rebaseRange = (u: Pick<Unit, 'type' | 'perks'>): number => rangeOf(u) * 2;

export const canRebase = (state: GameState, u: Unit, to: number): boolean =>
  to !== u.at && distance(state.grid, u.at, to) <= rebaseRange(u) && hasAirRoom(state, u.owner, to, u.type);

/** Which carrier each aircraft was sent to, by unit id. Worked out before anyone moves. */
export function findLandings(state: GameState): Map<string, Unit> {
  const out = new Map<string, Unit>();
  const cities = new Set(Object.values(state.cities).map((c) => c.at));
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'move' || !isAircraft(u) || cities.has(u.order.to)) continue;
    const carrier = unitsAt(state, u.order.to).find((o) => o.owner === u.owner && UNITS[o.type].carries);
    if (carrier) out.set(u.id, carrier);
  }
  return out;
}

/**
 * Runs after everyone has moved, so a base that was lost this turn cannot be landed on. Aircraft follow a
 * carrier that sailed on, as far as they can fly.
 */
export function resolveAirMoves(state: GameState, landings: Map<string, Unit>): void {
  for (const u of Object.values(state.units)) {
    if (u.order?.do !== 'move' || !isAircraft(u)) continue;
    const carrier = landings.get(u.id);
    const to = carrier && state.units[carrier.id] ? carrier.at : u.order.to;
    if (canRebase(state, u, to)) u.at = to;
    else tell(state, u.owner, { type: 'blocked', unit: u.type, at: u.at } as never);
    u.order = null;
  }
}

/** Each patrol and each crew takes on one attacker, chosen by chance. All of their fire lands together. */
export function resolveInterception(
  state: GameState,
  strikes: readonly { u: Unit; at: number }[],
  rng: Rng,
): void {
  if (!strikes.length) return;
  const hits: { guard: Unit; plane: Unit; at: number; dealt: number; taken: number }[] = [];
  for (const guard of Object.values(state.units)) {
    const { guardsAir } = UNITS[guard.type];
    if (!guardsAir || (isAircraft(guard) && guard.order?.do !== 'patrol')) continue;
    const s = shuffle(
      rng,
      strikes.filter(
        ({ u, at }) => mayFight(state, u, guard) && distance(state.grid, guard.at, at) <= guardsAir.range,
      ),
    )[0];
    if (!s) continue;
    const attack = airGuardPower(guard, roleOf(s.u), isShort(state, guard));
    const defence = airDefencePower(s.u, roleOf(guard), isShort(state, s.u));
    hits.push({
      guard,
      plane: s.u,
      at: s.at,
      dealt: damage(attack, defence, rng),
      // Crews on the ground are out of reach. A bomber's own guns do half of what a fighter's do.
      taken: isAircraft(guard)
        ? Math.round(damage(defence, attack, rng) * (roleOf(s.u) === 'fighter' ? 1 : 0.5))
        : 0,
    });
  }
  for (const h of hits) {
    h.plane.hp -= h.dealt;
    h.guard.hp -= h.taken;
  }
  for (const { guard, plane, at, dealt, taken } of hits) {
    const [guardLost, planeLost] = [guard.hp <= 0, plane.hp <= 0];
    reportFight(
      state,
      { seat: guard.owner, unit: guard, dealt, dead: guardLost },
      { seat: plane.owner, unit: plane, dealt: taken, dead: planeLost },
      at,
    );
    if (!guardLost) train(state, guard, XP.defend + (planeLost ? XP.kill : 0));
    if (!planeLost) train(state, plane, XP.defend + (guardLost ? XP.kill : 0));
  }
  for (const { guard, plane } of hits) for (const u of [guard, plane]) if (u.hp <= 0) bury(state, u);
}
