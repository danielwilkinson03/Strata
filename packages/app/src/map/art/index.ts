/** Flags, signs and icons drawn over the 3D map. All of it is drawn by this code. */
import { figure, isCivilian } from './figures.ts';
import { bright, light, mix, Pen } from './pen.ts';
import { resource } from './resources.ts';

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
  resource = (id: string): Picture => this.get(`resource:${id}`, 26, (p) => resource(p.at(0, 0, 0.8), id));
}
