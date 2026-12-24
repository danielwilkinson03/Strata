/** What natural disasters look like: the marks they leave on the land, and the moment they strike. */
import type { DisasterKind, View } from '@strata/engine';
import type { Effects } from './effects.ts';
import { type Point, tilePoint } from './geometry.ts';

/** Turns until ash has blown away. Water is gone after one. */
const ASH_TURNS = 5;
/** How long a disaster takes in a playback. */
export const WOE_MS = 2800;
/** Height of a crater above the land around it. */
const CRATER = 7.2;

/** Tiles still under water or ash, as far as the player's own news tells. */
export function aftermath(view: Pick<View, 'turn' | 'you'>): { water: Set<number>; ash: Set<number> } {
  const water = new Set<number>();
  const ash = new Set<number>();
  for (const e of view.you.events) {
    if (e.type !== 'disaster') continue;
    const ago = view.turn - e.turn;
    if (e.kind === 'flood' && ago <= 1) for (const i of e.tiles) water.add(i);
    if (e.kind === 'eruption' && ago <= ASH_TURNS) for (const i of e.tiles) ash.add(i);
  }
  return { water, ash };
}

export interface Crater extends Point {
  height: number;
  /** It is about to erupt, as far as this player can see. */
  angry: boolean;
}
export function cratersOf(view: View): Crater[] {
  const near = new Set((view.disasters ?? []).flatMap((d) => (d.kind === 'eruption' ? d.tiles : [])));
  return view.tiles.flatMap((t, i) => {
    // Natural wonders bring their own smoke, or lie under ice and snow.
    if (!t?.vo || !t.v) return [];
    const p = tilePoint(view.grid, i);
    const angry = [...near].some((n) => {
      const o = tilePoint(view.grid, n);
      return Math.hypot(o.x - p.x, o.y - p.y) < 13;
    });
    return [{ ...p, height: CRATER, angry }];
  });
}

const some = (from: number, to: number): number => from + Math.random() * (to - from);
const oneOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** Shows a disaster of this kind striking. `fiery` says that `at` is the volcano itself. */
export function stir(
  effects: Effects,
  kind: DisasterKind,
  at: Point,
  tiles: readonly Point[],
  fiery: boolean,
): void {
  const last = WOE_MS / 1000;
  /** Drops a puff somewhere on the tiles that were hit. */
  const about = (n: number, make: (p: Point) => Parameters<Effects['puff']>[0]) => {
    for (let i = 0; i < n; i++) {
      const t = tiles[i % tiles.length]!;
      effects.puff(make({ x: t.x + some(-7, 7), y: t.y + some(-7, 7) }));
    }
  };
  switch (kind) {
    case 'eruption': {
      if (fiery) {
        effects.puff({
          ...at,
          height: CRATER,
          size: 9,
          grow: 0.5,
          life: 0.9,
          colour: '255,190,90',
          glow: true,
        });
        for (let i = 0; i < 40; i++)
          effects.puff({
            ...at,
            height: CRATER + some(0, 2),
            across: some(-2.5, 3.5),
            along: some(-2, 2),
            up: some(6, 13),
            size: some(2.4, 4.4),
            grow: 0.8,
            age: -some(0.1, 1.3),
            life: some(1.4, 2),
            colour: oneOf(['58,54,54', '84,78,76', '112,104,100']),
          });
        // The lava comes last, so that it glows through the smoke.
        for (let i = 0; i < 60; i++) {
          const way = some(0, 6.28);
          const speed = some(3, 13);
          effects.puff({
            ...at,
            height: CRATER,
            across: Math.cos(way) * speed,
            along: Math.sin(way) * speed,
            up: some(9, 17),
            size: some(0.8, 1.6),
            grow: 0.2,
            age: -some(0, 1.9),
            life: some(0.6, 1.1),
            colour: oneOf(['255,150,50', '255,90,30', '255,214,120']),
            glow: true,
          });
        }
      }
      about(34, (p) => ({
        ...p,
        height: some(5, 11),
        across: some(-1, 1),
        up: -some(2, 5),
        size: some(2.8, 5),
        age: -some(0.6, 1.4),
        life: 1.4,
        colour: oneOf(['96,90,88', '130,122,118']),
      }));
      return;
    }
    case 'hurricane':
      for (let i = 0; i < 130; i++) {
        const way = (i % 2) * Math.PI + (i / 130) * 5.6;
        // Two arms round an open eye.
        const far = 5 + (i / 130) * 21;
        effects.puff({
          x: at.x + Math.cos(way) * far,
          y: at.y + Math.sin(way) * far * 0.9,
          height: some(4, 8),
          size: some(1.6, 2.6) + far * 0.08,
          grow: 0.1,
          age: -some(0, 0.4),
          life: last - some(0.4, 0.8),
          colour: oneOf(['236,240,244', '204,212,220', '168,180,192']),
          round: { x: at.x, y: at.y, rate: -some(1.5, 1.9) },
        });
      }
      about(20, (p) => ({
        ...p,
        height: 0.6,
        up: 2,
        size: 1,
        age: -some(0.3, 1.6),
        life: 0.7,
        colour: '220,236,244',
      }));
      return;
    case 'blizzard':
      about(110, (p) => ({
        x: p.x - some(4, 12),
        y: p.y,
        height: some(6, 14),
        across: some(14, 22),
        along: some(-2, 4),
        up: -some(4, 9),
        size: some(0.6, 1.2),
        grow: 0.1,
        age: -some(0, 1.7),
        life: some(0.7, 1.1),
      }));
      about(16, (p) => ({
        ...p,
        height: 2,
        across: some(3, 7),
        size: some(6, 10),
        age: -some(0, 1),
        life: 1.6,
        colour: '228,238,248',
      }));
      return;
    case 'sandstorm':
      about(70, (p) => ({
        x: p.x - some(8, 16),
        y: p.y,
        height: some(1, 6),
        across: some(14, 26),
        along: some(-2, 2),
        up: some(0, 2),
        size: some(4, 7.5),
        grow: 0.4,
        age: -some(0, 1.3),
        life: some(1, 1.5),
        colour: oneOf(['206,168,104', '184,146,88', '224,190,130']),
      }));
      return;
    case 'flood':
      about(80, (p) => ({
        ...p,
        height: some(0.2, 1),
        across: some(3, 8),
        along: some(-2, 2),
        up: some(0, 2),
        size: some(1.8, 3.4),
        grow: 0.6,
        age: -some(0, 1.5),
        life: some(0.7, 1.2),
        colour: oneOf(['120,150,160', '150,140,112', '226,238,240']),
      }));
      return;
    case 'drought':
      about(36, (p) => ({
        ...p,
        height: some(0.5, 2),
        across: some(1, 4),
        up: some(0.6, 1.6),
        size: some(3, 5.5),
        age: -some(0, 1.2),
        life: some(1, 1.5),
        colour: oneOf(['214,176,112', '232,200,140']),
      }));
  }
}
