/** All map art is drawn by this code, so there are no outside assets to license. */
import type { FeatureId, ImprovementId, ResourceId, Role, TerrainId, UnitTypeId } from '@strata/engine';
import { UNITS } from '@strata/engine';
import { Graphics, type Renderer, type Texture } from 'pixi.js';

/** Distance from a hex's centre to its corner, in world units. */
export const HEX = 36;
export const HEX_W = Math.sqrt(3) * HEX;
export const ROW_H = HEX * 1.5;

export const corners = (size = HEX): number[] =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 90);
    return [Math.cos(a) * size, Math.sin(a) * size];
  }).flat();

const GROUND: Record<TerrainId, number> = {
  ocean: 0x1d4e6e,
  coast: 0x3585a3,
  grassland: 0x7fa650,
  plains: 0xc2b05c,
  desert: 0xe3cb8f,
  tundra: 0xa3a48c,
  snow: 0xe9eef0,
  mountain: 0x8b8276,
};
const shade = (colour: number, by: number): number => {
  const part = (s: number) => Math.max(0, Math.min(255, Math.round(((colour >> s) & 255) * by)));
  return (part(16) << 16) | (part(8) << 8) | part(0);
};

function ground(t: TerrainId, variant: number): Graphics {
  const g = new Graphics();
  const base = shade(GROUND[t], [1, 1.035, 0.965][variant]!);
  // Drawn slightly large so neighbours meet without a gap.
  g.poly(corners(HEX + 0.7)).fill(base);
  const flecks: [number, number][] = [
    [-15, -10],
    [9, -17],
    [17, 5],
    [-6, 13],
    [-20, 8],
    [4, 1],
  ];
  const spots = flecks.map(([x, y]) => [x + variant * 5 - 5, y + variant * 3 - 3] as const);
  if (t === 'ocean' || t === 'coast')
    for (const [x, y] of spots.slice(0, 3))
      g.moveTo(x - 6, y)
        .quadraticCurveTo(x - 3, y - 3, x, y)
        .quadraticCurveTo(x + 3, y + 3, x + 6, y)
        .stroke({ width: 1.2, color: shade(base, 1.25), alpha: 0.7 });
  else if (t === 'desert')
    for (const [x, y] of spots.slice(0, 4))
      g.moveTo(x - 7, y + 2)
        .quadraticCurveTo(x, y - 4, x + 7, y + 2)
        .stroke({ width: 1.2, color: shade(base, 0.88) });
  else
    for (const [x, y] of spots)
      g.moveTo(x, y)
        .lineTo(x + 2, y - 4)
        .stroke({ width: 1.3, color: shade(base, 0.86) });
  return g;
}

function hills(): Graphics {
  const g = new Graphics();
  for (const [x, y, w] of [
    [-11, 10, 13],
    [9, 14, 15],
    [1, 3, 12],
  ] as const)
    g.moveTo(x - w, y)
      .quadraticCurveTo(x, y - w * 1.25, x + w, y)
      .fill({ color: 0x5b4a2c, alpha: 0.28 })
      .moveTo(x - w, y)
      .quadraticCurveTo(x, y - w * 1.25, x + w, y)
      .stroke({ width: 1.6, color: 0x4b3d24, alpha: 0.55 });
  return g;
}

function mountain(): Graphics {
  const g = new Graphics();
  for (const [x, y, s] of [
    [-12, 15, 0.75],
    [13, 17, 0.7],
    [1, 20, 1.15],
  ] as const) {
    g.poly([x - 17 * s, y, x, y - 38 * s, x + 17 * s, y]).fill(0x6f675d);
    g.poly([x, y - 38 * s, x + 17 * s, y, x + 3 * s, y]).fill(0x57514a);
    g.poly([
      x - 6 * s,
      y - 24 * s,
      x,
      y - 38 * s,
      x + 6 * s,
      y - 24 * s,
      x + 2 * s,
      y - 27 * s,
      x - 2 * s,
      y - 23 * s,
    ]).fill(0xf4f6f7);
  }
  return g;
}

function feature(f: FeatureId): Graphics {
  const g = new Graphics();
  const spots = [
    [-14, -4],
    [0, -11],
    [14, -3],
    [-7, 8],
    [8, 9],
    [-20, 9],
    [21, 9],
  ] as const;
  if (f === 'forest')
    for (const [x, y] of spots) {
      g.rect(x - 1, y + 3, 2, 5).fill(0x5a4327);
      g.poly([x - 7, y + 5, x, y - 11, x + 7, y + 5]).fill(0x2f6137);
      g.poly([x, y - 11, x + 7, y + 5, x + 1, y + 5]).fill(0x264f2d);
    }
  if (f === 'rainforest')
    for (const [x, y] of spots) {
      g.rect(x - 1, y + 2, 2, 7).fill(0x54402a);
      g.circle(x, y - 2, 8).fill(0x1f7044);
      g.circle(x - 2, y - 4, 4.5).fill(0x2f8b57);
    }
  if (f === 'marsh')
    for (const [x, y] of spots) {
      g.ellipse(x, y + 4, 9, 3).fill({ color: 0x3f7f86, alpha: 0.7 });
      for (const dx of [-3, 0, 3])
        g.moveTo(x + dx, y + 4)
          .lineTo(x + dx * 1.4, y - 4)
          .stroke({ width: 1.3, color: 0x4d6a35 });
    }
  if (f === 'oasis') {
    g.ellipse(0, 6, 17, 9).fill(0x7fae58);
    g.ellipse(0, 7, 12, 6).fill(0x3e93b5);
    for (const x of [-14, 13]) {
      g.moveTo(x, 6)
        .lineTo(x + 2, -10)
        .stroke({ width: 2, color: 0x7a5a33 });
      for (const a of [-2.6, -1.9, -1.2, -0.5])
        g.moveTo(x + 2, -10)
          .lineTo(x + 2 + Math.cos(a) * 9, -8 + Math.sin(a) * 6)
          .stroke({ width: 2.2, color: 0x3f7d3a });
    }
  }
  return g;
}

function improvement(i: ImprovementId): Graphics {
  const g = new Graphics();
  if (i === 'farm') {
    g.roundRect(-19, -11, 38, 23, 2).fill(0xd9b84e);
    for (let x = -15; x <= 15; x += 5) g.moveTo(x, -10).lineTo(x, 11).stroke({ width: 1.8, color: 0x9d8130 });
  } else if (i === 'mine') {
    g.poly([-15, 13, -9, -9, 9, -9, 15, 13]).fill(0x6a5a48);
    g.poly([-7, 13, -5, -2, 5, -2, 7, 13]).fill(0x1d1712);
    g.moveTo(-7, 13).lineTo(-5, -2).lineTo(5, -2).lineTo(7, 13).stroke({ width: 2.2, color: 0xb98d53 });
  } else if (i === 'pasture') {
    g.roundRect(-18, -10, 36, 21, 3)
      .fill({ color: 0x9cc169, alpha: 0.8 })
      .stroke({ width: 2, color: 0x6b4d2b });
    for (const x of [-9, 0, 9])
      g.moveTo(x, -10).lineTo(x, 11).stroke({ width: 1, color: 0x6b4d2b, alpha: 0.6 });
  } else if (i === 'plantation')
    for (const y of [-9, 0, 9])
      for (const x of [-15, -5, 5, 15])
        g.circle(x, y, 3.6)
          .fill(0x3f8f45)
          .circle(x + 1, y - 1, 1.3)
          .fill(0xe08bb0);
  else {
    g.poly([-17, 11, -11, -9, 13, -9, 17, 11]).fill(0xb9b2a4);
    for (const [x, y] of [
      [-10, 2],
      [0, -4],
      [3, 5],
    ] as const)
      g.rect(x, y, 9, 6).fill(0xe6e1d6).stroke({ width: 1, color: 0x8d8576 });
  }
  return g;
}

/** A plain marker for natural wonders, raider camps and places to dig. */
function landmark(kind: 'wonder' | 'camp' | 'dig'): Graphics {
  const g = new Graphics();
  if (kind === 'dig')
    return g
      .roundRect(-13, -13, 26, 26, 5)
      .fill(0xf1ddb0)
      .stroke({ width: 2.5, color: 0x6b4a1f })
      .moveTo(-7, -7)
      .lineTo(7, 7)
      .moveTo(7, -7)
      .lineTo(-7, 7)
      .stroke({ width: 4, color: 0x6b4a1f });
  if (kind === 'camp')
    return g
      .poly([-16, 13, 0, -15, 16, 13])
      .fill(0x7a3b2a)
      .poly([-5, 13, 0, 0, 5, 13])
      .fill(0x1d1712)
      .poly([-16, 13, 0, -15, 16, 13])
      .stroke({ width: 2, color: 0x2b2b30 });
  return g.star(0, 0, 8, 24, 13).fill(0xd9b8ff).stroke({ width: 2.5, color: 0x5b3a8c });
}

/** Rivers along the marked sides of a tile. Bits are described on `Tile.rv` in the engine. */
function river(sides: number): Graphics {
  const c = corners(HEX);
  const g = new Graphics();
  // Corner 0 is at the top and they go clockwise. Sides count anticlockwise from the east.
  for (let d = 0; d < 6; d++) {
    if (!((sides >> d) & 1)) continue;
    const a = (7 - d) % 6;
    const b = (a + 1) % 6;
    g.moveTo(c[a * 2]!, c[a * 2 + 1]!).lineTo(c[b * 2]!, c[b * 2 + 1]!);
  }
  return g.stroke({ width: 6, color: 0x3585a3, cap: 'round' });
}

const RESOURCE_ART: Partial<Record<ResourceId, [number, (g: Graphics) => void]>> = {
  wheat: [
    0xf0c542,
    (g) =>
      g
        .moveTo(0, 6)
        .lineTo(0, -6)
        .moveTo(-4, -2)
        .lineTo(0, 2)
        .lineTo(4, -2)
        .moveTo(-4, -6)
        .lineTo(0, -2)
        .lineTo(4, -6),
  ],
  cattle: [
    0xb5754a,
    (g) =>
      g.moveTo(-5, -5).quadraticCurveTo(-5, 0, 0, 0).quadraticCurveTo(5, 0, 5, -5).moveTo(0, 0).lineTo(0, 6),
  ],
  sheep: [0xf3efe6, (g) => g.circle(-2, 0, 4).circle(3, 0, 3)],
  fish: [0x7fd0e8, (g) => g.ellipse(-1, 0, 5, 3).moveTo(4, 0).lineTo(7, -3).lineTo(7, 3).closePath()],
  horses: [0x9a6a3c, (g) => g.moveTo(-4, 5).lineTo(-4, -1).quadraticCurveTo(0, -8, 4, -1).lineTo(4, 5)],
  iron: [0x9fb0bd, (g) => g.rect(-5, -2, 10, 5).moveTo(-3, -5).lineTo(3, -5)],
  coal: [0x3a3a40, (g) => g.poly([-5, 3, -2, -5, 4, -4, 5, 3])],
  oil: [0x26222c, (g) => g.moveTo(0, -6).quadraticCurveTo(6, 2, 0, 5).quadraticCurveTo(-6, 2, 0, -6)],
  uranium: [
    0x9be04b,
    (g) =>
      g.circle(0, 0, 2).moveTo(0, -6).lineTo(0, -3).moveTo(-5, 4).lineTo(-3, 2).moveTo(5, 4).lineTo(3, 2),
  ],
  gold: [0xffd447, (g) => g.circle(0, 0, 5).moveTo(0, -2).lineTo(0, 2)],
  silk: [
    0xe7b7e0,
    (g) => g.moveTo(-6, -3).quadraticCurveTo(0, 3, 6, -3).moveTo(-6, 2).quadraticCurveTo(0, 8, 6, 2),
  ],
  spices: [0xe0692f, (g) => g.circle(-3, 2, 2.4).circle(3, 2, 2.4).circle(0, -3, 2.4)],
  marble: [0xffffff, (g) => g.rect(-5, -5, 10, 10).moveTo(-5, 1).lineTo(5, -3)],
};
function resource(r: ResourceId): Graphics {
  const [colour, draw] = RESOURCE_ART[r] ?? [0xe8c9ff, (g: Graphics) => g.poly([0, -5, 5, 0, 0, 5, -5, 0])];
  const g = new Graphics();
  g.circle(0, 0, 10).fill(0x1b2530).stroke({ width: 1.8, color: colour });
  draw(g);
  return g.stroke({ width: 1.8, color: colour });
}

type Look =
  | 'settler'
  | 'worker'
  | 'scout'
  | 'blade'
  | 'spear'
  | 'bow'
  | 'horse'
  | 'siege'
  | 'gun'
  | 'tank'
  | 'ship'
  | 'drone'
  | 'plane'
  | 'missile';
/** Used for any unit without a look of its own below. */
const ROLE_LOOKS: Record<Role, Look> = {
  civilian: 'worker',
  recon: 'scout',
  melee: 'gun',
  spear: 'spear',
  ranged: 'gun',
  siege: 'siege',
  mounted: 'horse',
  armour: 'tank',
  antiair: 'siege',
  helicopter: 'drone',
  ship: 'ship',
  submarine: 'ship',
  carrier: 'ship',
  fighter: 'plane',
  bomber: 'plane',
  missile: 'missile',
};
const LOOKS: Partial<Record<UnitTypeId, Look>> = {
  settler: 'settler',
  worker: 'worker',
  scout: 'scout',
  warrior: 'blade',
  archer: 'bow',
  spearman: 'spear',
  galley: 'ship',
  swordsman: 'blade',
  horseman: 'horse',
  catapult: 'siege',
  knight: 'horse',
  pikeman: 'spear',
  musketeer: 'gun',
  cannon: 'siege',
  galleon: 'ship',
  rifleman: 'gun',
  infantry: 'gun',
  artillery: 'siege',
  tank: 'tank',
  destroyer: 'ship',
  'modern-tank': 'tank',
  'drone-squad': 'drone',
};

/** Unit badge: shields for soldiers, circles for civilians, so the two differ by shape and not only colour. */
function unit(type: UnitTypeId, main: string, accent: string): Graphics {
  const g = new Graphics();
  const shape = () =>
    UNITS[type].kind === 'civilian'
      ? g.circle(0, 0, 15)
      : g
          .moveTo(-14, -14)
          .lineTo(14, -14)
          .lineTo(14, 3)
          .quadraticCurveTo(12, 13, 0, 18)
          .quadraticCurveTo(-12, 13, -14, 3)
          .closePath();
  shape().fill(main).stroke({ width: 5, color: 0x0f1820 });
  shape().stroke({ width: 2.4, color: accent });
  const ink = { width: 2.6, color: accent, cap: 'round', join: 'round' } as const;
  const lines: Record<Look, () => Graphics> = {
    settler: () => g.moveTo(-8, 7).lineTo(0, -8).lineTo(8, 7).closePath().moveTo(0, 7).lineTo(0, 1),
    worker: () => g.moveTo(-6, 7).lineTo(4, -4).moveTo(-1, -8).lineTo(8, 1),
    scout: () => g.moveTo(-9, 0).quadraticCurveTo(0, -9, 9, 0).quadraticCurveTo(0, 9, -9, 0).circle(0, 0, 2),
    blade: () => g.moveTo(-6, 8).lineTo(7, -9).moveTo(-7, 1).lineTo(1, 8),
    spear: () => g.moveTo(0, 11).lineTo(0, -9).moveTo(-4, -4).lineTo(0, -10).lineTo(4, -4),
    bow: () => g.moveTo(-4, -9).quadraticCurveTo(9, 0, -4, 9).closePath().moveTo(-8, 0).lineTo(8, 0),
    horse: () =>
      g.moveTo(-6, 9).lineTo(-3, 0).lineTo(-6, -4).lineTo(3, -9).lineTo(8, -2).lineTo(4, 0).lineTo(6, 9),
    siege: () => g.circle(-3, 5, 4.5).moveTo(-3, 1).lineTo(9, -8).moveTo(2, 7).lineTo(9, 7),
    gun: () => g.moveTo(-9, 7).lineTo(-5, 2).lineTo(9, -7).moveTo(-2, 0).lineTo(1, 5),
    tank: () =>
      g
        .roundRect(-9, 1, 18, 7, 3)
        .moveTo(-5, 1)
        .lineTo(-3, -5)
        .lineTo(4, -5)
        .lineTo(5, 1)
        .moveTo(4, -3)
        .lineTo(11, -5),
    ship: () =>
      g
        .moveTo(-10, 3)
        .lineTo(10, 3)
        .lineTo(6, 9)
        .lineTo(-6, 9)
        .closePath()
        .moveTo(0, 3)
        .lineTo(0, -10)
        .lineTo(7, -1)
        .lineTo(0, -1),
    plane: () =>
      g.moveTo(0, -10).lineTo(0, 9).moveTo(-10, 2).lineTo(0, -4).lineTo(10, 2).moveTo(-4, 9).lineTo(4, 9),
    missile: () =>
      g
        .moveTo(-3, 6)
        .lineTo(-3, -5)
        .lineTo(0, -11)
        .lineTo(3, -5)
        .lineTo(3, 6)
        .closePath()
        .moveTo(-3, 3)
        .lineTo(-8, 9)
        .moveTo(3, 3)
        .lineTo(8, 9),
    drone: () =>
      g
        .moveTo(-8, -6)
        .lineTo(8, 6)
        .moveTo(8, -6)
        .lineTo(-8, 6)
        .circle(-8, -6, 3)
        .circle(8, 6, 3)
        .circle(8, -6, 3)
        .circle(-8, 6, 3),
  };
  return lines[LOOKS[type] ?? ROLE_LOOKS[UNITS[type].role]]().stroke(ink);
}

function city(size: number, main: string): Graphics {
  const g = new Graphics();
  const houses = [
    [-13, 6, 11, 11],
    [2, 8, 12, 10],
    [-5, 0, 13, 17],
    [9, 0, 9, 13],
    [-20, 0, 9, 12],
    [-11, -8, 9, 14],
    [4, -9, 9, 15],
  ] as const;
  const count = Math.min(houses.length, 3 + Math.floor(size / 3));
  g.ellipse(0, 11, 25, 10).fill({ color: 0x000000, alpha: 0.22 });
  for (const [x, y, w, h] of houses.slice(0, count).sort((a, b) => a[1] - b[1])) {
    g.rect(x, y - h + 8, w, h)
      .fill(0xf0e2c4)
      .stroke({ width: 1, color: 0x5a4632 });
    g.poly([x - 2, y - h + 8, x + w / 2, y - h, x + w + 2, y - h + 8])
      .fill(main)
      .stroke({ width: 1, color: 0x3a2d20 });
  }
  return g;
}

/** Draws each picture once and reuses it, which keeps the map smooth on a phone. */
export class Art {
  private readonly cache = new Map<string, Texture>();
  constructor(private readonly renderer: Renderer) {}
  private get(key: string, draw: () => Graphics): Texture {
    let texture = this.cache.get(key);
    if (!texture) {
      const g = draw();
      // Every picture shares one square frame, so its centre is always the centre of the tile.
      const size = HEX * 2 + 4;
      const frame = new Graphics().rect(-size / 2, -size / 2, size, size).fill({ color: 0, alpha: 0 });
      frame.addChild(g);
      texture = this.renderer.generateTexture({ target: frame, resolution: 3, antialias: true });
      frame.destroy({ children: true });
      this.cache.set(key, texture);
    }
    return texture;
  }
  ground = (t: TerrainId, variant: number) => this.get(`ground:${t}:${variant}`, () => ground(t, variant));
  hills = () => this.get('hills', hills);
  mountain = () => this.get('mountain', mountain);
  feature = (f: FeatureId) => this.get(`feature:${f}`, () => feature(f));
  improvement = (i: ImprovementId) => this.get(`improvement:${i}`, () => improvement(i));
  landmark = (k: 'wonder' | 'camp' | 'dig') => this.get(`landmark:${k}`, () => landmark(k));
  river = (sides: number) => this.get(`river:${sides}`, () => river(sides));
  resource = (r: ResourceId) => this.get(`resource:${r}`, () => resource(r));
  unit = (t: UnitTypeId, main: string, accent: string) =>
    this.get(`unit:${t}:${main}`, () => unit(t, main, accent));
  city = (size: number, main: string) =>
    this.get(`city:${Math.min(4, Math.floor(size / 3))}:${main}`, () => city(size, main));
  fallout = () =>
    this.get('fallout', () => {
      const g = new Graphics().poly(corners(HEX - 1)).fill({ color: 0x9be04b, alpha: 0.35 });
      for (const a of [-90, 30, 150]) {
        const [from, to] = [((a - 30) * Math.PI) / 180, ((a + 30) * Math.PI) / 180];
        g.moveTo(0, 0).arc(0, 0, 17, from, to).closePath().fill(0x1b2530);
      }
      return g.circle(0, 0, 5).fill(0x9be04b).circle(0, 0, 3).fill(0x1b2530);
    });
  shadow = () =>
    this.get('shadow', () => new Graphics().poly(corners(HEX + 0.7)).fill({ color: 0x0b141c, alpha: 0.5 }));
}
