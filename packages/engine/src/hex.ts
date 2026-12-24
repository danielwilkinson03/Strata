/**
 * Hex grid helpers. Tiles are numbered row by row. Odd rows sit half a tile to the right, and the map
 * wraps east to west like a globe, so its width can be any number but its height must stay even-friendly.
 */
export interface Grid {
  width: number;
  height: number;
}

const EVEN_ROW = [
  [1, 0],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
] as const;
const ODD_ROW = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [0, 1],
  [1, 1],
] as const;

export const colOf = (g: Grid, i: number): number => i % g.width;
export const rowOf = (g: Grid, i: number): number => Math.floor(i / g.width);
export const inGrid = (g: Grid, i: number): boolean =>
  Number.isInteger(i) && i >= 0 && i < g.width * g.height;

/**
 * The tile across one side, or undefined past a pole. Directions count anticlockwise: 0 east, 1 north-east,
 * 2 north-west, 3 west, 4 south-west, 5 south-east. The opposite of d is (d + 3) % 6.
 */
export function neighbourIn(g: Grid, i: number, direction: number): number | undefined {
  const row = rowOf(g, i);
  const [dc, dr] = (row % 2 ? ODD_ROW : EVEN_ROW)[direction]!;
  const r = row + dr;
  return r < 0 || r >= g.height ? undefined : r * g.width + ((colOf(g, i) + dc + g.width) % g.width);
}
/** Which side of `a` touches `b`, or -1 if they are not neighbours. */
export function directionTo(g: Grid, a: number, b: number): number {
  for (let d = 0; d < 6; d++) if (neighbourIn(g, a, d) === b) return d;
  return -1;
}

const neighbourCache = new Map<string, number[][]>();

/** The tiles touching a tile, in a fixed order. Rows at the poles have fewer. */
export function neighbours(g: Grid, i: number): readonly number[] {
  const key = `${g.width}x${g.height}`;
  let table = neighbourCache.get(key);
  if (!table) {
    table = Array.from({ length: g.width * g.height }, (_, t) => {
      const col = colOf(g, t);
      const row = rowOf(g, t);
      const out: number[] = [];
      for (const [dc, dr] of row % 2 ? ODD_ROW : EVEN_ROW) {
        const r = row + dr;
        if (r >= 0 && r < g.height) out.push(r * g.width + ((col + dc + g.width) % g.width));
      }
      return out;
    });
    neighbourCache.set(key, table);
  }
  return table[i]!;
}

/** Number of steps between two tiles, going the short way round the globe. */
export function distance(g: Grid, a: number, b: number): number {
  const ar = rowOf(g, a);
  const br = rowOf(g, b);
  const aq = colOf(g, a) - (ar - (ar & 1)) / 2;
  let best = Number.POSITIVE_INFINITY;
  for (const shift of [-g.width, 0, g.width]) {
    const bq = colOf(g, b) + shift - (br - (br & 1)) / 2;
    const dq = aq - bq;
    const dr = ar - br;
    best = Math.min(best, (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2);
  }
  return best;
}

const discCache = new Map<string, number[]>();

/** Every tile within `radius` steps, nearest first, including the centre. */
export function disc(g: Grid, centre: number, radius: number): readonly number[] {
  const key = `${g.width}x${g.height}:${centre}:${radius}`;
  const hit = discCache.get(key);
  if (hit) return hit;
  const seen = new Set([centre]);
  let ring = [centre];
  const out = [centre];
  for (let d = 0; d < radius; d++) {
    const next: number[] = [];
    for (const t of ring)
      for (const n of neighbours(g, t))
        if (!seen.has(n)) {
          seen.add(n);
          next.push(n);
          out.push(n);
        }
    ring = next;
  }
  if (discCache.size > 50_000) discCache.clear();
  discCache.set(key, out);
  return out;
}
