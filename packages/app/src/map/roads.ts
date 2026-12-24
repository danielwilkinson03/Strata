/** Which way the roads on each tile lead, for drawing them and for keeping other things off them. */
import { neighbourIn, type RoadGrade, type View } from '@strata/engine';
import { HEX_W, type Point, ROW_H } from './geometry.ts';

/** Where the neighbour on each side lies, by the directions of the engine's grid. */
export const SIDES: readonly Point[] = [
  { x: HEX_W, y: 0 },
  { x: HEX_W / 2, y: -ROW_H },
  { x: -HEX_W / 2, y: -ROW_H },
  { x: -HEX_W, y: 0 },
  { x: -HEX_W / 2, y: ROW_H },
  { x: HEX_W / 2, y: ROW_H },
];

/** For each side of a tile: the grade of the road across it, or 0. */
export function roadsAcross(view: Pick<View, 'grid' | 'tiles'>, i: number): (RoadGrade | 0)[] {
  const here = view.tiles[i]?.rd;
  return SIDES.map((_, d) => {
    const n = here ? neighbourIn(view.grid, i, d) : undefined;
    const there = n === undefined ? undefined : view.tiles[n]?.rd;
    return here && there ? (Math.min(here, there) as RoadGrade) : 0;
  });
}

/** The middle of the widest gap between the roads of a tile, as an angle, or null where there are no roads. */
export function besideRoads(across: readonly (RoadGrade | 0)[]): number | null {
  const used = across.flatMap((grade, d) => (grade ? [d] : []));
  if (!used.length) return null;
  let best = { gap: 0, middle: 0 };
  used.forEach((d, k) => {
    const next = used[(k + 1) % used.length]!;
    const gap = (next - d + 6) % 6 || 6;
    // Between two equal gaps the one towards the player wins, where it can be seen best.
    const middle = d + gap / 2;
    const south = (m: number) => -Math.sin((m * Math.PI) / 3);
    if (gap > best.gap || (gap === best.gap && south(middle) > south(best.middle))) best = { gap, middle };
  });
  return (best.middle * Math.PI) / 3;
}

/** How far a spot, measured from the middle of the tile, is from the nearest road. */
export function gapToRoad(across: readonly (RoadGrade | 0)[], x: number, y: number): number {
  let near = Number.POSITIVE_INFINITY;
  across.forEach((grade, d) => {
    if (!grade) return;
    const [ox, oy] = [SIDES[d]!.x / HEX_W, SIDES[d]!.y / HEX_W];
    const along = Math.max(0, Math.min(HEX_W / 2, x * ox + y * oy));
    near = Math.min(near, Math.hypot(x - ox * along, y - oy * along));
  });
  return near;
}
