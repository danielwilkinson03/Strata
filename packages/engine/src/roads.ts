/** Where roads run, whom they join, and how they are laid. Nothing here is random. */
import { bestRoad, type RoadGrade } from './content/roads.ts';
import { terrainDef } from './content/terrain.ts';
import { UNITS } from './content/units.ts';
import { distance, type Grid, neighbours } from './hex.ts';
import { atWar, fastestStep, findPath } from './rules.ts';
import type { City, GameState, Tile, View, ViewCity, ViewTile } from './types.ts';

type Paved = { rd?: RoadGrade };
/** Which stretch of road each tile belongs to, for each grade. Zero where there is none. */
type Network = Record<RoadGrade, Uint16Array>;

/** Finds the separate stretches of road. Pass only what the player in question knows. */
export function networkOf(grid: Grid, tiles: readonly (Paved | null | 0)[]): Network {
  const trace = (grade: RoadGrade): Uint16Array => {
    const out = new Uint16Array(tiles.length);
    const paved = (i: number) => ((tiles[i] || undefined)?.rd ?? 0) >= grade;
    let stretch = 0;
    for (let i = 0; i < tiles.length; i++) {
      if (out[i] || !paved(i)) continue;
      out[i] = ++stretch;
      const todo = [i];
      while (todo.length)
        for (const n of neighbours(grid, todo.pop()!))
          if (!out[n] && paved(n)) {
            out[n] = stretch;
            todo.push(n);
          }
    }
    return out;
  };
  return { 1: trace(1), 2: trace(2) };
}

/** The best road that leads all the way from one tile to another, or 0. */
export const linkBetween = (net: Network, a: number, b: number): RoadGrade | 0 =>
  net[2][a] && net[2][a] === net[2][b] ? 2 : net[1][a] && net[1][a] === net[1][b] ? 1 : 0;

const known = new WeakMap<View['tiles'], Network>();
/** The roads a player knows of. Kept with the view, which never changes. */
export function roadsIn(view: Pick<View, 'tiles' | 'grid'>): Network {
  let net = known.get(view.tiles);
  if (!net) {
    net = networkOf(view.grid, view.tiles);
    known.set(view.tiles, net);
  }
  return net;
}

/**
 * Whether a road of this grade could be laid on a tile by a country: on its own land or on nobody's. City
 * streets are paved by themselves, as soon as a road reaches the city.
 */
export function canPave(tile: Tile | ViewTile, seat: number, grade: RoadGrade): boolean {
  const { water, impassable } = terrainDef(tile.t);
  return (
    !water &&
    !impassable &&
    !tile.n &&
    !isRoadless(tile) &&
    (tile.o === undefined || tile.o === seat) &&
    (tile.rd ?? 0) < grade
  );
}

/** Protected land that no road crosses yet, and none ever will. Whoever builds a road has to go round it. */
export const isRoadless = (tile: Pick<Tile, 'pk' | 'rd'> | null | undefined | 0): boolean =>
  !!tile && !!tile.pk && !tile.rd;

/** Lays a road, and joins it to the streets of any city beside it. */
export function layRoad(state: GameState, at: number, grade: RoadGrade, cities: ReadonlyMap<number, City>) {
  const pave = (i: number) => {
    const tile = state.tiles[i]!;
    if ((tile.rd ?? 0) < grade) tile.rd = grade;
    // Nobody needs to finish what is already there.
    if (tile.w?.i === 'road' || (tile.w?.i === 'railway' && tile.rd === 2)) {
      if (tile.w.after) tile.w = tile.w.after;
      else delete tile.w;
    }
  };
  pave(at);
  for (const n of neighbours(state.grid, at)) if (cities.has(n)) pave(n);
}

/** The way traders take overland between two cities, following roads where they can. Null if there is none. */
export function tradersWay(state: GameState, from: City, to: City): number[] | null {
  const way = (round: boolean) =>
    findPath({
      grid: state.grid,
      tile: (i) => state.tiles[i]!,
      // Without Sailing, so that the way stays on land.
      mover: { def: UNITS.worker, techs: ['engineering'] },
      from: from.at,
      to: to.at,
      fastest: fastestStep(state.tiles),
      blocked: (i) => {
        const { o } = state.tiles[i]!;
        return (round && isRoadless(state.tiles[i])) || (o !== undefined && atWar(state, from.owner, o));
      },
    });
  const far = 2 * distance(state.grid, from.at, to.at) + 4;
  const clear = way(true);
  // Through a park on foot, if the way round it is too long for a road.
  const path = clear && clear.length <= far ? clear : way(false);
  // Where the way by land is a long detour, they go by sea.
  return path && path.length <= far ? path : null;
}

/**
 * Own cities worth joining by road, nearest first: for each city that has no road to the capital, the
 * closest one that has. For the Worker's card and for bots.
 */
export function missingLinks(view: View): { from: ViewCity; to: ViewCity }[] {
  const grade = bestRoad(view.you.techs);
  const mine = view.cities.filter((c) => c.own);
  const hub = mine.find((c) => c.capital) ?? mine[0];
  if (!grade || !hub) return [];
  const net = roadsIn(view);
  const joined = mine.filter((c) => c === hub || linkBetween(net, hub.at, c.at) >= grade);
  return mine
    .filter((c) => !joined.includes(c))
    .map((from) => {
      const far = (c: ViewCity) => distance(view.grid, c.at, from.at);
      const to = joined.reduce((best, c) => (far(c) < far(best) ? c : best));
      return { from, to, far: far(to) };
    })
    .sort((a, b) => a.far - b.far)
    .map(({ from, to }) => ({ from, to }));
}

/** Own cities a Worker could build a road to from where it stands, nearest first. */
export function roadGoals(view: View, at: number): ViewCity[] {
  const grade = bestRoad(view.you.techs);
  if (!grade) return [];
  const net = roadsIn(view);
  const far = (c: ViewCity) => distance(view.grid, c.at, at);
  return view.cities
    .filter((c) => c.own && c.at !== at && linkBetween(net, at, c.at) < grade)
    .sort((a, b) => far(a) - far(b));
}
