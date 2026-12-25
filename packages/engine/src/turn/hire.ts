/**
 * Soldiers for rent. They are paid for as the turn ends, serve for a set time and then leave, unless they are
 * paid again. They cost no upkeep and bring their own horses, iron and fuel. What is on offer follows the
 * calendar, like the arms of raiders and towns, so a rich country that fell behind can still defend itself.
 */
import { tell } from '../combat.ts';
import type { TechId } from '../content/techs.ts';
import { terrainDef } from '../content/terrain.ts';
import { UNITS, type UnitTypeId } from '../content/units.ts';
import { disc, neighbours } from '../hex.ts';
import type { Rng } from '../rng.ts';
import { atWar, makeUnit, scaled, slotOf, unitsAt } from '../rules.ts';
import type { ActionError, GameState, Player, Unit } from '../types.ts';
import { RAIDERS, techsOf } from '../world/owners.ts';
import { landSoldiers } from '../world/raiders.ts';
import { freeGold } from './service.ts';

export const HIRE_TECH: TechId = 'currency';
/** The most a country may have in its pay at once. */
export const MOST_HIRED = 4;
/** Gold for each point of production the unit is worth. Buying one for good costs far more. */
const RATE = 1.2;

/** Units move no faster in a short match, so there is a least. */
export const hireTurns = (speed: GameState['speed']): number => Math.max(6, scaled(12, speed));
export const hireCost = (type: UnitTypeId, speed: GameState['speed']): number =>
  scaled(UNITS[type].cost * RATE, speed);

const mine = (state: GameState, seat: number): Unit[] =>
  Object.values(state.units).filter((u) => u.owner === seat);

/** Who could be hired now, or nobody before money is known. */
export function hireOptions(state: GameState, seat: number): UnitTypeId[] {
  if (!state.players[seat]!.techs.includes(HIRE_TECH)) return [];
  const techs = techsOf(state, RAIDERS);
  return [...landSoldiers(techs, false), ...landSoldiers(techs, true)];
}

export const hiredCount = (state: GameState, p: Player): number =>
  mine(state, p.seat).filter((u) => u.until !== undefined).length + p.plan.hire.length;

export function planHire(
  state: GameState,
  seat: number,
  action: { city: string; unit: UnitTypeId; on: boolean },
): ActionError | null {
  const { hire } = state.players[seat]!.plan;
  const { city, unit, on } = action;
  if (!on) {
    const at = hire.findIndex((h) => h.city === city && h.unit === unit);
    if (at >= 0) hire.splice(at, 1);
    return null;
  }
  const p = state.players[seat]!;
  if (state.cities[city]?.owner !== seat) return 'not-yours';
  if (!hireOptions(state, seat).includes(unit)) return 'not-allowed';
  if (hiredCount(state, p) >= MOST_HIRED) return 'no-room';
  const gold = hireCost(unit, state.speed);
  if (freeGold(p, mine(state, seat), state.speed) < gold) return 'too-poor';
  hire.push({ city, unit, gold });
  return null;
}

/** Pays a hired soldier to serve for longer. */
export function planStay(state: GameState, seat: number, id: string, on: boolean): ActionError | null {
  const p = state.players[seat]!;
  if (!on) {
    delete p.plan.stay[id];
    return null;
  }
  const u = state.units[id];
  if (u?.owner !== seat) return 'not-yours';
  if (u.until === undefined || p.plan.stay[id]) return 'not-allowed';
  const gold = hireCost(u.type, state.speed);
  if (freeGold(p, mine(state, seat), state.speed) < gold) return 'too-poor';
  p.plan.stay[id] = gold;
  return null;
}

/** Takes the money first thing as a turn ends, before upkeep or robbers can swallow it. */
export function payHired(state: GameState): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    const pay = (gold: number, unit: UnitTypeId, what: 'hire' | 'stay'): boolean => {
      // Running deals are paid first, so the gold may be gone.
      if (p.gold < gold) {
        tell(state, p.seat, { type: 'unpaid', what, unit, gold } as never);
        return false;
      }
      p.gold = Math.round((p.gold - gold) * 10) / 10;
      return true;
    };
    for (const [id, gold] of Object.entries(p.plan.stay)) {
      const u = state.units[id];
      if (u?.owner === p.seat && u.until !== undefined && pay(gold, u.type, 'stay'))
        u.until += hireTurns(state.speed);
    }
    p.plan.hire = p.plan.hire.filter((h) => pay(h.gold, h.unit, 'hire'));
  }
}

/** New soldiers arrive like any others a city makes, and those whose time is up go. */
export function resolveHired(state: GameState, rng: Rng): void {
  for (const u of Object.values(state.units)) {
    if (u.until === undefined || u.until > state.turn) continue;
    delete state.units[u.id];
    tell(state, u.owner, { type: 'hire-over', unit: u.type, at: u.at } as never);
  }
  for (const p of state.players)
    for (const { city: id, unit, gold } of p.plan.hire) {
      const city = state.cities[id];
      const at = city?.owner === p.seat ? roomFor(state, p.seat, city.at, unit) : undefined;
      if (!city || at === undefined) {
        p.gold = Math.round((p.gold + gold) * 10) / 10;
        tell(state, p.seat, { type: 'hire-failed', unit, city: city?.name ?? '', gold } as never);
        continue;
      }
      const until = state.turn + hireTurns(state.speed);
      const u: Unit = { ...makeUnit(rng, unit, p.seat, at), until };
      state.units[u.id] = u;
      tell(state, p.seat, { type: 'hired', unit, city: city.name, until, at } as never);
    }
}

/** The nearest place around a city where a new unit can stand. */
export function roomFor(
  state: GameState,
  seat: number,
  city: number,
  type: UnitTypeId,
  steps = 1,
): number | undefined {
  const spots = steps > 1 ? disc(state.grid, city, steps) : [city, ...neighbours(state.grid, city)];
  return spots.find((i) => {
    const t = state.tiles[i]!;
    const { water, impassable } = terrainDef(t.t);
    if (i !== city && (water || impassable)) return false;
    // Never onto land of a country at peace, where they would not be allowed to stand.
    if (t.o !== undefined && t.o !== seat && !atWar(state, t.o, seat)) return false;
    if (state.camps.some((c) => c.at === i)) return false;
    return unitsAt(state, i).every((o) => o.owner === seat && slotOf(o) !== slotOf({ type }));
  });
}
