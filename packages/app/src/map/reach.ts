import {
  distance,
  enterCost,
  findPath,
  hostile,
  movesOf,
  neighbours,
  rangeOf,
  rebaseRange,
  UNITS,
  type View,
  type ViewUnit,
  wadeCost,
} from '@strata/engine';

const mover = (view: View, u: ViewUnit) => ({ def: UNITS[u.type], techs: view.you.techs });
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
const paidCamps = (view: View): Set<number> =>
  new Set([
    ...view.camps.filter((c) => c.truce !== undefined || c.job).map((c) => c.at),
    ...view.units.filter((u) => u.truce).map((u) => u.at),
  ]);

/** Tiles a unit could stand on when the turn ends, as far as this player can tell. */
export function reachable(view: View, u: ViewUnit): number[] {
  const m = mover(view, u);
  if (m.def.domain === 'air')
    return [
      ...view.cities.filter((c) => c.own),
      ...view.units.filter((o) => o.owner === u.owner && UNITS[o.type].carries && !m.def.nuke),
    ]
      .map((x) => x.at)
      .filter((at) => at !== u.at && distance(view.grid, u.at, at) <= rebaseRange(u));
  const own = ownCityAt(view);
  const open = openTo(view);
  const paid = paidCamps(view);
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
      if (cost === null || paid.has(n)) continue;
      const total = spent.get(at)! + cost + wadeCost(view.grid, at, n, view.tiles[at], tile, m);
      if (total > movesOf(u) && at !== u.at) continue;
      const o = tile?.o;
      if (
        o !== undefined &&
        o !== u.owner &&
        !hostile(view, o) &&
        !m.def.crossesBorders &&
        !open.has(o) &&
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
  const { nuke } = UNITS[u.type];
  const range = rangeOf(u);
  if (!range) return [];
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

/** The route shown for a move order. The server works out the real one when the turn ends. */
export function routeOf(view: View, u: ViewUnit): number[] {
  if (u.order?.do !== 'move') return [];
  if (UNITS[u.type].domain === 'air') return [u.order.to];
  const own = ownCityAt(view);
  const held = new Set([
    ...paidCamps(view),
    ...view.units.filter((o) => o.owner !== u.owner).map((o) => o.at),
  ]);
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
