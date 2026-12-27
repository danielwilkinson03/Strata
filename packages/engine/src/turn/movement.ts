/**
 * Moves every unit at once. Each unit's steps are spread evenly over the turn, so a unit with 4 moves takes
 * two steps in the time a unit with 2 moves takes one. Steps that finish at the same moment are settled
 * together, and nothing here depends on which player confirmed first.
 *
 * Clashes:
 * - Enemies who reach the same tile, or try to swap tiles, fight. If both live, nobody gets the tile.
 * - Players at peace who reach the same empty tile: chance picks who gets it. The others stop short.
 * - Moving into an enemy or an enemy city attacks it.
 * - A land unit that comes next to an enemy soldier stops there for this turn, unless its next step attacks.
 *
 * `turn/now.ts` uses the same rules for moves that happen while the turn is open.
 */
import {
  bury,
  cityStrength,
  damage,
  reportFight,
  roleOf,
  targetAt,
  tell,
  train,
  unitStrength,
  XP,
} from '../combat.ts';
import { bestRoad, MOVE_PARTS } from '../content/roads.ts';
import { terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { bordersOpen } from '../diplomacy.ts';
import { isGeneral, marchSpeeds } from '../generals.ts';
import { type Rng, shuffle } from '../rng.ts';
import { canPave, isRoadless } from '../roads.ts';
import {
  atWar,
  fastestStep,
  findPath,
  isAircraft,
  isMilitary,
  slotOf,
  stepCost,
  unitsAt,
  type Mover as Walker,
} from '../rules.ts';
import { movesOf, sightOf } from '../strength.ts';
import { flankBonus, flankersIn, heldTiles, isHeld, lineFor } from '../tactics.ts';
import type { City, GameState, Unit } from '../types.ts';
import { knownTile } from '../view.ts';
import { citiesByTile, reveal, seesUnit, visibleTo } from '../vision.ts';
import { isSeat, RAIDERS, techsOf } from '../world/owners.ts';
import { sackCity, spared } from '../world/raiders.ts';
import { crossing } from '../world/rivers.ts';
import { inTruce, isPaidCamp, mayFight } from '../world/truces.ts';
import { captureCity } from './capture.ts';
import { rout } from './generals.ts';

/** How often a soldier of an army lets others pass in one turn. */
const MOST_WAITS = 6;

interface Mover {
  waits?: number;
  unit: Unit;
  /** Who gave the order. A unit captured on the way stops at once. */
  owner: number;
  path: number[];
  /** Aircraft aboard a carrier when it set out from the sea. They stay with it all the way. */
  crew: Unit[];
  spent: number;
  /** Something the player could not know about closed the way. */
  barred?: boolean;
  /** When the next step finishes, from 0 to 1000. */
  due: number;
}

/** What decides how fast a unit walks. Roads on an enemy's land are no help: they hold them. */
const walkerOf = (state: GameState, u: Unit): Walker => ({
  def: UNITS[u.type],
  // Raiders and towns only know how to sail, and only in ships.
  techs: isSeat(u.owner) || UNITS[u.type].domain === 'sea' ? techsOf(state, u.owner) : [],
  shut: (o) => atWar(state, o, u.owner),
});

export function planPath(
  state: GameState,
  u: Unit,
  to: number,
  seen?: Uint8Array,
  /** For someone building a road, who has to stay on land. */
  byLand = false,
  /** Who sets out right now. Everyone else stays put, whatever their orders for later say. */
  now?: ReadonlySet<Unit>,
): number[] | null {
  const walker = walkerOf(state, u);
  const sight = seen ?? visibleTo(state, u.owner);
  const strangers = Object.values(state.units).filter(
    (o) => o.owner !== u.owner && seesUnit(state, u.owner, o, sight),
  );
  const occupied = new Set(strangers.map((o) => o.at));
  const foes = strangers.filter((o) => mayFight(state, o, u));
  // Raiders and players alike go only by the enemies they can see.
  const line = (tile: Parameters<typeof heldTiles>[1], goal: number | undefined) =>
    lineFor(
      u,
      heldTiles(state.grid, tile, foes),
      foes.some((o) => o.at === to) || (goal !== undefined && atWar(state, goal, u.owner)),
    );
  if (!isSeat(u.owner)) {
    // They go around each other, or whoever guards a camp would keep the rest in.
    if (u.owner === RAIDERS)
      for (const o of Object.values(state.units))
        if (o.owner === u.owner && o !== u && (o.folk || slotOf(o) === slotOf(u))) occupied.add(o.at);
    // Raiders know the lie of the land and the sea, but their soldiers build no boats or bridges.
    return findPath({
      grid: state.grid,
      tile: (i) => state.tiles[i]!,
      mover: walker,
      fastest: fastestStep(state.tiles),
      from: u.at,
      to,
      line: line((i) => state.tiles[i], Object.values(state.cities).find((c) => c.at === to)?.owner),
      blocked: (i) => {
        const { o } = state.tiles[i]!;
        if (occupied.has(i) || (o !== undefined && !borderOpen(state, u, o))) return true;
        // Whoever paid to be left alone does not find them on their land either.
        return o !== undefined && state.tiles[u.at]!.o !== o && inTruce(state, u, o);
      },
    });
  }
  const p = state.players[u.owner]!;
  // Go around friends who are staying put, unless there is no other way.
  const parked = new Set(
    Object.values(state.units)
      .filter((o) => o.owner === u.owner && o !== u && slotOf(o) === slotOf(u))
      .filter((o) => (now ? !now.has(o) : o.order?.do !== 'move'))
      .map((o) => o.at),
  );
  const tiles = new Map<number, ReturnType<typeof knownTile>>();
  const known = (i: number) => {
    let t = tiles.get(i);
    if (t === undefined) {
      t = knownTile(state, u.owner, i);
      tiles.set(i, t);
    }
    return t;
  };
  if (byLand) walker.techs = p.techs.filter((t) => t !== 'sailing');
  const fastest = fastestStep(p.known);
  const goal = p.known[to];
  const around = line(known, goal ? goal.city?.owner : undefined);
  const route = (blocked: (i: number) => boolean) =>
    findPath({
      grid: state.grid,
      tile: known,
      mover: walker,
      fastest,
      from: u.at,
      to,
      line: around,
      ownCity: (i) => {
        const k = p.known[i];
        // Ships may sail into a friendly port, and up against an enemy one.
        return !!k && !!k.city && (k.city.owner === u.owner || atWar(state, k.city.owner, u.owner));
      },
      blocked,
    });
  const closed = (i: number): boolean => {
    const k = p.known[i];
    if (occupied.has(i) || (k && k.city && k.city.owner !== u.owner)) return true;
    if (byLand && isRoadless(k)) return true;
    if (k && k.camp && isPaidCamp(state, i, u.owner)) return true;
    return !!k && k.o !== undefined && !borderOpen(state, u, k.o);
  };
  return route((i) => parked.has(i) || closed(i)) ?? route(closed);
}

/** Whether a unit may stand on land that belongs to `owner`. */
export function borderOpen(state: GameState, u: Unit, owner: number): boolean {
  if (owner === u.owner || atWar(state, owner, u.owner) || UNITS[u.type].crossesBorders) return true;
  if (bordersOpen(state, owner, u.owner)) return true;
  return state.tiles[u.at]!.o === owner;
}

/** Moves that happen while the turn is open: only these units move, and none of them attacks or captures. */
export interface Now {
  units: ReadonlySet<Unit>;
  /** The match as their player may know it. See `veil.ts`. */
  seen: GameState;
}

export function resolveMovement(state: GameState, rng: Rng, now?: Now): void {
  const cities = citiesByTile(state);
  const sight = new Map<number, Uint8Array>();
  let movers: Mover[] = [];
  const started = new Map<Unit, number>();
  /** Those who found the way closed by something their player could not know about. */
  const barred = new Set<Unit>();
  const marching = marchSpeeds(state);

  /** Sets when the next step finishes, or drops the mover if it cannot take one this turn. */
  const schedule = (m: Mover, first = false): boolean => {
    const next = m.path[0];
    if (next === undefined) {
      // Someone building a road still has work to do where they stopped.
      if (m.unit.order?.do !== 'road') m.unit.order = null;
      return false;
    }
    const tile = state.tiles[next]!;
    const owner = m.unit.owner;
    const port = cities.get(next)?.owner;
    const cost = stepCost(
      state.grid,
      m.unit.at,
      next,
      state.tiles[m.unit.at],
      tile,
      walkerOf(state, m.unit),
      port !== undefined && (port === owner || atWar(state, port, owner)),
    );
    if (cost === null || (tile.o !== undefined && !borderOpen(state, m.unit, tile.o))) {
      m.barred = true;
      return false;
    }
    // Nobody walks past enemy soldiers, but anyone may stop to attack them.
    if (!first && isHeld(state, m.unit) && !targetAt(state, owner, next)) return false;
    const moves = marching.get(m.unit.id) ?? movesOf(m.unit) * MOVE_PARTS;
    if (!first && m.spent + cost > moves) return false;
    m.spent += cost;
    m.due = Math.min(1000, Math.round((m.spent / moves) * 1000));
    return true;
  };

  /** Tells whether a tile still needs the road this unit is building. */
  const roadWork = (u: Unit) => {
    const grade = bestRoad(techsOf(state, u.owner));
    return (i: number): boolean => !!grade && !cities.has(i) && canPave(state.tiles[i]!, u.owner, grade);
  };
  const aboard = (u: Unit): Unit[] =>
    UNITS[u.type].carries && !cities.has(u.at) ? unitsAt(state, u.at).filter(isAircraft) : [];
  for (const u of Object.values(state.units)) {
    const { order } = u;
    if ((order?.do !== 'move' && order?.do !== 'road') || isAircraft(u)) continue;
    if (now && !now.units.has(u)) continue;
    const works = order.do === 'road' ? roadWork(u) : undefined;
    if (order.do === 'road' && (order.to === u.at || works!(u.at))) continue;
    if (!sight.has(u.owner)) sight.set(u.owner, visibleTo(now?.seen ?? state, u.owner));
    let path = planPath(now?.seen ?? state, u, order.to, sight.get(u.owner), !!works, now?.units);
    // Stops at the first tile that has no road yet, to build it there.
    const gap = works ? (path?.findIndex(works) ?? -1) : -1;
    if (gap >= 0) path = path!.slice(0, gap + 1);
    // Land of others stays as it is. The player is told about it at the end.
    const grade = bestRoad(techsOf(state, u.owner));
    const wild = (i: number) => !cities.has(i) && !works!(i) && (state.tiles[i]!.rd ?? 0) < grade;
    if (order.do === 'road' && path && [u.at, ...path].some(wild)) order.gap = true;
    if (!path?.length) {
      u.order = null;
      if (now) barred.add(u);
      continue;
    }
    const spent = u.went?.spent ?? 0;
    const m: Mover = { unit: u, owner: u.owner, path, crew: aboard(u), spent, due: 0 };
    if (schedule(m, !spent)) movers.push(m);
    // Whoever has used up this turn's movement goes on next turn.
    else if (spent && !m.barred) continue;
    else if (!now) u.order = null;
    started.set(u, u.at);
    if (m.barred) barred.add(u);
  }

  while (movers.length) {
    const due = Math.min(...movers.map((m) => m.due));
    const batch = movers.filter((m) => m.due === due);
    const moved = settle(state, batch, rng, cities, now);
    const next = Math.min(...movers.filter((m) => m.due > due).map((m) => m.due));
    movers = movers.filter((m) => {
      if (!isActive(state, m)) return false;
      if (m.due !== due) return true;
      if (moved.has(m)) {
        const goes = schedule(m);
        if (m.barred) barred.add(m.unit);
        m.due = Math.max(m.due, due + 1);
        return goes;
      }
      // Soldiers of one army let each other pass, instead of ending their march in the first crowd.
      // Only a few times each, because two who wait for each other would do so forever.
      if (!marching.has(m.unit.id) || !m.unit.order || next === Infinity || !crowded(state, m)) {
        if (!crowded(state, m)) barred.add(m.unit);
        return false;
      }
      m.waits = (m.waits ?? 0) + 1;
      if (m.waits > MOST_WAITS) return false;
      m.due = next + 1;
      return true;
    });
  }

  if (now) {
    // The player is watching, so they hear at once that somebody or something was in the way.
    for (const u of barred) {
      u.order = null;
      tell(state, u.owner, { type: 'blocked', unit: u.type, at: u.at } as never);
    }
    return;
  }
  // A unit that got nowhere asks for new orders, instead of waiting behind the same obstacle forever.
  for (const [u, at] of started)
    if (state.units[u.id] && (u.order?.do === 'move' || u.order?.do === 'road') && u.at === at) {
      // A soldier who found no room follows the rest of the army next turn.
      const g = u.order.do === 'move' && u.order.march && u.army && state.units[u.army];
      if (g && started.has(g) && started.get(g) !== g.at) continue;
      u.order = null;
      // One that works alone finds another way by itself.
      if (!u.auto && !marching.has(u.id))
        tell(state, u.owner, { type: 'blocked', unit: u.type, at } as never);
    }
}

const isActive = (state: GameState, m: Mover): boolean =>
  !!state.units[m.unit.id] &&
  m.unit.owner === m.owner &&
  // One who was driven off on the way is no longer where the path goes on.
  !(isGeneral(m.unit) && !m.unit.order);

/** Whether only friends stand in the way. */
const crowded = (state: GameState, m: Mover): boolean => {
  const there = unitsAt(state, m.path[0]!);
  return there.every((o) => o.owner === m.unit.owner) && there.some((o) => slotOf(o) === slotOf(m.unit));
};

/** Settles all steps that finish at the same moment. Returns the movers that took their step. */
function settle(
  state: GameState,
  batch: Mover[],
  rng: Rng,
  cities: Map<number, City>,
  now?: Now,
): Set<Mover> {
  const moved = new Set<Mover>();
  const waiting = new Set(batch);
  const to = (m: Mover): number => m.path[0]!;
  const live = (m: Mover): boolean => isActive(state, m);
  const stop = (m: Mover, keepOrder = true): void => {
    waiting.delete(m);
    if (!keepOrder) m.unit.order = null;
  };
  const step = (m: Mover): void => {
    const u = m.unit;
    if (now) {
      u.went = { from: u.at, ...(u.dug ? { dug: u.dug } : {}), ...u.went, spent: m.spent };
      for (const p of m.crew) p.went ??= { from: p.at, spent: 0, carried: true };
    }
    u.at = m.path.shift()!;
    delete u.dug;
    for (const p of m.crew) p.at = u.at;
    waiting.delete(m);
    moved.add(m);
    for (const other of unitsAt(state, u.at))
      if (other.owner !== u.owner && isGeneral(other)) rout(state, other, u.owner);
      else if (other.owner !== u.owner && !isMilitary(other)) {
        const from = other.owner;
        other.owner = u.owner;
        other.order = null;
        delete other.auto;
        delete other.camp;
        tell(state, u.owner, { type: 'captured', unit: other.type, at: u.at } as never);
        tell(state, from, { type: 'lost-unit', unit: other.type, at: u.at } as never);
      }
    if (!isSeat(u.owner)) return;
    if (now) reveal(now.seen, u.owner, u.at, sightOf(u));
    else reveal(state, u.owner, u.at, sightOf(u), cities);
  };
  const enemyCity = (u: Unit, at: number): boolean => {
    const c = cities.get(at);
    return !!c && c.owner !== u.owner;
  };
  /** What stops this unit from simply stepping onto its next tile. */
  const blocker = (m: Mover): 'none' | 'friend' | 'foreign' | 'enemy' => {
    const at = to(m);
    if (now && (enemyCity(m.unit, at) || unitsAt(state, at).some((o) => o.owner !== m.unit.owner)))
      return 'foreign';
    if (enemyCity(m.unit, at)) return atWar(state, m.unit.owner, cities.get(at)!.owner) ? 'enemy' : 'foreign';
    // Checked before anything else, because beating an escort would leave its settler to be taken.
    if (m.unit.owner === RAIDERS && unitsAt(state, at).some((o) => spared(state, o))) return 'foreign';
    // A camp this country has paid is as closed to it as a city at peace.
    if (isPaidCamp(state, at, m.unit.owner)) return 'foreign';
    let result: 'none' | 'friend' | 'foreign' | 'enemy' = 'none';
    for (const o of unitsAt(state, at)) {
      if (o.folk) return 'foreign';
      if (o.owner === m.unit.owner) {
        if (slotOf(o) === slotOf(m.unit)) result = 'friend';
      } else if (!mayFight(state, o, m.unit)) return 'foreign';
      else if (isMilitary(o) || !isMilitary(m.unit)) return 'enemy';
    }
    return result;
  };

  // Enemies trying to swap places meet halfway and fight. Friends trying to swap simply do.
  for (const m of shuffle(rng, batch)) {
    if (!waiting.has(m) || !live(m)) continue;
    const other = [...waiting].find((o) => o !== m && live(o) && to(o) === m.unit.at && to(m) === o.unit.at);
    if (!other) continue;
    if (other.unit.owner === m.unit.owner) {
      if (slotOf(other.unit) !== slotOf(m.unit)) continue;
      if (blockedByOthers(state, m, other) || blockedByOthers(state, other, m)) continue;
      step(m);
      step(other);
    } else if (mayFight(state, m.unit, other.unit) && isMilitary(m.unit) && isMilitary(other.unit)) {
      duel(state, m.unit, other.unit, to(m), rng);
      for (const x of [m, other]) if (!live(x) || (live(m) && live(other))) stop(x, false);
    }
  }

  // Let everyone move whose way is clear, repeating because each step may clear the way for another.
  for (let progress = true; progress; ) {
    progress = false;
    const byTile = Map.groupBy([...waiting].filter(live), to);
    for (const [at, group] of shuffle(rng, [...byTile])) {
      const open = group.filter((m) => waiting.has(m) && live(m) && blocker(m) === 'none');
      if (!open.length) continue;
      const winner = contest(state, open, at, rng);
      for (const m of open) {
        if (!live(m)) waiting.delete(m);
        else if (m.unit.owner !== winner) stop(m, false);
      }
      for (const slot of ['land', 'sea', 'general', 'civilian'] as const) {
        const mine = open
          .filter((m) => m.unit.owner === winner && live(m) && slotOf(m.unit) === slot)
          .sort((a, b) => b.unit.hp - a.unit.hp);
        const first = mine[0];
        if (first) step(first);
      }
      progress = true;
    }
  }

  // Whoever is still blocked by an enemy attacks. Everyone else stops here for this turn.
  const attacks = Map.groupBy(
    [...waiting].filter((m) => live(m) && blocker(m) === 'enemy' && isMilitary(m.unit)),
    to,
  );
  for (const [at, group] of shuffle(rng, [...attacks])) {
    const attackers = group.filter(live);
    if (!attackers.length) continue;
    const taker = assault(
      state,
      attackers.map((m) => m.unit),
      at,
      rng,
    );
    for (const m of attackers) {
      waiting.delete(m);
      if (live(m)) m.unit.order = null;
    }
    if (!taker) continue;
    const city = cities.get(at);
    if (city && taker.owner === RAIDERS) {
      sackCity(state, city, taker);
      continue;
    }
    if (city && city.owner !== taker.owner) captureCity(state, city, taker, rng);
    const m = attackers.find((x) => x.unit === taker)!;
    step(m);
    moved.delete(m);
  }
  return moved;
}

function blockedByOthers(state: GameState, m: Mover, swap: Mover): boolean {
  return unitsAt(state, m.path[0]!).some(
    (o) => o !== swap.unit && (o.owner !== m.unit.owner || slotOf(o) === slotOf(m.unit)),
  );
}

/** One round of fighting between two moving units. */
function duel(state: GameState, a: Unit, b: Unit, at: number, rng: Rng): void {
  const [sa, sb] = [unitStrength(state, a, 'attack', roleOf(b)), unitStrength(state, b, 'attack', roleOf(a))];
  const [da, db] = [damage(sa, sb, rng), damage(sb, sa, rng)];
  a.hp -= db;
  b.hp -= da;
  reportFight(
    state,
    { seat: a.owner, unit: a, dealt: da, dead: a.hp <= 0 },
    { seat: b.owner, unit: b, dealt: db, dead: b.hp <= 0 },
    at,
  );
  for (const [u, other] of [
    [a, b],
    [b, a],
  ] as const) {
    if (u.hp <= 0) bury(state, u);
    else train(state, u, XP.attack + (other.hp <= 0 ? XP.kill : 0));
  }
}

/** Decides which seat gets an empty tile that several units reach at once. Null if nobody does. */
function contest(state: GameState, open: Mover[], at: number, rng: Rng): number | null {
  const seats = shuffle(rng, [...new Set(open.map((m) => m.unit.owner))]);
  let holder: number | null = seats[0]!;
  const champion = (seat: number): Unit | undefined =>
    open
      .map((m) => m.unit)
      .filter((u) => u.owner === seat && u.hp > 0 && isMilitary(u))
      .sort((a, b) => unitStrength(state, b, 'attack') - unitStrength(state, a, 'attack'))[0];
  for (const seat of seats.slice(1)) {
    if (holder === null) break;
    if (!atWar(state, holder, seat)) continue;
    // Raiders and whoever paid them do not fight over it: chance decides, as between friends.
    const rivals: number[] = [holder, seat];
    const paid = (m: Mover) => rivals.includes(m.unit.owner) && rivals.some((s) => inTruce(state, m.unit, s));
    if (open.some(paid)) continue;
    const [a, b] = [champion(holder), champion(seat)];
    if (!a || !b) {
      if (b) holder = seat;
      continue;
    }
    duel(state, a, b, at, rng);
    if (a.hp > 0 && b.hp > 0) holder = null;
    else if (b.hp > 0) holder = seat;
    else if (a.hp <= 0) holder = null;
  }
  return holder;
}

/** All attackers strike one tile together. Returns the unit that moves in, if the way is now clear. */
function assault(state: GameState, attackers: Unit[], at: number, rng: Rng): Unit | null {
  const target = targetAt(state, attackers[0]!.owner, at);
  if (!target) return null;
  const share = Math.sqrt(attackers.length);
  const seat = target.city?.owner ?? target.unit!.owner;
  const blows = attackers.map((u) => {
    const flank = target.city ? 0 : flankersIn(state, u, at, seat);
    const power =
      unitStrength(state, u, 'attack', target.city ? 'city' : roleOf(target.unit!)) *
      crossing(state.grid, u, at, state.tiles[u.at], state.tiles[at]) *
      flankBonus(flank);
    const defence = target.city
      ? cityStrength(state, target.city)
      : unitStrength(state, target.unit!, 'defend', roleOf(u));
    return {
      u,
      power,
      flank,
      dealt: damage(power, defence, rng),
      taken: Math.max(1, Math.round(damage(defence, power, rng) / share)),
    };
  });
  for (const b of blows) {
    if (target.city) target.city.hp = Math.max(0, target.city.hp - b.dealt);
    else target.unit!.hp -= b.dealt;
    b.u.hp -= b.taken;
  }
  const beaten = target.city ? target.city.hp <= 0 : target.unit!.hp <= 0;
  for (const b of blows) {
    reportFight(
      state,
      { seat: b.u.owner, unit: b.u, dealt: b.dealt, dead: b.u.hp <= 0 },
      { seat, unit: target.unit ?? null, dealt: b.taken, dead: beaten },
      at,
      b.flank > 0,
    );
    if (b.u.hp <= 0) bury(state, b.u);
    else train(state, b.u, XP.attack + (beaten ? XP.kill : 0));
  }
  if (target.unit && beaten) bury(state, target.unit);
  else if (target.unit) train(state, target.unit, XP.defend);
  if (!beaten) return null;
  const water = !!terrainDef(state.tiles[at]!.t).water;
  // Ships can wear a city down, but only soldiers can take it.
  const canStand = (u: Unit) => UNITS[u.type].domain === 'land' || water;
  const able = blows.filter((b) => b.u.hp > 0 && canStand(b.u));
  if (!able.length) return null;
  // The strongest survivor moves in. Equal strength is settled by chance.
  const top = Math.max(...able.map((b) => b.power));
  const taker = shuffle(
    rng,
    able.filter((b) => b.power === top),
  )[0]!.u;
  const stillHeld = unitsAt(state, at).some((o) => o.owner !== taker.owner && isMilitary(o));
  if (!target.city && stillHeld) return null;
  if (unitsAt(state, at).some((o) => o.owner !== taker.owner && !mayFight(state, o, taker))) return null;
  return taker;
}
