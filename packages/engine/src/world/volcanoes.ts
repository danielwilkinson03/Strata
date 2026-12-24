import { FIERY_WONDERS, VOLCANO_IDS, VOLCANOES } from '../content/disasters.ts';
import { earthAt } from '../content/earth.ts';
import { MAP_SIZES } from '../content/maps.ts';
import { terrainDef } from '../content/terrain.ts';
import { distance, neighbours } from '../hex.ts';
import { placeOf } from '../mapgen.ts';
import { type Rng, shuffle } from '../rng.ts';
import type { GameState, Tile, ViewTile } from '../types.ts';

/** How far volcanoes stay from every start, which is the same for all, and from each other. */
const FROM_START = 5;
const APART = 5;
/** How far from its true place a volcano may stand on the Earth map, in degrees. */
const MISS = 12;

export const isVolcano = (t: Pick<Tile | ViewTile, 'vo' | 'n'>): boolean =>
  !!t.vo || (!!t.n && FIERY_WONDERS.includes(t.n));

/** Turns some mountains into volcanoes. Their tiles stay what they were: high, and closed to everyone. */
export function placeVolcanoes(state: GameState, starts: readonly number[], rng: Rng): void {
  const { grid, tiles } = state;
  const placed = tiles.flatMap((t, i) => (isVolcano(t) ? [i] : []));
  const peaks = shuffle(
    rng,
    tiles.flatMap((t, i) => {
      const land = neighbours(grid, i).filter((n) => {
        const d = terrainDef(tiles[n]!.t);
        return !d.water && !d.impassable;
      });
      const ok =
        t.t === 'mountain' &&
        !t.n &&
        land.length >= 2 &&
        starts.every((s) => distance(grid, s, i) >= FROM_START);
      return ok ? [i] : [];
    }),
  );
  let left: number = MAP_SIZES[state.world.size].volcanoes;
  for (const id of shuffle(rng, VOLCANO_IDS)) {
    if (!left) return;
    let free = peaks.filter((i) => placed.every((p) => distance(grid, p, i) >= APART));
    if (state.world.type === 'earth') {
      const [lat, lon] = VOLCANOES[id].where;
      const miss = (i: number) => {
        const { x, y } = placeOf(grid, i);
        const p = earthAt(x, y);
        const dLon = Math.abs(p.lon - lon);
        return Math.hypot(p.lat - lat, Math.min(dLon, 360 - dLon));
      };
      free = free.filter((i) => miss(i) < MISS).sort((a, b) => miss(a) - miss(b));
    }
    const at = free[0];
    if (at === undefined) continue;
    tiles[at]!.vo = id;
    placed.push(at);
    left -= 1;
  }
}
