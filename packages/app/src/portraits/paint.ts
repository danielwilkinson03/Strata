/** Small tools for drawing pictures as SVG text: colours, smooth lines and bundles of hair. */

/** A point. A third value of 1 makes a sharp corner there. */
export type Pt = readonly [x: number, y: number, corner?: 0 | 1];

const channels = (hex: string): number[] => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number): string => {
  const to = channels(b);
  return `#${channels(a)
    .map((v, i) =>
      Math.round(v + (to[i]! - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};
/** How light a colour is, from 0 to 1. */
export const shine = (c: string): number => Number.parseInt(c.slice(3, 5), 16) / 255;
/** Shadows lean towards a warm dark brown and lights towards a warm white, as under one lamp. */
export const dark = (c: string, t: number): string => mix(c, '#1d0f16', t);
export const light = (c: string, t: number): string => mix(c, '#fff3da', t);

const n = (v: number): string => String(Math.round(v * 10) / 10);

/** A smooth line through every point, except where a point is a corner. */
export function line(pts: readonly Pt[], closed = false): string {
  const count = pts.length;
  const at = (i: number): Pt =>
    closed ? pts[(i + count) % count]! : pts[Math.max(0, Math.min(count - 1, i))]!;
  let d = `M${n(pts[0]![0])} ${n(pts[0]![1])}`;
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = p1[2] ? [0, 0] : [(p2[0] - p0[0]) / 6, (p2[1] - p0[1]) / 6];
    const c2 = p2[2] ? [0, 0] : [(p3[0] - p1[0]) / 6, (p3[1] - p1[1]) / 6];
    d += `C${n(p1[0] + c1[0]!)} ${n(p1[1] + c1[1]!)} ${n(p2[0] - c2[0]!)} ${n(p2[1] - c2[1]!)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}
export const shape = (...pts: Pt[]): string => line(pts, true);

type Attrs = Record<string, string | number | undefined>;
const attrs = (a: Attrs): string =>
  Object.entries(a)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => ` ${k}="${typeof v === 'number' ? n(v) : v}"`)
    .join('');
export const el = (name: string, a: Attrs, inside = ''): string => `<${name}${attrs(a)}>${inside}</${name}>`;
export const fill = (d: string, colour: string, a: Attrs = {}): string =>
  el('path', { d, fill: colour, ...a });
export const stroke = (d: string, colour: string, width: number, a: Attrs = {}): string =>
  el('path', {
    d,
    fill: 'none',
    stroke: colour,
    'stroke-width': String(Math.round(width * 100) / 100),
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    ...a,
  });
export const oval = (cx: number, cy: number, rx: number, ry: number, colour: string, a: Attrs = {}): string =>
  el('ellipse', { cx, cy, rx, ry, fill: colour, ...a });
export const group = (inside: string, a: Attrs = {}): string => (inside ? el('g', a, inside) : '');
/** Blurred by about this many units. */
export const soft = (inside: string, by: 2 | 4 | 9, a: Attrs = {}): string =>
  group(inside, { filter: `url(#b${by})`, ...a });

/** Everything one picture defines for itself, such as gradients. */
export class Defs {
  private parts: string[] = [];
  private add(kind: string, a: Attrs, inside: string): string {
    const id = `d${this.parts.length}`;
    this.parts.push(el(kind, { id, ...a }, inside));
    return `url(#${id})`;
  }
  private stops = (colours: readonly string[]): string =>
    colours
      .map((c, i) =>
        el('stop', { offset: String(Math.round((i / (colours.length - 1)) * 100) / 100), 'stop-color': c }),
      )
      .join('');
  /** Colours along a line from one point to another. */
  along(from: Pt, to: Pt, ...colours: string[]): string {
    const a = { x1: from[0], y1: from[1], x2: to[0], y2: to[1], gradientUnits: 'userSpaceOnUse' };
    return this.add('linearGradient', a, this.stops(colours));
  }
  /** Colours from a point outwards. */
  around(cx: number, cy: number, r: number, ...colours: string[]): string {
    return this.add('radialGradient', { cx, cy, r, gradientUnits: 'userSpaceOnUse' }, this.stops(colours));
  }
  clip(d: string): string {
    return this.add('clipPath', {}, el('path', { d }));
  }
  /** Draws something only inside a shape. */
  inside(d: string, inside: string): string {
    return group(inside, { 'clip-path': this.clip(d) });
  }
  toString(): string {
    const blurs = [2, 4, 9]
      .map((b) =>
        el(
          'filter',
          { id: `b${b}`, x: '-50%', y: '-50%', width: '200%', height: '200%' },
          el('feGaussianBlur', { stdDeviation: b }),
        ),
      )
      .join('');
    return el('defs', {}, blurs + this.parts.join(''));
  }
}

/** The same numbers every time, so that a picture always looks the same. */
export function dice(seed: number): () => number {
  let s = seed + 1;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9;
    s ^= s >>> 12;
    return (s >>> 0) / 2 ** 32;
  };
}

/** The points that lie part of the way from one line to another with as many points. */
export const between = (a: readonly Pt[], b: readonly Pt[], t: number): Pt[] =>
  a.map((p, i) => [p[0] + (b[i]![0] - p[0]) * t, p[1] + (b[i]![1] - p[1]) * t] as const);

/**
 * Many thin lines between two or more guide lines, for hair, beards, feathers and folds. Lines nearest the
 * light, on the left, are lighter.
 */
export function strands(
  guides: readonly (readonly Pt[])[],
  count: number,
  colours: readonly string[],
  { width = 1.2, loose = 1.5, seed = 1, opacity = 0.75 } = {},
): string {
  const roll = dice(seed);
  const paths = colours.map(() => '');
  for (let i = 0; i < count; i++) {
    const t = ((i + roll() * 0.8) / count) * (guides.length - 1);
    const k = Math.min(guides.length - 2, Math.floor(t));
    const shift = (roll() - 0.5) * 2 * loose;
    const drift = (roll() - 0.5) * 2 * loose;
    const pts = between(guides[k]!, guides[k + 1]!, t - k).map(
      ([x, y], j, all): Pt => [x + shift + (drift * j) / all.length, y + drift],
    );
    paths[Math.floor(roll() * colours.length)] += line(pts);
  }
  return paths.map((d, i) => (d ? stroke(d, colours[i]!, width, { opacity: String(opacity) }) : '')).join('');
}

/** Points at even steps along a smooth line. */
export function trace(pts: readonly Pt[], count: number): Pt[] {
  const last = pts.length - 1;
  const at = (i: number): Pt => pts[Math.max(0, Math.min(last, i))]!;
  const fine: Pt[] = [];
  for (let i = 0; i < last; i++)
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      const of = (a: 0 | 1): number => {
        const [p0, p1, p2, p3] = [at(i - 1)[a], at(i)[a], at(i + 1)[a], at(i + 2)[a]];
        const [m1, m2] = [(p2 - p0) / 2, (p3 - p1) / 2];
        return (2 * p1 - 2 * p2 + m1 + m2) * t ** 3 + (-3 * p1 + 3 * p2 - 2 * m1 - m2) * t ** 2 + m1 * t + p1;
      };
      fine.push([of(0), of(1)]);
    }
  fine.push(at(last));
  const far = [0];
  for (let i = 1; i < fine.length; i++)
    far.push(far[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]));
  const step = far.at(-1)! / Math.max(1, count - 1);
  return Array.from(
    { length: count },
    (_, i): Pt =>
      fine[
        Math.max(
          0,
          far.findIndex((f) => f >= i * step - 0.01),
        )
      ]!,
  );
}

/** The area between two lines that run the same way. */
export const ribbon = (a: readonly Pt[], b: readonly Pt[]): string => {
  const hard = (l: readonly Pt[]): Pt[] =>
    l.map(([x, y, c], i): Pt => [x, y, i === 0 || i === l.length - 1 ? 1 : c]);
  return line([...hard(a), ...hard(b).reverse()], true);
};

type Matter = 'cloth' | 'metal' | 'dull';
/** A thing with volume: lit on the left, dark on the right and below. `from` and `to` are its left and right. */
export function solid(
  d: Defs,
  path: string,
  colour: string,
  from: number,
  to: number,
  matter: Matter = 'cloth',
  inside = '',
): string {
  const l = (t: number) => light(colour, t);
  const k = (t: number) => dark(colour, t);
  const paint =
    matter === 'metal'
      ? d.along([from, 0], [to, 12], k(0.22), l(0.62), colour, k(0.42), l(0.2), k(0.3), k(0.6))
      : matter === 'dull'
        ? d.along([from, 0], [to, 20], l(0.12), colour, k(0.3))
        : d.along([from, 0], [to, 20], k(0.05), l(0.17), colour, k(0.3), k(0.55));
  return (
    fill(path, paint) +
    d.inside(
      path,
      inside + soft(stroke(path, k(0.75), 7, { opacity: shine(colour) > 0.8 ? '0.2' : '0.35' }), 4),
    ) +
    stroke(path, k(0.72), 1.1, { opacity: '0.65' })
  );
}

export const GOLD = '#d9a336';
export const jewel = (x: number, y: number, r: number, colour: string, tall = 1): string =>
  oval(x, y, r + 1.3, r * tall + 1.3, dark(GOLD, 0.45)) +
  oval(x, y, r, r * tall, dark(colour, 0.25)) +
  oval(x + r * 0.15, y + r * 0.25, r * 0.7, r * tall * 0.65, light(colour, 0.22)) +
  oval(x - r * 0.35, y - r * tall * 0.4, r * 0.28, r * 0.24, '#ffffff', { opacity: '0.85' });
export const pearl = (x: number, y: number, r: number, colour = '#f0e6d6'): string =>
  oval(x + r * 0.15, y + r * 0.2, r * 1.08, r * 1.08, dark(colour, 0.62)) +
  oval(x, y, r, r, dark(colour, 0.08)) +
  oval(x - r * 0.3, y - r * 0.32, r * 0.42, r * 0.38, light(colour, 0.85));
/** Beads or gems strung along a line. */
export const beads = (pts: readonly Pt[], count: number, r: number, ...colours: string[]): string =>
  trace(pts, count)
    .map(([x, y], i) => pearl(x, y, r, colours[i % colours.length]))
    .join('');

const within = (x: number, y: number, pts: readonly Pt[]): boolean => {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
/** Curly hair that fills an outline. */
export function curls(pts: readonly Pt[], size: number, colour: string, seed = 1): string {
  const roll = dice(seed);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let shadow = '';
  let body = '';
  let shine = '';
  let deep = '';
  const ring = (x: number, y: number, r: number): string =>
    `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-r * 2)} 0`;
  let row = 0;
  for (let y = y0; y <= y1 + size; y += size * 1.15) {
    row++;
    for (let x = x0 - (row % 2) * size * 0.7; x <= x1 + size; x += size * 1.4) {
      const [px, py] = [x + (roll() - 0.5) * size * 0.7, y + (roll() - 0.5) * size * 0.7];
      if (!within(px, py, pts)) continue;
      const r = size * (0.78 + roll() * 0.3);
      shadow += ring(px + r * 0.15, py + r * 0.25, r * 1.08);
      body += ring(px, py, r);
      // Each lock turns in on itself.
      const a = roll() * 6.3;
      const spiral = [0, 1, 2, 3, 4].map((k): Pt => {
        const q = r * (0.78 - k * 0.15);
        return [px + Math.cos(a + k * 1.25) * q, py + Math.sin(a + k * 1.25) * q];
      });
      deep += line(spiral);
      shine += line([
        [px - r * 0.72, py + r * 0.1],
        [px - r * 0.5, py - r * 0.52],
        [px + r * 0.1, py - r * 0.76],
      ]);
    }
  }
  return (
    fill(shadow, dark(colour, 0.6)) +
    fill(body, colour) +
    stroke(deep, dark(colour, 0.55), Math.max(0.7, size * 0.17), { opacity: '0.8' }) +
    stroke(shine, light(colour, 0.34), Math.max(0.7, size * 0.17), { opacity: '0.6' })
  );
}
