import type { Graphics } from 'pixi.js';

export const INK = 0x1b1622;
export type Colour = number | string;

const parts = (c: Colour): [number, number, number] => {
  const n = typeof c === 'number' ? c : Number.parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const join = (p: number[]): number => {
  const [r, g, b] = p.map((v) => Math.max(0, Math.min(255, Math.round(v))));
  return (r! << 16) | (g! << 8) | b!;
};
/** Mixes two colours. 0 is all of the first, 1 is all of the second. */
export const mix = (a: Colour, b: Colour, t: number): number => {
  const [x, y] = [parts(a), parts(b)];
  return join(x.map((v, i) => v + (y[i]! - v) * t));
};
export const dark = (c: Colour, t = 0.3): number => mix(c, 0x120c1e, t);
export const light = (c: Colour, t = 0.3): number => mix(c, 0xfff6dc, t);
/** How bright a colour looks, from 0 to 1. */
export const bright = (c: Colour): number => {
  const [r, g, b] = parts(c);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
};

/**
 * Draws small solid pictures. Every shape gets a thin dark outline, so pieces stay clear on any ground.
 * Points are given as x, y, x, y and so on.
 */
export class Pen {
  constructor(
    readonly g: Graphics,
    private readonly ox = 0,
    private readonly oy = 0,
    private readonly s = 1,
    private readonly line = 0.9,
  ) {}
  /** The same pen, moved and resized. A negative `s` is not supported. */
  at(x: number, y: number, s = 1): Pen {
    return new Pen(this.g, this.ox + x * this.s, this.oy + y * this.s, this.s * s, this.line);
  }
  private x = (v: number): number => this.ox + v * this.s;
  private y = (v: number): number => this.oy + v * this.s;
  private pts = (p: number[]): number[] => p.map((v, i) => (i % 2 ? this.y(v) : this.x(v)));
  private finish(fill: Colour, line: boolean): this {
    this.g.fill(fill);
    if (line) this.g.stroke({ width: this.line, color: INK, join: 'round' });
    return this;
  }
  poly(p: number[], fill: Colour, line = true): this {
    this.g.poly(this.pts(p));
    return this.finish(fill, line);
  }
  /** A shape with soft corners: it curves through the middle of each side. */
  blob(p: number[], fill: Colour, line = true): this {
    const q = this.pts(p);
    const n = q.length / 2;
    const mid = (i: number): [number, number] => {
      const j = (i + 1) % n;
      return [(q[i * 2]! + q[j * 2]!) / 2, (q[i * 2 + 1]! + q[j * 2 + 1]!) / 2];
    };
    this.g.moveTo(...mid(n - 1));
    for (let i = 0; i < n; i++) this.g.quadraticCurveTo(q[i * 2]!, q[i * 2 + 1]!, ...mid(i));
    this.g.closePath();
    return this.finish(fill, line);
  }
  box(x: number, y: number, w: number, h: number, fill: Colour, r = 0, line = true): this {
    this.g.roundRect(this.x(x), this.y(y), w * this.s, h * this.s, r * this.s);
    return this.finish(fill, line);
  }
  dot(x: number, y: number, r: number, fill: Colour, line = true): this {
    this.g.circle(this.x(x), this.y(y), r * this.s);
    return this.finish(fill, line);
  }
  oval(x: number, y: number, rx: number, ry: number, fill: Colour, line = true): this {
    this.g.ellipse(this.x(x), this.y(y), rx * this.s, ry * this.s);
    return this.finish(fill, line);
  }
  /** A coloured line with a dark edge, for limbs, shafts and ropes. */
  bar(p: number[], width: number, colour: Colour, line = true): this {
    const q = this.pts(p);
    const trace = () => {
      this.g.moveTo(q[0]!, q[1]!);
      for (let i = 2; i < q.length; i += 2) this.g.lineTo(q[i]!, q[i + 1]!);
    };
    if (line) {
      trace();
      this.g.stroke({ width: width * this.s + this.line * 1.6, color: INK, cap: 'round', join: 'round' });
    }
    trace();
    this.g.stroke({ width: width * this.s, color: colour, cap: 'round', join: 'round' });
    return this;
  }
  curve(
    x1: number,
    y1: number,
    cx: number,
    cy: number,
    x2: number,
    y2: number,
    width: number,
    colour: Colour,
    line = true,
  ): this {
    const trace = () =>
      this.g.moveTo(this.x(x1), this.y(y1)).quadraticCurveTo(this.x(cx), this.y(cy), this.x(x2), this.y(y2));
    if (line) {
      trace();
      this.g.stroke({ width: width * this.s + this.line * 1.6, color: INK, cap: 'round' });
    }
    trace();
    this.g.stroke({ width: width * this.s, color: colour, cap: 'round' });
    return this;
  }
  shade(x: number, y: number, rx: number, ry: number, alpha = 0.3): this {
    this.g.ellipse(this.x(x), this.y(y), rx * this.s, ry * this.s).fill({ color: 0x0a0f1c, alpha });
    return this;
  }
}

/** Repeatable scatter, so art looks natural but is the same on every phone. */
export function scatter(seed: number): () => number {
  let a = seed * 7919 + 17;
  return () => {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    return (a >> 8) / 0x7fffff;
  };
}
