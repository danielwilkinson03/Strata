/** Signs for the resources on the land. */
import { type ResourceId, resourceDef } from '@strata/engine';
import { dark, INK, light, type Pen } from './pen.ts';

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
