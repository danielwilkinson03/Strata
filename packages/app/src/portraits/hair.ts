/** Hair, wigs, beards and moustaches, drawn for the head in `face.ts`. */
import { type Face, WIDE } from './face.ts';
import {
  between,
  curls,
  type Defs,
  dark,
  fill,
  light,
  line,
  type Pt,
  ribbon,
  shape,
  shine,
  soft,
  strands,
  stroke,
} from './paint.ts';

/** What lies behind the head, and what lies on it. */
export interface Layers {
  back?: string;
  front?: string;
}
export type Draw = (d: Defs, f: Face) => Layers;

const tones = (c: string): string[] => {
  // Black hair shines less than fair hair.
  const s = 0.45 + shine(c) * 0.55;
  return [dark(c, 0.5), dark(c, 0.25), light(c, 0.17 * s), light(c, 0.36 * s)];
};

/** A mass of hair: its outline, and the lines along which it falls. */
export function mass(
  d: Defs,
  colour: string,
  path: string,
  guides: readonly (readonly Pt[])[],
  count: number,
  seed = 1,
  width = 1.3,
): string {
  const xs = guides.flat().map((p) => p[0]);
  const fall = strands(guides, count, tones(colour), { width, seed, loose: 2, opacity: 0.7 });
  return (
    fill(
      path,
      d.along([Math.min(...xs), 0], [Math.max(...xs), 20], light(colour, 0.08), colour, dark(colour, 0.5)),
    ) + d.inside(path, soft(stroke(path, dark(colour, 0.7), 8, { opacity: '0.4' }), 4) + fall)
  );
}

interface Crop {
  /** How thick it lies on the head. */
  high?: number;
  /** How far the forehead is bare. */
  bare?: number;
  /** How far it hangs down beside the ear. */
  down?: number;
  /** Which way it is combed: back over the head, forward, or to the side. */
  way?: 'back' | 'fringe' | 'side';
}
/** Hair that covers the head down to the ears. */
export const crop =
  (colour: string, { high = 0, bare = 0, down = 0, way = 'back' }: Crop = {}): Draw =>
  (d, f) => {
    const w = (f.wide ?? 0) * WIDE;
    const h = high * 14;
    const outer: Pt[] = [
      [90 - w, 148 + down * 20],
      [86 - w - h * 0.4, 118],
      [94 - h * 0.5, 82 - h * 0.4],
      [122, 58 - h * 0.9],
      [160, 51 - h],
      [198 + h * 0.3, 66 - h * 0.7],
      [218 + w + h * 0.6, 100],
      [221 + w + h * 0.6, 138],
      [219 + w + h * 0.3, 160 + down * 26],
    ];
    const b = bare * 20;
    const inner: Pt[] =
      way === 'fringe'
        ? [
            [94 - w, 150 + down * 14],
            [97 - w * 0.6, 126],
            [104, 113 - b],
            [122, 113 - b],
            [146, 111 - b],
            [172, 110 - b],
            [192, 116 - b * 0.6],
            [200 + w, 136],
            [203 + w, 164 + down * 22],
          ]
        : [
            [94 - w, 150 + down * 14],
            [97 - w * 0.6, 128],
            [101, 108 - b * 0.4],
            [116, 94 - b],
            [140, 91 - b * 0.8],
            [168, 92 - b],
            [189, 105 - b],
            [199 + w, 130],
            [203 + w, 166 + down * 22],
          ];
    const path = ribbon(inner, outer);
    const guides: Pt[][] =
      way === 'side'
        ? [
            [inner[0]!, [92 - w, 122], [104, 88 - h * 0.6], [120, 64 - h * 0.8]],
            [inner[2]!, [112, 82 - b], [134, 66 - h * 0.9], [166, 56 - h]],
            [inner[3]!, [136, 80 - b], [170, 72 - h * 0.6], [206, 88 - h * 0.4]],
            [inner[4]!, [166, 84 - b], [198, 96], [216 + w, 124]],
            [inner[5]!, [190, 96 - b], [208 + w, 120], [218 + w, 158 + down * 22]],
            [inner[7]!, [202 + w, 146], [206 + w, 158], [208 + w, 168 + down * 24]],
          ]
        : inner.map((p, i) => {
            const q = outer[i]!;
            const m = between([p], [q], 0.5)[0]!;
            return [p, [m[0] + (way === 'fringe' ? -4 : 3), m[1] - 2] as const, q];
          });
    // Hair throws a small shadow on the forehead.
    const under = soft(stroke(line(inner), dark(f.skin, 0.7), 6, { opacity: '0.4' }), 2);
    return { front: under + mass(d, colour, path, guides, way === 'side' ? 120 : 170, 3, 1.4) };
  };

/** Tight or loose curls over the head. */
export const curly =
  (colour: string, { high = 0, bare = 0, down = 0, size = 8, loose = false } = {}): Draw =>
  (_, f) => {
    const w = (f.wide ?? 0) * WIDE;
    const h = high * 14;
    const b = bare * 20;
    const pts: Pt[] = [
      [88 - w, 152 + down * 18],
      [83 - w - h * 0.6, 118],
      [90 - h * 0.6, 80 - h * 0.4],
      [118, 56 - h * 0.9],
      [160, 48 - h],
      [200 + h * 0.4, 62 - h * 0.7],
      [223 + w + h * 0.8, 100],
      [227 + w + h * 0.8, 140],
      [222 + w + h * 0.5, 166 + down * 40],
      [206 + w, 166 + down * 34],
      [202 + w, 134],
      [190, 112 - b],
      [165, 101 - b],
      [138, 100 - b],
      [114, 103 - b],
      [100, 114 - b * 0.4],
      [96 - w, 134],
    ];
    return {
      front:
        soft(stroke(line(pts.slice(9)), dark(f.skin, 0.7), 6, { opacity: '0.4' }), 2) +
        fill(line(pts, true), dark(colour, 0.5)) +
        curls(pts, loose ? size * 1.3 : size, colour, 5),
    };
  };

/** Hair that hangs behind the head to the shoulders or below. */
export const long =
  (colour: string, { to = 262, wide = 0, wave = 0 } = {}): Draw =>
  (d) => {
    const w = wide * 14;
    const v = wave * 6;
    const path = shape(
      [150, 56],
      [100 - w * 0.4, 74],
      [80 - w, 120],
      [78 - w - v, 170],
      [84 - w + v, 210],
      [72 - w, to, 1],
      [120, to + 8],
      [190, to + 8],
      [240 + w, to, 1],
      [228 + w - v, 212],
      [232 + w + v, 168],
      [228 + w, 112],
      [200 + w * 0.4, 70],
    );
    const fall = (x: number, s: number): Pt[] => [
      [150 + (x - 150) * 0.5, 66],
      [x, 120],
      [x + s * v, 170],
      [x - s * v, 212],
      [x + s * 6, to + 4],
    ];
    const guides = [82 - w, 104, 150, 200, 228 + w].map((x) => fall(x, x < 150 ? -1 : 1));
    return { back: mass(d, colour, path, guides, 130, 7, 1.6) };
  };

/** A great wig of long curls, parted in the middle. */
export const wig =
  (colour: string): Draw =>
  (_d) => {
    const fall = (pts: Pt[], seed: number): string =>
      fill(line(pts, true), dark(colour, 0.5)) + curls(pts, 11, colour, seed);
    const behind: Pt[] = [
      [90, 100],
      [56, 170],
      [44, 250],
      [66, 318],
      [120, 326],
      [200, 326],
      [262, 316],
      [270, 244],
      [250, 160],
      [214, 96],
    ];
    const left: Pt[] = [
      [146, 58],
      [112, 42],
      [78, 62],
      [58, 112],
      [50, 180],
      [44, 250],
      [62, 300],
      [88, 290],
      [92, 232],
      [90, 176],
      [95, 128],
      [116, 96],
      [140, 84],
    ];
    const right: Pt[] = [
      [140, 58],
      [176, 38],
      [220, 56],
      [248, 104],
      [262, 176],
      [272, 250],
      [256, 306],
      [222, 296],
      [214, 232],
      [210, 176],
      [206, 128],
      [184, 96],
      [152, 84],
    ];
    const part = strands(
      [
        [
          [142, 88],
          [140, 62],
          [112, 48],
        ],
        [
          [144, 88],
          [150, 60],
          [182, 46],
        ],
      ],
      26,
      tones(colour),
      { width: 2 },
    );
    return {
      back:
        fill(line(behind, true), dark(colour, 0.55)) +
        soft(stroke(line(behind, true), dark(colour, 0.7), 8, { opacity: '0.5' }), 4),
      front:
        soft(
          stroke(
            line([
              [96, 170],
              [98, 128],
              [118, 98],
              [144, 88],
              [182, 98],
              [202, 128],
              [206, 180],
            ]),
            '#24100f',
            8,
            { opacity: '0.45' },
          ),
          4,
        ) +
        fall(left, 6) +
        fall(right, 7) +
        part,
    };
  };

interface BeardShape {
  /** 0 is a short beard along the jaw, 1 reaches the chest. */
  long?: number;
  wide?: number;
  tip?: 'round' | 'point' | 'square' | 'fork';
  curled?: boolean;
  /** Without hair on the cheeks. */
  chin?: boolean;
  /** Along the jaw only, with a shaved lip. */
  lip?: boolean;
  /** Thin enough to see the skin. */
  thin?: number;
}
export const beard =
  (
    colour: string,
    {
      long: l = 0,
      wide = 0,
      tip = 'round',
      curled = false,
      chin = false,
      lip = false,
      thin = 0,
    }: BeardShape = {},
  ): Draw =>
  (d, f) => {
    const w = (f.wide ?? 0) * WIDE;
    const j = (f.jaw ?? 0) * 5;
    const c = (f.chin ?? 0) * 7;
    const y = 246 + c + l * 62;
    const v = wide * 12;
    const ends: Pt[] =
      tip === 'point'
        ? [
            [118 - v * 0.4, 238 + c + l * 26],
            [134, y + 3, 1],
            [158 + v * 0.4, 236 + c + l * 26],
          ]
        : tip === 'square'
          ? [
              [100 - v, y - 5],
              [108 - v, y + 2],
              [134, y + 4],
              [168 + v, y + 2],
              [178 + v, y - 6],
            ]
          : tip === 'fork'
            ? [
                [106 - v, y - 12],
                [118, y + 2, 1],
                [136, y - 14, 1],
                [156, y + 2, 1],
                [172 + v, y - 14],
              ]
            : [
                [104 - v * 0.7, 230 + c + l * 40],
                [118 - v * 0.3, y],
                [138, y + 5],
                [160 + v * 0.3, y],
                [178 + v * 0.7, 230 + c + l * 40],
              ];
    const outer: Pt[] = chin
      ? [
          [112, 217],
          [110 - v * 0.3, 230 + c],
          ...ends.slice(ends.length > 3 ? 1 : 0, ends.length > 3 ? -1 : undefined),
          [160 + v * 0.3, 230 + c],
          [158, 216],
        ]
      : [
          [93 - w, 146],
          [91 - w - j * 0.4, 186],
          [96 - w - j - v * 0.4, 212 + c * 0.6],
          ...ends,
          [196 + j + v * 0.6, 218 + c * 0.6],
          [210 + w + j * 0.5, 190],
          [213 + w, 148],
        ];
    const inner: Pt[] = chin
      ? [
          [150, 218],
          [134, 221],
          [120, 218],
        ]
      : [
          [204 + w, 150],
          [199 + w, 182],
          [182, 198],
          [162, 202],
          [152, 196],
          [130, 195],
          [114, 197],
          [106, 203],
          [98 - w * 0.6, 190],
          [97 - w, 150],
        ];
    if (lip) inner.splice(2, 6, [186, 206], [166, 222], [148, 227], [130, 227], [115, 221], [106, 209]);
    const all = [...outer, ...inner];
    const path = line(all, true);
    const solidity = String(1 - thin * 0.55);
    if (curled)
      return {
        front: `<g opacity="${solidity}">${fill(path, dark(colour, 0.5))}${curls(all, 6.4, colour, 11)}</g>`,
      };
    const low = nine(outer);
    const top = chin
      ? low.map((_, i): Pt => [114 + i * 5.4, 218])
      : low.map(
          (_, i): Pt => [
            96 + i * 13.2,
            (lip
              ? [170, 202, 218, 226, 228, 226, 218, 202, 166]
              : [170, 198, 206, 212, 214, 212, 206, 194, 166])[i]!,
          ],
        );
    const guides = top.map((p, i) => {
      const q = low[i]!;
      return [p, [(p[0] + q[0]) / 2 + (i < 4 ? -2 : 2), (p[1] + q[1]) / 2 + 3] as Pt, q];
    });
    return {
      front:
        `<g opacity="${solidity}">` +
        soft(fill(path, dark(colour, 0.35), { opacity: '0.6' }), 2) +
        mass(d, colour, path, guides, chin ? 60 : 150, 13, 1.3) +
        '</g>',
    };
  };
/** Nine points spread over a line, for guides from left to right. */
const nine = (pts: readonly Pt[]): Pt[] =>
  Array.from({ length: 9 }, (_, i): Pt => {
    const t = (i / 8) * (pts.length - 1);
    const k = Math.min(pts.length - 2, Math.floor(t));
    return between([pts[k]!], [pts[k + 1]!], t - k)[0]!;
  });

interface MoustacheShape {
  thick?: number;
  /** How far it reaches past the mouth. */
  long?: number;
  /** Ends that turn up are above 0, and hanging ones below. */
  up?: number;
}
export const moustache =
  (colour: string, { thick = 0.5, long: l = 0.3, up = 0 }: MoustacheShape = {}): Draw =>
  (d, f) => {
    const y = 200 + (f.noseLong ?? 0) * 2.6 + (f.chin ?? 0);
    const t = 3 + thick * 6;
    const left: Pt = [109 - l * 18, y + 6 - up * 13, 1];
    const right: Pt = [160 + l * 22, y + 6 - up * 13, 1];
    const path = line(
      [
        left,
        [114 - l * 5, y + 1 - up * 1.5],
        [122, y - t * 0.55],
        [129, y - t * 0.35],
        [138, y - t * 0.6],
        [152 + l * 5, y + 0.5 - up * 1.5],
        right,
        [152 + l * 6, y + t * 0.75],
        [140, y + t * 0.62],
        [129.5, y + t * 0.25],
        [120, y + t * 0.62],
        [112 - l * 5, y + t * 0.75],
      ],
      true,
    );
    const guide = (side: 1 | -1, k: number): Pt[] => {
      const end = side < 0 ? left : right;
      return [
        [129 + side * 1.5, y - t * 0.3 + k * t * 0.6],
        [129 + side * (side < 0 ? 9 : 13), y - t * 0.4 + k * t],
        [129 + side * (side < 0 ? 15 : 24), y + k * t * 0.7 - up * 1.2],
        [end[0], end[1]],
      ];
    };
    const hairs =
      strands([guide(-1, 0), guide(-1, 1)], 14 + thick * 14, tones(colour), { seed: 17, loose: 0.7 }) +
      strands([guide(1, 0), guide(1, 1)], 18 + thick * 16, tones(colour), { seed: 18, loose: 0.7 });
    return {
      front:
        soft(fill(path, dark(f.skin, 0.7), { opacity: '0.45', transform: 'translate(1 2.5)' }), 2) +
        fill(path, d.along([105, 0], [165, 8], light(colour, 0.06), dark(colour, 0.35))) +
        hairs,
    };
  };

/** Whiskers down the cheeks. */
export const whiskers =
  (colour: string, big = 0.5): Draw =>
  (d, f) => {
    const w = (f.wide ?? 0) * WIDE;
    const near = shape(
      [204 + w, 138],
      [213 + w, 150],
      [214 + w + big * 6, 190],
      [198 + w, 214 + big * 8],
      [180 + w, 208 + big * 4],
      [186 + w - big * 4, 192],
      [196 + w - big * 3, 176],
    );
    const far = shape(
      [93 - w, 140],
      [98 - w, 172],
      [105 - w, 200 + big * 6],
      [97 - w - big * 2, 206 + big * 5],
      [90 - w - big * 2, 178],
      [90 - w, 150],
    );
    return {
      front:
        mass(
          d,
          colour,
          near,
          [
            [
              [204 + w, 142],
              [198 + w, 180],
              [184 + w, 208 + big * 5],
            ],
            [
              [212 + w, 146],
              [214 + w + big * 4, 186],
              [200 + w, 214 + big * 8],
            ],
          ],
          40,
          21,
        ) +
        mass(
          d,
          colour,
          far,
          [
            [
              [93 - w, 142],
              [92 - w, 176],
              [98 - w, 206 + big * 5],
            ],
            [
              [97 - w, 144],
              [99 - w, 176],
              [104 - w, 202 + big * 5],
            ],
          ],
          20,
          22,
        ),
    };
  };
