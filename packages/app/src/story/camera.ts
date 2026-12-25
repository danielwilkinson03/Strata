/** Where the film looks. Places are in tiles' widths, and x may run past the edge, because the world is round. */
import {
  colOf,
  type Grid,
  type Moment,
  rowOf,
  StoryWorld,
  terrainDef,
  terrainIn,
  type ViewStory,
} from '@strata/engine';
import type { Beat, Board } from './board.ts';

export const ROW = Math.sqrt(3) / 2;
export interface Spot {
  x: number;
  y: number;
}
export interface Look extends Spot {
  /** 1 shows the world from edge to edge. */
  zoom: number;
}
/** The middle of a tile. */
export const spotOf = (g: Grid, at: number): Spot => {
  const row = rowOf(g, at);
  return { x: colOf(g, at) + (row % 2 ? 1 : 0.5), y: (row + 2 / 3) * ROW };
};
export const heightOf = (g: Grid): number => (g.height + 1 / 3) * ROW;
/** The same place, on whichever side of the world is nearer to `to`. */
export const nearer = (g: Grid, x: number, to: number): number =>
  x + Math.round((to - x) / g.width) * g.width;

/** Turns the globe so that the edge of the picture cuts through as little land as possible. */
export function wholeWorld(g: Grid, story: Pick<ViewStory, 'terrain'>): Look {
  const land = Array.from({ length: g.width }, (_, col) => {
    let n = 0;
    for (let row = 0; row < g.height; row++)
      if (!terrainDef(terrainIn(story, row * g.width + col).t).water) n++;
    return n;
  });
  // A little sea on both sides of the cut looks better than one empty column.
  const near = land.map((_, c) => [-1, 0, 1].reduce((sum, d) => sum + land.at((c + d) % g.width)!, 0));
  const cut = near.indexOf(Math.min(...near));
  return { x: cut + 0.5 + g.width / 2, y: heightOf(g) / 2, zoom: 1 };
}

/** Where each country can be pointed at on a turn: its first city while it still has it, or else its largest. */
export function homesOn(turn: number, story: Pick<ViewStory, 'frames' | 'moments'>): Map<number, number> {
  const world = new StoryWorld();
  for (const f of story.frames) if (f.t <= turn) world.apply(f);
  const homes = new Map<number, number>();
  for (const [at, { owner, size }] of world.cities) {
    const best = homes.get(owner);
    if (best === undefined || size > world.cities.get(best)!.size) homes.set(owner, at);
  }
  for (const m of story.moments)
    if (m.what === 'capital' && m.at !== undefined && world.cities.get(m.at)?.owner === m.seat)
      homes.set(m.seat, m.at);
  return homes;
}
/** The tile a moment is about, or the home of its country at the time. */
export const placeOf = (m: Moment, story: Pick<ViewStory, 'frames' | 'moments'>): number | null =>
  m.at ?? homesOn(m.turn, story).get(m.seat) ?? null;

const CLOSE = 2.1;
const APPROACH = 650;
/** With less time than this before the next stop, the camera goes straight there. */
const DETOUR = 1_500;

interface Key {
  at: number;
  look: Look;
}
/** What the camera does, as places to be at certain times. */
export function flight(g: Grid, story: ViewStory, board: Board): Key[] {
  const rest = wholeWorld(g, story);
  const keys: Key[] = [{ at: 0, look: rest }];
  const lookAt = (b: Beat): Look => {
    const [m] = b.moments;
    const at = placeOf(m!, story);
    // Several countries at once, or two at war, need the whole picture.
    const wide = !m || at === null || m.what === 'war' || m.what === 'peace';
    const crowd = b.moments.filter((o) => o.what === m?.what).length > 1;
    return wide || crowd ? rest : { ...spotOf(g, at), zoom: CLOSE };
  };
  board.beats.forEach((b, i) => {
    const look = lookAt(b);
    const next = board.beats[i + 1]?.from ?? board.end;
    const before = keys.at(-1)!;
    keys.push({ at: Math.max(before.at, b.from - APPROACH), look: before.look });
    keys.push({ at: Math.max(before.at, b.from) + 150, look });
    keys.push({ at: b.to, look });
    if (next - b.to > DETOUR || !board.beats[i + 1]) keys.push({ at: b.to + APPROACH, look: rest });
  });
  // Always the short way round the globe.
  for (let i = 1; i < keys.length; i++) {
    const { look } = keys[i]!;
    keys[i]!.look = { ...look, x: nearer(g, look.x, keys[i - 1]!.look.x) };
  }
  return keys;
}

const ease = (t: number): number => t * t * (3 - 2 * t);
export function lookAt(keys: readonly Key[], ms: number): Look {
  const i = keys.findLastIndex((k) => k.at <= ms);
  const [a, b] = [keys[Math.max(0, i)]!, keys[i + 1]];
  if (!b || b.at <= a.at) return a.look;
  const t = ease((ms - a.at) / (b.at - a.at));
  const between = (p: number, q: number) => p + (q - p) * t;
  return {
    x: between(a.look.x, b.look.x),
    y: between(a.look.y, b.look.y),
    // Zooming by ratio feels even.
    zoom: a.look.zoom * (b.look.zoom / a.look.zoom) ** t,
  };
}
