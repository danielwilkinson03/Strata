import { careOf } from '../generals.ts';
import { distance } from '../hex.ts';
import { lawOn } from '../laws.ts';
import { cityMaxHp, isAircraft, MAX_HP } from '../rules.ts';
import { hasPerk, healingOf, medicOf } from '../strength.ts';
import type { GameState } from '../types.ts';
import { isBesieged } from './siege.ts';

/** `walls` is each city's health when the turn began, to tell which were hit. */
export function resolveHealing(
  state: GameState,
  fought: Set<string>,
  moved: Set<string>,
  walls: Map<string, number>,
): void {
  const units = Object.values(state.units);
  const cityTiles = new Set(Object.values(state.cities).map((c) => c.at));
  const medics = units.filter((u) => medicOf(u) > 0);
  for (const u of units) {
    if (u.hp >= MAX_HP) continue;
    if ((fought.has(u.id) || moved.has(u.id)) && !hasPerk(u, 'tireless')) continue;
    const owner = state.tiles[u.at]!.o;
    // Aircraft on a carrier are looked after as if they were at home.
    const rate = cityTiles.has(u.at) ? 20 : owner === u.owner || isAircraft(u) ? 15 : 8;
    const helped = Math.max(
      healingOf(u),
      careOf(state, u),
      ...medics
        .filter((m) => m !== u && m.owner === u.owner && distance(state.grid, m.at, u.at) <= 1)
        .map(medicOf),
    );
    u.hp = Math.min(MAX_HP, u.hp + rate + helped);
  }
  const help = lawOn(state, 'relief') ? 2 : 1;
  for (const c of Object.values(state.cities)) {
    const max = cityMaxHp(state, c);
    // Changing policies or government can take away what made a city stronger.
    c.hp = Math.min(max, c.hp);
    if (c.hp >= max || isBesieged(state, c)) continue;
    c.hp = Math.min(max, c.hp + (c.hp < (walls.get(c.id) ?? 0) ? 5 : 12) * help);
  }
}
