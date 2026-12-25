/** Builds the world: a globe that wraps east to west, with polar ice, climate bands and five fair starts. */
import { type EarthPoint, earthAt } from './content/earth.ts';
import { MAP_SIZES, MAP_TYPES, type MapTypeId, type World } from './content/maps.ts';
import { NATURAL_WONDER_IDS, NATURAL_WONDERS } from './content/natural.ts';
import { type FeatureId, type TerrainId, terrainDef } from './content/terrain.ts';
import { colOf, disc, distance, type Grid, neighbours, rowOf } from './hex.ts';
import { type Rng, shuffle } from './rng.ts';
import { tileYields } from './rules.ts';
import type { Tile } from './types.ts';
import { settleHomes, tillHomes, widenHomes } from './world/homes.ts';
import { addResources } from './world/resources.ts';
import { carveRivers } from './world/rivers.ts';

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

/** Where a tile's centre is, as shares of the map's width and height. */
export const placeOf = (g: Grid, i: number) => ({
  x: ((colOf(g, i) + (rowOf(g, i) % 2) / 2 + 0.5) / g.width) % 1,
  y: (rowOf(g, i) + 0.5) / g.height,
});

/** Lifts or sinks parts of the map to give each type of world its shape. */
function shapeOf(g: Grid, type: MapTypeId, rng: Rng): (i: number) => number {
  const turn = rng();
  /** How far a tile is from a point on the middle row, where 1 is about a third of the map away. */
  const from = (x: number, i: number) => {
    const p = placeOf(g, i);
    const dx = Math.abs(((p.x - x + 1.5) % 1) - 0.5);
    return Math.hypot(dx * 3, (p.y - 0.5) * 1.9);
  };
  switch (type) {
    case 'continents':
      return (i) => 0.09 * Math.cos((placeOf(g, i).x + turn) * 4 * Math.PI);
    case 'pangaea':
      return (i) => 0.35 * (1 - from(turn, i));
    case 'inland-sea':
      return (i) => -0.5 * Math.max(0, 0.95 - from(turn, i));
    default:
      return () => 0;
  }
}

function terrainMap(g: Grid, type: MapTypeId, rng: Rng): { tiles: Tile[]; height: Float64Array } {
  const def = MAP_TYPES[type];
  const height = fractal(g, rng, def.cell);
  const shape = shapeOf(g, type, rng);
  const real: EarthPoint[] | null =
    type === 'earth'
      ? Array.from(height, (_, i) => {
          const { x, y } = placeOf(g, i);
          return earthAt(x, y);
        })
      : null;
  for (let i = 0; i < height.length; i++) {
    height[i]! += real ? (real[i]!.land ? 1 : -1) : shape(i);
    const edge = Math.min(rowOf(g, i), g.height - 1 - rowOf(g, i));
    if (!real && edge < 3) height[i]! -= (3 - edge) * 0.12;
  }
  const wet = fractal(g, rng, 7);
  const rough = fractal(g, rng, 4);
  const sea = real ? 0 : cut(height, def.sea);
  const hilly = cut(rough, 0.66);
  const peaks = cut(rough, 0.93);
  const [low, high] = [cut(rough, 0.35), cut(rough, 0.76)];
  const dry = cut(wet, 0.2);
  const damp = cut(wet, 0.45);
  const lush = cut(wet, 0.66);
  const tiles: Tile[] = [];
  for (let i = 0; i < height.length; i++) {
    const here = real?.[i];
    const pole = here ? Math.abs(here.lat) / 80 : Math.abs(rowOf(g, i) / (g.height - 1) - 0.5) * 2;
    const latitude = pole + (rng() - 0.5) * 0.08;
    if (here) {
      if (here.dry) wet[i] = Number.NEGATIVE_INFINITY;
      else if (here.wet) wet[i] = Number.POSITIVE_INFINITY;
      else wet[i] = Math.max(wet[i]!, dry);
    }
    /** Real mountain ranges are where they should be. Elsewhere Earth is flatter than an invented world. */
    const mountain = here ? here.toRange < 3.5 && rough[i]! > low : rough[i]! > peaks;
    const hill = here ? here.toRange < 7 || rough[i]! > high : rough[i]! > hilly;
    if (height[i]! < sea) {
      tiles.push({ t: 'ocean' });
      continue;
    }
    if (mountain) {
      tiles.push({ t: 'mountain' });
      continue;
    }
    let t: TerrainId;
    if (latitude > 0.9) t = 'snow';
    else if (latitude > 0.75) t = 'tundra';
    else if (wet[i]! < dry && latitude < 0.62) t = 'desert';
    else t = wet[i]! < damp ? 'plains' : 'grassland';
    const tile: Tile = { t };
    if (hill) tile.h = 1;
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
  return { tiles, height };
}

/** Places natural wonders away from every start: in their true places on Earth, and anywhere fitting elsewhere. */
function placeWonders(g: Grid, tiles: Tile[], rng: Rng, starts: readonly number[], world: World): void {
  const placed: number[] = [];
  const fits = (i: number, on: 'land' | 'coast', apart: number): boolean => {
    const t = tiles[i]!;
    const row = rowOf(g, i);
    return (
      (on === 'coast' ? t.t === 'coast' : !terrainDef(t.t).water) &&
      row > 1 &&
      row < g.height - 2 &&
      starts.every((s) => distance(g, s, i) >= 4) &&
      placed.every((p) => distance(g, p, i) >= apart)
    );
  };
  const everywhere = tiles.map((_, i) => i);
  for (const id of shuffle(rng, NATURAL_WONDER_IDS)) {
    if (placed.length >= MAP_SIZES[world.size].wonders) return;
    const def = NATURAL_WONDERS[id];
    let at: number | undefined;
    if (world.type === 'earth') {
      const [lat, lon] = def.where;
      const miss = (i: number) => {
        const { x, y } = placeOf(g, i);
        const p = earthAt(x, y);
        const dLon = Math.abs(p.lon - lon);
        return Math.hypot(p.lat - lat, Math.min(dLon, 360 - dLon));
      };
      at = everywhere
        .filter((i) => fits(i, def.on, 3))
        .map((i) => ({ i, miss: miss(i) }))
        .filter((c) => c.miss < 10)
        .sort((a, b) => a.miss - b.miss)[0]?.i;
    } else at = shuffle(rng, everywhere).find((i) => fits(i, def.on, 7));
    if (at === undefined) continue;
    placed.push(at);
    const { rv } = tiles[at]!;
    // Nobody can stand on a land wonder, so it takes the place of a mountain.
    tiles[at] = { t: def.on === 'coast' ? 'coast' : 'mountain', n: id, ...(rv ? { rv } : {}) };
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

/** Land near a start that a country could settle, and how far it is to the closest other start. */
function roomAround(g: Grid, tiles: Tile[], starts: readonly number[]): { land: number[]; apart: number[] } {
  const dry = (n: number) => !terrainDef(tiles[n]!.t).water && !terrainDef(tiles[n]!.t).impassable;
  return {
    land: starts.map((s) => disc(g, s, 8).filter(dry).length),
    apart: starts.map((s) => Math.min(...starts.filter((o) => o !== s).map((o) => distance(g, s, o)))),
  };
}

/** 1 when every start is equally good, and lower the further the worst is behind the best. */
const evenness = (values: readonly number[]): number => Math.min(...values) / Math.max(...values);

function pickStarts(
  g: Grid,
  tiles: Tile[],
  rng: Rng,
  count: number,
  homeland: number,
): { starts: number[]; fair: number } | null {
  const mass = landMasses(g, tiles);
  const sizes = new Map<number, number>();
  for (const m of mass) if (m >= 0) sizes.set(m, (sizes.get(m) ?? 0) + 1);
  const spots = tiles.flatMap((t, i) => {
    const row = rowOf(g, i);
    const ok =
      START_TERRAIN.includes(t.t) &&
      !t.f &&
      (sizes.get(mass[i]!) ?? 0) >= homeland &&
      row > 3 &&
      row < g.height - 4;
    return ok ? [{ i, value: startValue(g, tiles, i) }] : [];
  });
  if (spots.length < count * 4) return null;
  spots.sort((a, b) => b.value - a.value);
  const good = shuffle(rng, spots.slice(0, Math.ceil(spots.length * 0.5)));
  let best: { starts: number[]; fair: number } | null = null;
  for (let attempt = 0; attempt < 30; attempt++) {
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
    if (gap < 9) continue;
    const room = roomAround(
      g,
      tiles,
      chosen.map((c) => c.i),
    );
    const fair = Math.min(gap, 14) / 14 + evenness(values) + evenness(room.land) + evenness(room.apart);
    if (!best || fair > best.fair) best = { starts: chosen.map((c) => c.i), fair };
  }
  return best;
}

/**
 * Earth with every country at home. The land lies where it does, so only chance in what grows on it is left to
 * choose from: the most even of a few tries.
 */
function generateHomes(
  world: World,
  rng: Rng,
  homes: readonly number[],
): { tiles: Tile[]; starts: number[] } {
  const g = MAP_SIZES[world.size].grid;
  let best: { tiles: Tile[]; starts: number[]; fair: number } | null = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const { tiles, height } = terrainMap(g, 'earth', rng);
    widenHomes(g, tiles, height, homes);
    const starts = settleHomes(g, tiles, homes);
    if (starts) {
      carveRivers(g, tiles, height, rng);
      tillHomes(g, tiles, starts);
      placeWonders(g, tiles, rng, starts, world);
      addResources(g, tiles, rng, starts);
      const fair = evenness(starts.map((s) => startValue(g, tiles, s)));
      if (!best || fair > best.fair) best = { tiles, starts, fair };
    }
    if (best && attempt >= 5) break;
  }
  if (!best) throw new Error('Could not find room for every country at home');
  return best;
}

/**
 * Tries several worlds and keeps the one whose starting places are the most even. With `homes`, the real
 * home tile of each seat's country, everyone starts there instead.
 */
export function generateMap(
  world: World,
  rng: Rng,
  players: number,
  homes?: readonly number[],
): { tiles: Tile[]; starts: number[] } {
  if (homes) return generateHomes(world, rng, homes);
  const g = MAP_SIZES[world.size].grid;
  let best: { tiles: Tile[]; starts: number[]; fair: number } | null = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const { tiles, height } = terrainMap(g, world.type, rng);
    carveRivers(g, tiles, height, rng);
    const found = pickStarts(g, tiles, rng, players, MAP_TYPES[world.type].homeland);
    if (found) {
      const { starts } = found;
      placeWonders(g, tiles, rng, starts, world);
      addResources(g, tiles, rng, starts);
      const fair = found.fair + 2 * evenness(starts.map((s) => startValue(g, tiles, s)));
      if (!best || fair > best.fair) best = { tiles, starts, fair };
    }
    if (best && attempt >= 5) break;
  }
  if (!best) throw new Error('Could not build a map with enough room for every player');
  return { tiles: best.tiles, starts: shuffle(rng, best.starts) };
}
