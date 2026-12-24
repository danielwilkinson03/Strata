import { colOf, type Grid, rowOf } from '@strata/engine';

/** Distance from a hex's centre to its corner, in world units. Scenery is modelled at this size. */
export const HEX = 10;
export const HEX_W = Math.sqrt(3) * HEX;
export const ROW_H = HEX * 1.5;

export const corners = (size = HEX): number[] =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 90);
    return [Math.cos(a) * size, Math.sin(a) * size];
  }).flat();

export interface Point {
  x: number;
  y: number;
}
export const tilePoint = (g: Grid, tile: number): Point => ({
  x: (colOf(g, tile) + (rowOf(g, tile) % 2) / 2) * HEX_W,
  y: rowOf(g, tile) * ROW_H,
});
export const worldWidth = (g: Grid): number => g.width * HEX_W;
/** The shortest way round the globe to something this far away. */
export function wrap(g: Grid, dx: number): number {
  const w = worldWidth(g);
  return dx - Math.round(dx / w) * w;
}

/** The tile under a point in the world, or null beyond the poles. */
export function tileUnder(g: Grid, x: number, y: number): number | null {
  let best: number | null = null;
  let bestDistance = HEX * HEX;
  const near = Math.round(y / ROW_H);
  for (let row = Math.max(0, near - 1); row <= Math.min(g.height - 1, near + 1); row++) {
    const col = Math.round(x / HEX_W - (row % 2) / 2);
    const dx = (col + (row % 2) / 2) * HEX_W - x;
    const d = dx * dx + (row * ROW_H - y) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = row * g.width + (((col % g.width) + g.width) % g.width);
    }
  }
  return best;
}
