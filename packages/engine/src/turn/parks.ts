/** National parks are planned during a turn and opened as it ends. */
import { tell } from '../combat.ts';
import { PARK_TECH } from '../content/parks.ts';
import { beautyOf, parkAt, parkOf, parkPrice } from '../parks.ts';
import type { ActionError, GameState, Player } from '../types.ts';
import { freeGold } from './service.ts';

/** Plans a park round a tile. Nobody else hears of it before the turn ends. */
export function planPark(state: GameState, p: Player, id: string, at: number | null): ActionError | null {
  const city = state.cities[id];
  if (city?.owner !== p.seat) return 'not-yours';
  const { parks } = p.plan;
  if (at === null) {
    delete parks[id];
    return null;
  }
  const tiles =
    p.techs.includes(PARK_TECH) && !parkOf(state, city).length && parkAt(state, city, at, p.techs);
  if (!tiles) return 'not-allowed';
  const before = parks[id];
  delete parks[id];
  const gold = parkPrice(beautyOf(state, tiles), state.speed);
  const units = Object.values(state.units).filter((u) => u.owner === p.seat);
  if (gold > freeGold(p, units, state.speed)) {
    if (before) parks[id] = before;
    return 'too-poor';
  }
  parks[id] = { at, gold };
  return null;
}

export function resolveParks(state: GameState): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    for (const [id, { at, gold }] of Object.entries(p.plan.parks)) {
      const city = state.cities[id];
      if (city?.owner !== p.seat) continue;
      // Something may have been built or destroyed there since it was planned.
      const tiles = parkAt(state, city, at, p.techs);
      if (!tiles || p.gold < gold) {
        const what = tiles ? { type: 'unpaid', what: 'park', gold } : { type: 'park-failed', at };
        tell(state, p.seat, { ...what, city: city.name } as never);
        continue;
      }
      p.gold = Math.round((p.gold - gold) * 10) / 10;
      for (const i of tiles) {
        state.tiles[i]!.pk = 1;
        delete state.tiles[i]!.w;
      }
      tell(state, p.seat, { type: 'park', city: city.name, tiles: tiles.length, at } as never);
    }
  }
}
