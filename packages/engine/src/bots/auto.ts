/**
 * Orders for units a player has told to work alone. It thinks like a careful bot and, like one, only gets
 * what that player can see. Workers follow the same rules as a bot's workers.
 */
import { UNITS } from '../content/units.ts';
import { neighbours } from '../hex.ts';
import { autoTask, enterCost } from '../rules.ts';
import type { View, ViewUnit } from '../types.ts';
import { createMind, type Mind } from './mind.ts';
import { commandWorkers, flee } from './settling.ts';

/** Health below which an explorer rests first. */
const TIRED = 45;

/** Plans for the player's units marked `auto`. `done` lists explorers with nowhere left to go. */
export function planAuto(view: View): { plan: Mind['plan']; done: string[] } {
  const m = createMind(view, () => 0.5, 'auto');
  // The player's other Workers and Settlers keep the places they stand on or are heading for.
  for (const u of m.mine)
    if (UNITS[u.type].kind === 'civilian' && !u.auto)
      m.claimed.add(u.order?.do === 'move' ? u.order.to : u.at);
  commandWorkers(m);
  return { done: commandExplorers(m), plan: m.plan };
}

function commandExplorers(m: Mind): string[] {
  const done: string[] = [];
  for (const u of m.mine) {
    if (autoTask(u.type) !== 'explore' || !m.free(u)) continue;
    const danger = m.perilous.has(u.at);
    if (u.hp < TIRED && !danger) {
      m.dig(u);
      continue;
    }
    const safe = frontier(m, u, m.perilous);
    if (safe !== null && m.sneak(u, safe)) {
      m.claimed.add(safe);
      continue;
    }
    if (!danger) {
      done.push(u.id);
      continue;
    }
    const other = frontier(m, u);
    if (!flee(m, u) && !(other !== null && m.go(u, other))) m.dig(u);
  }
  return done;
}

/** The fewest steps from here to a place that touches unexplored ground, however far away it is. */
function frontier(m: Mind, u: ViewUnit, avoid?: ReadonlySet<number>): number | null {
  const { grid, tiles, you } = m.view;
  const mover = { def: UNITS[u.type], techs: you.techs };
  const seen = new Set([u.at]);
  // The list grows while it is walked, so tiles come up in order of distance.
  for (const at of seen) {
    if (at !== u.at && m.canStand(u, at) && neighbours(grid, at).some((n) => !tiles[n])) return at;
    for (const n of neighbours(grid, at)) {
      const tile = tiles[n];
      if (tile && enterCost(tile, mover) !== null && !m.closed(u, n, avoid)) seen.add(n);
    }
  }
  return null;
}
