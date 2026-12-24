/** Builds the world: a globe that wraps east to west, with polar ice, climate bands and five fair starts. */
import {
  type FeatureId,
  RESOURCES,
  type ResourceDef,
  type ResourceId,
  type TerrainId,
  terrainDef,
} from './content/terrain.ts';
import { disc, distance, type Grid, neighbours, rowOf } from './hex.ts';
import { type Rng, randomInt, shuffle } from './rng.ts';
import { tileYields } from './rules.ts';
import type { Tile } from './types.ts';

export const DEFAULT_GRID: Grid = { width: 56, height: 36 };

function smoothNoise(g: Grid, rng: Rng, cell: number): Float64Array {
  const cols = Math.max(2, Math.round(g.width / cell));
  const rows = Math.ceil(g.height / cell) + 2;
  const lattice = Array.from({ length: cols * rows }, () => rng());
  const ease = (x: number) => x * x * (3 - 2 * x);
  const out = new Float64Array(g.width * g.height);
  for (let i = 0; i < out.length; i++) {
    const row = rowOf(g, i);
    const x = (((i % g.width) + (row % 2) / 2) / g.width) * cols;
    const y = row / cell;
    const x0 = Math.floor(x) % cols;
    const x1 = (x0 + 1) % cols;
    const y0 = Math.floor(y);
    const fx = ease(x - Math.floor(x));
    const fy = ease(y - y0);
    const at = (c: number, r: number) => lattice[r * cols + c]!;
    out[i] =
      (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) +
      (at(x0, y0 + 1) * (1 - fx) + at(x1, y0 + 1) * fx) * fy;
  }
  return out;
}

function fractal(g: Grid, rng: Rng, cell: number): Float64Array {
  const layers = [smoothNoise(g, rng, cell), smoothNoise(g, rng, cell / 2), smoothNoise(g, rng, cell / 4)];
  return layers[0]!.map((v, i) => v * 0.57 + layers[1]![i]! * 0.28 + layers[2]![i]! * 0.15);
}

const cut = (values: Float64Array, share: number): number =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length * share)]!;

function terrainMap(g: Grid, rng: Rng): Tile[] {
  const height = fractal(g, rng, 9);
  for (let i = 0; i < height.length; i++) {
    const edge = Math.min(rowOf(g, i), g.height - 1 - rowOf(g, i));
    if (edge < 3) height[i]! -= (3 - edge) * 0.12;
  }
  const wet = fractal(g, rng, 7);
  const rough = fractal(g, rng, 4);
  const sea = cut(height, 0.56);
  const hilly = cut(rough, 0.66);
  const peaks = cut(rough, 0.93);
  const dry = cut(wet, 0.2);
  const damp = cut(wet, 0.45);
  const lush = cut(wet, 0.66);
  const tiles: Tile[] = [];
  for (let i = 0; i < height.length; i++) {
    const latitude = Math.abs(rowOf(g, i) / (g.height - 1) - 0.5) * 2 + (rng() - 0.5) * 0.08;
    if (height[i]! < sea) {
      tiles.push({ t: 'ocean' });
      continue;
    }
    if (rough[i]! > peaks) {
      tiles.push({ t: 'mountain' });
      continue;
    }
    let t: TerrainId;
    if (latitude > 0.9) t = 'snow';
    else if (latitude > 0.75) t = 'tundra';
    else if (wet[i]! < dry && latitude < 0.62) t = 'desert';
    else t = wet[i]! < damp ? 'plains' : 'grassland';
    const tile: Tile = { t };
    if (rough[i]! > hilly) tile.h = 1;
    let f: FeatureId | undefined;
    if (t === 'desert') f = !tile.h && rng() < 0.05 ? 'oasis' : undefined;
    else if (t !== 'snow' && wet[i]! > lush) {
      if (latitude < 0.28 && rng() < 0.7) f = 'rainforest';
      else if (!tile.h && rng() < 0.1) f = 'marsh';
      else if (rng() < 0.6) f = 'forest';
    } else if (t !== 'snow' && rng() < 0.1) f = 'forest';
    if (f) tile.f = f;
    tiles.push(tile);
  }
  tiles.forEach((tile, i) => {
    if (tile.t === 'ocean' && neighbours(g, i).some((n) => !terrainDef(tiles[n]!.t).water)) tile.t = 'coast';
  });
  return tiles;
}

function addResources(g: Grid, tiles: Tile[], rng: Rng): void {
  const ids = Object.keys(RESOURCES) as ResourceId[];
  const fits = (id: ResourceId, t: Tile) => {
    const def: ResourceDef = RESOURCES[id];
    return def.on.includes(t.t) && t.f === def.feature && (def.hills === undefined || def.hills === !!t.h);
  };
  for (const i of shuffle(
    rng,
    tiles.map((_, n) => n),
  )) {
    const tile = tiles[i]!;
    if (tile.t === 'ocean' || rng() > 0.17) continue;
    if (neighbours(g, i).some((n) => tiles[n]!.r)) continue;
    const options = ids.filter((id) => fits(id, tile));
    if (options.length) tile.r = options[randomInt(rng, options.length)]!;
  }
}

function landMasses(g: Grid, tiles: Tile[]): number[] {
  const mass = tiles.map(() => -1);
  let id = 0;
  tiles.forEach((tile, start) => {
    if (mass[start] !== -1 || terrainDef(tile.t).water || terrainDef(tile.t).impassable) return;
    const queue = [start];
    mass[start] = id;
    while (queue.length)
      for (const n of neighbours(g, queue.pop()!)) {
        const d = terrainDef(tiles[n]!.t);
        if (mass[n] === -1 && !d.water && !d.impassable) {
          mass[n] = id;
          queue.push(n);
        }
      }
    id++;
  });
  return mass;
}

const START_TERRAIN: readonly TerrainId[] = ['grassland', 'plains'];

function startValue(g: Grid, tiles: Tile[], i: number): number {
  let value = 0;
  for (const n of disc(g, i, 3)) {
    // Every resource counts here, even hidden ones, so no start is secretly richer than the rest.
    const y = tileYields({ ...tiles[n]! }, []);
    value += (y.food * 1.3 + y.production * 1.2 + y.gold * 0.5) * (distance(g, i, n) < 2 ? 1.6 : 1);
    if (tiles[n]!.r) value += 1.5;
  }
  return value;
}

function pickStarts(
  g: Grid,
  tiles: Tile[],
  rng: Rng,
  count: number,
): { starts: number[]; fair: number } | null {
  const mass = landMasses(g, tiles);
  const sizes = new Map<number, number>();
  for (const m of mass) if (m >= 0) sizes.set(m, (sizes.get(m) ?? 0) + 1);
  const spots = tiles.flatMap((t, i) => {
    const row = rowOf(g, i);
    const ok =
      START_TERRAIN.includes(t.t) &&
      !t.f &&
      (sizes.get(mass[i]!) ?? 0) >= 70 &&
      row > 3 &&
      row < g.height - 4;
    return ok ? [{ i, value: startValue(g, tiles, i) }] : [];
  });
  if (spots.length < count * 4) return null;
  spots.sort((a, b) => b.value - a.value);
  const good = shuffle(rng, spots.slice(0, Math.ceil(spots.length * 0.5)));
  let best: { starts: number[]; fair: number } | null = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const chosen = [good[attempt % good.length]!];
    while (chosen.length < count) {
      let far = good[0]!;
      let farDistance = -1;
      for (const s of good) {
        const d = Math.min(...chosen.map((c) => distance(g, c.i, s.i)));
        if (d > farDistance) [far, farDistance] = [s, d];
      }
      chosen.push(far);
    }
    const gap = Math.min(...chosen.flatMap((a, x) => chosen.slice(x + 1).map((b) => distance(g, a.i, b.i))));
    const values = chosen.map((c) => c.value);
    const fair = Math.min(gap, 14) / 14 + Math.min(...values) / Math.max(...values);
    if (gap >= 9 && (!best || fair > best.fair)) best = { starts: chosen.map((c) => c.i), fair };
  }
  return best;
}

/** Tries several worlds and keeps the one whose starting places are the most even. */
export function generateMap(g: Grid, rng: Rng, players: number): { tiles: Tile[]; starts: number[] } {
  let best: { tiles: Tile[]; starts: number[]; fair: number } | null = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const tiles = terrainMap(g, rng);
    addResources(g, tiles, rng);
    const found = pickStarts(g, tiles, rng, players);
    if (found && (!best || found.fair > best.fair)) best = { tiles, ...found };
    if (best && attempt >= 5) break;
  }
  if (!best) throw new Error('Could not build a map with enough room for every player');
  return { tiles: best.tiles, starts: shuffle(rng, best.starts) };
}
