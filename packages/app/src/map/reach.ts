import {
  distance,
  enterCost,
  findPath,
  hostile,
  neighbours,
  UNITS,
  type View,
  type ViewUnit,
  wadeCost,
} from '@strata/engine';

const mover = (view: View, u: ViewUnit) => ({ def: UNITS[u.type], techs: view.you.techs });
const ownCityAt = (view: View) => {
  const own = new Set(view.cities.filter((c) => c.own).map((c) => c.at));
  return (i: number) => own.has(i);
};

/** Tiles a unit could stand on when the turn ends, as far as this player can tell. */
export function reachable(view: View, u: ViewUnit): number[] {
  const m = mover(view, u);
  const own = ownCityAt(view);
  const held = new Set(
    [...view.units.filter((o) => o.owner !== u.owner), ...view.cities.filter((c) => !c.own)].map((x) => x.at),
  );
  const spent = new Map([[u.at, 0]]);
  const queue = [u.at];
  while (queue.length) {
    queue.sort((a, b) => spent.get(b)! - spent.get(a)!);
    const at = queue.pop()!;
    if (at !== u.at && held.has(at)) continue;
    for (const n of neighbours(view.grid, at)) {
      const tile = view.tiles[n];
      const cost = tile ? enterCost(tile, m, own(n)) : 1;
      if (cost === null) continue;
      const total = spent.get(at)! + cost + wadeCost(view.grid, at, n, view.tiles[at], tile, m);
      if (total > m.def.moves && at !== u.at) continue;
      const o = tile?.o;
      if (
        o !== undefined &&
        o !== u.owner &&
        !hostile(view, o) &&
        !m.def.crossesBorders &&
        view.tiles[u.at]?.o !== o
      )
        continue;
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
  const { ranged } = UNITS[u.type];
  if (!ranged) return [];
  return [...view.units, ...view.cities]
    .filter(
      (x) =>
        x.owner !== view.seat &&
        hostile(view, x.owner) &&
        view.tiles[x.at]?.v &&
        distance(view.grid, u.at, x.at) <= ranged.range,
    )
    .map((x) => x.at);
}

/** The route shown for a move order. The server works out the real one when the turn ends. */
export function routeOf(view: View, u: ViewUnit): number[] {
  if (u.order?.do !== 'move') return [];
  const own = ownCityAt(view);
  const held = new Set(view.units.filter((o) => o.owner !== u.owner).map((o) => o.at));
  return (
    findPath({
      grid: view.grid,
      tile: (i) => view.tiles[i] ?? null,
      mover: mover(view, u),
      from: u.at,
      to: u.order.to,
      ownCity: own,
      blocked: (i) => held.has(i),
    }) ?? []
  );
}
