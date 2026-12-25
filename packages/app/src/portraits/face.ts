/**
 * The face. Every head is turned a little to the left of the picture and lit from there, so hats, hair and
 * beards drawn for one head fit all of them.
 */
import {
  type Defs,
  dark,
  dice,
  fill,
  group,
  light,
  line,
  mix,
  oval,
  type Pt,
  shape,
  soft,
  stroke,
} from './paint.ts';

export const MOODS = ['calm', 'pleased', 'wary', 'angry'] as const;
export type Mood = (typeof MOODS)[number];

/** How far a wide face reaches out on each side. Hair and beards follow it. */
export const WIDE = 7;

export interface Face {
  skin: string;
  iris?: string;
  /** Colour of the eyebrows. */
  brow: string;
  /** 0 is about twenty years old, and 1 about seventy. */
  age?: number;
  /** All of these are 0 for an average face and go from about -1 to 1. */
  wide?: number;
  jaw?: number;
  chin?: number;
  /** Full cheeks above 0, hollow ones below. */
  cheeks?: number;
  noseLong?: number;
  noseWide?: number;
  /** A bump on the bridge of the nose. */
  hook?: number;
  lips?: number;
  eyes?: number;
  bushy?: number;
  /** Eyelids without a deep fold. */
  smooth?: boolean;
  /** Painted lines round the eyes, and coloured lips. */
  kohl?: string;
  rouge?: string;
  woman?: boolean;
}

interface Look {
  /** How far the inner and outer ends of the eyebrows go up. */
  inner: number;
  outer: number;
  /** How far the eyes are open, and how far the lower lid is pushed up. */
  open: number;
  squint: number;
  /** How far the corners of the mouth go up, and how much wider it is. */
  corner: number;
  wide: number;
}
const LOOKS: Record<Mood, Look> = {
  calm: { inner: 0, outer: 0, open: 1, squint: 0, corner: 0.4, wide: 0 },
  pleased: { inner: 1.5, outer: 1, open: 0.86, squint: 1.6, corner: 5, wide: 3.5 },
  wary: { inner: -1.5, outer: 2.5, open: 0.7, squint: 1.2, corner: -1.6, wide: -1.5 },
  angry: { inner: -6, outer: 3.5, open: 0.92, squint: 1, corner: -4.2, wide: 1 },
};

/** The edge of the face, from the top of the head and round by the left. */
export function outline(f: Face): Pt[] {
  const { wide = 0, jaw = 0, chin = 0, cheeks = 0 } = f;
  const slim = f.woman ? 1 : 0;
  const w = wide * WIDE;
  const j = jaw * 9 - slim * 5;
  const c = cheeks * 6;
  const y = chin * 8 - slim * 3;
  return [
    [152, 64],
    [113, 78],
    [95 - w * 0.6, 108],
    [93 - w, 134],
    [96 - w * 0.8, 150],
    [91.5 - w, 169],
    [94 - w - c * 0.8, 186],
    [101 - w - j * 0.7 - c, 209],
    [115 - j * 0.6, 230 + y],
    [135, 238 + y],
    [156 + j * 0.4, 236 + y],
    [186 + j + c, 218 + y * 0.5],
    [204 + w + j * 0.7 + c * 0.5, 190],
    [208 + w, 164],
    [211 + w, 130],
    [201 + w * 0.5, 92],
    [181, 72],
  ];
}

const EYES = [
  { x: 113.5, y: 154, half: 11.5, side: -1 },
  { x: 163, y: 153, half: 13.5, side: 1 },
] as const;

function eye(d: Defs, f: Face, m: Look, e: (typeof EYES)[number], shut: boolean): string {
  const { skin, iris = '#4a2c17', eyes = 0, age = 0.4, smooth = false, woman = false } = f;
  const { x, y, half, side } = e;
  const line1 = dark(skin, 0.82);
  const tall = (7 + eyes * 1.6 + (woman ? 0.8 : 0) - age * 0.8 - (smooth ? 1 : 0)) * m.open;
  const inn: Pt = [x - side * half, y + 1.8, 1];
  const out: Pt = [x + side * half, y - (smooth || woman ? 1.4 : 0.4), 1];
  const up = (k: number): Pt[] => [
    inn,
    [x - side * half * 0.45, y - tall * 0.78 * k],
    [x + side * half * 0.25, y - tall * k],
    [x + side * half * 0.75, y - tall * 0.62 * k],
    out,
  ];
  const low = 3.9 + eyes * 0.6 - m.squint;
  const down: Pt[] = [out, [x + side * half * 0.4, y + low], [x - side * half * 0.3, y + low * 0.95], inn];
  const lid = (off: number): string =>
    line(
      up(1).map(
        ([px, py], i): Pt => [px + (i === 4 ? side * 1.5 : 0), py - off * [0.5, 1, 1.05, 0.9, 0.3][i]!],
      ),
    );
  if (shut) {
    const closed: Pt[] = [inn, [x - side * half * 0.4, y + 3.4], [x + side * half * 0.4, y + 3.6], out];
    return (
      fill(line([...up(1.15), ...down.slice(1)], true), mix(skin, dark(skin, 0.5), 0.28)) +
      stroke(line(closed), f.kohl ?? line1, f.kohl ? 3 : 2.1) +
      (smooth ? '' : stroke(lid(3), dark(skin, 0.6), 0.9, { opacity: '0.5' }))
    );
  }
  const ball = line([...up(1), ...down.slice(1, 3)], true);
  // The head is turned away a little, so the eyes turn back to look at whoever is watching.
  const gx = x + 1.9;
  const gy = y - tall * 0.3 + 0.6;
  const r = 5.7 + eyes * 0.3;
  const seen =
    fill(ball, d.along([x, y - 8], [x, y + 5], '#a59488', '#efe6da', '#e8dacb')) +
    oval(gx, gy, r, r, dark(iris, 0.55)) +
    oval(
      gx,
      gy,
      r - 0.9,
      r - 0.9,
      d.around(gx - 0.5, gy + 2.5, r, light(iris, 0.35), iris, dark(iris, 0.4)),
    ) +
    oval(gx, gy, 2.5, 2.5, '#0d0709') +
    soft(stroke(line(up(1)), '#2a1512', 3.4, { opacity: '0.55' }), 2) +
    oval(gx - 2.1, gy - 2.2, 1.45, 1.35, '#fffdf6') +
    oval(gx + 1.9, gy + 2, 0.7, 0.7, '#ffffff', { opacity: '0.45' }) +
    oval(inn[0] + side * 1.4, inn[1] - 0.3, 1.8, 1.4, '#c98b7c', { opacity: '0.8' });
  const lash = woman || f.kohl ? 2.7 : 2.1;
  const wing: Pt = [out[0] + side * (f.kohl ? 9 : woman ? 2.6 : 0.6), out[1] + (f.kohl ? 0.6 : -0.6)];
  return (
    d.inside(ball, seen) +
    (smooth
      ? stroke(lid(2.6), dark(skin, 0.6), 0.8, { opacity: '0.35' })
      : stroke(lid(4.2 + age), dark(skin, 0.65), 1.1, { opacity: '0.6' })) +
    stroke(line([...up(1), wing]), f.kohl ?? line1, lash) +
    (f.kohl
      ? stroke(line([wing, [x, y + low + 0.6], inn]), f.kohl, 1.5)
      : stroke(line(down), dark(skin, 0.6), 0.9, { opacity: '0.6' })) +
    stroke(line(down.map(([px, py]): Pt => [px, py + 1.7])), light(skin, 0.4), 0.9, { opacity: '0.35' })
  );
}

function brow(f: Face, m: Look, e: (typeof EYES)[number], seed: number): string {
  const { bushy = 0, woman = false, age = 0.4 } = f;
  const { x, y, half, side } = e;
  const t = (woman ? 1.7 : 2.7) + bushy * 1.3;
  const top = y - 14.5 - (woman ? 2 : 0) + age * 0.6;
  const at = (k: number): Pt => {
    // k goes from 0 at the nose to 1 at the temple.
    const lift = m.inner * (1 - k) + m.outer * k + Math.sin(k * Math.PI * 0.9) * (3.2 + (woman ? 1.4 : 0));
    return [x + side * (-half - 1.5 + k * (half * 2 + 5)), top + 3 + k * 1.2 - lift];
  };
  const ks = [0, 0.3, 0.62, 1];
  const upper = ks.map((k): Pt => [at(k)[0], at(k)[1] - t * [0.6, 1, 0.9, 0.1][ks.indexOf(k)]!]);
  const under = ks.map((k): Pt => [at(k)[0], at(k)[1] + t * [0.9, 0.8, 0.4, 0.1][ks.indexOf(k)]!]);
  const roll = dice(seed);
  let hairs = '';
  for (let i = 0; i < 16; i++) {
    const k = i / 16;
    const [px, py] = at(k);
    const h = t * (1.3 - k * 0.7);
    hairs += line([
      [px, py + h * 0.6 + roll()],
      [px + side * (2.6 + roll() * 2), py - h * (0.7 + roll() * 0.4) + k * 2.4],
    ]);
  }
  return (
    fill(line([...upper, ...under.reverse()], true), f.brow, { opacity: '0.8' }) +
    stroke(hairs, mix(f.brow, dark(f.brow, 0.4), 0.5), 0.8, { opacity: '0.7' })
  );
}

function nose(f: Face): string {
  const { skin, noseLong = 0, noseWide = 0, hook = 0, age = 0.4, woman = false } = f;
  const s = dark(skin, 0.5);
  const w = noseWide * 3.4 - (woman ? 1.6 : 0);
  const y = 187 + noseLong * 4.5;
  const h = hook * 3;
  const side: Pt[] = [
    [137, 148],
    [134.5 - h * 0.4, 162],
    [131, 177 + noseLong * 3],
    [136, 184 + noseLong * 4],
    [146 + w, y - 3],
    [146, 172],
    [146, 154],
  ];
  return (
    // The side away from the light, and the shadow the nose throws.
    soft(fill(line(side, true), s, { opacity: '0.42' }), 2) +
    soft(
      fill(
        shape(
          [116 - w * 0.6, y + 1],
          [128, y + 6],
          [146 + w, y + 2],
          [143, y + 10],
          [128, y + 11],
          [118, y + 7],
        ),
        s,
        { opacity: '0.5' },
      ),
      2,
    ) +
    soft(
      stroke(
        line([
          [128 - h, 156],
          [126 - h * 0.7, 168],
          [124.5, 180 + noseLong * 3],
        ]),
        light(skin, 0.75),
        4.2,
        { opacity: '0.55' },
      ),
      2,
    ) +
    soft(oval(123.5, y - 5.5, 3.6, 3.2, light(skin, 0.85), { opacity: '0.7' }), 2) +
    // The far edge, tip and wings.
    stroke(
      line([
        [122.5 - h * 0.4, 153],
        [120.5 - h * 1.5, 164],
        [117.5 - h * 0.4, 177 + noseLong * 3],
        [115.6 - w * 0.5, y - 5],
        [118.5 - w * 0.4, y + 0.5],
      ]),
      dark(skin, 0.62),
      1.15,
      { opacity: '0.62' },
    ) +
    stroke(
      line([
        [118.5 - w * 0.4, y + 0.5],
        [124, y + 1.4],
        [129, y + 4],
        [134.5, y + 1.6],
      ]),
      dark(skin, 0.72),
      1.3,
      { opacity: '0.7' },
    ) +
    stroke(
      line([
        [140.5 + w, y - 9],
        [146 + w, y - 4.5],
        [145.5 + w, y + 0.6],
        [139 + w * 0.6, y + 1.8],
      ]),
      dark(skin, 0.72),
      1.4,
      { opacity: '0.75' },
    ) +
    fill(
      shape(
        [134 + w * 0.4, y + 1.2],
        [138 + w * 0.7, y - 1.5],
        [142 + w * 0.8, y + 0.4],
        [138 + w * 0.6, y + 2.4],
      ),
      dark(skin, 0.85),
      { opacity: '0.85' },
    ) +
    fill(
      shape([118.5 - w * 0.3, y + 0.4], [121.5, y - 0.8], [124, y + 1.2], [121, y + 1.8]),
      dark(skin, 0.85),
      { opacity: '0.7' },
    ) +
    (age > 0.75
      ? stroke(
          line([
            [127, 146],
            [131, 149],
          ]),
          dark(skin, 0.6),
          1,
          { opacity: '0.4' },
        )
      : '')
  );
}

function mouth(d: Defs, f: Face, m: Look): string {
  const { skin, lips = 0, noseLong = 0, chin = 0, woman = false, age = 0.4 } = f;
  const y = 208 + noseLong * 1.8 + chin * 1.5;
  const full = 1 + lips * 0.45 + (woman ? 0.12 : 0) - age * 0.12;
  const colour = f.rouge ?? mix(skin, '#a03a35', woman ? 0.42 : 0.27);
  const l: Pt = [112.5 - m.wide * 0.7, y - m.corner, 1];
  const r: Pt = [155 + m.wide, y + 0.4 - m.corner, 1];
  const seam: Pt[] = [
    l,
    [121, y - m.corner * 0.2],
    [131, y + 1 + m.corner * 0.12],
    [143, y - m.corner * 0.15],
    r,
  ];
  const upper = line(
    [
      l,
      [121, y - 4.6 * full],
      [127, y - 5.9 * full],
      [130.5, y - 4.7 * full],
      [135, y - 5.7 * full],
      [145, y - 3.6 * full],
      r,
      ...seam.slice(1, 4).reverse(),
    ],
    true,
  );
  const lower = line(
    [l, ...seam.slice(1, 4), r, [146, y + 6 * full], [132, y + 8.4 * full], [120, y + 5.4 * full]],
    true,
  );
  const s = dark(skin, 0.5);
  return (
    soft(
      fill(
        shape(
          [118, y + 9 * full],
          [132, y + 12 * full],
          [149, y + 8 * full],
          [140, y + 15 * full],
          [125, y + 15 * full],
        ),
        s,
        { opacity: '0.5' },
      ),
      2,
    ) +
    fill(lower, d.along([120, y], [146, y + 9], light(colour, 0.12), colour, dark(colour, 0.25))) +
    fill(upper, d.along([118, y], [150, y], dark(colour, 0.16), dark(colour, 0.36))) +
    soft(oval(127, y + 4.4 * full, 5.5, 1.5, light(colour, 0.75), { opacity: '0.6' }), 2) +
    stroke(line(seam), dark(colour, 0.75), 1.6) +
    // The corners fold when a mouth smiles or turns down.
    stroke(
      line([
        [r[0] + 0.5, r[1] - 2.4],
        [r[0] + 2.2, r[1] + 0.4],
        [r[0] + 0.8, r[1] + 3],
      ]),
      dark(skin, 0.6),
      1.1,
      { opacity: String(0.3 + Math.min(0.4, Math.abs(m.corner) * 0.09)) },
    ) +
    stroke(
      line([
        [l[0] - 0.4, l[1] - 2],
        [l[0] - 1.6, l[1] + 0.6],
        [l[0] - 0.4, l[1] + 2.6],
      ]),
      dark(skin, 0.6),
      1,
      { opacity: '0.4' },
    )
  );
}

function lines(f: Face, m: Look): string {
  const { skin, age = 0.4, cheeks = 0 } = f;
  const c = dark(skin, 0.58);
  const out: string[] = [];
  const put = (pts: Pt[], width: number, opacity: number) =>
    opacity > 0.04 &&
    out.push(
      stroke(line(pts), c, width, { opacity: String(Math.round(Math.min(0.75, opacity) * 100) / 100) }),
    );
  const smile = Math.max(0, m.corner) / 5;
  const cross = Math.max(0, -m.inner) / 6;
  // From the nose to the mouth.
  const fold = 0.08 + age * 0.4 + smile * 0.35 + cross * 0.2;
  put(
    [
      [149, 184],
      [157 + smile * 2, 194],
      [160.5 + smile * 3, 207],
    ],
    1.5,
    fold,
  );
  put(
    [
      [113, 188],
      [106 - smile * 2, 197],
      [105.5 - smile * 2, 208],
    ],
    1.2,
    fold * 0.8,
  );
  // Under the eyes, and beside them.
  put(
    [
      [153, 163.5],
      [163, 166.5],
      [173, 163],
    ],
    1.2,
    age * 0.55 + smile * 0.25,
  );
  put(
    [
      [106, 163.5],
      [113, 166],
      [121, 163],
    ],
    1.1,
    age * 0.5 + smile * 0.25,
  );
  if (age > 0.55 || smile) {
    const o = (age - 0.45) * 0.7 + smile * 0.25;
    put(
      [
        [181, 150],
        [187, 147.5],
      ],
      0.9,
      o,
    );
    put(
      [
        [181.5, 153.5],
        [188.5, 154],
      ],
      0.9,
      o,
    );
    put(
      [
        [180.5, 157],
        [187, 160],
      ],
      0.9,
      o,
    );
  }
  // Across the forehead, and between the eyebrows.
  put(
    [
      [108, 124],
      [130, 121],
      [160, 122],
      [182, 126],
    ],
    1.1,
    (age - 0.45) * 0.7,
  );
  put(
    [
      [112, 115],
      [135, 112],
      [165, 113],
      [178, 116],
    ],
    1,
    (age - 0.6) * 0.7,
  );
  put(
    [
      [131, 132],
      [132.5, 139],
      [131, 144],
    ],
    1.4,
    cross * 0.65 + (age - 0.5) * 0.4,
  );
  put(
    [
      [141, 131],
      [139.5, 138],
      [142, 144],
    ],
    1.4,
    cross * 0.65 + (age - 0.5) * 0.4,
  );
  // Hollow cheeks.
  const hollow = Math.max(0, -cheeks);
  return (
    out.join('') +
    (hollow
      ? soft(
          fill(shape([190, 178], [176, 192], [168, 212], [180, 208], [196, 190]), dark(skin, 0.5), {
            opacity: String(0.5 * hollow),
          }),
          4,
        ) +
        soft(
          fill(shape([96, 182], [103, 193], [106, 207], [99, 200]), dark(skin, 0.5), {
            opacity: String(0.45 * hollow),
          }),
          4,
        )
      : '')
  );
}

/** The ear on the near side. Many hats and much hair cover it. */
export function ear(f: Face): string {
  const x = (f.wide ?? 0) * WIDE;
  const { skin } = f;
  return group(
    fill(
      shape([206, 150], [213, 141], [223, 143], [225, 156], [219, 172], [212, 183], [206, 180]),
      mix(skin, dark(skin, 0.5), 0.32),
    ) +
      stroke(
        line([
          [210, 150],
          [217, 147],
          [220, 156],
          [215, 168],
          [211, 174],
        ]),
        dark(skin, 0.62),
        1.4,
        { opacity: '0.7' },
      ) +
      stroke(
        line([
          [211, 158],
          [215, 162],
          [211, 168],
        ]),
        dark(skin, 0.68),
        1.6,
        { opacity: '0.6' },
      ),
    { transform: `translate(${x - 2.5} 0)` },
  );
}

export function neck(d: Defs, f: Face): string {
  const { skin, woman = false } = f;
  const slim = woman ? 7 : 0;
  const chin = (f.chin ?? 0) * 5;
  const base = shape(
    [122 + slim, 205],
    [120 + slim, 250],
    [104, 263],
    [62, 276],
    [28, 300],
    [16, 326, 1],
    [294, 326, 1],
    [284, 300],
    [254, 276],
    [216, 262],
    [200 - slim, 250],
    [202 - slim, 190],
    [160, 180],
  );
  return (
    fill(base, d.along([100, 240], [215, 260], skin, mix(skin, dark(skin, 0.5), 0.3), dark(skin, 0.42))) +
    d.inside(
      base,
      soft(
        fill(
          shape(
            [112, 226],
            [136, 246 + chin],
            [168, 247 + chin],
            [206, 214],
            [214, 262],
            [186, 268],
            [150, 262 + chin],
            [122, 256],
          ),
          dark(skin, 0.62),
          { opacity: '0.72' },
        ),
        4,
      ) +
        soft(
          stroke(
            line([
              [196, 214],
              [178, 246],
              [158, 284],
            ]),
            dark(skin, 0.5),
            5,
            { opacity: '0.35' },
          ),
          2,
        ) +
        soft(
          stroke(
            line([
              [96, 285],
              [122, 280],
              [150, 288],
            ]),
            light(skin, 0.5),
            4,
            { opacity: '0.3' },
          ),
          2,
        ),
    )
  );
}

/** The parts of a face, so that a beard can go under the mouth, and hair over the eyebrows. */
export interface Parts {
  head: string;
  mouth: string;
}
export function face(d: Defs, f: Face, mood: Mood, seed: number, shut = false): Parts {
  const { skin, woman = false } = f;
  const m = LOOKS[mood];
  const edge = line(outline(f), true);
  const deep = dark(skin, 0.52);
  const warm = mix(skin, '#c0392f', 0.42);
  const shade =
    // The side away from the light, from the temple past the cheekbone to the jaw.
    soft(
      fill(
        shape(
          [192, 62],
          [186, 116],
          [184, 146],
          [192, 168],
          [182, 190],
          [170, 214],
          [160, 250],
          [240, 250],
          [240, 60],
        ),
        deep,
        { opacity: '0.5' },
      ),
      9,
    ) +
    soft(
      fill(
        shape([204, 80], [201, 130], [203, 170], [190, 206], [168, 232], [150, 244], [230, 250], [240, 80]),
        deep,
        { opacity: '0.5' },
      ),
      4,
    ) +
    // Below the jaw and lower lip, and in the hollows of the eyes.
    soft(
      fill(shape([100, 218], [122, 236], [150, 241], [182, 226], [190, 250], [100, 250]), deep, {
        opacity: '0.4',
      }),
      4,
    ) +
    soft(oval(116, 147, 14, 7.5, deep, { opacity: '0.4' }), 4) +
    soft(oval(161, 146, 17, 7.5, deep, { opacity: '0.46' }), 4) +
    soft(
      fill(shape([124, 142], [132, 139], [142, 142], [139, 156], [127, 156]), deep, { opacity: '0.3' }),
      4,
    ) +
    // Blood in the cheeks, nose and chin.
    soft(oval(106, 183, 10, 9, warm, { opacity: woman ? '0.5' : '0.32' }), 9) +
    soft(oval(172, 184, 15, 11, warm, { opacity: woman ? '0.55' : '0.36' }), 9) +
    soft(oval(126, 183, 9, 7, warm, { opacity: '0.28' }), 4) +
    // Light on the forehead, cheekbones, upper lip and chin.
    soft(oval(126, 108, 22, 17, light(skin, 0.7), { opacity: '0.55' }), 9) +
    soft(
      fill(shape([98, 166], [106, 170], [113, 176], [104, 180], [96, 176]), light(skin, 0.8), {
        opacity: '0.55',
      }),
      4,
    ) +
    soft(
      fill(shape([152, 171], [166, 172], [180, 166], [172, 179], [158, 180]), light(skin, 0.8), {
        opacity: '0.42',
      }),
      4,
    ) +
    soft(oval(130, 229 + (f.chin ?? 0) * 5, 9, 5, light(skin, 0.7), { opacity: '0.42' }), 4) +
    soft(
      stroke(
        line([
          [97, 110],
          [95, 134],
          [98, 150],
          [94, 170],
          [100, 200],
        ]),
        light(skin, 0.85),
        3,
        { opacity: '0.5' },
      ),
      2,
    );
  const head =
    fill(edge, d.along([92, 120], [212, 180], light(skin, 0.14), skin, mix(skin, deep, 0.35))) +
    d.inside(edge, shade + lines(f, m)) +
    stroke(line(outline(f).slice(3, 13)), dark(skin, 0.66), 1.1, { opacity: '0.5' }) +
    EYES.map((e) => eye(d, f, m, e, shut)).join('') +
    nose(f) +
    EYES.map((e, i) => brow(f, m, e, seed + i)).join('');
  return { head, mouth: mouth(d, f, m) };
}
