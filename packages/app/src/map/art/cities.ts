/** Cities that grow with their size and era, in a building style that suits the country. */
import { dark, light, mix, type Pen, scatter } from './pen.ts';

type Roof = 'flat' | 'tile' | 'sweep' | 'dome' | 'thatch' | 'step' | 'onion';
interface Style {
  wall: number;
  roof: number;
  shape: Roof;
}
const TILE: Style = { wall: 0xeeddb8, roof: 0xb5532f, shape: 'tile' };
const STYLES: Partial<Record<string, Style>> = {
  egypt: { wall: 0xe6c88f, roof: 0xd2aa68, shape: 'flat' },
  rome: { wall: 0xf1e4c8, roof: 0xc05f37, shape: 'tile' },
  greece: { wall: 0xf6f1e6, roof: 0xc87848, shape: 'tile' },
  mali: { wall: 0xc98f55, roof: 0xa66f3d, shape: 'flat' },
  ethiopia: { wall: 0xb98a63, roof: 0x8d5f3e, shape: 'thatch' },
  japan: { wall: 0xf0ebdf, roof: 0x47515f, shape: 'sweep' },
  china: { wall: 0xc9553f, roof: 0xd9a73a, shape: 'sweep' },
  korea: { wall: 0xe9dfcb, roof: 0x3f6468, shape: 'sweep' },
  khmer: { wall: 0xb9a283, roof: 0x8b6b4a, shape: 'step' },
  inca: { wall: 0xb8ab97, roof: 0xc79b4b, shape: 'thatch' },
  maya: { wall: 0xd8cdb4, roof: 0xa8483a, shape: 'step' },
  aztec: { wall: 0xe0d3b6, roof: 0xb8573c, shape: 'step' },
  england: { wall: 0xe9dcc3, roof: 0x7a4a3a, shape: 'tile' },
  france: { wall: 0xece3cf, roof: 0x55657a, shape: 'tile' },
  russia: { wall: 0xe9d9bd, roof: 0x3f7d66, shape: 'onion' },
  persia: { wall: 0xe5cda0, roof: 0x2f8f9c, shape: 'dome' },
  ottomans: { wall: 0xece0c6, roof: 0x6b8794, shape: 'dome' },
  maurya: { wall: 0xe2bd92, roof: 0xb4664a, shape: 'dome' },
};

function house(p: Pen, w: number, h: number, s: Style): void {
  const a = -w / 2;
  p.box(a, -h, w, h, s.wall, 0.4).box(a + w * 0.62, -h, w * 0.38, h, dark(s.wall, 0.2), 0, false);
  p.box(a + w * 0.18, -h * 0.55, w * 0.2, h * 0.55, dark(s.wall, 0.6), 0, false);
  const lit = light(s.roof, 0.22);
  switch (s.shape) {
    case 'flat':
      p.box(a - 0.5, -h - 1.8, w + 1, 2.2, light(s.wall, 0.25), 0.3);
      break;
    case 'step':
      p.box(a - 0.6, -h - 2, w + 1.2, 2.4, s.roof, 0.3).box(a + w * 0.2, -h - 4.4, w * 0.6, 2.6, s.wall, 0.2);
      break;
    case 'sweep':
      p.blob(
        [a - 3.6, -h - 1.6, a + 0.6, -h - 1, 0, -h - 6.4, -a - 0.6, -h - 1, -a + 3.6, -h - 1.6, 0, -h + 1.8],
        s.roof,
      );
      p.bar([a + 1.4, -h - 3.4, -a - 1.4, -h - 3.4], 1.1, lit, false);
      break;
    case 'dome':
      p.box(a - 0.4, -h - 1, w + 0.8, 1.6, light(s.wall, 0.2), 0.2);
      p.blob([a + 1, -h - 0.6, a + 0.8, -h - 5, 0, -h - 7, -a - 0.8, -h - 5, -a - 1, -h - 0.6], s.roof).dot(
        a + w * 0.36,
        -h - 3.4,
        0.9,
        lit,
        false,
      );
      break;
    case 'onion':
      p.poly([a - 0.8, -h + 0.4, 0, -h - 4, -a + 0.8, -h + 0.4], s.roof);
      break;
    case 'thatch':
      p.poly([a - 1.8, -h + 0.8, a + w * 0.3, -h - 5.4, -a - w * 0.3, -h - 5.4, -a + 1.8, -h + 0.8], s.roof);
      p.poly([a - 0.4, -h, a + w * 0.34, -h - 4.6, 0, -h - 4.6, a + w * 0.4, -h], lit, false);
      break;
    default:
      p.poly([a - 1.2, -h + 0.5, 0, -h - 4.8, -a + 1.2, -h + 0.5], s.roof);
      p.poly([a, -h, 0, -h - 4, a + w * 0.44, -h], lit, false);
  }
}

/** The grandest building in the middle of town. */
function centrepiece(p: Pen, s: Style): void {
  switch (s.shape) {
    case 'step':
      for (let i = 0; i < 4; i++)
        p.box(-11 + i * 2.6, -4 - i * 4, 22 - i * 5.2, 4.4, mix(s.wall, 0xffffff, i * 0.08), 0.2);
      p.box(-1.8, -16, 3.6, 16, dark(s.wall, 0.25), 0, false).box(-3.4, -20.6, 6.8, 5, s.roof, 0.3);
      break;
    case 'sweep':
      for (let i = 0; i < 3; i++) house(p.at(0, -i * 7), 14 - i * 3.4, 6, s);
      break;
    case 'dome':
      p.bar([-10, 0, -10, -18], 1.8, s.wall)
        .bar([10, 0, 10, -18], 1.8, s.wall)
        .dot(-10, -19, 1.4, s.roof)
        .dot(10, -19, 1.4, s.roof);
      house(p, 15, 9, s);
      break;
    case 'onion':
      for (const [x, h] of [
        [-6, 10],
        [6, 10],
        [0, 14],
      ] as const) {
        p.box(x - 2.6, -h, 5.2, h, s.wall, 0.2);
        p.blob(
          [x - 3, -h, x - 3.4, -h - 4.6, x, -h - 9, x + 3.4, -h - 4.6, x + 3, -h],
          x ? s.roof : 0xd7a83c,
        );
      }
      break;
    case 'flat':
      p.poly([-11, 0, -8.6, -12, -3.4, -12, -3, 0], s.wall).poly(
        [3, 0, 3.4, -12, 8.6, -12, 11, 0],
        dark(s.wall, 0.1),
      );
      p.box(-3.6, -8, 7.2, 8, light(s.wall, 0.15), 0).box(-1.5, -5, 3, 5, dark(s.wall, 0.6), 0, false);
      break;
    case 'thatch':
      house(p, 17, 8, s);
      break;
    default:
      p.poly([-12, -9, 0, -15.6, 12, -9], s.roof).box(-11, -9, 22, 2, s.wall, 0);
      p.box(-9.6, -7, 19.2, 7, dark(s.wall, 0.4), 0);
      for (let x = -9; x <= 9; x += 4.5) p.box(x - 0.9, -7.2, 1.8, 7.2, light(s.wall, 0.4), 0);
      p.box(-12, -0.6, 24, 1.8, s.wall, 0);
  }
}

function works(p: Pen): void {
  const brick = 0x9b5642;
  p.box(5, -17, 3, 13, dark(brick, 0.15), 0).blob([5, -18, 2, -24, 7, -27, 12, -24, 8, -18], 0xb9b9bb, false);
  p.box(-8, -7, 16, 7, brick, 0);
  for (const x of [-8, -2.7, 2.6]) p.poly([x, -7, x, -11, x + 5.3, -7], 0x6f7a84);
  for (const x of [-6, -1, 4]) p.box(x, -4.6, 2.4, 2.2, 0xf6d98a, 0, false);
}
function block(p: Pen, w: number, h: number, wall: number, glass: number): void {
  p.box(-w / 2, -h, w, h, wall, 0.4).box(w * 0.16, -h, w * 0.34, h, dark(wall, 0.24), 0, false);
  for (let y = -h + 2; y < -2; y += 3) p.box(-w / 2 + 1, y, w * 0.5, 1.4, glass, 0, false);
}
function glassTower(p: Pen, w: number, h: number, future: boolean): void {
  const g = future ? 0xbfeaf0 : 0x7fb2cf;
  if (future) {
    p.blob([-w / 2, 0, -w / 2 - 0.6, -h * 0.7, 0.4, -h * 1.12, w / 2 + 0.6, -h * 0.7, w / 2, 0], g);
    p.blob([-w / 2 + 1, -1, -w / 2 + 0.8, -h * 0.66, -0.6, -h * 0.94, -0.4, -1], 0xf4ffff, false);
    for (const y of [0.3, 0.55]) p.bar([-w / 2 + 0.6, -h * y, w / 2 - 0.6, -h * y], 1.3, 0x5fae5b, false);
  } else {
    p.poly([-w / 2, 0, -w / 2, -h, w * 0.1, -h - 2.4, w / 2, -h, w / 2, 0], g).poly(
      [w * 0.1, -h - 2, w / 2, -h, w / 2, 0, w * 0.1, 0],
      dark(g, 0.32),
      false,
    );
    p.bar([w * 0.1, -h - 2, w * 0.1, -h - 6], 0.7, 0x4b5560, false);
  }
}

export function city(
  p: Pen,
  civ: string | undefined,
  era: number,
  size: number,
  walls: boolean,
  flag: string,
): void {
  const s = (civ && STYLES[civ]) || TILE;
  const random = scatter(size * 3 + (civ?.length ?? 0) * 11);
  p.shade(0, 5, 29, 16, 0.2);
  p.oval(0, 4, 27, 14.5, mix(s.wall, 0x8a7a58, 0.55), false);

  const stone = 0xb3a793;
  if (walls) {
    p.curve(-27, 3, 0, -20, 27, 3, 3.4, dark(stone, 0.15));
    for (const [x, y] of [
      [-26, 2],
      [26, 2],
    ] as const)
      p.box(x - 3, y - 9, 6, 11, stone, 0.4);
  }
  // Houses gather round the middle: two rings, filled from the inside out.
  const spots: [number, number][] = [];
  for (let i = 0; i < 6; i++) spots.push([Math.cos(i * 1.05 + 0.4) * 14, 3 + Math.sin(i * 1.05 + 0.4) * 6.4]);
  for (let i = 0; i < 9; i++) spots.push([Math.cos(i * 0.698) * 23, 4 + Math.sin(i * 0.698) * 11]);
  const count = Math.min(spots.length, 3 + size);
  const items: { y: number; draw: () => void }[] = [{ y: 3.5, draw: () => centrepiece(p.at(0, 3.5), s) }];
  spots.slice(0, count).forEach(([x, y], i) => {
    const px = x + (random() - 0.5) * 3;
    const py = y + (random() - 0.5) * 2;
    const roll = random();
    const inner = i < 6;
    items.push({
      y: py,
      draw: () => {
        const q = p.at(px, py + 2);
        const tone = {
          ...s,
          wall: mix(s.wall, 0xffffff, roll * 0.2),
          roof: mix(s.roof, 0x2a2030, (1 - roll) * 0.22),
        };
        if (era >= 7 && inner && i < size / 2) glassTower(q, 6 + roll * 2, 15 + roll * 12, era >= 8);
        else if (era >= 5 && i % 2 === 0)
          block(q, 7 + roll * 2, 9 + roll * 8, mix(0xcabfae, s.wall, 0.5), era >= 7 ? 0x8fc4d8 : 0xf6d98a);
        else if (era >= 4 && i % 5 === 1) works(q.at(0, 0, 0.85));
        else
          house(q, 7.4 + roll * 2.4 + Math.min(era, 4) * 0.25, 5 + roll * 2 + Math.min(era, 4) * 0.6, tone);
      },
    });
  });
  for (const item of items.sort((a, b) => a.y - b.y)) item.draw();
  if (walls) {
    p.curve(-27, 4, 0, 30, 27, 4, 4.4, stone);
    for (const x of [-15, 15]) p.box(x - 3, 6, 6, 11, stone, 0.4);
    p.box(-4.6, 9, 9.2, 11, light(stone, 0.12), 0.4).box(-2, 14, 4, 6, 0x4a3524, 1.4);
  }
  p.bar([22, -4, 22, -20], 1, 0x5a4632).poly([22, -20, 32, -17.4, 22, -13.4], flag);
}
