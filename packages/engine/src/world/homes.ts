/**
 * True starting places on the Earth map. Every country starts as close to its real capital as the map allows.
 * Where neighbours would stand on each other's toes, all of them give way a little.
 */
import { CIV_IDS, type CivId } from '../content/civs.ts';
import { shareAt } from '../content/earth.ts';
import { HOMES } from '../content/homes.ts';
import { terrainDef } from '../content/terrain.ts';
import { disc, distance, type Grid, neighbours, rowOf } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import { tileYields } from '../rules.ts';
import type { Tile } from '../types.ts';

/** How far a country may start from its real place before neighbours are allowed to stand closer together. */
const STRAY = 3;
/** The closest two countries ever start: just far enough for a city each. */
const CLOSEST = 4;
const WIDEST = 9;
/** Bots pick countries whose homes are at least this far apart, as long as there are any. */
const ELBOW_ROOM = 8;
/** Land every country finds around its home, in tiles within two steps. */
const LEAST_LAND = 10;

/** The tile on which a country's capital really lay. */
export function homeTile(g: Grid, civ: CivId): number {
  const { x, y } = shareAt(...HOMES[civ].where);
  const row = Math.min(g.height - 1, Math.floor(y * g.height));
  return row * g.width + ((Math.floor(x * g.width - (row % 2) / 2) + g.width) % g.width);
}

/** Countries for the seats that have none yet: any of them, but apart from the others if that is possible. */
export function scatterCivs(g: Grid, chosen: readonly (CivId | undefined)[], rng: Rng): CivId[] {
  const homes = new Map(CIV_IDS.map((c) => [c, homeTile(g, c)]));
  const out = [...chosen];
  let free = shuffle(
    rng,
    CIV_IDS.filter((c) => !chosen.includes(c)),
  );
  out.forEach((c, seat) => {
    if (c) return;
    const taken = out.flatMap((o) => (o ? [homes.get(o)!] : []));
    const room = (id: CivId) => Math.min(99, ...taken.map((o) => distance(g, o, homes.get(id)!)));
    const pick =
      free.find((id) => room(id) >= ELBOW_ROOM) ?? free.reduce((a, b) => (room(b) > room(a) ? b : a));
    out[seat] = pick;
    free = free.filter((id) => id !== pick);
  });
  return out as CivId[];
}

const isLand = (t: Tile) => !terrainDef(t.t).water && !terrainDef(t.t).impassable;

/**
 * Britain and Japan are hardly wider than a tile. The land around a home that is too narrow for a country grows
 * into the shallows, from the shore outwards.
 */
export function widenHomes(g: Grid, tiles: Tile[], height: Float64Array, homes: readonly number[]): void {
  for (const home of homes) {
    const near = disc(g, home, 2);
    let missing = LEAST_LAND - near.filter((i) => isLand(tiles[i]!)).length;
    // Nearest first, and always beside land that is there already.
    while (missing > 0) {
      const shore = near.find(
        (i) =>
          !isLand(tiles[i]!) &&
          (i === home || neighbours(g, i).some((n) => isLand(tiles[n]!) && near.includes(n))),
      );
      const at = shore ?? home;
      if (isLand(tiles[at]!)) break;
      tiles[at] = { t: missing % 3 ? 'grassland' : 'plains' };
      // Just above the sea, for the rivers.
      height[at] = 1;
      missing--;
    }
  }
  tiles.forEach((tile, i) => {
    if (tile.t === 'ocean' && neighbours(g, i).some((n) => !terrainDef(tiles[n]!.t).water)) tile.t = 'coast';
  });
}

/** Starting tiles in the order of `homes`: as far apart as they can be without anyone straying far from home. */
export function settleHomes(g: Grid, tiles: Tile[], homes: readonly number[]): number[] | null {
  const options = homes.map((home) =>
    disc(g, home, STRAY)
      .filter(
        (i) => isLand(tiles[i]!) && tiles[i]!.t !== 'snow' && rowOf(g, i) > 2 && rowOf(g, i) < g.height - 3,
      )
      // Somewhere people can walk away from.
      .filter((i) => neighbours(g, i).filter((n) => isLand(tiles[n]!)).length >= 3)
      .map((i) => ({ i, off: distance(g, home, i) }))
      .sort((a, b) => a.off - b.off),
  );
  for (let gap = WIDEST; gap >= CLOSEST; gap--) {
    const fits = (a: number, b: number) => distance(g, a, b) >= gap;
    // Places that no neighbour could live with are left out first. Then whoever has the fewest left goes first, or
    // two neighbours without a solution would be tried again for every place of everyone else.
    const left = options.map((mine, seat) =>
      mine.filter((o) =>
        options.every((theirs, other) => other === seat || theirs.some((t) => fits(o.i, t.i))),
      ),
    );
    const order = left.map((_, seat) => seat).sort((a, b) => left[a]!.length - left[b]!.length);
    let best: { spots: number[]; off: number } | null = null;
    const place = (spots: number[], off: number): void => {
      if (best && off >= best.off) return;
      const seat = order[spots.length];
      if (seat === undefined) {
        best = { spots, off };
        return;
      }
      // Far from home counts more than twice as much as near it, so that nobody pays for all.
      for (const o of left[seat]!)
        if (spots.every((s) => fits(s, o.i))) place([...spots, o.i], off + o.off ** 2);
    };
    place([], 0);
    if (best) {
      const { spots } = best as { spots: number[] };
      return homes.map((_, seat) => spots[order.indexOf(seat)]!);
    }
  }
  return null;
}

/** What the land within three steps of a start should be worth at least: about what an invented world offers. */
const GOOD_START = 108;
const worth = (g: Grid, tiles: Tile[], at: number): number =>
  disc(g, at, 3).reduce((sum, i) => {
    const y = tileYields({ ...tiles[i]! }, []);
    return sum + (y.food * 1.3 + y.production * 1.2 + y.gold * 0.5) * (distance(g, at, i) < 2 ? 1.6 : 1);
  }, 0);

/** Makes a home fit to live in, since not every capital stands on land that would feed a first city. */
export function tillHomes(g: Grid, tiles: Tile[], starts: readonly number[]): void {
  for (const start of starts) {
    const first = tiles[start]!;
    if (first.t !== 'grassland') first.t = 'plains';
    delete first.f;
    delete first.h;
    for (const i of disc(g, start, 3)) {
      if (worth(g, tiles, start) >= GOOD_START) break;
      const t = tiles[i]!;
      if (!isLand(t) || t.n || starts.includes(i)) continue;
      if (t.t === 'desert' || t.t === 'tundra' || t.t === 'snow') {
        t.t = 'plains';
        delete t.f;
      } else if (t.t === 'plains' && !t.h) t.t = 'grassland';
      else if (!t.f && !t.h && distance(g, start, i) > 1) t.f = 'forest';
    }
  }
}
