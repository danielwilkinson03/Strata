export const INK = 0x1b1622;
export type Colour = number | string;

const parts = (c: Colour): [number, number, number] => {
  const n = typeof c === 'number' ? c : Number.parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const css = (c: Colour): string => (typeof c === 'string' ? c : `#${c.toString(16).padStart(6, '0')}`);
/** Mixes two colours. 0 is all of the first, 1 is all of the second. */
export const mix = (a: Colour, b: Colour, t: number): number => {
  const [x, y] = [parts(a), parts(b)];
  const [r, g, bl] = x.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (y[i]! - v) * t))));
  return (r! << 16) | (g! << 8) | bl!;
};
export const dark = (c: Colour, t = 0.3): number => mix(c, 0x120c1e, t);
export const light = (c: Colour, t = 0.3): number => mix(c, 0xfff6dc, t);
/** How bright a colour looks, from 0 to 1. */
export const bright = (c: Colour): number => {
  const [r, g, b] = parts(c);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
};

/**
 * Draws small flat pictures, such as flags and resource signs. Every shape gets a thin dark outline.
 * Points are given as x, y, x, y and so on.
 */
export class Pen {
  constructor(
    readonly c: CanvasRenderingContext2D,
    private readonly ox = 0,
    private readonly oy = 0,
    private readonly s = 1,
    private readonly line = 0.9,
  ) {
    c.lineCap = c.lineJoin = 'round';
  }
  /** The same pen, moved and resized. */
  at(x: number, y: number, s = 1): Pen {
    return new Pen(this.c, this.ox + x * this.s, this.oy + y * this.s, this.s * s, this.line);
  }
  private x = (v: number): number => this.ox + v * this.s;
  private y = (v: number): number => this.oy + v * this.s;
  private stroke(width: number, colour: Colour): void {
    this.c.lineWidth = width;
    this.c.strokeStyle = css(colour);
    this.c.stroke();
  }
  private finish(fill: Colour, line: boolean): this {
    this.c.fillStyle = css(fill);
    this.c.fill();
    if (line) this.stroke(this.line, INK);
    return this;
  }
  poly(p: number[], fill: Colour, line = true): this {
    this.c.beginPath();
    for (let i = 0; i < p.length; i += 2) this.c.lineTo(this.x(p[i]!), this.y(p[i + 1]!));
    this.c.closePath();
    return this.finish(fill, line);
  }
  /** A shape with soft corners: it curves through the middle of each side. */
  blob(p: number[], fill: Colour, line = true): this {
    const n = p.length / 2;
    const at = (i: number): [number, number] => [this.x(p[(i % n) * 2]!), this.y(p[(i % n) * 2 + 1]!)];
    const mid = (i: number): [number, number] => {
      const [a, b] = [at(i), at(i + 1)];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    this.c.beginPath();
    this.c.moveTo(...mid(n - 1));
    for (let i = 0; i < n; i++) this.c.quadraticCurveTo(...at(i), ...mid(i));
    this.c.closePath();
    return this.finish(fill, line);
  }
  box(x: number, y: number, w: number, h: number, fill: Colour, r = 0, line = true): this {
    this.c.beginPath();
    this.c.roundRect(this.x(x), this.y(y), w * this.s, h * this.s, r * this.s);
    return this.finish(fill, line);
  }
  dot(x: number, y: number, r: number, fill: Colour, line = true): this {
    return this.oval(x, y, r, r, fill, line);
  }
  oval(x: number, y: number, rx: number, ry: number, fill: Colour, line = true): this {
    this.c.beginPath();
    this.c.ellipse(this.x(x), this.y(y), rx * this.s, ry * this.s, 0, 0, Math.PI * 2);
    return this.finish(fill, line);
  }
  /** A coloured line with a dark edge, for limbs, shafts and ropes. */
  bar(p: number[], width: number, colour: Colour, line = true): this {
    this.c.beginPath();
    for (let i = 0; i < p.length; i += 2) this.c.lineTo(this.x(p[i]!), this.y(p[i + 1]!));
    if (line) this.stroke(width * this.s + this.line * 1.6, INK);
    this.stroke(width * this.s, colour);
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
    this.c.beginPath();
    this.c.moveTo(this.x(x1), this.y(y1));
    this.c.quadraticCurveTo(this.x(cx), this.y(cy), this.x(x2), this.y(y2));
    if (line) this.stroke(width * this.s + this.line * 1.6, INK);
    this.stroke(width * this.s, colour);
    return this;
  }
  /** Flags have no ground to cast a shadow on. Kept so that figures can be drawn either way. */
  shade(_x: number, _y: number, _rx: number, _ry: number, _alpha = 0.3): this {
    return this;
  }
}
