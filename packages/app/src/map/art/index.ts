/** All map art is drawn by this code, so there are no outside assets to license. */
import { terrainDef, type ViewTile } from '@strata/engine';
import { Graphics, Rectangle, type Renderer, type Texture } from 'pixi.js';
import { corners, HEX } from '../geometry.ts';
import { city } from './cities.ts';
import { figure, isCivilian } from './figures.ts';
import * as land from './land.ts';
import { bright, INK, light, mix, Pen } from './pen.ts';
import { naturalWonder, wonder } from './wonders.ts';

/** Pixels drawn for each unit of the world. Enough to stay sharp when zoomed right in. */
const SHARP = 4;
const GOLD = 0xffe28a;

export interface Piece {
  name: string;
  texture: () => Texture;
  x?: number;
  y?: number;
}

/** Fields other pieces of the plan add to tiles. Reading them this way means neither has to wait. */
type AnyTile = ViewTile & { n?: string; camp?: 1; x?: number };

/** Draws each picture once and reuses it, which keeps the map smooth on a phone. */
export class Art {
  private readonly cache = new Map<string, Texture>();
  constructor(private readonly renderer: Renderer) {}

  /** Frees every picture. They are drawn again when next needed. */
  forget(): void {
    for (const t of this.cache.values()) t.destroy(true);
    this.cache.clear();
  }

  private get(key: string, draw: (p: Pen) => void, width = 72, height = 76): Texture {
    let texture = this.cache.get(key);
    if (!texture) {
      const g = new Graphics();
      draw(new Pen(g));
      texture = this.renderer.generateTexture({
        target: g,
        // The middle of every picture is the middle of the tile it stands on.
        frame: new Rectangle(-width / 2, -height / 2, width, height),
        resolution: SHARP,
        antialias: true,
        textureSourceOptions: { autoGenerateMipmaps: true },
      });
      texture.source.updateMipmaps();
      g.destroy();
      this.cache.set(key, texture);
    }
    return texture;
  }

  /** The pictures that stand on a tile, back to front. */
  decorOf(tile: ViewTile, variant: number, city: boolean): Piece[] {
    const t = tile as AnyTile;
    const out: Piece[] = [];
    const add = (name: string, draw: (p: Pen) => void, x = 0, y = 0) =>
      out.push({ name, texture: () => this.get(name, draw), x, y });
    if (t.n) add(`nature:${t.n}`, (p) => naturalWonder(p, t.n!));
    if (!city) {
      if (t.i)
        add(`work:${t.i}:${variant}`, (p) => land.improvement(p, t.i!, variant, !!terrainDef(t.t).water));
      const cold = t.t === 'tundra' || t.t === 'snow';
      if (t.f === 'marsh') add(`marsh:${variant}`, (p) => land.marsh(p, variant));
      else if (t.f === 'oasis') add('oasis', land.oasis);
      else if (t.f) {
        const kind: land.Pictured =
          t.f === 'rainforest'
            ? 'jungle'
            : cold
              ? t.t === 'snow' || variant % 2
                ? 'snowpine'
                : 'pine'
              : t.t === 'plains'
                ? 'golden'
                : 'broadleaf';
        const thin = !!t.i;
        add(`woods:${kind}:${variant}:${thin}`, (p) => land.woods(p, kind, variant + 1, thin));
      }
      if (t.w) add('building', land.building, 13, 6);
      if (t.camp) add('camp', land.camp);
      if (t.r) add(`resource:${t.r}`, (p) => land.resource(p.at(0, 0, 0.86), t.r!), -18, 15);
    }
    if (t.x) add(`fallout:${variant}`, (p) => land.fallout(p, variant));
    return out;
  }

  unit = (type: string, main: string, trim: string): Texture =>
    this.get(`unit:${type}:${main}`, (p) => {
      // A base in the country's colours says whose it is. Civilians get a plain ring, soldiers a double one.
      p.shade(1.5, 14.5, 20, 7.6, 0.35);
      p.oval(0, 13, 18.6, 7, trim).oval(0, 12.6, 16.8, 5.9, main, false);
      if (!isCivilian(type)) p.g.ellipse(0, 12.6, 13, 4.2).stroke({ width: 1.2, color: trim });
      figure(type)(p.at(0, -1, 1.04), main, trim);
    });

  /** The same unit as a token, for when figures would be too small: shields for soldiers, circles for civilians. */
  badge = (type: string, main: string, trim: string): Texture =>
    this.get(`badge:${type}:${main}`, (p) => {
      const back = bright(main) > 0.42 ? mix(main, 0x16202b, 0.72) : light(main, 0.72);
      const shield = (s: number) =>
        [-17, -18, 17, -18, 17, 4, 11, 14, 0, 20, -11, 14, -17, 4].map((v) => v * s);
      if (isCivilian(type)) p.dot(0, 0, 19, trim).dot(0, 0, 16.8, main, false).dot(0, 0, 13.4, back, false);
      else p.poly(shield(1.08), trim).poly(shield(0.96), main, false).poly(shield(0.78), back, false);
      figure(type)(p.at(0, 0.6, 0.66), main, trim);
    });

  city = (civ: string | undefined, era: number, size: number, walls: boolean, main: string): Texture => {
    const look = Math.min(14, size);
    return this.get(`city:${civ}:${era}:${look}:${walls}:${main}`, (p) =>
      city(p, civ, era, look, walls, main),
    );
  };
  wonder = (id: string): Texture => this.get(`wonder:${id}`, (p) => wonder(p, id), 76, 84);

  target = (): Texture =>
    this.get('target', (p) => {
      p.g
        .poly(corners(HEX - 3))
        .fill({ color: 0xe0402a, alpha: 0.34 })
        .stroke({ width: 2.4, color: 0xff8a70 });
      for (const [x, y] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ] as const)
        p.bar([x * 27, y * 27, x * 20, y * 20], 2.4, 0xffe0d8);
    });
  chosen = (): Texture =>
    this.get('chosen', (p) => {
      p.g
        .poly(corners(HEX - 2.5))
        .stroke({ width: 5, color: INK, alpha: 0.5 })
        .poly(corners(HEX - 2.5))
        .stroke({ width: 3, color: GOLD });
    });
  /** Marks a unit that still needs orders. */
  dot = (): Texture => this.get('dot', (p) => p.dot(0, 0, 5.6, INK).dot(0, 0, 4.2, GOLD, false), 14, 14);
  dugIn = (): Texture =>
    this.get(
      'dug-in',
      (p) =>
        p
          .poly([-6, -6.4, 0, -8, 6, -6.4, 5.4, 2, 0, 7, -5.4, 2], 0xdfe5ea)
          .poly([0, -6.4, 4.6, -5.2, 4, 1.4, 0, 5.2], 0x8fa0af, false),
      18,
      20,
    );
  burst = (): Texture =>
    this.get('burst', (p) => {
      const star = (r: number, inner: number, turn: number) =>
        Array.from({ length: 22 }, (_, i) => {
          const a = (i / 22) * Math.PI * 2 + turn;
          const d = i % 2 ? inner : r * (0.8 + 0.2 * Math.sin(i * 2.3));
          return [Math.cos(a) * d, Math.sin(a) * d];
        }).flat();
      p.poly(star(25, 12, 0), 0xf0742a)
        .poly(star(18, 8, 0.2), 0xffc24a, false)
        .poly(star(10, 5, 0.4), 0xfff6dc, false);
    });
  /** What flies through the air when something shoots. A city or an unseen attacker throws a plain shot. */
  missile = (type: string | undefined): Texture => {
    const kind = /archer|crossbow/.test(type ?? '')
      ? 'arrow'
      : /rocket|missile/.test(type ?? '')
        ? 'rocket'
        : /rail|drone|robot/.test(type ?? '')
          ? 'beam'
          : 'ball';
    return this.get(`missile:${kind}`, (p) => {
      if (kind === 'arrow')
        for (const [x, y] of [
          [0, -5],
          [-6, 0],
          [1, 5],
        ] as const)
          p.bar([x - 8, y, x + 6, y], 1.1, 0xe5d2a8).poly([x + 5, y - 2, x + 10, y, x + 5, y + 2], 0xb9c4cf);
      else if (kind === 'rocket')
        p.poly([-10, 0, -20, -4, -16, 0, -20, 4], 0xffa53a, false).blob(
          [-10, -3, 6, -3, 12, 0, 6, 3, -10, 3],
          0xe4e6e4,
        );
      else if (kind === 'beam')
        p.bar([-14, 0, 12, 0], 2.6, 0x65e6f2, false).bar([-10, 0, 10, 0], 1.1, 0xffffff, false);
      else p.dot(0, 0, 4.2, 0x3a3840).dot(-1.2, -1.4, 1.3, 0x9a98a4, false);
    });
  };
}
