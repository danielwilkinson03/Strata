/** Small towns take up their jobs, and governors theirs, as a turn ends. Independent towns are in world/towns.ts. */
import { tell } from '../combat.ts';
import { GOVERNOR_IDS, type GovernorId } from '../content/governors.ts';
import type { RoleId } from '../content/roles.ts';
import { officesIn, rankOf, travelTurns } from '../governors.ts';
import { cityObstacles, cityPrice, roleTurns, staysCity } from '../roles.ts';
import { eraOf } from '../rules.ts';
import type { ActionError, City, GameState, Player } from '../types.ts';
import { freeGold } from './service.ts';

/** Plans what a settlement should be. Nobody else hears of it before the turn ends. */
export function planRole(
  state: GameState,
  p: Player,
  id: string,
  to: RoleId | 'city' | null,
): ActionError | null {
  const city = state.cities[id];
  if (city?.owner !== p.seat) return 'not-yours';
  const { roles } = p.plan;
  const before = roles[id];
  delete roles[id];
  // Choosing what it is already takes back a change of mind.
  if (to === null || to === (city.small?.role ?? 'city')) return null;
  const keep = (error: ActionError): ActionError => {
    if (before) roles[id] = before;
    return error;
  };
  if (to !== 'city') {
    if (!city.small && cityObstacles(state, city).length) return keep('not-allowed');
    roles[id] = { to, gold: 0 };
    // A small town has no governor, so nobody sets out for it.
    for (const g of GOVERNOR_IDS) if (p.plan.governors[g] === id) delete p.plan.governors[g];
    return null;
  }
  const gold = cityPrice(eraOf(p.techs), state.speed);
  const units = Object.values(state.units).filter((u) => u.owner === p.seat);
  if (gold > freeGold(p, units, state.speed)) return keep('too-poor');
  roles[id] = { to, gold };
  return null;
}

/** Plans where a governor goes. One city takes one, so the latest choice counts. */
export function planGovernor(
  state: GameState,
  p: Player,
  id: GovernorId,
  to: string | null,
): ActionError | null {
  const { governors } = p.plan;
  if (to === null) {
    delete governors[id];
    return null;
  }
  const city = state.cities[to];
  if (city?.owner !== p.seat) return 'not-yours';
  if (!staysCity(city, p.plan.roles)) return 'not-allowed';
  const now = p.governors.find((g) => g.id === id);
  if (!now) {
    const fresh = GOVERNOR_IDS.filter(
      (g) => g !== id && governors[g] && !p.governors.some((o) => o.id === g),
    );
    const free = officesIn(eraOf(p.techs)) - p.governors.length;
    // Someone else who was only going to be appointed to this very city makes way.
    if (free - fresh.filter((g) => governors[g] !== to).length < 1) return 'no-room';
  }
  for (const g of GOVERNOR_IDS) if (governors[g] === to) delete governors[g];
  if (now?.city === to) delete governors[id];
  else governors[id] = to;
  return null;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Follows what players chose for their settlements this turn. */
export function resolveRoles(state: GameState): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    for (const [id, { to, gold }] of Object.entries(p.plan.roles)) {
      const city = state.cities[id];
      // It may have fallen, or been handed over.
      if (city?.owner !== p.seat) continue;
      if (to !== 'city') takeJob(state, p, city, to);
      else if (city.small) {
        // Running deals are paid first, so the gold may be gone.
        if (p.gold < gold) {
          tell(state, p.seat, { type: 'unpaid', what: 'city', city: city.name, gold } as never);
          continue;
        }
        p.gold = round1(p.gold - gold);
        city.small = null;
        tell(state, p.seat, { type: 'role', city: city.name, role: null, at: city.at } as never);
      }
    }
    keepSeat(state, p);
  }
}

function takeJob(state: GameState, p: Player, city: City, role: RoleId): void {
  if (city.small?.role === role || (!city.small && cityObstacles(state, city).length)) return;
  if (!city.small) {
    p.gold = round1(p.gold + (city.paid ?? 0));
    delete city.paid;
    // Work already done on anything is kept, for when it becomes a city again.
    Object.assign(city, { making: null, queue: [], plots: {}, specialists: {}, trade: null });
  }
  city.small = { role, from: state.turn + 1 + roleTurns(state.speed) };
  tell(state, p.seat, { type: 'role', city: city.name, role, at: city.at } as never);
}

/** A capital is always a full city, and so is at least one city of every country, or it could never make anything again. */
function keepSeat(state: GameState, p: Player): void {
  const mine = Object.values(state.cities).filter((c) => c.owner === p.seat);
  if (!mine.length) return;
  const seat =
    mine.find((c) => c.capital) ??
    mine.find((c) => !c.small) ??
    mine.reduce((a, b) => (b.size > a.size || (b.size === a.size && b.at < a.at) ? b : a));
  if (!seat.small) return;
  seat.small = null;
  tell(state, p.seat, { type: 'role', city: seat.name, role: null, free: true, at: seat.at } as never);
}

/** Governors travel, take office and learn. Whoever has lost their city comes home and waits for another. */
export function resolveGovernors(state: GameState): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    const fits = (id: string | null): City | undefined => {
      const city = id === null ? undefined : state.cities[id];
      return city?.owner === p.seat && !city.small ? city : undefined;
    };
    for (const g of p.governors) {
      if (g.city === null) continue;
      if (!fits(g.city)) {
        g.city = null;
        tell(state, p.seat, { type: 'governor', governor: g.id, news: 'home' } as never);
      } else if (g.from <= state.turn) {
        const before = rankOf(g.served, state.speed);
        g.served += 1;
        const rank = rankOf(g.served, state.speed);
        const { name, at } = state.cities[g.city]!;
        if (rank > before)
          tell(state, p.seat, {
            type: 'governor',
            governor: g.id,
            news: 'rank',
            rank,
            city: name,
            at,
          } as never);
      }
    }
    const offices = officesIn(eraOf(p.techs));
    for (const id of GOVERNOR_IDS) {
      const city = fits(p.plan.governors[id] ?? null);
      if (!city) continue;
      let g = p.governors.find((o) => o.id === id);
      if (!g) {
        if (p.governors.length >= offices) continue;
        g = { id, city: null, from: 0, served: 0 };
        p.governors.push(g);
      }
      if (g.city === city.id) continue;
      // One city has one governor. Whoever was there makes way, unless they are being sent elsewhere too.
      for (const o of p.governors) if (o.city === city.id) o.city = null;
      Object.assign(g, { city: city.id, from: state.turn + 1 + travelTurns(state.speed) });
    }
  }
}
