import { terrainDef } from '../content/terrain.ts';
import { digsTrenches, isWalled, TRENCH_TURNS } from '../strength.ts';
import type { GameState } from '../types.ts';
import { citiesByTile } from '../vision.ts';
import { isSeat } from '../world/owners.ts';

/**
 * Soldiers who were told to dig in and held their ground get on with their trenches. Finished ones last for as
 * long as the unit stays, also while it shoots. Raiders never settle in, and cities and forts have walls.
 */
export function resolveTrenches(state: GameState, moved: ReadonlySet<string>): void {
  const cities = citiesByTile(state);
  for (const u of Object.values(state.units)) {
    const tile = state.tiles[u.at]!;
    const open = !cities.has(u.at) && !isWalled(tile, u.owner) && !terrainDef(tile.t).water;
    if (moved.has(u.id) || !open || !isSeat(u.owner) || !digsTrenches(u.type)) delete u.dug;
    else if (u.order?.do === 'fortify') u.dug = Math.min(TRENCH_TURNS, (u.dug ?? 0) + 1);
  }
}
