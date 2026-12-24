/** What grows on the land and what people build there. */
import { type ResourceId, resourceDef } from '@strata/engine';
import { dark, INK, light, mix, type Pen, scatter } from './pen.ts';

function shadow(p: Pen, w: number): void {
  p.shade(w * 0.45, 0.6, w, w * 0.4, 0.26);
}
function roundTree(p: Pen, leaf: number): void {
  shadow(p, 5.4);
  p.bar([0, 0, 0, -4], 1.5, 0x5a4027, false);
  p.blob([-5.4, -3, -6.2, -8.4, -2.6, -12.6, 2.6, -12.8, 6, -8.6, 5.4, -3.2, 0, -1.4], dark(leaf, 0.24));
  p.blob([-4.8, -5, -5.2, -8.8, -2, -12, 2, -11.6, 3.2, -8, 0.6, -4.8], leaf, false);
  p.blob([-3.8, -8, -3.4, -10.6, -0.8, -11.2, 0, -9, -1.6, -7.4], light(leaf, 0.3), false);
}
function pine(p: Pen, leaf: number, snow: boolean): void {
  shadow(p, 4.4);
  p.bar([0, 0, 0, -3], 1.4, 0x4d3826, false);
  p.poly([-5, -2, 0, -10, 5, -2], dark(leaf, 0.2))
    .poly([-4.2, -6, 0, -14, 4.2, -6], dark(leaf, 0.1))
    .poly([-3, -10.4, 0, -17, 3, -10.4], leaf);
  p.poly([-4, -2.6, 0, -9, -0.6, -2.6], light(leaf, 0.14), false);
  if (snow)
    p.poly([-2.4, -11.6, 0, -17, 1.2, -13], 0xf2f7fa, false).poly(
      [-3.4, -7.4, -0.8, -12, -0.4, -8],
      0xe2ebf0,
      false,
    );
}
function palm(p: Pen, leaf: number): void {
  shadow(p, 5);
  p.curve(0, 0, 0.6, -6, 2, -11, 1.5, 0x86633c);
  for (const [x, y] of [
    [-6, -10],
    [-4, -14.4],
    [2, -16.6],
    [7.6, -14],
    [9, -9.6],
  ] as const)
    p.curve(2, -11.4, (x + 2) / 2, y - 2.4, x, y, 2, leaf);
  p.dot(1.6, -10.4, 1, 0x6b4526, false);
}
/** Places trees back to front, so nearer ones overlap farther ones. */
function grove(p: Pen, seed: number, count: number, plant: (q: Pen, roll: number) => void): void {
  const random = scatter(seed);
  const spots: [number, number][] = [];
  for (let tries = 0; spots.length < count && tries < 400; tries++) {
    const x = (random() - 0.5) * 52;
    const y = (random() - 0.5) * 50;
    if (Math.abs(x) * 0.577 + Math.abs(y) > 31) continue;
    if (spots.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.4) < 8.4)) continue;
    spots.push([x, y]);
  }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of spots) {
    const roll = random();
    plant(p.at(x, y + 5, 0.82 + roll * 0.34), roll);
  }
}

export type Pictured = 'broadleaf' | 'golden' | 'pine' | 'snowpine' | 'jungle';
export function woods(p: Pen, kind: Pictured, seed: number, thin: boolean): void {
  const n = thin ? 8 : 15;
  if (kind === 'jungle')
    grove(p, seed, n + 1, (q, r) =>
      r > 0.68 ? palm(q, 0x3f9a4b) : roundTree(q, mix(0x2a7d45, 0x4fa04c, r)),
    );
  else if (kind === 'pine' || kind === 'snowpine')
    grove(p, seed, n + 2, (q, r) => pine(q, mix(0x2c5e41, 0x457a4b, r), kind === 'snowpine'));
  else
    grove(p, seed, n, (q, r) =>
      r > 0.8
        ? pine(q, 0x3b6b40, false)
        : roundTree(q, kind === 'golden' ? mix(0x7f8f35, 0xb3952f, r) : mix(0x477f36, 0x6b9c3f, r)),
    );
}

export function marsh(p: Pen, seed: number): void {
  const random = scatter(seed + 5);
  for (let i = 0; i < 6; i++) {
    const [x, y] = [(random() - 0.5) * 42, (random() - 0.5) * 34];
    p.oval(x, y, 7 + random() * 4, 2.6 + random() * 1.4, 0x3d7378, false).oval(
      x - 1.4,
      y - 0.6,
      4,
      1.1,
      0x76aeb0,
      false,
    );
    for (const d of [-3, 0, 3])
      p.curve(x + d + 5, y + 2, x + d + 5, y - 3, x + d * 1.7 + 5, y - 7, 1, 0x5c7a34, false);
    if (i % 2)
      p.bar([x + 5, y + 1, x + 5.4, y - 8], 0.7, 0x5c7a34, false).bar(
        [x + 5.3, y - 6.4, x + 5.4, y - 8.6],
        1.9,
        0x6b4526,
        false,
      );
  }
}
export function oasis(p: Pen): void {
  p.blob([-22, 6, -14, -5, 6, -8, 22, 0, 20, 12, 0, 17, -18, 14], 0x86a94e, false);
  p.blob([-14, 6, -8, -1, 6, -3, 15, 3, 11, 10, -6, 12], 0x2f8fae).blob(
    [-9, 5, -4, 1, 4, 0, 5, 3, -4, 6],
    0x7ccbd9,
    false,
  );
  for (const [x, y, s] of [
    [-15, 3, 1],
    [13, -1, 1.1],
    [-3, -3, 0.9],
    [18, 9, 0.9],
  ] as const)
    palm(p.at(x, y, s), 0x4c9444);
}

function cow(p: Pen, coat: number, wool = false): void {
  p.shade(0, 3.4, 5, 1.4, 0.25);
  p.bar([-2.6, 0, -2.6, 3], 1, dark(coat, 0.4), false).bar([2.4, 0, 2.4, 3], 1, dark(coat, 0.4), false);
  p.blob([-4.6, -2.6, 0, -4, 4, -2.8, 4, 1, -4.4, 1], coat).dot(
    5,
    -2.6,
    wool ? 1.4 : 1.8,
    wool ? 0x3b3434 : dark(coat, 0.15),
  );
}
const FIELD = [0xd9b84c, 0xa9b04a, 0xc79a3f, 0x86a142] as const;
/** Each improvement leaves the middle of the tile fairly clear, since units stand there. */
export function improvement(p: Pen, id: string, seed: number, water: boolean): void {
  if (id === 'farm') {
    const strips = [
      [-24, -15, -2, -21, 0, -2, -25, 3],
      [2, -21, 23, -15, 25, 2, 4, -2],
      [-25, 6, 0, 1, 2, 21, -22, 16],
      [4, 1, 25, 5, 22, 16, 5, 21],
    ];
    strips.forEach((s, i) => {
      const c = FIELD[(i + seed) % 4]!;
      p.poly(s, c, false);
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        const lerp = (a: number, b: number) => s[a]! + (s[b]! - s[a]!) * t;
        p.bar(
          [lerp(0, 2), lerp(1, 3), lerp(6, 4), lerp(7, 5)],
          1.2,
          k % 2 ? dark(c, 0.2) : light(c, 0.22),
          false,
        );
      }
    });
    const q = p.at(-14, -8, 0.95);
    shadow(q, 7);
    q.box(-5, -6, 10, 6, 0xc05b41)
      .poly([-6.4, -5.6, 0, -11, 6.4, -5.6], 0x6e5a4c)
      .box(-1.6, -3.6, 3.2, 3.6, 0xf0e2c4, 0, false);
  } else if (id === 'mine') {
    p.shade(2, 9, 17, 6, 0.28);
    p.blob([-17, 11, -13, -5, -4, -13, 6, -11, 14, -2, 17, 11], 0x7f7062).blob(
      [-14, 7, -9, -6, -2, -10, -3, 6],
      0x9a8a79,
      false,
    );
    p.box(-6.4, -3, 12.8, 14, 0x1d1712, 1).bar([-6.4, 11, -6.4, -3, 6.4, -3, 6.4, 11], 2.4, 0xa77a48);
    p.bar([-2, 11, -5, 20], 0.9, 0x5b5148, false).bar([2, 11, 5, 20], 0.9, 0x5b5148, false);
    p.box(-5.4, 11, 10, 5, 0x59616b, 1)
      .blob([-5, 11.6, -3, 8, 3, 8, 4.4, 11.6], 0xd9a441)
      .dot(-3, 17, 1.6, 0x35322f)
      .dot(2.4, 17, 1.6, 0x35322f);
  } else if (id === 'pasture') {
    p.blob([-26, 0, -14, -18, 14, -18, 26, 0, 14, 18, -14, 18], 0x9cbb58, false);
    const posts = [-22, -8, -11, -16, 4, -18, 18, -11, 22, 3, 13, 15, -3, 17, -17, 11, -22, -8];
    p.bar(posts, 1, 0x8b6238, false);
    for (let i = 0; i < 16; i += 2)
      p.bar([posts[i]!, posts[i + 1]! + 2, posts[i]!, posts[i + 1]! - 3.4], 1.5, 0x6d4a29, false);
    cow(p.at(-10, -5), 0xe9e0d0);
    cow(p.at(9, -7, 0.9), 0x8f5b39);
    cow(p.at(5, 10), 0xe9e0d0);
  } else if (id === 'plantation') {
    for (let y = -16; y <= 18; y += 8.5)
      for (let x = -20; x <= 20; x += 8) {
        if (Math.abs(x) * 0.577 + Math.abs(y) > 29) continue;
        const q = p.at(x + (Math.round(y) % 2 ? 3 : 0), y, 0.62);
        roundTree(q, 0x4a8d3f);
        q.dot(-2, -8, 1.3, 0xf08fb0, false).dot(2, -5.6, 1.3, 0xf5b942, false);
      }
  } else if (id === 'quarry') {
    p.blob([-23, 8, -18, -10, -2, -16, 17, -11, 23, 6, 8, 16, -12, 16], 0xa79d8c);
    p.poly([-16, 6, -13, -7, 12, -7, 16, 6], 0xd8d0c0).poly([-10, 2, -8, -4.4, 8, -4.4, 10, 2], 0xbdb4a3);
    for (const [x, y] of [
      [-13, 10],
      [-2, 11],
      [9, 9],
    ] as const)
      p.box(x, y - 5, 8, 5.4, 0xf0ebe0, 0.4).box(x + 5, y - 5, 3, 5.4, 0xc9c1b2, 0, false);
    p.bar([-9, -6, 3, -21, 14, -14], 1.4, 0x8a6238).bar([14, -14, 14, -8], 0.6, INK, false);
  } else if (id === 'hunting-camp') {
    for (const [x, y, s] of [
      [-13, 2, 1],
      [11, -3, 0.9],
    ] as const) {
      const q = p.at(x, y, s);
      shadow(q, 7);
      q.poly([-7.6, 3, 0, -12, 7.6, 3], 0xc59a66)
        .poly([-7.6, 3, 0, -12, -2, 3], light(0xc59a66, 0.25), false)
        .poly([-1.6, 3, 0, -5, 1.8, 3], 0x3a2a1e, false);
    }
    p.bar([-3, 14, 5, 12], 1.8, 0x5f432b)
      .bar([-2, 11.6, 4, 14.4], 1.8, 0x5f432b)
      .blob([-2, 12, -2, 7, 1, 2, 4, 7, 4, 12], 0xf39a32, false)
      .blob([0, 11.6, 0, 8, 1.4, 5.4, 2.6, 8, 2.6, 11.6], 0xffe28a, false);
  } else if (water) {
    p.bar([-12, 8, 12, 8], 2, 0x8b6238)
      .box(-7, -4, 14, 8, 0xd0b487, 0.5)
      .poly([-9, -3.6, 0, -11, 9, -3.6], 0x6e5a4c);
  } else {
    p.box(-9, -4, 18, 11, 0xd0b487, 0.5)
      .poly([-11, -3.6, 0, -12, 11, -3.6], 0x6e5a4c)
      .box(-2.4, 0.6, 4.8, 6.4, 0x4a3524, 0);
  }
}
/** Something is being built here. */
export function building(p: Pen): void {
  p.shade(0, 11, 14, 4, 0.25);
  p.bar([-9, 11, -9, -7], 1.5, 0xb98a55)
    .bar([9, 11, 9, -7], 1.5, 0xb98a55)
    .bar([-11, -4, 11, -4], 1.5, 0xb98a55)
    .bar([-11, 4, 11, 4], 1.5, 0xb98a55);
  p.bar([-9, 4, 9, -4], 1.1, 0x94683b, false).box(-6, 7, 6, 4, 0xe6ddca, 0.4).box(1, 7, 6, 4, 0xe6ddca, 0.4);
}
export function camp(p: Pen): void {
  p.shade(0, 9, 20, 7, 0.3);
  for (let i = 0; i < 9; i++) {
    const x = -20 + i * 5;
    p.poly([x - 1.7, -5, x, -12, x + 1.7, -5, x + 1.7, 3, x - 1.7, 3], 0x6d4d30);
  }
  for (const [x, y] of [
    [-10, 8],
    [11, 8],
  ] as const)
    p.poly([x - 9, y + 3, x, y - 12, x + 9, y + 3], 0x8c3b34).poly(
      [x - 1.8, y + 3, x, y - 4, x + 2, y + 3],
      0x241a1c,
      false,
    );
  p.bar([0, 8, 0, -21], 1.5, 0x4c3626)
    .poly([0, -21, 12, -17, 0, -13], 0x24222b)
    .dot(4, -17, 1.6, 0xe9e2d2, false);
}
export function fallout(p: Pen, seed: number): void {
  const random = scatter(seed + 40);
  for (let i = 0; i < 9; i++)
    p.g
      .circle((random() - 0.5) * 44, (random() - 0.5) * 40, 5 + random() * 8)
      .fill({ color: 0xa8d63a, alpha: 0.17 });
  const q = p.at(0, 0, 0.9);
  q.dot(0, 0, 10, 0xf2d32f);
  for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
    const at = (d: number, r: number) => [Math.cos(a + d) * r, Math.sin(a + d) * r];
    q.poly([...at(-0.5, 2.6), ...at(-0.5, 8.4), ...at(0, 9), ...at(0.5, 8.4), ...at(0.5, 2.6)], INK, false);
  }
  q.dot(0, 0, 1.6, INK, false);
}

type Icon = (p: Pen) => void;
const leafy = (p: Pen, c: number) =>
  p.curve(0, 6, 0, 0, 0, -3, 1.2, 0x5c7a34, false).blob([0, -7, 5, -3, 3, 2, 0, 3, -3, 2, -5, -3], c);
const ore =
  (c: number): Icon =>
  (p) => {
    p.poly([-7, 5, -5, -2, 0, -1, 1, 5], dark(c, 0.15))
      .poly([-2, 5, 0, -6, 5, -5, 7, 5], c)
      .poly([0, 4, 1, -4.4, 3, -4], light(c, 0.5), false);
  };
const gem =
  (c: number): Icon =>
  (p) =>
    p
      .poly([-6, -2, -3, -6, 3, -6, 6, -2, 0, 6.6], c)
      .poly([-3, -2, 0, -5.4, 2.4, -2, 0, 4.6], light(c, 0.5), false);
const fruit =
  (c: number): Icon =>
  (p) =>
    p
      .dot(-2.6, 1.6, 3.6, c)
      .dot(3, 2.4, 3.6, c)
      .dot(0.4, -2.4, 3.6, light(c, 0.15))
      .curve(0.4, -5, 1, -8, 4, -8, 1, 0x4c7a34, false);
const barrel =
  (c: number): Icon =>
  (p) =>
    p
      .box(-4.6, -6, 9.2, 12.4, c, 2)
      .bar([-4.2, -2.4, 4.2, -2.4], 1, light(c, 0.4), false)
      .bar([-4.2, 2.6, 4.2, 2.6], 1, light(c, 0.4), false);
const RESOURCES: Partial<Record<string, Icon>> = {
  wheat: (p) => {
    for (const x of [-3.4, 0, 3.4]) {
      p.bar([x * 0.4, 7, x, -2], 0.9, 0xa9822c, false);
      p.blob([x, -8.4, x + 1.9, -5, x + 1.4, 0, x, 1, x - 1.4, 0, x - 1.9, -5], 0xf2c84b);
    }
  },
  cattle: (p) =>
    p
      .curve(-4, -3, -8, -4, -7, -8, 1.6, 0xf0e6d2)
      .curve(4, -3, 8, -4, 7, -8, 1.6, 0xf0e6d2)
      .blob([-4.6, -5, 4.6, -5, 4, 2, 2.6, 7, -2.6, 7, -4, 2], 0xa9683f)
      .oval(0, 4.6, 2.6, 1.9, 0xecc9ad),
  sheep: (p) =>
    p
      .dot(-3, -1, 3.6, 0xf7f3ea)
      .dot(1.6, -2.4, 3.8, 0xf7f3ea)
      .dot(0, 1.6, 3.8, 0xf7f3ea)
      .oval(5, 0, 2.2, 2.9, 0x3b3434),
  fish: (p) =>
    p
      .poly([4, 0, 8.4, -4, 8.4, 4], 0x3f9dc0)
      .blob([-8, 0, -3, -4.6, 5, -1.4, 5, 1.4, -3, 4.6], 0x62bfdc)
      .dot(-4, -0.8, 0.9, INK, false),
  horses: (p) =>
    p
      .blob([-5, 7, -4, -2, 0, -7.4, 3, -8, 7.4, -1, 5, 1.6, 1.6, 0, 3, 7], 0x94602f)
      .curve(-4.4, 5, -4, -4, 1, -8, 1.8, 0x3a2519, false),
  deer: (p) =>
    p
      .bar([-1, -3, -4, -8.6], 1, 0xd9c49b)
      .bar([1, -3, 4, -8.6], 1, 0xd9c49b)
      .blob([-4, -4, 4, -4, 2.4, 3, 0, 7, -2.4, 3], 0xa06a3e),
  iron: ore(0x93a3b1),
  copper: ore(0xc9743d),
  silver: ore(0xd3dbe2),
  gold: ore(0xf4c53a),
  aluminum: ore(0xc9d3dc),
  aluminium: ore(0xc9d3dc),
  coal: ore(0x3d3d46),
  niter: ore(0xe8e2cc),
  saltpetre: ore(0xe8e2cc),
  salt: ore(0xf3f3f3),
  oil: (p) =>
    p.blob([0, -9, 6, 1, 4, 7, -4, 7, -6, 1], 0x2b2833).blob([-3, 2, -1.4, -2, -1, 4], 0x7d7a8c, false),
  uranium: (p) => ore(0x8fd63c)(p),
  silk: (p) =>
    p
      .blob([-7, -5, 0, -7, 7, -4, 5, 2, 7, 6, 0, 4, -6, 7, -5, 1], 0xd98fd0)
      .curve(-5, -2, 0, 0, 5, -2, 1, 0xf7dcf2, false),
  cotton: (p) =>
    p
      .dot(-2.6, -1, 3.4, 0xfafafa)
      .dot(2.6, -1, 3.4, 0xfafafa)
      .dot(0, -4, 3.4, 0xfafafa)
      .poly([-4, 1.6, 0, 7, 4, 1.6], 0x7a5a33),
  spices: fruit(0xd8512a),
  wine: fruit(0x7c3d8f),
  grapes: fruit(0x7c3d8f),
  citrus: fruit(0xf2a13a),
  dates: fruit(0x8f4a24),
  olives: fruit(0x7f8f3a),
  bananas: (p) => p.curve(-5, -5, -4, 5, 6, 4, 3.6, 0xf5d342),
  rice: (p) => leafy(p, 0xa8c653),
  maize: (p) =>
    p
      .blob([0, -8, 3.4, -3, 2.6, 5, -2.6, 5, -3.4, -3], 0xf2c84b)
      .blob([-1, 7, -5.4, 1, -4, -3, -1, 3], 0x5f9a3f),
  tea: (p) => leafy(p, 0x5f9a3f),
  tobacco: (p) => leafy(p, 0x8f7a34),
  coffee: (p) =>
    p
      .oval(-2.4, 0, 3.4, 5, 0x6b3f22)
      .oval(3, 1, 3.4, 5, 0x80502d)
      .curve(3, -3, 4.4, 1, 3, 5, 0.8, 0x3a2012, false),
  cocoa: (p) =>
    p
      .blob([0, -8, 5, -2, 3.4, 5, 0, 7.6, -3.4, 5, -5, -2], 0x9a5a2c)
      .curve(0, -6, 1.4, 0, 0, 6, 0.9, 0x5e3417, false),
  sugar: (p) => {
    for (const x of [-3, 0, 3]) p.bar([x, 7, x, -7], 1.9, 0xa8c653);
  },
  dyes: (p) => p.dot(-3, 2, 3.4, 0x4a5fc4).dot(3, 2, 3.4, 0xc43f5e).dot(0, -3, 3.4, 0xe3b43a),
  incense: (p) =>
    p.blob([-5, 1, 5, 1, 3, 6, -3, 6], 0xc98f3f).curve(0, 0, -4, -4, 1, -8, 1.3, 0xe9e2ea, false),
  ivory: (p) => p.curve(-5, 6, -5, -5, 6, -7, 3, 0xf5eedc),
  furs: (p) => p.blob([-5, -6, 0, -4, 5, -6, 7, 0, 4, 6, 0, 8, -4, 6, -7, 0], 0x9a6b41),
  whales: (p) => p.poly([5, 0, 9, -5, 9, 2], 0x4c6a86).blob([-8, 0, -4, -5, 5, -2, 6, 2, -4, 5], 0x4c6a86),
  crab: (p) => p.oval(0, 1, 5.6, 4, 0xdc5b3c).dot(-6.4, -3, 2, 0xdc5b3c).dot(6.4, -3, 2, 0xdc5b3c),
  pearls: (p) => p.blob([-7, 0, 0, -7, 7, 0, 0, 6], 0xb7a6c9).dot(0, 1, 2.8, 0xfdfaf4),
  gems: gem(0x3cb0c9),
  gemstones: gem(0x3cb0c9),
  diamonds: gem(0xbfe6f5),
  jade: gem(0x3fa06b),
  amber: gem(0xe59a2d),
  marble: (p) =>
    p
      .poly([-7, -3, 0, -6.4, 7, -3, 0, 0.4], 0xffffff)
      .poly([-7, -3, 0, 0.4, 0, 7, -7, 3.6], 0xdfe0e4)
      .poly([7, -3, 0, 0.4, 0, 7, 7, 3.6], 0xb9bcc6),
  stone: ore(0xa79d8c),
  rubber: barrel(0x3b3b42),
  lithium: (p) => p.box(-3.6, -5.4, 7.2, 12, 0x6fcf6a, 1.2).box(-1.6, -7.6, 3.2, 2.4, 0xc9d3dc, 0.4),
  'rare-earths': gem(0xb06fd0),
};
const KIND = {
  food: { rim: 0x8fcf5a, fruit: 0x8fcf5a },
  strategic: { rim: 0xd6dde4, fruit: 0x93a3b1 },
  luxury: { rim: 0xffcf5c, fruit: 0xc98fd0 },
} as const;

/** Food sits on a circle, strategic goods on a square and luxuries on a diamond, so colour is never the only clue. */
export function resource(p: Pen, id: string): void {
  const kind = resourceDef(id as ResourceId)?.kind ?? 'food';
  const { rim, fruit: plain } = KIND[kind] ?? KIND.food;
  const back = 0x22303d;
  if (kind === 'food') p.dot(0, 0, 11.4, rim).dot(0, 0, 9.8, back, false);
  else if (kind === 'strategic') p.box(-10.6, -10.6, 21.2, 21.2, rim, 4).box(-9, -9, 18, 18, back, 3, false);
  else p.poly([0, -14, 14, 0, 0, 14, -14, 0], rim).poly([0, -11.8, 11.8, 0, 0, 11.8, -11.8, 0], back, false);
  const icon = RESOURCES[id];
  const q = p.at(0, 0, kind === 'luxury' ? 0.84 : 0.95);
  if (icon) icon(q);
  else if (kind === 'food') fruit(plain)(q);
  else if (kind === 'luxury') gem(plain)(q);
  else ore(plain)(q);
}
