/**
 * What happens while a turn is still open. In peace, moves are carried out as soon as they are confirmed, and new
 * cities always are. Both are final. Attacks, and every move of an army at war, wait until the turn ends, when
 * `movement.ts` settles them together. Others learn of nothing before that: see `veil.ts`.
 *
 * Whoever comes first gets a contested place. The one who is too late hears only that the way was closed.
 */
import { tell } from '../combat.ts';
import { MOVE_PARTS } from '../content/roads.ts';
import { isGeneral } from '../generals.ts';
import { distance } from '../hex.ts';
import type { Rng } from '../rng.ts';
import { atWar, isAircraft, isMilitary } from '../rules.ts';
import { movesOf, rangeOf, sightOf } from '../strength.ts';
import type { GameState, Order, Unit } from '../types.ts';
import { veil } from '../veil.ts';
import { meet, reveal, seesUnit, visibleTo } from '../vision.ts';
import { canRebase } from './air.ts';
import { resolveMovement } from './movement.ts';
import { canFoundAt, foundCity } from './settle.ts';

/** Whether a country is at war with another country or a town. Raiders do not count, or nobody would ever be at peace. */
export const inWar = (state: GameState, seat: number): boolean =>
  state.players.some((p) => p.alive && atWar(state, seat, p.seat)) ||
  state.towns.some((t) => t.met.includes(seat) && atWar(state, seat, t.owner));

/** Movement a unit has left this turn, in parts of a move, or null if it has not moved yet. */
export const movesLeft = (u: Unit): number | null =>
  u.went && !u.went.carried
    ? isAircraft(u)
      ? 0
      : Math.max(0, movesOf(u) * MOVE_PARTS - u.went.spent)
    : null;

/** Whether an order is aimed at someone, as far as its player can see. */
function strikes(world: GameState, u: Unit, order: Order): boolean {
  if (order.do !== 'move') return order.do === 'shoot' || order.do === 'nuke';
  const known = world.players[u.owner]!.known[order.to];
  if (known && known.city && known.city.owner !== u.owner) return true;
  const seen = visibleTo(world, u.owner);
  return Object.values(world.units).some(
    (o) => o.at === order.to && o.owner !== u.owner && seesUnit(world, u.owner, o, seen),
  );
}

/**
 * Carries out the orders these units of one country were just given, as far as they need not wait. `sent` is where
 * a general sent the whole army, because someone out of reach of its target only gets an order to come closer.
 */
export function goNow(
  state: GameState,
  seat: number,
  units: readonly Unit[],
  rng: Rng,
  sent: Order | null = null,
): void {
  const seen = veil(state, seat);
  const war = inWar(state, seat);
  const founder = units.find((u) => u.order?.do === 'found');
  if (founder) {
    settleNow(state, founder, rng);
    return;
  }
  // An army strikes as one, so nobody in it sets out before the others.
  if (sent && strikes(seen, units[0]!, sent)) return;
  if (units.some((u) => u.order && strikes(seen, u, u.order))) return;
  const going = units.filter((u) => u.order?.do === 'move' && !(war && (isMilitary(u) || isGeneral(u))));
  if (!going.length) return;
  for (const u of going) if (isAircraft(u)) fly(state, seen, u);
  const walking = new Set(going.filter((u) => !isAircraft(u)));
  // Land seen for the first time on the way can call for another way round it.
  for (let moved = walking.size > 0; moved; ) {
    const before = new Map([...walking].map((u) => [u, u.at]));
    resolveMovement(state, rng, { units: walking, seen });
    moved = [...before].some(([u, at]) => u.at !== at);
  }
  // An aircraft that sailed away from its target asks for new orders.
  for (const u of Object.values(state.units))
    if (u.went?.carried && u.owner === seat && u.order && 'to' in u.order && u.order.do === 'shoot')
      if (distance(state.grid, u.at, u.order.to) > rangeOf(u)) u.order = null;
  meet(veil(state, seat), seat);
}

function fly(state: GameState, seen: GameState, u: Unit): void {
  const { order } = u;
  u.order = null;
  if (order?.do !== 'move') return;
  if (canRebase(state, u, order.to)) {
    u.went = { from: u.went?.from ?? u.at, spent: 0 };
    u.at = order.to;
    reveal(seen, u.owner, u.at, sightOf(u));
  } else tell(state, u.owner, { type: 'blocked', unit: u.type, at: u.at } as never);
}

function settleNow(state: GameState, u: Unit, rng: Rng): void {
  const { owner, at } = u;
  if (!canFoundAt(state, u)) {
    u.order = null;
    tell(state, owner, { type: 'found-failed', at } as never);
    return;
  }
  u.order = null;
  foundCity(state, u, rng, true);
  const seen = veil(state, owner);
  reveal(seen, owner, at, 2);
  meet(seen, owner);
}

/**
 * The first thing that happens as a turn ends: everything done during it becomes known. Returns the units that
 * have moved already.
 */
export function liftVeil(state: GameState): Set<string> {
  for (const c of Object.values(state.cities)) delete c.born;
  // Whoever was met during the turn now hears of it as well.
  for (const p of state.players)
    for (const e of [...p.events]) {
      if (e.type !== 'met' || e.turn !== state.turn) continue;
      const other = state.players[e.seat]!;
      if (other.met.includes(p.seat)) continue;
      other.met.push(p.seat);
      tell(state, e.seat, { type: 'met', seat: p.seat } as never);
    }
  return new Set(Object.values(state.units).flatMap((u) => (u.went ? [u.id] : [])));
}

/** Everyone can move again. */
export function restMoves(state: GameState): void {
  for (const u of Object.values(state.units)) delete u.went;
}
