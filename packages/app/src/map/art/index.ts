/** Flags, signs and icons drawn over the 3D map. All of it is drawn by this code. */
import type { DisasterKind } from '@strata/engine';
import { figure, isCivilian } from './figures.ts';
import { bright, light, mix, Pen } from './pen.ts';
import { resource } from './resources.ts';

export type Sign = 'camp' | 'wonder' | 'works' | 'dig';
export type Picture = HTMLCanvasElement;

/** Draws each picture once, at the sharpness of the screen, and reuses it. */
export class Icons {
  private readonly cache = new Map<string, Picture>();
  constructor(private readonly sharp: number) {}

  clear(): void {
    this.cache.clear();
  }
  private get(key: string, size: number, draw: (p: Pen) => void): Picture {
    let c = this.cache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = Math.ceil(size * this.sharp);
      const pen = c.getContext('2d')!;
      pen.scale(this.sharp, this.sharp);
      pen.translate(size / 2, size / 2);
      draw(new Pen(pen));
      this.cache.set(key, c);
    }
    return c;
  }
  /** Size in screen points of a picture made here. */
  sizeOf = (c: Picture): number => c.width / this.sharp;

  /** Shields for soldiers and circles for civilians, so the two differ by shape and not only by colour. */
  flag = (type: string, main: string, trim: string): Picture =>
    this.get(`flag:${type}:${main}:${trim}`, 32, (p) => {
      const back = bright(main) > 0.42 ? mix(main, 0x16202b, 0.72) : light(main, 0.72);
      const shield = (s: number) =>
        [-17, -18, 17, -18, 17, 4, 11, 14, 0, 20, -11, 14, -17, 4].map((v) => v * s);
      const q = p.at(0, 0, 0.72);
      if (isCivilian(type)) q.dot(0, 0, 19, trim).dot(0, 0, 16.8, main, false).dot(0, 0, 13.4, back, false);
      else q.poly(shield(1.08), trim).poly(shield(0.96), main, false).poly(shield(0.78), back, false);
      figure(type)(q.at(0, 0.6, 0.66), main, trim);
    });
  /** Marks a place to dig, or stands in for something that has no model. */
  sign = (kind: Sign): Picture =>
    this.get(`sign:${kind}`, 34, (p) => {
      if (kind === 'camp') p.poly([-12, 10, 0, -11, 12, 10], 0x8a3b2a).poly([-4, 10, 0, 0, 4, 10], 0x1d1712);
      else if (kind === 'wonder')
        p.poly(
          Array.from({ length: 20 }, (_, i) => {
            const angle = (Math.floor(i / 2) * Math.PI) / 5;
            const r = Math.floor(i / 2) % 2 ? 6 : 13;
            return i % 2 ? -Math.cos(angle) * r : Math.sin(angle) * r;
          }),
          0xd9b8ff,
        );
      else if (kind === 'dig')
        p.dot(0, 0, 12, 0xf1ddb0).bar([-5, -5, 5, 5], 3.4, 0x6b4a1f).bar([5, -5, -5, 5], 3.4, 0x6b4a1f);
      else p.dot(0, 0, 11, 0xc9a26a).bar([-5, 6, 4, -3], 2.6, 0x7a5434).box(-1, -7.5, 9, 5, 0x9aa4ad, 1);
    });
  /** Warns of a disaster, shown over the land in danger. */
  disaster = (kind: DisasterKind): Picture =>
    this.get(`disaster:${kind}`, 38, (p) => {
      p.poly([0, -16, 17, 13, -17, 13], 0xff8a1f).poly([0, -11, 12.5, 10.5, -12.5, 10.5], 0x2a1a10, false);
      const q = p.at(0, 4.2, 0.62);
      const pale = 0xffe9c8;
      if (kind === 'flood')
        for (const y of [-3, 2, 7]) q.bar([-9, y, -4.5, y - 3, 0, y, 4.5, y - 3, 9, y], 2.2, 0x7cc8f2, false);
      else if (kind === 'eruption')
        q.poly([-10, 9, -3, -3, 3, -3, 10, 9], 0xb9a497, false)
          .dot(0, -6, 2.6, 0xff5a26, false)
          .dot(-4, -9, 1.8, 0xff5a26, false)
          .dot(4, -9.5, 1.8, 0xff5a26, false);
      else if (kind === 'drought') {
        q.dot(0, 1, 4.6, 0xffc23a, false);
        for (let i = 0; i < 8; i++) {
          const [s, c] = [Math.sin((i * Math.PI) / 4), Math.cos((i * Math.PI) / 4)];
          q.bar([s * 6.6, 1 + c * 6.6, s * 9.6, 1 + c * 9.6], 2, 0xffc23a, false);
        }
      } else if (kind === 'hurricane') {
        const arm = (turn: number) =>
          Array.from({ length: 9 }, (_, i) => {
            const angle = turn + i * 0.42;
            const r = 2.5 + i * 0.95;
            return [Math.cos(angle) * r, 1 + Math.sin(angle) * r * 0.85];
          }).flat();
        q.bar(arm(0), 2.4, pale, false).bar(arm(Math.PI), 2.4, pale, false).dot(0, 1, 2, pale, false);
      } else if (kind === 'blizzard')
        for (let i = 0; i < 3; i++) {
          const [s, c] = [Math.sin((i * Math.PI) / 3) * 9, Math.cos((i * Math.PI) / 3) * 9];
          q.bar([-s, 1 - c, s, 1 + c], 2.2, 0xe4f3ff, false);
        }
      else
        q.bar([-9, -3, 5, -3], 2.2, 0xe8c27a, false)
          .bar([-6, 2, 9, 2], 2.2, 0xe8c27a, false)
          .bar([-9, 7, 4, 7], 2.2, 0xe8c27a, false)
          .dot(9, -3, 1.4, 0xe8c27a, false)
          .dot(8, 7, 1.4, 0xe8c27a, false);
    });
  resource = (id: string): Picture => this.get(`resource:${id}`, 26, (p) => resource(p.at(0, 0, 0.8), id));
}
