/** The climate as a turn ends: the air warms, the sea rises or falls, and low land floods or dries. */
import { carbonOf, holdsSea, lowAt } from '../climate.ts';
import { tell } from '../combat.ts';
import {
  CARBON_PER_DEGREE,
  NATURE,
  SEA_LAG,
  SEA_NOTICE,
  SEA_NOTICE_LEAST,
  SEA_STEPS,
  type SeaLevel,
} from '../content/climate.ts';
import { IMPROVEMENTS } from '../content/terrain.ts';
import { scaled } from '../rules.ts';
import type { GameState } from '../types.ts';
import { isSeat } from '../world/owners.ts';

const round = (n: number, by: number): number => Math.round(n * by) / by;

/** Everyone's carbon goes up at the same moment, so nothing here depends on whose turn is counted first. */
export function resolveClimate(state: GameState): void {
  const c = state.climate;
  if (!c) return;
  c.carbon = state.players.map((p) => (p.alive ? carbonOf(state, p.seat).net : 0));
  c.total = c.total.map((n, seat) => round(n + Math.max(0, c.carbon[seat]!), 10));
  c.before = c.warmth;
  const added = c.carbon.reduce((a, b) => a + b, 0) / CARBON_PER_DEGREE;
  c.warmth = round(Math.max(0, c.warmth + (added - c.warmth * NATURE) / state.turnLimit), 1e6);
  moveSea(state);
  flood(state);
}

function moveSea(state: GameState): void {
  const c = state.climate!;
  const everyone = (e: object) => {
    for (const p of state.players) if (p.alive) tell(state, p.seat, e as never);
  };
  if (c.rises !== null && c.rises <= state.turn) {
    c.sea = Math.min(SEA_STEPS.length, c.sea + 1) as SeaLevel;
    c.rises = null;
    everyone({ type: 'sea', level: c.sea, up: true });
  } else if (c.sea && c.rises === null && c.warmth < SEA_STEPS[c.sea - 1]! - SEA_LAG) {
    c.sea = (c.sea - 1) as SeaLevel;
    everyone({ type: 'sea', level: c.sea, up: false });
  }
  const next = SEA_STEPS.at(c.sea) as number | undefined;
  if (c.rises !== null || next === undefined || c.warmth < next) return;
  const on = state.turn + Math.max(SEA_NOTICE_LEAST, scaled(SEA_NOTICE, state.speed));
  // Nothing would come of it after the match, so nobody is warned.
  if (on > state.turnLimit) return;
  c.rises = on;
  everyone({ type: 'sea-warning', on });
}

/** Puts low land under water, or brings it back. Sea Walls keep a city's land dry, and drain what was lost. */
function flood(state: GameState): void {
  const { sea } = state.climate!;
  // Until the sea has moved there is nothing to look for, and that is most of the match.
  if (!sea && !state.tiles.some((t) => t.fl)) return;
  const centres = new Set(Object.values(state.cities).map((c) => c.at));
  const lost = state.players.map((): number[] => []);
  const back = state.players.map((): number[] => []);
  state.tiles.forEach((t, at) => {
    const low = sea || t.fl ? lowAt(state, at) : 0;
    const keeper = t.c ? state.cities[t.c] : undefined;
    const wet = low > 0 && low <= sea && !centres.has(at) && !(keeper && holdsSea(keeper));
    if (wet === !!t.fl) return;
    const owner = t.o !== undefined && isSeat(t.o) ? t.o : undefined;
    if (!wet) {
      delete t.fl;
      if (owner !== undefined) back[owner]!.push(at);
      return;
    }
    t.fl = 1;
    delete t.i;
    // Roads stand on banks above the water, but nothing can be farmed or dug here now.
    if (t.w?.i && t.w.i in IMPROVEMENTS) delete t.w;
    else if (t.w) delete t.w.after;
    if (owner !== undefined) lost[owner]!.push(at);
  });
  for (const p of state.players) {
    if (!p.alive) continue;
    for (const [tiles, dry] of [
      [lost[p.seat]!, false],
      [back[p.seat]!, true],
    ] as const)
      if (tiles.length) tell(state, p.seat, { type: 'flooded', tiles, dry, at: tiles[0]! } as never);
  }
}
