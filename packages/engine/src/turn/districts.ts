import type { GameState } from '../types.ts';
import { heldByEnemy } from './siege.ts';

/** Districts in ruins are rebuilt by the people who live there, unless an enemy stands in them or the ground is poisoned or under water. */
export function repairDistricts(state: GameState): void {
  const held = new Map<number, Set<number>>();
  state.tiles.forEach((t, at) => {
    if (!t.qw || t.x || t.fl) return;
    if (t.o !== undefined) {
      if (!held.has(t.o)) held.set(t.o, heldByEnemy(state, t.o));
      if (held.get(t.o)!.has(at)) return;
    }
    t.qw -= 1;
    if (!t.qw) delete t.qw;
  });
}
