/** Flags, signs and icons drawn over the 3D map. All of it is drawn by this code. */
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
        p.dot(0, 0, 12, 0xf1ddb0).bar([-5, -5, 5, 5], 3.4, 0x8a3b2a).bar([5, -5, -5, 5], 3.4, 0x8a3b2a);
      else p.dot(0, 0, 11, 0xc9a26a).bar([-5, 6, 4, -3], 2.6, 0x7a5434).box(-1, -7.5, 9, 5, 0x9aa4ad, 1);
    });
  resource = (id: string): Picture => this.get(`resource:${id}`, 26, (p) => resource(p.at(0, 0, 0.8), id));
}
