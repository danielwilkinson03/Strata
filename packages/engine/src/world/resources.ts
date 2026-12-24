/** Spreads resources over the map: regions differ, so there is a reason to trade, but no start is poor. */
import {
  type FeatureId,
  RESOURCE_IDS,
  type ResourceId,
  resourceDef,
  type TerrainId,
  terrainDef,
} from '../content/terrain.ts';
import { disc, type Grid, neighbours } from '../hex.ts';
import { type Rng, randomInt, shuffle } from '../rng.ts';
import type { Tile } from '../types.ts';

const fits = (id: ResourceId, t: Tile): boolean => {
  const def = resourceDef(id);
  return (
    !t.r &&
    !t.n &&
    def.on.includes(t.t) &&
    t.f === def.feature &&
    (def.hills === undefined || def.hills === !!t.h)
  );
};
const ofKind = (kind: 'food' | 'strategic' | 'luxury') =>
  RESOURCE_IDS.filter((id) => resourceDef(id).kind === kind);

/** What every country finds near home, and how near. */
const NEAR_HOME: readonly { ids: readonly ResourceId[]; within: number; count: number }[] = [
  { ids: ofKind('food'), within: 2, count: 2 },
  { ids: ofKind('luxury'), within: 3, count: 1 },
  { ids: ['horses'], within: 4, count: 1 },
  { ids: ['iron'], within: 4, count: 1 },
  { ids: ['saltpetre'], within: 5, count: 1 },
  { ids: ['coal'], within: 5, count: 1 },
  { ids: ['oil'], within: 8, count: 2 },
  { ids: ['aluminium'], within: 8, count: 1 },
  { ids: ['uranium'], within: 8, count: 1 },
];

export function addResources(g: Grid, tiles: Tile[], rng: Rng, starts: readonly number[]): void {
  const crowded = (i: number) => neighbours(g, i).some((n) => tiles[n]!.r);
  const everywhere = tiles.map((_, i) => i);

  for (const start of starts)
    for (const { ids, within, count } of NEAR_HOME) {
      const near = shuffle(
        rng,
        disc(g, start, within).filter((i) => i !== start),
      );
      let have = near.filter((i) => tiles[i]!.r && ids.includes(tiles[i]!.r)).length;
      for (const strict of [true, false])
        for (const i of near) {
          if (have >= count) break;
          if (strict && crowded(i)) continue;
          const options = ids.filter((id) => fits(id, tiles[i]!));
          if (!options.length) continue;
          tiles[i]!.r = options[randomInt(rng, options.length)]!;
          have++;
        }
      // Nothing suitable nearby: change the land a little instead of leaving one country without.
      for (const i of near) {
        if (have >= count) break;
        const t = tiles[i]!;
        if (t.r || terrainDef(t.t).water || terrainDef(t.t).impassable) continue;
        const id = ids[randomInt(rng, ids.length)]!;
        const def = resourceDef(id);
        if (terrainDef(def.on[0]!).water) continue;
        if (!def.on.includes(t.t)) t.t = def.on[0] as TerrainId;
        if (def.feature) t.f = def.feature as FeatureId;
        else delete t.f;
        if (def.hills === true) t.h = 1;
        else if (def.hills === false) delete t.h;
        t.r = id;
        have++;
      }
    }

  // Each luxury grows in only a few places, so different countries end up with different ones.
  const land = tiles.filter((t) => !terrainDef(t.t).water).length;
  for (const id of shuffle(rng, ofKind('luxury'))) {
    const homes = shuffle(
      rng,
      everywhere.filter((i) => fits(id, tiles[i]!) && !crowded(i)),
    ).slice(0, Math.max(1, Math.round(land / 450)));
    for (const home of homes) {
      let left = 3;
      for (const i of disc(g, home, 4))
        if (left && fits(id, tiles[i]!) && !crowded(i)) {
          tiles[i]!.r = id;
          left--;
        }
    }
  }

  // Strategic resources in equal numbers, then food wherever there is still room.
  for (const id of ofKind('strategic')) {
    let left = Math.max(4, Math.round(land / 90)) - tiles.filter((t) => t.r === id).length;
    for (const i of shuffle(rng, everywhere)) {
      if (left <= 0) break;
      if (!fits(id, tiles[i]!) || crowded(i)) continue;
      tiles[i]!.r = id;
      left--;
    }
  }
  const food = ofKind('food');
  for (const i of shuffle(rng, everywhere)) {
    if (rng() > 0.2 || crowded(i)) continue;
    const options = food.filter((id) => fits(id, tiles[i]!));
    if (options.length) tiles[i]!.r = options[randomInt(rng, options.length)]!;
  }
}
