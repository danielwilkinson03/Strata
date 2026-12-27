import {
  type ActionError,
  armyOf,
  bestRoad,
  distance,
  enemiesOf,
  fastestStep,
  findPath,
  heldTiles,
  hostile,
  isGeneral,
  isRoadless,
  keepsUp,
  lineFor,
  MOVE_PARTS,
  type Mover,
  marchOf,
  movesOf,
  neighbours,
  type Order,
  pathTo,
  rangeOf,
  rebaseRange,
  roadGoals,
  slotOf,
  stepCost,
  type TechId,
  terrainDef,
  UNITS,
  type UnitDef,
  type View,
  type ViewCity,
  type ViewUnit,
} from '@strata/engine';

const mover = (view: View, u: ViewUnit): Mover => ({
  def: UNITS[u.type],
  techs: view.you.techs,
  shut: (o) => hostile(view, o),
});
const ownCityAt = (view: View) => {
  // Ships can sail into their own ports, and up against enemy ones.
  const own = new Set(view.cities.filter((c) => c.own || hostile(view, c.owner)).map((c) => c.at));
  return (i: number) => own.has(i);
};

/** Countries that let your units cross their land. */
export const openTo = (view: View): Set<number> =>
  new Set(
    view.players
      .filter((p) => p.pacts?.some((x) => x.kind === 'borders' || x.kind === 'alliance'))
      .map((p) => p.seat),
  );

/** Tiles with raiders who took this player's money. Neither may attack the other. */
export const paidCamps = (view: View): Set<number> =>
  new Set([
    ...view.camps.filter((c) => c.truce !== undefined || c.job).map((c) => c.at),
    ...view.units.filter((u) => u.truce).map((u) => u.at),
  ]);

/** Tells whose land a unit may not enter. */
function closedTo(view: View, u: ViewUnit): (owner: number | undefined) => boolean {
  const open = openTo(view);
  const here = view.tiles[u.at]?.o;
  return (o) =>
    o !== undefined &&
    o !== u.owner &&
    o !== here &&
    !hostile(view, o) &&
    !UNITS[u.type].crossesBorders &&
    !open.has(o);
}

/** Where enemy soldiers in sight stop whoever comes by. */
function heldIn(view: View): Set<number> {
  const enemies = enemiesOf(view);
  return heldTiles(
    view.grid,
    (i) => view.tiles[i],
    view.units.filter((o) => enemies.has(o.owner) && !o.truce),
  );
}
/** Whether a unit's moves wait for the end of the turn, like everyone else's in an army at war. */
const waits = (view: View, u: ViewUnit): boolean =>
  enemiesOf(view).size > 1 && (UNITS[u.type].kind !== 'civilian' || isGeneral(u));

/** Tiles where the player's own units leave no room for this one, when it is its turn to move. */
export function parkedAt(view: View, u: ViewUnit): Set<number> {
  const army = new Set(armyOf(view.units, u));
  // Whoever is still on a long way stays put until the turn ends.
  const leaves = (o: ViewUnit) => o.order?.do === 'move' && waits(view, u);
  return new Set(
    view.units
      .filter(
        (o) => o.owner === u.owner && o.id !== u.id && !leaves(o) && !army.has(o) && slotOf(o) === slotOf(u),
      )
      .map((o) => o.at),
  );
}
const foeAt = (view: View, at: number): boolean =>
  [...view.units, ...view.cities].some((x) => x.at === at && hostile(view, x.owner));

/** How far a unit gets by itself. A general with an army is as fast as its slowest soldier. */
function paceOf(view: View, u: ViewUnit): number {
  const army = armyOf(view.units, u);
  return army.length ? marchOf(view.grid, u, army) : movesOf(u);
}
/** Movement already used this turn, in parts of a move. */
const usedBy = (u: ViewUnit): number => (u.left === undefined ? 0 : movesOf(u) * MOVE_PARTS - u.left);

/** Tiles a unit can still get to this turn, as far as this player can tell. */
export function reachable(view: View, u: ViewUnit, moves = paceOf(view, u)): number[] {
  if (u.left === 0) return [];
  const m = mover(view, u);
  if (m.def.domain === 'air')
    return [
      ...view.cities.filter((c) => c.own),
      ...view.units.filter((o) => o.owner === u.owner && UNITS[o.type].carries && !m.def.nuke),
    ]
      .map((x) => x.at)
      .filter((at) => at !== u.at && distance(view.grid, u.at, at) <= rebaseRange(u));
  const held = new Set(
    [...view.units.filter((o) => o.owner !== u.owner), ...view.cities.filter((c) => !c.own)].map((x) => x.at),
  );
  // Where enemy soldiers would stop it.
  const line = lineFor(u, heldIn(view), false)?.held;
  return spread(view, u, m, {
    own: ownCityAt(view),
    closed: closedTo(view, u),
    held,
    line,
    barred: new Set([...paidCamps(view), ...parkedAt(view, u)]),
    moves: moves - usedBy(u) / MOVE_PARTS,
    begun: usedBy(u) > 0,
  });
}

/**
 * Tiles an enemy could walk or sail to, as far as this player can tell. Their technologies are secret, so they are
 * taken to know as much as the player, and whatever this unit itself gives away. Whoever stands in the way may fall
 * first, so nobody blocks or stops them.
 */
export function threatened(view: View, u: ViewUnit): number[] {
  const cities = new Set(view.cities.map((c) => c.at));
  // An invader gets no help from its victim's roads.
  const def: UnitDef = UNITS[u.type];
  const here = view.tiles[u.at]?.t;
  const techs: TechId[] = [...view.you.techs, ...(def.tech ? pathTo(def.tech, [], view.tree) : [])];
  if (here === 'ocean') techs.push('navigation');
  if (here && terrainDef(here).water) techs.push('sailing');
  const m: Mover = { def, techs, shut: (o) => o === view.seat };
  return spread(view, u, m, {
    own: (i) => cities.has(i),
    closed: () => false,
    held: new Set(),
    barred: new Set(),
    moves: movesOf(u),
  });
}

/** Every tile that the moves of one turn are enough for. */
function spread(
  view: View,
  u: ViewUnit,
  m: Mover,
  way: {
    /** Cities that ships can enter. */
    own: (at: number) => boolean;
    closed: (owner: number | undefined) => boolean;
    /** Tiles that can be entered, but not passed. */
    held: ReadonlySet<number>;
    /** Tiles where this unit has to stop. */
    line?: ReadonlySet<number> | undefined;
    /** Tiles that cannot be entered at all. */
    barred: ReadonlySet<number>;
    moves: number;
    /** Set once it has moved. Only the first step of a turn is allowed whatever it costs. */
    begun?: boolean;
  },
): number[] {
  const { own, closed, held, line, barred, moves, begun } = way;
  const spent = new Map([[u.at, 0]]);
  const queue = [u.at];
  while (queue.length) {
    queue.sort((a, b) => spent.get(b)! - spent.get(a)!);
    const at = queue.pop()!;
    if (at !== u.at && held.has(at)) continue;
    // Beside an enemy soldier it can only stop or attack.
    const halted = at !== u.at && !!line?.has(at);
    for (const n of neighbours(view.grid, at)) {
      if (halted && !foeAt(view, n)) continue;
      const tile = view.tiles[n];
      const cost = stepCost(view.grid, at, n, view.tiles[at], tile, m, own(n));
      if (cost === null || barred.has(n)) continue;
      const total = spent.get(at)! + cost;
      if (total > moves * MOVE_PARTS && (begun || at !== u.at)) continue;
      if (closed(tile?.o)) continue;
      if (total >= (spent.get(n) ?? Number.POSITIVE_INFINITY)) continue;
      spent.set(n, total);
      queue.push(n);
    }
  }
  spent.delete(u.at);
  return [...spent.keys()];
}

/** Enemies a ranged unit can hit from where it stands. */
export function targets(view: View, u: ViewUnit): number[] {
  const { nuke } = UNITS[u.type];
  const range = rangeOf(u);
  if (!range || u.left === 0) return [];
  return [...view.units, ...view.cities]
    .filter(
      (x) =>
        x.owner !== view.seat &&
        hostile(view, x.owner) &&
        !('truce' in x) &&
        (nuke || view.tiles[x.at]?.v) &&
        distance(view.grid, u.at, x.at) <= range,
    )
    .map((x) => x.at);
}

/** Enemies this unit could attack this turn. For a general: what the army could, shooting or on foot. */
export function strikes(view: View, u: ViewUnit): number[] {
  const army = armyOf(view.units, u);
  return army.length ? army.flatMap((s) => strikesOf(view, u, army, s)) : targets(view, u);
}

/** Enemies one soldier could attack when its general gives the word. */
function strikesOf(view: View, g: ViewUnit, army: readonly ViewUnit[], s: ViewUnit): number[] {
  if (rangeOf(s)) return targets(view, s);
  const foes = new Set(
    [...view.units, ...view.cities]
      .filter((x) => x.owner !== view.seat && hostile(view, x.owner) && !('truce' in x))
      .map((x) => x.at),
  );
  // Those who keep up with their general march at one speed. Others hurry after them at their own.
  const pace = keepsUp(view.grid, g, s) ? marchOf(view.grid, g, army) : movesOf(s);
  return reachable(view, s, pace).filter((t) => foes.has(t));
}

/** The army as it would be if its general sent everyone at this enemy. */
export function armyAt(view: View, g: ViewUnit, to: number): ViewUnit[] {
  const army = armyOf(view.units, g);
  return army.map((s) => ({
    ...s,
    order: strikesOf(view, g, army, s).includes(to) ? { do: rangeOf(s) ? 'shoot' : 'move', to } : null,
  }));
}

const isAbroad = (view: View, at: number): boolean =>
  [...view.units, ...view.cities].some((x) => x.at === at && x.owner !== view.seat);

/**
 * Whether an order is carried out as soon as it is confirmed, or together with everyone else's when the turn ends.
 * The same rule as in the engine's `turn/now.ts`, for what this player can see.
 */
export function happensNow(view: View, u: ViewUnit, order: Order): boolean {
  if (order.do === 'found') return true;
  return order.do === 'move' && !isAbroad(view, order.to) && !waits(view, u);
}

/** Why an order cannot be given, as far as this player can tell. `army` is set when a general's army goes along. */
export function obstacle(view: View, u: ViewUnit, order: Order, army = false): ActionError | null {
  // A general who is out of breath, or cannot get there, can still send the others at an enemy.
  if (army && order.do === 'move' && foeAt(view, order.to) && !paidCamps(view).has(order.to))
    return armyOf(view.units, u).some((s) => s.left !== 0) ? null : 'no-moves';
  if (u.left === 0 && order.do !== 'move') return 'no-moves';
  if (order.do !== 'move') return null;
  const { to } = order;
  if (paidCamps(view).has(to)) return 'paid-off';
  if (isAbroad(view, to)) {
    if (!foeAt(view, to)) return 'at-peace';
    if (u.left === 0) return 'no-moves';
  }
  if (UNITS[u.type].domain !== 'air') return routeOf(view, { ...u, order }).length ? null : 'cannot-reach';
  if (u.left === 0) return 'no-moves';
  return reachable(view, u).includes(to) ? null : 'cannot-reach';
}

/** The route shown for a move order. The server works out the real one. */
export function routeOf(view: View, u: ViewUnit): number[] {
  if (u.order?.do !== 'move' && u.order?.do !== 'road') return [];
  return wayTo(view, u, u.order.to, u.order.do === 'road');
}

/** `byLand` is for building roads, which cannot cross water. */
function wayTo(view: View, u: ViewUnit, to: number, byLand: boolean): number[] {
  if (UNITS[u.type].domain === 'air') return [to];
  const m = mover(view, u);
  if (byLand) m.techs = m.techs.filter((t) => t !== 'sailing');
  const held = new Set([
    ...paidCamps(view),
    ...[...view.units.filter((o) => o.owner !== u.owner), ...view.cities.filter((c) => !c.own)].map(
      (x) => x.at,
    ),
  ]);
  const closed = closedTo(view, u);
  // Around friends who are staying put, unless there is no other way.
  const parked = parkedAt(view, u);
  const find = (around: boolean) =>
    findPath({
      grid: view.grid,
      tile: (i) => view.tiles[i] ?? null,
      mover: m,
      from: u.at,
      to,
      ownCity: ownCityAt(view),
      line: lineFor(u, heldIn(view), foeAt(view, to)),
      fastest: fastestStep(view.tiles),
      blocked: (i) =>
        held.has(i) ||
        closed(view.tiles[i]?.o) ||
        (byLand && isRoadless(view.tiles[i])) ||
        (around && i !== to && parked.has(i)),
    });
  return find(true) ?? find(false) ?? [];
}

/** Longer roads than this are not offered by name. The player can still send a Worker that far. */
const NEARBY = 14;
/** What roads this Worker could build: all the way to where it is being sent, and to its own cities nearby. */
export function roadsFor(view: View, u: ViewUnit): { along: number | null; cities: ViewCity[] } {
  if (!bestRoad(view.you.techs) || !UNITS[u.type].can?.includes('improve'))
    return { along: null, cities: [] };
  const { order } = u;
  if (order)
    return {
      along: order.do === 'move' && wayTo(view, u, order.to, true).length ? order.to : null,
      cities: [],
    };
  const cities = roadGoals(view, u.at)
    .filter((c) => distance(view.grid, u.at, c.at) <= NEARBY)
    .slice(0, 4)
    .filter((c) => wayTo(view, u, c.at, true).length)
    .slice(0, 2);
  return { along: null, cities };
}
