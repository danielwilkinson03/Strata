/** Crowns, helmets, turbans and hats. They sit on the head in `face.ts`, whose hairline is near y = 100. */
import { WIDE } from './face.ts';
import type { Draw, Layers } from './hair.ts';
import { crop, curly, long, mass } from './hair.ts';
import {
  beads,
  curls,
  type Defs,
  dark,
  dice,
  fill,
  GOLD,
  jewel,
  light,
  line,
  mix,
  oval,
  type Pt,
  pearl,
  ribbon,
  shape,
  soft,
  solid,
  strands,
  stroke,
  trace,
} from './paint.ts';

/** A line round the front of the head at a height. Seen from a little below, as in old portraits. */
export const rim = (y: number, out = 0): Pt[] => [
  [90 - out, y - 3],
  [104, y + 4 + out * 0.2],
  [130, y + 7 + out * 0.3],
  [160, y + 5 + out * 0.3],
  [190, y - 2],
  [214 + out, y - 13],
];
const lift = (pts: readonly Pt[], up: number, narrow = 0): Pt[] =>
  pts.map(([x, y, c]): Pt => [x + ((152 - x) / 62) * narrow, y - up, c]);
/** The shadow a hat throws on the forehead. */
const shadow = (y: number, out = 0): string =>
  soft(stroke(line(lift(rim(y, out - 3), -5)), '#24100f', 9, { opacity: '0.5' }), 4);
const over = (...parts: string[]): Layers => ({ front: parts.join('') });

/** A band round the head. */
export function band(d: Defs, y: number, tall: number, colour: string, metal = true, out = 1): string {
  return solid(
    d,
    ribbon(rim(y, out), lift(rim(y, out), tall, 1)),
    colour,
    90,
    214,
    metal ? 'metal' : 'cloth',
  );
}
const headTop = (y: number, top: number, wide = 0): Pt[] => [
  [90 - wide, y - 3],
  [88 - wide, y - 22],
  [100 - wide * 0.7, top + 22],
  [128, top + 3],
  [160, top],
  [193 + wide * 0.7, top + 12],
  [211 + wide, top + 12 + (y - 13 - top) * 0.42],
  [214 + wide, y - 13],
];
const dome = (y: number, top: number, wide = 0): string => ribbon(headTop(y, top, wide), rim(y, wide));

// ---- Egypt ----

export const cobra = (x: number, y: number, s = 1): string =>
  `<g transform="translate(${x} ${y}) scale(${s})">` +
  stroke('M0 0C-6 -8 8 -14 1 -24', dark(GOLD, 0.55), 8) +
  stroke('M0 0C-6 -8 8 -14 1 -24', GOLD, 5.6) +
  fill('M-5.5 -20C-9 -30 -5 -39 0 -41C5 -39 8 -30 5.5 -20C3 -14 -3 -14 -5.5 -20Z', dark(GOLD, 0.45)) +
  fill('M-4 -21C-7 -30 -4 -37 0 -39C3 -37 5 -30 3.5 -21C2 -16 -2 -16 -4 -21Z', light(GOLD, 0.2)) +
  fill('M-1.8 -18L1.6 -18L1 -34L-1.4 -34Z', '#2f7f8a') +
  oval(-1.2, -40, 3.4, 2.6, GOLD) +
  oval(-2.6, -40.6, 0.7, 0.7, '#a02020') +
  '</g>';

export const nemes =
  (one: string, two: string): Draw =>
  (d) => {
    const wings: Pt[] = [
      [92, 112],
      [90, 82],
      [116, 57],
      [152, 49],
      [192, 57],
      [216, 86],
      [224, 118],
      [252, 176],
      [262, 214, 1],
      [240, 224],
      [206, 214],
      [150, 230],
      [96, 218],
      [66, 226],
      [48, 216, 1],
      [58, 176],
      [84, 124],
    ];
    const stripes = (dir: 1 | -1): string =>
      Array.from({ length: 13 }, (_, i) =>
        stroke(
          line([
            [dir < 0 ? 100 : 206, 100 + i * 4],
            [dir < 0 ? 74 : 232, 128 + i * 8],
            [dir < 0 ? 40 : 272, 132 + i * 11],
          ]),
          two,
          4.4,
        ),
      ).join('');
    const top = Array.from({ length: 9 }, (_, i) =>
      stroke(line(lift(rim(104 - i * 7.4, 8), 0, 0)), two, 3.6),
    ).join('');
    const lappet = (x: number, w: number): string => {
      const path = shape(
        [x, 206, 1],
        [x + w, 206, 1],
        [x + w - 1, 262],
        [x + w - 5, 312, 1],
        [x + 4, 312, 1],
        [x, 262],
      );
      const rows = Array.from({ length: 13 }, (_, i) =>
        stroke(`M${x - 4} ${214 + i * 8}Q${x + w / 2} ${219 + i * 8} ${x + w + 4} ${214 + i * 8}`, two, 4),
      ).join('');
      return solid(d, path, one, x, x + w, 'cloth', rows);
    };
    return {
      back: solid(d, line(wings, true), one, 48, 262, 'cloth', stripes(-1) + stripes(1)),
      front:
        lappet(66, 32) +
        lappet(212, 36) +
        shadow(112) +
        solid(d, dome(112, 46, 6), one, 84, 222, 'cloth', top) +
        band(d, 113, 9, GOLD, true, 2) +
        cobra(128, 116),
    };
  };

/** The blue war crown. */
export const blueCrown = (): Draw => (d) => {
  const blue = '#2c57a5';
  const path = shape(
    [89, 110, 1],
    [80, 76],
    [86, 34],
    [112, 6],
    [150, 0],
    [192, 10],
    [214, 34],
    [214, 62],
    [220, 96, 1],
    [190, 109],
    [160, 116],
    [130, 118],
    [104, 115],
  );
  const studs = trace(
    [
      [96, 96],
      [98, 50],
      [126, 20],
      [180, 24],
      [204, 50],
    ],
    11,
  )
    .concat(
      trace(
        [
          [118, 98],
          [122, 62],
          [150, 42],
          [188, 58],
          [200, 84],
        ],
        9,
      ),
      trace(
        [
          [142, 100],
          [150, 74],
          [174, 78],
          [182, 96],
        ],
        5,
      ),
    )
    .map(
      ([x, y]) =>
        oval(x, y, 3.6, 3.6, dark(GOLD, 0.35)) + oval(x - 0.5, y - 0.5, 2.3, 2.3, light(GOLD, 0.25)),
    )
    .join('');
  const ridge = stroke(
    line([
      [92, 52],
      [120, 34],
      [160, 40],
      [198, 68],
      [217, 96],
    ]),
    light(blue, 0.45),
    2.4,
    { opacity: '0.7' },
  );
  return over(
    shadow(112),
    solid(
      d,
      path,
      blue,
      82,
      218,
      'cloth',
      ridge + studs + soft(oval(112, 42, 16, 24, light(blue, 0.7), { opacity: '0.5' }), 9),
    ),
    band(d, 114, 10, GOLD, true, 1),
    cobra(127, 117, 1.15),
  );
};

/** The red and white crowns worn together. */
export const doubleCrown = (): Draw => (d) => {
  const red = '#b2352a';
  const white = shape(
    [112, 80, 1],
    [110, 40],
    [122, 4],
    [140, -14],
    [146, -30],
    [156, -34],
    [166, -26],
    [168, -10],
    [184, 14],
    [192, 50],
    [190, 84, 1],
  );
  const body = shape(
    [89, 110, 1],
    [82, 74],
    [76, 44, 1],
    [130, 56],
    [186, 46],
    [206, 40],
    [214, -26, 1],
    [228, -28, 1],
    [226, 40],
    [219, 98, 1],
    [190, 109],
    [160, 116],
    [130, 118],
    [104, 115],
  );
  return over(
    shadow(112),
    solid(d, white, '#efe6d3', 110, 192),
    stroke('M196 62C176 40 150 34 148 16C147 4 160 2 161 12', dark(GOLD, 0.35), 4),
    stroke('M196 62C176 40 150 34 148 16C147 4 160 2 161 12', light(GOLD, 0.15), 2.2),
    solid(d, body, red, 78, 226),
    band(d, 114, 8, GOLD, true, 1),
    cobra(127, 117, 1.1),
  );
};

/** A short curled wig with a gold band. */
export const courtWig = (): Draw => (d, f) => {
  const c = '#1f1613';
  const hang: Pt[] = [
    [92, 96],
    [80, 126],
    [74, 180],
    [80, 214],
    [104, 220],
    [150, 200],
    [200, 224],
    [236, 214],
    [238, 170],
    [228, 116],
    [214, 90],
  ];
  const top = curly(c, { high: 0.35, down: 1.25, size: 5.2 })(d, f).front!;
  return {
    back: fill(line(hang, true), dark(c, 0.4)) + curls(hang, 5.4, c, 3),
    front: top + band(d, 112, 9, GOLD, true, 6) + cobra(127, 116),
  };
};

// ---- Greece, Rome and Constantinople ----

/** Hair gathered in ridges and a knot, with the white band of a Greek queen. */
export const queenlyKnot =
  (colour: string): Draw =>
  (d, f) => {
    const bun = shape([204, 104], [232, 96], [250, 118], [246, 148], [222, 158], [206, 140]);
    const plait: Pt[][] = [
      [
        [208, 112],
        [232, 104],
        [246, 132],
      ],
      [
        [210, 138],
        [226, 150],
        [244, 140],
      ],
    ];
    const locks = [116, 146, 176].map((x) =>
      soft(
        stroke(
          line([
            [x - 6, 94],
            [x + 4, 72],
            [x + 24, 56],
          ]),
          dark(colour, 0.7),
          3,
          { opacity: '0.6' },
        ),
        2,
      ),
    );
    const cloth = '#efe7d8';
    return {
      back:
        mass(d, colour, bun, plait, 34, 9) +
        stroke('M226 104C262 150 246 190 262 226', dark(cloth, 0.3), 7) +
        stroke('M226 104C262 150 246 190 262 226', cloth, 5),
      front:
        crop(colour, { high: 0.35, down: 0.4, bare: -0.45 })(d, f).front! +
        locks.join('') +
        solid(
          d,
          ribbon(
            [
              [89, 98],
              [104, 85],
              [134, 78],
              [170, 79],
              [200, 88],
              [226, 104],
            ],
            [
              [90, 90],
              [104, 76],
              [134, 69],
              [170, 70],
              [202, 79],
              [228, 95],
            ],
          ),
          cloth,
          90,
          226,
        ) +
        curls(
          [
            [94, 118],
            [98, 128],
            [96, 146],
            [91, 146],
            [90, 126],
          ],
          4,
          colour,
          2,
        ) +
        curls(
          [
            [200, 128],
            [208, 132],
            [210, 172],
            [204, 172],
          ],
          4,
          colour,
          4,
        ),
    };
  };

const leaf = (x: number, y: number, turn: number, s: number, c: string): string =>
  `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)}) scale(${s})">` +
  fill('M0 0C4 -7 13 -8 21 0C13 6 5 6 0 0Z', dark(c, 0.55)) +
  fill('M0 -0.8C4 -6.6 12 -7.6 19.6 -0.6C12 4 5 4 0 -0.8Z', c) +
  stroke('M1 -0.6L17 -1', light(c, 0.45), 0.8) +
  '</g>';
export const laurel =
  (colour = '#7f9440'): Draw =>
  () => {
    const right = trace(
      [
        [134, 97],
        [166, 95],
        [196, 102],
        [218, 118],
      ],
      11,
    );
    const left = trace(
      [
        [130, 97],
        [112, 98],
        [96, 104],
        [87, 112],
      ],
      7,
    );
    const row = (pts: Pt[], dir: number): string =>
      pts
        .map(([x, y], i) => {
          const c = mix(colour, i % 2 ? '#c9c46a' : '#34501f', 0.25);
          return (
            leaf(x, y + 3, dir > 0 ? 200 - i * 2 : -14 + i * 4, 0.95, c) +
            leaf(x, y, dir > 0 ? 160 - i : 26 + i * 3, 0.95, light(c, 0.12))
          );
        })
        .reverse()
        .join('');
    return over(
      row(
        right.map(([x, y]): Pt => [x + 14, y]),
        1,
      ),
      row(
        left.map(([x, y]): Pt => [x - 14, y]),
        -1,
      ),
      jewel(131, 98, 5, '#b0302a'),
    );
  };

/** A plain ribbon tied behind the head. */
export const ribbonBand =
  (colour: string): Draw =>
  (d) => ({
    back:
      stroke('M214 100C244 130 232 176 252 214', dark(colour, 0.35), 8) +
      stroke('M214 100C244 130 232 176 252 214', colour, 5.5),
    front: solid(d, ribbon(rim(100, 5), lift(rim(100, 5), 9)), colour, 88, 220),
  });

export const jewelBand = (): Draw => (d) => {
  const mid = lift(rim(102, 5), 7);
  const gems = trace(mid, 11)
    .slice(1, -1)
    .map(([x, y], i) =>
      i % 2 ? jewel(x, y, 4, '#2d6ea8') : jewel(x, y, 5, i === 4 ? '#b0302a' : '#3f8f5a'),
    );
  return over(
    band(d, 102, 14, GOLD, true, 5),
    beads(rim(102, 5), 26, 2),
    beads(lift(rim(102, 5), 14, 1), 26, 2),
    ...gems,
  );
};

/** A Corinthian helmet, pushed back as Pericles wore it. */
export const corinthian = (): Draw => (d) => {
  const bronze = '#a9793a';
  const crest = shape(
    [106, 22],
    [122, -12],
    [162, -30],
    [208, -18],
    [240, 24],
    [252, 84],
    [240, 120],
    [232, 70],
    [206, 26],
    [160, 8],
  );
  const body = shape(
    [86, 92, 1],
    [84, 56],
    [104, 22],
    [150, 4],
    [200, 16],
    [228, 56],
    [232, 108],
    [216, 118, 1],
    [200, 94],
    [166, 88],
    [146, 96],
    [138, 78, 1],
    [130, 98],
    [110, 92],
  );
  const hair = '#8f2f24';
  return over(
    soft(
      stroke(
        line([
          [90, 104],
          [130, 106],
          [170, 98],
          [206, 112],
        ]),
        '#24100f',
        9,
        { opacity: '0.5' },
      ),
      4,
    ),
    mass(
      d,
      hair,
      crest,
      [
        [
          [112, 20],
          [104, 4],
        ],
        [
          [140, 8],
          [140, -26],
        ],
        [
          [180, 14],
          [196, -26],
        ],
        [
          [214, 36],
          [240, 10],
        ],
        [
          [230, 70],
          [256, 66],
        ],
        [
          [234, 108],
          [252, 112],
        ],
      ],
      90,
      6,
      1.6,
    ),
    solid(d, body, bronze, 86, 232, 'metal'),
    // The holes for the eyes look at the sky.
    fill(shape([100, 74], [116, 66], [132, 72], [118, 80]), '#1c1210'),
    fill(shape([146, 70], [166, 62], [186, 68], [168, 78]), '#1c1210'),
    stroke(
      line([
        [98, 78],
        [118, 84],
        [133, 74],
      ]),
      light(bronze, 0.5),
      1.4,
    ),
    stroke(
      line([
        [146, 74],
        [168, 82],
        [188, 70],
      ]),
      light(bronze, 0.5),
      1.4,
    ),
    stroke('M139 76C140 56 140 40 146 22', light(bronze, 0.45), 2.4),
  );
};

// ---- Turbans ----

interface Wrap {
  /** How high and wide it is, from about 0 to 1. */
  high?: number;
  wide?: number;
  /** The cap it is wound round. */
  cap?: string;
  /** A feather on a jewel. */
  plume?: string;
  gem?: string;
  /** A knot of cloth at the front, as in the oldest pictures from India. */
  knot?: boolean;
  /** Stripes of a second colour. */
  stripe?: string;
  tail?: boolean;
  /** Chains of gold round it. */
  gold?: boolean;
}
export const turban =
  (colour: string, { high = 0.4, wide = 0.4, cap, plume, gem, knot, stripe, tail, gold }: Wrap = {}): Draw =>
  (d) => {
    const top = 62 - high * 74;
    const w = 4 + wide * 26;
    const mid = (top + 112) / 2;
    const body: Pt[] = [
      [90, 110],
      [84 - w * 0.75, mid + 18],
      [86 - w * 0.8, mid - 10],
      [108 - w * 0.3, top + 10],
      [150, top],
      [196 + w * 0.3, top + 8],
      [218 + w * 0.8, mid - 12],
      [220 + w * 0.8, mid + 14],
      [215, 101],
      [190, 110],
      [160, 116],
      [130, 118],
      [104, 116],
    ];
    const roll = dice(4);
    let folds = '';
    let shine = '';
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // Turns of cloth that cross above the forehead.
      const a: Pt[] = [
        [84 - w, 112 - t * (112 - top) * 1.05],
        [120, 118 - t * (118 - top) * 0.92 - 4],
        [172, 104 - t * (110 - top) * 0.95 - roll() * 3],
        [226 + w, 84 - t * (96 - top) - 6],
      ];
      folds += line(a);
      shine += line(lift(a, -3.4));
    }
    let cross = '';
    for (let i = 0; i < 4; i++)
      cross += line([
        [88 - w * 0.8, mid + 2 - i * 7],
        [116 + i * 2, mid + 22 - i * 9],
        [150 + i * 5, 112 - i * 9],
      ]);
    const inside =
      (stripe ? stroke(folds, stripe, (112 - top) / n / 2.2) : '') +
      soft(stroke(folds, dark(colour, 0.6), 3.4, { opacity: '0.55' }), 2) +
      stroke(folds, dark(colour, 0.6), 1.1, { opacity: '0.7' }) +
      stroke(shine, light(colour, 0.6), 1.6, { opacity: '0.45' }) +
      stroke(cross, dark(colour, 0.55), 1.2, { opacity: '0.55' });
    const cone = cap
      ? solid(
          d,
          shape(
            [112, top + 16, 1],
            [116, top - 8],
            [134, top - 22],
            [160, top - 25],
            [184, top - 12],
            [192, top + 14, 1],
          ),
          cap,
          112,
          192,
          'cloth',
          stroke(`M150 ${top - 30}L146 ${top + 20}`, dark(cap, 0.5), 1.4),
        )
      : '';
    const feather = (x: number, y: number): string => {
      const spine: Pt[] = [
        [x, y],
        [x - 4, y - 24],
        [x + 6, y - 48],
        [x + 22, y - 58],
      ];
      const c = plume!;
      return (
        strands(
          [spine, spine.map(([a, b], i): Pt => [a - 9 + i * 2, b - 1])],
          16,
          [dark(c, 0.3), c, light(c, 0.5)],
          { width: 1.5 },
        ) +
        strands(
          [spine, spine.map(([a, b], i): Pt => [a + 9 - i, b + 4])],
          16,
          [dark(c, 0.45), c, light(c, 0.3)],
          { width: 1.5 },
        ) +
        stroke(line(spine), light(c, 0.6), 1.2)
      );
    };
    const gy = 96 - high * 18;
    return {
      back: tail
        ? solid(
            d,
            shape([206, 96], [236, 130], [246, 190], [250, 250, 1], [222, 252, 1], [220, 180], [204, 130]),
            colour,
            200,
            250,
          )
        : '',
      front: [
        shadow(112),
        cone,
        solid(d, line(body, true), colour, 84 - w, 222 + w, 'cloth', inside),
        gold
          ? [0.25, 0.55, 0.85]
              .map((t) =>
                beads(
                  [
                    [86 - w * 0.7, mid + 20 - t * 26],
                    [130, 114 - t * (108 - top)],
                    [216 + w * 0.6, mid + 12 - t * 30],
                  ],
                  30,
                  1.9,
                  GOLD,
                ),
              )
              .join('')
          : '',
        knot
          ? solid(
              d,
              shape([112, 66], [106, 44], [122, 26], [146, 28], [158, 46], [150, 68], [130, 74]),
              colour,
              106,
              158,
              'cloth',
              strands(
                [
                  [
                    [110, 62],
                    [118, 40],
                    [146, 32],
                  ],
                  [
                    [134, 72],
                    [142, 54],
                    [156, 46],
                  ],
                ],
                9,
                [dark(colour, 0.55), light(colour, 0.4)],
                { width: 1.5 },
              ),
            ) + jewel(131, 76, 5.5, gem ?? '#b0302a')
          : '',
        plume ? feather(134, gy) : '',
        gem && !knot
          ? jewel(133, gy, 7, gem, 1.25) +
            beads(
              [
                [122, gy + 10],
                [133, gy + 13],
                [145, gy + 9],
              ],
              5,
              2,
            )
          : '',
      ].join(''),
    };
  };

/** A close cap. */
export const skullcap =
  (colour: string, edge?: string): Draw =>
  (d) => {
    const rows = [0, 1, 2, 3]
      .map((i) => beads(lift(rim(100, 3), 12 + i * 11, i * 5), 16 - i * 2, 1.7, light(colour, 0.4)))
      .join('');
    return over(
      shadow(103),
      solid(d, dome(104, 52, 2), colour, 88, 218, edge ? 'metal' : 'cloth', rows),
      edge ? band(d, 105, 11, edge, true, 3) : '',
    );
  };

/** A hunter's cap of brown cotton, hung with charms, as West African storytellers still show Sundiata. */
export const hunterCap = (): Draw => (d) => {
  const c = '#8a5a2c';
  const path = shape(
    [88, 110, 1],
    [84, 80],
    [96, 46],
    [120, 20],
    [150, 2],
    [176, 14],
    [204, 44],
    [222, 76],
    [224, 104],
    [236, 146],
    [226, 152, 1],
    [212, 116],
    [190, 110],
    [160, 116],
    [130, 118],
    [104, 115],
  );
  const charm = (x: number, y: number): string =>
    fill(
      shape([x - 6, y - 7, 1], [x + 6, y - 7, 1], [x + 7, y + 7, 1], [x - 7, y + 7, 1]),
      dark('#7a2d1e', 0.35),
    ) +
    fill(
      shape([x - 5, y - 6, 1], [x + 4.6, y - 6, 1], [x + 5.4, y + 5.4, 1], [x - 5.6, y + 5.4, 1]),
      '#8f3a26',
    ) +
    stroke(`M${x - 5} ${y - 6}L${x + 5} ${y + 5}M${x + 5} ${y - 6}L${x - 5} ${y + 5}`, GOLD, 1);
  const marks = [0, 1, 2]
    .map((i) =>
      stroke(line(lift(rim(96 - i * 20, 2), 0, i * 9)), dark(c, 0.55), 1.5, { 'stroke-dasharray': '5 4' }),
    )
    .join('');
  return over(
    shadow(112),
    solid(d, path, c, 86, 232, 'cloth', marks),
    charm(112, 88),
    charm(142, 84),
    charm(174, 78),
    charm(150, 48),
    beads(lift(rim(110, 1), 3), 24, 2.6, '#efe4cf', '#efe4cf', '#b0402a'),
  );
};

// ---- Crowns ----

type Point = 'fleur' | 'spike' | 'leaf' | 'step' | 'ball';
interface CrownShape {
  metal?: string;
  points?: Point;
  /** How many points are seen, and how high they are. */
  count?: number;
  tall?: number;
  /** The colour of a cap inside. */
  cap?: string;
  /** Closed over the top by two arches. */
  arches?: boolean;
  gems?: readonly string[];
  at?: number;
  out?: number;
  fur?: boolean;
}
export function crownOf(
  d: Defs,
  {
    metal = GOLD,
    points = 'fleur',
    count = 5,
    tall = 26,
    cap,
    arches,
    gems = ['#b0302a', '#2d6ea8'],
    at = 104,
    out = 5,
    fur,
  }: CrownShape,
): string {
  const deep = 15;
  const top = lift(rim(at, out), deep, -1);
  const roots = trace(top, count * 2 + 1).filter((_, i) => i % 2 === 1);
  const g = d.along(
    [84, 0],
    [222, 10],
    dark(metal, 0.2),
    light(metal, 0.6),
    metal,
    dark(metal, 0.4),
    light(metal, 0.2),
    dark(metal, 0.5),
  );
  const outline = { stroke: dark(metal, 0.7), 'stroke-width': '1', 'stroke-opacity': '0.7' };
  const half = 62 / count;
  const one = ([x, y]: Pt, i: number): string => {
    const lean = (x - 152) * 0.05;
    const h = tall;
    const at2 = (a: number, b: number): Pt => [x + a + lean * (b / 20), y + 3 - b];
    if (points === 'spike')
      return (
        fill(shape([x - half, y + 4, 1], [at2(0, h)[0], at2(0, h)[1], 1], [x + half, y + 4, 1]), g, outline) +
        pearl(at2(0, h + 2)[0], at2(0, h + 2)[1], 3.2, metal)
      );
    if (points === 'ball')
      return stroke(line([[x, y + 2], at2(0, h - 4)]), metal, 3) + pearl(at2(0, h)[0], at2(0, h)[1], 5);
    if (points === 'step')
      return fill(
        shape(
          [x - half * 0.95, y + 4, 1],
          [x - half * 0.95, y - h * 0.45, 1],
          [x - half * 0.5, y - h * 0.45, 1],
          [x - half * 0.5, y - h, 1],
          [x + half * 0.5, y - h, 1],
          [x + half * 0.5, y - h * 0.45, 1],
          [x + half * 0.95, y - h * 0.45, 1],
          [x + half * 0.95, y + 4, 1],
        ),
        g,
        outline,
      );
    const small = points === 'fleur' && i % 2 === 1 ? 0.62 : 1;
    const k = h * small;
    return (
      fill(
        points === 'leaf'
          ? shape(
              [x - 5, y + 4],
              at2(-9, k * 0.35),
              at2(-12, k * 0.62),
              at2(-5, k * 0.7),
              at2(0, k),
              at2(5, k * 0.7),
              at2(12, k * 0.62),
              at2(9, k * 0.35),
              [x + 5, y + 4],
            )
          : shape(
              [x - 4, y + 4, 1],
              at2(-4, k * 0.35),
              at2(-11, k * 0.4),
              at2(-11, k * 0.66),
              at2(-5, k * 0.58),
              at2(0, k),
              at2(5, k * 0.58),
              at2(11, k * 0.66),
              at2(11, k * 0.4),
              at2(4, k * 0.35),
              [x + 4, y + 4, 1],
            ),
        g,
        outline,
      ) + pearl(at2(0, k * 0.5)[0], at2(0, k * 0.5)[1], 2.2)
    );
  };
  const mid = lift(rim(at, out), deep / 2);
  const stones = trace(mid, count * 2 + 1)
    .map(([x, y], i) =>
      i % 2 ? jewel(x, y, 3.8, gems[((i - 1) / 2) % gems.length]!) : i ? pearl(x, y, 2.2) : '',
    )
    .join('');
  const y0 = at - deep;
  const inner = cap
    ? solid(
        d,
        shape(
          [88, y0 + 2, 1],
          [84, y0 - 22],
          [110, y0 - 42],
          [150, y0 - 48],
          [194, y0 - 42],
          [222, y0 - 24],
          [217, y0 - 8, 1],
        ),
        cap,
        84,
        222,
      )
    : '';
  const arch = (pts: Pt[]): string =>
    stroke(line(pts), dark(metal, 0.6), 9) + stroke(line(pts), metal, 6.5) + beads(pts, 13, 2.1);
  const arched = arches
    ? arch([
        [90, y0],
        [84, y0 - 30],
        [112, y0 - 50],
        [150, y0 - 46],
      ]) +
      arch([
        [218, y0 - 10],
        [224, y0 - 34],
        [194, y0 - 52],
        [150, y0 - 46],
      ]) +
      arch([
        [134, y0 + 6],
        [132, y0 - 24],
        [138, y0 - 40],
        [150, y0 - 46],
      ]) +
      oval(150, y0 - 54, 7.5, 7.5, dark(metal, 0.5)) +
      oval(149.4, y0 - 54.6, 6.2, 6.2, light(metal, 0.2)) +
      stroke(`M150 ${y0 - 62}V${y0 - 76}M144 ${y0 - 70}H156`, metal, 3)
    : '';
  const ermine = fur
    ? solid(d, ribbon(rim(at + 3, out + 3), lift(rim(at + 3, out + 3), 12)), '#efe9df', 84, 222) +
      trace(lift(rim(at + 3, out + 3), 6), 9)
        .map(([x, y]) => fill(shape([x, y - 4], [x + 1.6, y], [x, y + 5], [x - 1.6, y]), '#1d1512'))
        .join('')
    : '';
  return (
    shadow(at, out) +
    inner +
    roots.map(one).join('') +
    arched +
    band(d, at, deep, metal, true, out) +
    stones +
    ermine
  );
}
export const crown =
  (c: CrownShape = {}): Draw =>
  (d) =>
    over(crownOf(d, c));

/** A thin ring of gold. */
export const circlet =
  (gem = '#2d6ea8', metal = GOLD): Draw =>
  (d) =>
    over(band(d, 103, 8, metal, true, 5), jewel(131, 105, 6, gem));

// ---- Persia ----

/** A tall ribbed hat with a gold band. */
export const fluted = (): Draw => (d) => {
  const c = '#e4cf9c';
  const path = shape(
    [88, 110, 1],
    [80, 40],
    [78, 20, 1],
    [116, 8],
    [154, 4],
    [196, 8],
    [228, 16, 1],
    [224, 46],
    [218, 98, 1],
    [190, 109],
    [160, 116],
    [130, 118],
    [104, 115],
  );
  const ribs = strands(
    [
      [
        [91, 114],
        [82, 16],
      ],
      [
        [130, 120],
        [120, 4],
      ],
      [
        [180, 116],
        [186, 2],
      ],
      [
        [218, 100],
        [228, 10],
      ],
    ],
    26,
    [dark(c, 0.45), dark(c, 0.25), light(c, 0.4)],
    { loose: 0.2, width: 2.4 },
  );
  return over(
    shadow(112),
    solid(d, path, c, 80, 226, 'cloth', ribs),
    band(d, 114, 13, GOLD, true, 2),
    beads(lift(rim(114, 2), 6), 15, 2.6, '#2f7f8a', '#b0302a'),
  );
};
export const battlements = (): Draw => (d) =>
  over(crownOf(d, { points: 'step', count: 6, tall: 30, at: 108, out: 4, gems: ['#2f7f8a'] }));

interface SasanianShape {
  wings?: boolean;
  ball: string;
}
/** Sasanian kings each had a crown of their own, with a great ball of hair wrapped in silk on top. */
export const sasanian =
  ({ wings, ball }: SasanianShape): Draw =>
  (d) => {
    const globe = shape(
      [150, -30],
      [122, -20],
      [110, 6],
      [118, 36],
      [132, 58, 1],
      [172, 56, 1],
      [188, 34],
      [196, 6],
      [182, -20],
    );
    const cap = solid(d, dome(100, 50, 4), GOLD, 86, 220, 'metal');
    const wind = strands(
      [
        [
          [112, 4],
          [150, 20],
          [194, 2],
        ],
        [
          [126, -26],
          [156, -14],
          [182, -24],
        ],
      ],
      7,
      [dark(ball, 0.5), light(ball, 0.4)],
      { loose: 0.5, width: 1.8 },
    );
    const wing = (dir: 1 | -1): string => {
      const x0 = dir < 0 ? 116 : 188;
      const tips = Array.from({ length: 7 }, (_, i): Pt[] => [
        [x0, 92 - i * 4],
        [x0 + dir * (26 + i * 1.5), 80 - i * 8],
        [x0 + dir * (46 - i * 3.5), 58 - i * 13],
      ]);
      return tips
        .map(
          (t) =>
            stroke(line(t), dark(GOLD, 0.6), 9) +
            stroke(line(t), light(GOLD, 0.12), 6) +
            stroke(line(t), light(GOLD, 0.6), 1.2),
        )
        .join('');
    };
    return {
      back: [0, 1]
        .map((i) =>
          solid(
            d,
            i
              ? shape(
                  [216, 116],
                  [240, 140],
                  [262, 196],
                  [276, 240, 1],
                  [250, 244, 1],
                  [232, 190],
                  [212, 146],
                )
              : shape([88, 120], [66, 150], [50, 200], [34, 236, 1], [58, 246, 1], [76, 196], [92, 150]),
            ball,
            i ? 212 : 34,
            i ? 276 : 92,
          ),
        )
        .join(''),
      front:
        solid(d, globe, ball, 112, 194, 'cloth', wind) +
        cap +
        (wings ? wing(-1) + wing(1) : '') +
        crownOf(d, { points: 'step', count: wings ? 3 : 6, tall: wings ? 18 : 28, at: 106, out: 5 }) +
        (wings
          ? stroke('M136 52A17 17 0 1 0 168 52', dark(GOLD, 0.5), 7) +
            stroke('M136 52A17 17 0 1 0 168 52', light(GOLD, 0.25), 4.4) +
            jewel(152, 50, 6, '#b0302a')
          : ''),
    };
  };

// ---- China, Korea and Japan ----

const black = '#1d1a20';
const sheen = (pts: Pt[]): string => soft(stroke(line(pts), '#8d8aa0', 6, { opacity: '0.5' }), 4);

/** The black cap of emperors and kings. `wings` stand up behind it, spread out, or are missing. */
export const gauzeCap =
  ({
    wings = 'up',
    colour = black,
    gold = false,
  }: {
    wings?: 'up' | 'side' | 'soft';
    colour?: string;
    gold?: boolean;
  } = {}): Draw =>
  (d) => {
    const step = shape(
      [112, 78, 1],
      [112, 34],
      [128, 12],
      [160, 6],
      [192, 14],
      [208, 40],
      [212, 80, 1],
      [160, 84],
    );
    const front = shape(
      [88, 112, 1],
      [86, 82],
      [104, 58],
      [146, 50],
      [190, 56],
      [216, 78],
      [218, 102, 1],
      [190, 111],
      [160, 118],
      [130, 120],
      [104, 117],
    );
    const up = (x: number, dir: number): string =>
      solid(
        d,
        shape(
          [x, 40, 1],
          [x + dir * 4, 0],
          [x + dir * 14, -28],
          [x + dir * 24, -26],
          [x + dir * 24, 4],
          [x + dir * 12, 44, 1],
        ),
        colour,
        x - 24,
        x + 24,
        'cloth',
        stroke(`M${x + dir * 6} 36L${x + dir * 18} -24`, gold ? GOLD : light(colour, 0.35), 1.2),
      );
    const side = (dir: 1 | -1): string => {
      const x = dir < 0 ? 92 : 212;
      return solid(
        d,
        shape(
          [x, 84],
          [x + dir * 34, 76],
          [x + dir * 74, 82],
          [x + dir * 76, 92],
          [x + dir * 36, 90],
          [x, 94],
        ),
        colour,
        x - 76,
        x + 76,
      );
    };
    const hang = shape([206, 90], [232, 116], [238, 168], [230, 214], [222, 212], [222, 160], [206, 112]);
    return {
      back:
        wings === 'up'
          ? up(128, -1) + up(184, 1)
          : wings === 'side'
            ? side(-1) + side(1)
            : solid(d, hang, colour, 200, 240),
      front: [
        shadow(114),
        solid(
          d,
          step,
          colour,
          108,
          212,
          'cloth',
          sheen([
            [126, 70],
            [128, 34],
            [146, 18],
          ]),
        ),
        solid(
          d,
          front,
          colour,
          86,
          218,
          'cloth',
          sheen([
            [100, 100],
            [104, 74],
            [132, 62],
          ]),
        ),
        gold
          ? stroke(
              line([
                [106, 60],
                [146, 53],
                [190, 59],
              ]),
              GOLD,
              2.2,
            ) +
            stroke(line(lift(rim(112, 0), 3)), GOLD, 2.4) +
            jewel(134, 62, 4.5, '#b0302a')
          : stroke(line(lift(rim(113, 0), 4)), light(colour, 0.3), 1.6),
      ].join(''),
    };
  };

/** A flat board with strings of beads before the eyes, worn by the first emperor of China in every picture of him. */
export const beadedBoard = (): Draw => (d) => {
  const cap = shape(
    [92, 108, 1],
    [92, 74],
    [108, 52],
    [150, 44],
    [196, 52],
    [214, 72],
    [216, 98, 1],
    [190, 108],
    [160, 114],
    [130, 116],
    [104, 113],
  );
  const board = shape([72, 34, 1], [176, 20, 1], [248, 30, 1], [140, 50, 1]);
  const edge = shape([72, 34, 1], [140, 50, 1], [248, 30, 1], [248, 38, 1], [140, 59, 1], [72, 42, 1]);
  const string = (x: number, y: number, n: number): string =>
    beads(
      [
        [x, y],
        [x + 0.5, y + n * 3],
        [x, y + n * 6],
      ],
      n,
      2.3,
      '#c9412f',
      '#efe6d6',
      '#3f8f7a',
      '#d9a336',
    );
  const front = Array.from({ length: 6 }, (_, i) => string(78 + i * 12, 46 + i * 2.8, 11)).join('');
  const right = Array.from({ length: 6 }, (_, i) => string(156 + i * 17, 60 - i * 3.3, 8)).join('');
  return over(
    shadow(110),
    solid(
      d,
      cap,
      black,
      92,
      216,
      'cloth',
      sheen([
        [104, 98],
        [108, 70],
        [130, 56],
      ]),
    ),
    band(d, 110, 9, GOLD),
    stroke('M84 88H100M208 80H228', GOLD, 4),
    fill(board, '#2a2430'),
    solid(d, edge, '#8f2f24', 72, 248),
    stroke(
      line([
        [72, 34, 1],
        [140, 50, 1],
        [248, 30, 1],
      ]),
      GOLD,
      1.6,
    ),
    `<g opacity="0.93">${front}${right}</g>`,
    stroke('M94 92C84 150 96 200 120 246', '#c9412f', 1.8),
    stroke('M216 86C226 150 210 200 160 250', '#c9412f', 1.8),
  );
};

/** High black hair with gold flowers, a phoenix and hanging pearls. */
export const phoenixHair =
  ({
    colour = '#17131a',
    flower = '#c9412f',
    trees = false,
  }: {
    colour?: string;
    flower?: string;
    trees?: boolean;
  } = {}): Draw =>
  (d, f) => {
    const bun = shape([112, 62], [100, 34], [116, 4], [150, -10], [186, 0], [206, 28], [198, 60], [160, 72]);
    const loop = (x: number, y: number, s: number): string =>
      stroke(
        `M${x} ${y}c${-22 * s} ${-16} ${-20 * s} ${-44} ${4 * s} ${-40}c${20 * s} ${4} ${12 * s} ${34} ${-2 * s} ${40}`,
        colour,
        11,
      );
    const bird =
      strands(
        [
          [
            [152, 44],
            [138, 20],
            [106, 8],
          ],
          [
            [156, 44],
            [152, 8],
            [150, -26],
          ],
          [
            [162, 44],
            [176, 14],
            [208, 4],
          ],
        ],
        15,
        [dark(GOLD, 0.3), GOLD, light(GOLD, 0.45)],
        { width: 3.4, loose: 0.5, opacity: 1 },
      ) +
      oval(155, 45, 9, 11, dark(GOLD, 0.35)) +
      oval(154, 44, 7, 9, light(GOLD, 0.2)) +
      stroke('M154 38C150 26 146 26 142 30', GOLD, 4) +
      jewel(155, 47, 3.6, '#b0302a');
    const bloom = (x: number, y: number, r: number): string =>
      Array.from({ length: 6 }, (_, i) =>
        oval(
          x + Math.cos(i * 1.05) * r * 0.65,
          y + Math.sin(i * 1.05) * r * 0.6,
          r * 0.5,
          r * 0.46,
          mix(flower, i % 2 ? '#ffffff' : '#5a1018', 0.2),
        ),
      ).join('') + pearl(x, y, r * 0.32, GOLD);
    const drops = (x: number, y: number): string =>
      beads(
        [
          [x, y],
          [x + 1, y + 26],
          [x, y + 52],
        ],
        8,
        2.4,
      ) + jewel(x, y + 58, 3.2, '#3f8f7a', 1.5);
    return {
      back: loop(112, 52, 1) + loop(196, 50, -1),
      front:
        mass(
          d,
          colour,
          bun,
          [
            [
              [110, 60],
              [106, 26],
              [140, -4],
            ],
            [
              [150, 66],
              [152, 26],
              [160, -8],
            ],
            [
              [196, 58],
              [200, 26],
              [172, -4],
            ],
          ],
          60,
          5,
        ) +
        crop(colour, { high: 0.4, down: 0.2, bare: -0.4 })(d, f).front! +
        (trees ? '' : bird) +
        bloom(108, 74, 11) +
        bloom(196, 74, 13) +
        beads(
          [
            [96, 98],
            [120, 84],
            [150, 80],
            [184, 84],
            [208, 102],
          ],
          15,
          2.7,
        ) +
        drops(91, 104) +
        drops(216, 108),
    };
  };

/** Upright gold trees with hanging jade, from the royal tombs of Silla. */
export const goldTrees = (): Draw => (d) => {
  const tree = (x: number, h: number, lean: number): string => {
    const at = (k: number): Pt => [x + lean * k, 96 - h * k];
    let s = line([at(0), at(1)]);
    let leaves = '';
    for (const k of [0.4, 0.62, 0.84]) {
      const [a, b] = at(k);
      s += `M${a - 11} ${b - 9}V${b}H${a + 11}V${b - 9}`;
      leaves += oval(a - 11, b - 11, 3, 3, light(GOLD, 0.4)) + oval(a + 11, b - 11, 3, 3, light(GOLD, 0.4));
      leaves +=
        fill(shape([a - 6, b + 1], [a - 3, b + 5], [a - 6, b + 10], [a - 8, b + 5]), '#4f9a78') +
        oval(a + 6, b + 4, 2, 2, light(GOLD, 0.5));
    }
    const [tx, ty] = at(1);
    return (
      stroke(s, dark(GOLD, 0.6), 6.4) +
      stroke(s, GOLD, 4.2) +
      stroke(s, light(GOLD, 0.55), 1.1) +
      leaves +
      oval(tx, ty - 3, 4.4, 4.8, light(GOLD, 0.3))
    );
  };
  const chain = (x: number, y: number): string =>
    beads(
      [
        [x, y],
        [x, y + 40],
        [x + 1, y + 76],
      ],
      12,
      2.3,
      light(GOLD, 0.2),
      GOLD,
    ) + fill(shape([x - 1, y + 78], [x + 5, y + 84], [x + 1, y + 94], [x - 4, y + 86]), '#4f9a78');
  return over(
    shadow(106),
    tree(188, 86, 14),
    tree(108, 86, -12),
    tree(146, 108, 0),
    band(d, 106, 13, GOLD, true, 4),
    trace(lift(rim(106, 4), 6), 11)
      .map(([x, y]) => oval(x, y, 2.6, 2.6, light(GOLD, 0.55)))
      .join(''),
    chain(88, 108),
    chain(219, 98),
  );
};

/** A crown with a gold sun above it and strings of beads, as Japanese pictures of the first empresses show. */
export const sunCrown = (): Draw => (d) => {
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = (i * Math.PI) / 12;
    return `M${150 + Math.cos(a) * 17} ${8 + Math.sin(a) * 17}L${150 + Math.cos(a) * 27} ${8 + Math.sin(a) * 27}`;
  }).join('');
  const plate = shape(
    [100, 92, 1],
    [98, 66],
    [114, 54],
    [124, 66],
    [134, 44],
    [150, 34],
    [168, 44],
    [180, 62],
    [192, 50],
    [208, 60],
    [210, 84, 1],
    [160, 98],
  );
  const curlsOfGold = [
    [112, 78, 1],
    [134, 74, 1],
    [168, 72, -1],
    [194, 74, -1],
  ]
    .map(([x, y, s]) =>
      stroke(
        `M${x} ${y! + 10}c${-10 * s!} -4 ${-8 * s!} -18 ${2 * s!} -16c${7 * s!} 2 ${4 * s!} 10 ${-2 * s!} 8`,
        dark(GOLD, 0.6),
        2.6,
      ),
    )
    .join('');
  const string = (x: number, y: number, n: number): string =>
    beads(
      [
        [x, y],
        [x + 1, y + n * 3],
        [x, y + n * 6],
      ],
      n,
      2.5,
      '#c9412f',
      '#f0e6d6',
      '#3f8f7a',
    ) + oval(x, y + n * 6 + 6, 3, 5, light(GOLD, 0.2));
  return over(
    shadow(106),
    stroke('M150 36V56', dark(GOLD, 0.4), 5),
    stroke(rays, dark(GOLD, 0.45), 4) + stroke(rays, light(GOLD, 0.25), 2.2),
    oval(150, 8, 18, 18, dark(GOLD, 0.5)),
    oval(149.4, 7.4, 16.4, 16.4, d.around(143, 0, 24, light(GOLD, 0.7), GOLD, dark(GOLD, 0.35))),
    oval(150, 8, 9, 9, '#b0302a'),
    solid(d, plate, GOLD, 98, 210, 'metal', curlsOfGold),
    jewel(150, 70, 7, '#b0302a'),
    band(d, 106, 13, GOLD, true, 4),
    trace(lift(rim(106, 4), 6), 9)
      .map(([x, y], i) => jewel(x, y, 3.2, i % 2 ? '#b0302a' : '#3f8f7a'))
      .join(''),
    string(84, 108, 11),
    string(93, 110, 8),
    string(212, 100, 8),
    string(222, 97, 11),
  );
};

/** A tall ribbed crown of the Chinese kind, with a long pin through it. */
export const ribbedCrown = (): Draw => (d) => {
  const path = shape(
    [92, 106, 1],
    [90, 66],
    [104, 22],
    [136, -8],
    [180, -16],
    [214, 2],
    [222, 40],
    [217, 96, 1],
    [190, 106],
    [160, 113],
    [130, 115],
    [104, 111],
  );
  const ribs = [0, 1, 2, 3, 4, 5, 6]
    .map((i) =>
      line([
        [100 + i * 18, 114 - i],
        [100 + i * 17, 50 - i * 4],
        [128 + i * 14, 2 - i * 2],
      ]),
    )
    .join('');
  return over(
    shadow(108),
    stroke('M70 72L238 62', dark(GOLD, 0.5), 6) + stroke('M70 72L238 62', light(GOLD, 0.2), 3.6),
    solid(
      d,
      path,
      '#2a2230',
      90,
      220,
      'cloth',
      stroke(ribs, GOLD, 2.6) +
        sheen([
          [112, 92],
          [110, 50],
          [130, 20],
        ]),
    ),
    band(d, 110, 12, GOLD, true, 2),
    jewel(130, 84, 7, '#3f8f7a', 1.3),
  );
};

/** A black hat with a wide brim, red tassels and feathers, for Korean officers. */
export const officerHat = (): Draw => (d) => {
  const brim = shape(
    [40, 98],
    [70, 84],
    [150, 76],
    [232, 78],
    [266, 88],
    [246, 102],
    [200, 112],
    [140, 118],
    [80, 112],
  );
  const top = shape(
    [98, 90, 1],
    [100, 50],
    [116, 24],
    [150, 14],
    [188, 22],
    [206, 48],
    [210, 86, 1],
    [150, 94],
  );
  const peacock = [0, 1, 2].map((i) => {
    const s: Pt[] = [
      [158, 22],
      [190 + i * 6, -6 - i * 8],
      [232 + i * 6, -2 - i * 8],
      [252 + i * 4, 24 - i * 8],
    ];
    const [x, y] = s[3]!;
    return (
      stroke(line(s), '#2f6f52', 4) +
      stroke(line(s), '#7fb27a', 1) +
      oval(x, y, 7, 9, '#2f6f52') +
      oval(x, y, 4, 5.5, '#2d6ea8') +
      oval(x, y, 2, 2.6, '#1a1530')
    );
  });
  const tassel = strands(
    [
      [
        [150, 16],
        [122, 12],
        [104, 40],
      ],
      [
        [152, 16],
        [140, 22],
        [130, 52],
      ],
    ],
    26,
    ['#8f2018', '#c9412f', '#e8705a'],
    { width: 2 },
  );
  return over(
    shadow(112, 6),
    peacock.join(''),
    solid(
      d,
      top,
      black,
      98,
      210,
      'cloth',
      sheen([
        [112, 84],
        [112, 50],
        [132, 30],
      ]),
    ),
    solid(
      d,
      brim,
      black,
      40,
      266,
      'cloth',
      sheen([
        [60, 98],
        [110, 104],
        [160, 104],
      ]),
    ),
    stroke(
      line([
        [98, 88],
        [150, 94],
        [210, 85],
      ]),
      GOLD,
      3,
    ),
    tassel,
    jewel(152, 16, 5, '#d9a336'),
    beads(
      [
        [80, 114],
        [84, 180],
        [122, 244],
        [170, 238],
        [214, 176],
        [222, 110],
      ],
      34,
      3,
      '#d98a2b',
      '#8a4a18',
    ),
  );
};

/** The winter hat of the Qing: black fur, red silk and pearls. */
export const furHat = (): Draw => (d) => {
  const silk = '#b8261f';
  const top = shape(
    [96, 74, 1],
    [104, 44],
    [128, 22],
    [152, 14],
    [182, 22],
    [206, 44],
    [214, 70, 1],
    [150, 80],
  );
  const fur = shape(
    [82, 112],
    [74, 90],
    [82, 64],
    [112, 62],
    [150, 68],
    [190, 60],
    [224, 56],
    [232, 82],
    [222, 104],
    [190, 114],
    [150, 122],
    [110, 120],
  );
  const hairs = strands(
    [
      [
        [84, 112],
        [78, 88],
        [86, 60],
      ],
      [
        [130, 122],
        [128, 96],
        [130, 64],
      ],
      [
        [180, 118],
        [184, 92],
        [186, 56],
      ],
      [
        [222, 104],
        [234, 80],
        [226, 52],
      ],
    ],
    170,
    ['#0e0b0c', '#3a2d28', '#5a463c'],
    { loose: 3, width: 1.4 },
  );
  return over(
    shadow(114, 4),
    solid(
      d,
      top,
      silk,
      96,
      214,
      'cloth',
      strands(
        [
          [
            [152, 16],
            [116, 34],
            [96, 76],
          ],
          [
            [152, 16],
            [152, 46],
            [150, 80],
          ],
          [
            [152, 16],
            [192, 34],
            [214, 74],
          ],
        ],
        60,
        [dark(silk, 0.4), light(silk, 0.25)],
        { width: 1.7 },
      ),
    ),
    fill(shape([140, 16, 1], [152, 10], [164, 16, 1], [160, 2], [152, -4], [144, 2]), GOLD),
    pearl(152, -8, 5),
    pearl(152, -18, 6.5),
    pearl(152, -29, 5),
    solid(d, fur, '#241c1a', 76, 232, 'cloth', hairs),
    pearl(130, 92, 6),
  );
};

/** The black cap of the Japanese court, with a strip of stiff gauze standing up behind it. */
export const courtCap =
  ({ wings = false }: { wings?: boolean } = {}): Draw =>
  (d) => {
    const strip = shape([176, 44, 1], [180, 0], [190, -34], [208, -38], [218, -32], [214, 4], [206, 48, 1]);
    const cap = shape(
      [94, 98, 1],
      [96, 68],
      [118, 48],
      [156, 42],
      [194, 52],
      [214, 76],
      [216, 94, 1],
      [180, 100],
      [140, 106],
      [112, 105],
    );
    const knob = shape([160, 50, 1], [162, 22], [178, 12], [200, 16], [212, 32], [212, 62, 1]);
    const wing = (dir: 1 | -1): string => {
      const x = dir < 0 ? 110 : 206;
      return solid(
        d,
        shape(
          [x, 72],
          [x + dir * 22, 40],
          [x + dir * 58, 26],
          [x + dir * 74, 42],
          [x + dir * 56, 66],
          [x + dir * 24, 82],
        ),
        black,
        x - 74,
        x + 74,
        'cloth',
        stroke(`M${x} 76Q${x + dir * 34} 40 ${x + dir * 72} 42`, light(black, 0.4), 1.4),
      );
    };
    return {
      back: wings
        ? wing(-1) + wing(1)
        : solid(
            d,
            strip,
            black,
            176,
            218,
            'cloth',
            stroke('M184 40L200 -34M194 44L210 -32', light(black, 0.3), 1),
          ),
      front:
        shadow(102) +
        solid(
          d,
          knob,
          black,
          158,
          214,
          'cloth',
          sheen([
            [170, 48],
            [172, 28],
          ]),
        ) +
        solid(
          d,
          cap,
          black,
          94,
          216,
          'cloth',
          sheen([
            [106, 92],
            [116, 66],
            [140, 56],
          ]),
        ) +
        stroke('M110 78L222 66', dark(GOLD, 0.3), 2.6) +
        stroke('M98 98C96 150 104 200 128 244', '#ddd6cc', 2) +
        stroke('M212 92C216 150 206 200 146 244', '#ddd6cc', 2),
    };
  };
/** The tall, folded black hat of nobles. */
export const tallCap = (): Draw => (d) => {
  const path = shape(
    [94, 98, 1],
    [96, 60],
    [104, 20],
    [126, -14],
    [156, -30],
    [186, -22],
    [206, 8],
    [216, 50],
    [216, 94, 1],
    [180, 100],
    [140, 106],
    [112, 105],
  );
  const creases = strands(
    [
      [
        [104, 100],
        [112, 40],
        [150, -20],
      ],
      [
        [190, 98],
        [200, 40],
        [176, -20],
      ],
    ],
    14,
    ['#000000', '#55516a'],
    { width: 1.6, loose: 5, opacity: 0.6 },
  );
  return over(
    shadow(102),
    solid(
      d,
      path,
      black,
      94,
      216,
      'cloth',
      creases +
        sheen([
          [112, 90],
          [114, 40],
          [138, 4],
        ]),
    ),
    stroke(line(lift(rim(100, 1), 5)), '#4a4658', 2),
    stroke('M98 98C96 150 104 200 128 244', '#ddd6cc', 2),
    stroke('M212 92C216 150 206 200 146 244', '#ddd6cc', 2),
  );
};

// ---- The Americas ----

/** Long feathers in a fan. Angles are measured from straight up. */
export function plumes(
  x: number,
  y: number,
  from: number,
  to: number,
  count: number,
  size: number,
  colours: readonly string[],
  eye?: string,
): string {
  const roll = dice(count * 7 + Math.round(size));
  const at = Array.from({ length: count }, (_, i) => i).sort(
    (a, b) => Math.abs(b - (count - 1) / 2) - Math.abs(a - (count - 1) / 2),
  );
  return at
    .map((i) => {
      const a = ((from + ((to - from) * (i + 0.5)) / count) * Math.PI) / 180;
      const l = size * (0.92 + roll() * 0.14);
      const c = colours[i % colours.length]!;
      const p = (k: number, side: number): Pt => [
        x + Math.sin(a) * l * k + Math.cos(a) * side,
        y - Math.cos(a) * l * k + Math.sin(a) * side + k * k * k * 7 * Math.abs(Math.sin(a)),
      ];
      const w = size * 0.085;
      const body = shape(
        p(0, -w * 0.4),
        p(0.4, -w),
        p(0.8, -w * 1.1),
        p(1, 0),
        p(0.8, w * 1.1),
        p(0.4, w),
        p(0, w * 0.4),
      );
      const barbs = Array.from(
        { length: 9 },
        (_, j) =>
          line([p(0.2 + j * 0.085, 0), p(0.25 + j * 0.08, w * 0.8)]) +
          line([p(0.2 + j * 0.085, 0), p(0.25 + j * 0.08, -w * 0.8)]),
      ).join('');
      return (
        fill(body, dark(c, 0.12), { stroke: dark(c, 0.65), 'stroke-width': '0.9' }) +
        stroke(barbs, dark(c, 0.45), 0.8, { opacity: '0.6' }) +
        stroke(line([p(0.05, -w * 0.45), p(0.5, -w * 0.6), p(0.9, -w * 0.4)]), light(c, 0.4), 1.3, {
          opacity: '0.6',
        }) +
        stroke(line([p(0, 0), p(0.97, 0)]), light(c, 0.55), 1) +
        (eye ? oval(p(0.86, 0)[0], p(0.86, 0)[1], w * 0.62, w * 0.62, eye) : '')
      );
    })
    .join('');
}

/** The braid and red fringe of the Sapa Inca. */
export const incaFringe =
  ({
    braid = ['#b0302a', '#d9a336', '#2f5f8a'],
    feathers = ['#f2ead8', '#1d1a20'],
    helmet,
    gold = false,
  }: {
    braid?: readonly string[];
    feathers?: readonly string[];
    helmet?: string;
    gold?: boolean;
  } = {}): Draw =>
  (d, f) => {
    const rows = [0, 1, 2].map((i) => {
      const l = lift(rim(100, 5), 2 + i * 6.4, i);
      const twist = trace(l, 22)
        .map(([x, y], j) =>
          oval(x, y, 4.6, 3.5, dark(braid[(j + i) % braid.length]!, x > 185 ? 0.35 : x < 100 ? 0.12 : 0.05), {
            transform: `rotate(-24 ${x.toFixed(0)} ${y.toFixed(0)})`,
          }),
        )
        .join('');
      return stroke(line(l), '#24100f', 8.6) + twist;
    });
    const red = '#b3231f';
    const fringe = Array.from({ length: 15 }, (_, i) => {
      const x = 107 + i * 3.7;
      const y = 105 + Math.sin((i / 14) * Math.PI) * 2.5;
      return (
        stroke(`M${x} ${y}V${y + 19}`, dark(red, i > 10 ? 0.4 : 0.2), 3.4) +
        stroke(`M${x - 0.8} ${y}V${y + 18}`, light(red, 0.18), 1) +
        stroke(`M${x} ${y}V${y + 5}`, GOLD, 3.4)
      );
    }).join('');
    const cap = helmet
      ? solid(
          d,
          dome(98, 36, 5),
          helmet,
          84,
          222,
          'cloth',
          [0, 1, 2, 3]
            .map((i) =>
              stroke(line(lift(rim(88 - i * 13, 6), 0, i * 5)), i % 2 ? GOLD : dark(helmet, 0.5), 3),
            )
            .join(''),
        )
      : crop('#17110f', { high: 0.1, down: 0.7, way: 'fringe' })(d, f).front!;
    return {
      back:
        plumes(150, 64, -22, 26, feathers.length > 2 ? 5 : 3, 92, feathers) +
        (helmet ? '' : long('#17110f', { to: 226, wide: -0.2 })(d, f).back!),
      front:
        cap +
        (gold
          ? fill(shape([134, 86, 1], [132, 58], [150, 40], [170, 56], [168, 84, 1]), GOLD, {
              stroke: dark(GOLD, 0.6),
            }) + oval(151, 63, 7, 7, light(GOLD, 0.45))
          : '') +
        rows.join('') +
        fringe,
    };
  };
/** Great discs of gold or jade in the ears. */
export const earDisc =
  (colour = GOLD, r = 15): Draw =>
  (d) =>
    over(
      oval(214, 180, r + 1.6, (r + 1.6) * 1.08, dark(colour, 0.65)),
      oval(
        213.4,
        179.4,
        r,
        r * 1.08,
        d.around(208, 172, r * 1.6, light(colour, 0.6), colour, dark(colour, 0.45)),
      ),
      oval(213.4, 179.6, r * 0.52, r * 0.56, dark(colour, 0.35)),
      oval(212.8, 178.8, r * 0.4, r * 0.44, light(colour, 0.25)),
      oval(92, 180, r * 0.34, r * 0.95, dark(colour, 0.3)),
    );
/** Drops that hang from the ears. */
export const earDrop =
  (colour = '#f0e6d6', long2 = 1): Draw =>
  (_, f) =>
    over(
      stroke(`M210 182V${188 + long2 * 8}`, GOLD, 1.6),
      pearl(210, 191 + long2 * 9, 4.4, colour),
      pearl(95 - (f.wide ?? 0) * WIDE - (f.cheeks ?? 0) * 4, 186 + long2 * 7, 3, colour),
    );

interface MayaShape {
  plume?: readonly string[];
  /** What the front of it shows. */
  mask?: 'jade' | 'jaguar' | 'flower' | 'net' | 'none';
  wrap?: string;
}
/** Quetzal feathers over a band of jade, as the carved stones of the Maya show. */
export const mayaCrown =
  ({ plume = ['#1f8a62', '#2ba277', '#17705a'], mask = 'jade', wrap }: MayaShape = {}): Draw =>
  (d, f) => {
    const jade = '#3f9a78';
    const spots = dice(9);
    const masks = {
      none: '',
      jade:
        solid(
          d,
          shape([116, 84], [112, 58], [130, 40], [158, 40], [176, 56], [172, 84], [146, 92]),
          jade,
          112,
          176,
          'cloth',
          stroke('M144 40V90M114 64H176', dark(jade, 0.5), 1.4),
        ) +
        oval(130, 62, 6, 5, '#efe6d6') +
        oval(160, 61, 6.4, 5, '#efe6d6') +
        oval(131, 62.5, 2.6, 3.4, '#1c1210') +
        oval(161, 61.5, 2.6, 3.4, '#1c1210') +
        stroke('M130 79Q146 86 162 78', '#8f2f24', 4) +
        stroke('M133 79L159 78', '#efe6d6', 1.8, { 'stroke-dasharray': '3 1.6' }) +
        jewel(145, 50, 4, '#b0302a'),
      jaguar:
        solid(
          d,
          shape(
            [104, 96],
            [100, 62],
            [96, 34],
            [116, 42],
            [148, 34],
            [182, 40],
            [200, 28],
            [202, 62],
            [194, 92],
            [148, 98],
          ),
          '#c98a35',
          98,
          202,
          'cloth',
          Array.from({ length: 26 }, () => {
            const [x, y] = [100 + spots() * 100, 38 + spots() * 60];
            return oval(x, y, 4, 3.4, '#3a2012') + oval(x, y, 1.9, 1.5, '#d9a04a');
          }).join(''),
        ) +
        oval(128, 64, 7, 5.4, '#e8d67a') +
        oval(168, 62, 7.6, 5.4, '#e8d67a') +
        oval(129, 64, 2.4, 4.6, '#16100e') +
        oval(169, 62, 2.4, 4.6, '#16100e') +
        fill(shape([138, 74], [148, 71], [158, 73], [148, 82]), '#2a1512') +
        [112, 128, 164, 182]
          .map((x) =>
            fill(shape([x - 4, 90, 1], [x + 4, 90, 1], [x, 106, 1]), '#f0e6d0', {
              stroke: '#6a4a30',
              'stroke-width': '0.7',
            }),
          )
          .join(''),
      flower:
        Array.from({ length: 9 }, (_, i) => {
          const a = -1.45 + i * 0.36;
          return `<g transform="rotate(${(a * 57).toFixed(0)} 146 78)">${fill('M146 78C134 58 140 36 146 28C152 36 158 58 146 78Z', i % 2 ? '#e8c9c0' : '#f4ead8', { stroke: '#a35a52', 'stroke-width': '1' })}</g>`;
        }).join('') + jewel(146, 74, 7, jade),
      net:
        solid(
          d,
          dome(100, 46, 3),
          '#2f7f6c',
          86,
          220,
          'cloth',
          stroke(
            Array.from(
              { length: 14 },
              (_, i) => `M${70 + i * 13} 40L${100 + i * 13} 116M${100 + i * 13} 40L${70 + i * 13} 116`,
            ).join(''),
            '#9fd0ae',
            1.7,
          ),
        ) + jewel(134, 78, 8, jade),
    };
    const turn = wrap
      ? solid(
          d,
          shape(
            [86, 104],
            [70, 82],
            [74, 52],
            [106, 34],
            [152, 28],
            [202, 34],
            [234, 54],
            [236, 82],
            [216, 98],
            [180, 108],
            [134, 114],
          ),
          wrap,
          70,
          236,
          'cloth',
          strands(
            [
              [
                [70, 92],
                [110, 90],
                [170, 66],
                [236, 52],
              ],
              [
                [80, 48],
                [120, 40],
                [180, 34],
                [220, 40],
              ],
            ],
            13,
            [dark(wrap, 0.55), light(wrap, 0.45), dark(wrap, 0.3)],
            { width: 2.2, loose: 0.6 },
          ),
        )
      : '';
    return {
      back:
        plumes(150, 84, wrap ? -52 : -78, wrap ? 58 : 84, wrap ? 9 : 15, 118, plume) +
        (wrap ? '' : plumes(150, 78, -56, 62, 9, 78, ['#b0302a', '#d9a336'])),
      front:
        (wrap ? '' : crop('#17110f', { high: 0.1, bare: 0.3 })(d, f).front!) +
        turn +
        masks[mask] +
        shadow(102) +
        band(d, 103, 11, jade, false, 5) +
        beads(lift(rim(103, 5), 6), 15, 4.2, '#5fb592', '#3f9a78', '#7cc7a4') +
        jewel(131, 104, 6.5, '#b0302a'),
    };
  };

interface AztecShape {
  /** Feathers behind the head. */
  plume?: readonly string[];
  /** The face of a coyote or eagle over it, or the pointed crown of turquoise alone. */
  beast?: 'coyote' | 'eagle';
  stone?: string;
  fan?: number;
}
/** The pointed turquoise crown of the Aztec rulers. */
export const turquoiseCrown =
  ({ plume, beast, stone = '#2fa39a', fan = 11 }: AztecShape = {}): Draw =>
  (d, f) => {
    const face2 = shape(
      [88, 106, 1],
      [92, 84],
      [108, 58],
      [126, 24, 1],
      [146, 56],
      [184, 76],
      [218, 92, 1],
      [190, 101],
      [160, 108],
      [130, 111],
      [104, 109],
    );
    const roll = dice(31);
    const tiles = Array.from({ length: 150 }, () => {
      const [x, y] = [88 + roll() * 130, 26 + roll() * 86];
      const r = 2.4 + roll() * 2.2;
      return fill(
        shape(
          [x - r, y - r, 1],
          [x + r, y - r * 0.8, 1],
          [x + r * 0.8, y + r, 1],
          [x - r * 0.9, y + r * 0.8, 1],
        ),
        roll() > 0.5 ? light(stone, 0.12 + roll() * 0.25) : dark(stone, roll() * 0.35),
        { stroke: dark(stone, 0.6), 'stroke-width': '0.6' },
      );
    }).join('');
    const fur = beast === 'eagle' ? '#8a6238' : '#a8794a';
    const animal = beast
      ? solid(
          d,
          beast === 'eagle'
            ? shape(
                [84, 108, 1],
                [82, 66],
                [100, 34],
                [140, 18],
                [190, 26],
                [222, 60],
                [226, 112],
                [218, 150, 1],
                [206, 116],
                [170, 102],
                [130, 100],
              )
            : shape(
                [82, 108, 1],
                [82, 72],
                [92, 44],
                [88, 0, 1],
                [112, 28],
                [150, 24],
                [178, 28],
                [206, -4, 1],
                [214, 44],
                [226, 74],
                [228, 116],
                [220, 156, 1],
                [206, 116],
                [170, 102],
                [130, 100],
              ),
          fur,
          82,
          226,
          'cloth',
          strands(
            [
              [
                [90, 104],
                [96, 60],
                [130, 24],
              ],
              [
                [150, 100],
                [150, 60],
                [152, 24],
              ],
              [
                [214, 130],
                [212, 70],
                [176, 28],
              ],
            ],
            130,
            [dark(fur, 0.5), dark(fur, 0.2), light(fur, 0.35)],
            { width: 1.7, loose: 3 },
          ),
        ) +
        (beast === 'eagle'
          ? solid(
              d,
              shape([104, 70], [112, 56], [134, 56], [142, 74], [130, 92], [120, 112, 1], [114, 92]),
              '#e0b03c',
              104,
              142,
            ) +
            oval(158, 58, 8, 7, '#f2d24a') +
            oval(159, 58, 3.6, 4, '#14100e')
          : solid(
              d,
              shape([98, 84], [106, 66], [128, 60], [148, 68], [148, 86], [126, 100], [106, 98]),
              light(fur, 0.35),
              98,
              148,
            ) +
            oval(108, 78, 7, 5.6, '#1c1210') +
            oval(118, 56, 5, 4.4, '#f2d24a') +
            oval(156, 54, 5.6, 4.8, '#f2d24a') +
            oval(118, 56, 2, 3.2, '#14100e') +
            oval(157, 54, 2, 3.4, '#14100e') +
            [108, 122, 136]
              .map((x) => fill(shape([x - 3, 97, 1], [x + 3, 97, 1], [x, 107, 1]), '#f4ecd8'))
              .join(''))
      : '';
    return {
      back:
        (plume
          ? plumes(152, 78, -80, 80, fan, 116, plume) +
            plumes(152, 74, -62, 64, 9, 66, ['#b0302a', '#d9a336', '#2d6ea8'])
          : '') + long('#17110f', { to: 236, wide: -0.1 })(d, f).back!,
      front: beast
        ? animal
        : crop('#17110f', { high: 0.1, down: 0.5, way: 'fringe' })(d, f).front! +
          shadow(104) +
          solid(d, face2, stone, 88, 218, 'cloth', tiles) +
          stroke(
            line([
              [90, 104],
              [130, 110],
              [180, 104],
              [217, 92],
            ]),
            '#b0302a',
            4,
          ),
    };
  };

// ---- Cambodia ----

interface KhmerShape {
  /** A pointed crown of gold, or only the hair in a small knot. */
  cone?: 'tall' | 'round' | 'knot';
  gems?: string;
}
export const khmerCrown =
  ({ cone = 'tall', gems = '#b0302a' }: KhmerShape = {}): Draw =>
  (d, f) => {
    if (cone === 'knot') {
      const c = '#1c1412';
      const knot = shape([134, 50], [130, 28], [148, 14], [172, 20], [178, 42], [168, 56]);
      return over(
        crop(c, { bare: 0.15 })(d, f).front!,
        mass(
          d,
          c,
          knot,
          [
            [
              [136, 50],
              [134, 28],
              [150, 16],
            ],
            [
              [168, 54],
              [176, 36],
              [164, 18],
            ],
          ],
          26,
          6,
        ),
        stroke(
          line([
            [134, 50],
            [152, 56],
            [170, 52],
          ]),
          GOLD,
          4,
        ),
      );
    }
    const h = cone === 'tall' ? [92, 72, 52, 34, 18, 4, -10] : [88, 66, 46, 30];
    const tiers = h.map((y, i) => {
      const w = 48 - i * (cone === 'tall' ? 6.6 : 8);
      const x = 154;
      return (
        solid(
          d,
          shape(
            [x - w, y, 1],
            [x - w * 0.98, y - 13],
            [x - w * 0.82, y - 22, 1],
            [x, y - 17],
            [x + w * 0.82, y - 24, 1],
            [x + w * 0.98, y - 15],
            [x + w, y - 4, 1],
            [x, y + 5],
          ),
          GOLD,
          x - w,
          x + w,
          'metal',
        ) +
        beads(
          [
            [x - w + 3, y - 3],
            [x, y + 2],
            [x + w - 3, y - 7],
          ],
          Math.max(4, 11 - i),
          2.2,
          light(GOLD, 0.35),
          gems,
        )
      );
    });
    const tip =
      cone === 'tall'
        ? fill(shape([146, -26, 1], [150, -34], [153, -40, 1], [157, -34], [161, -27, 1]), light(GOLD, 0.2))
        : jewel(154, 6, 8, gems, 1.2);
    const petals = trace(lift(rim(104, 4), 13), 13).map(
      ([x, y]) =>
        fill(
          shape([x - 6, y + 3, 1], [x - 5, y - 6], [x, y - 15, 1], [x + 5, y - 6], [x + 6, y + 3, 1]),
          GOLD,
          { stroke: dark(GOLD, 0.65), 'stroke-width': '1' },
        ) + oval(x, y - 3, 1.8, 2.8, gems),
    );
    return over(
      crop('#1c1412', { bare: 0 })(d, f).front!,
      tip,
      ...tiers.reverse(),
      shadow(104),
      ...petals,
      band(d, 105, 13, GOLD, true, 4),
      beads(lift(rim(105, 4), 6), 17, 2.6, gems, '#efe6d6'),
    );
  };

// ---- Ethiopia ----

/** A tall crown in three storeys with a cross. */
export const tieredCrown =
  ({ cloth, tiers = 3 }: { cloth?: string; tiers?: number } = {}): Draw =>
  (d, f) => {
    const store = Array.from({ length: tiers }, (_, i) => {
      const w = 64 - i * 13;
      const y = 94 - i * 28;
      const x = 153;
      const s = shape(
        [x - w, y + 3, 1],
        [x - w * 1.05, y - 12],
        [x - w * 0.8, y - 27, 1],
        [x, y - 24],
        [x + w * 0.8, y - 31, 1],
        [x + w * 1.05, y - 18],
        [x + w, y - 7, 1],
        [x, y + 10],
      );
      const holes = Array.from({ length: 7 - i }, (_, j) => {
        const a = x - w * 0.8 + (j * w * 1.6) / (6 - i);
        return fill(
          shape([a, y - 20], [a + 4, y - 10], [a, y - 1], [a - 4, y - 10]),
          j % 2 ? '#2d6ea8' : '#b0302a',
          { stroke: light(GOLD, 0.4), 'stroke-width': '1.2' },
        );
      }).join('');
      return (
        solid(d, s, GOLD, x - w, x + w, 'metal', holes) +
        beads(
          [
            [x - w, y + 1],
            [x, y + 8],
            [x + w, y - 9],
          ],
          19 - i * 4,
          2.1,
          light(GOLD, 0.5),
        )
      );
    });
    const y = 94 - tiers * 28 + 3;
    const cross =
      stroke(`M153 ${y + 4}V${y - 22}M143 ${y - 12}H163`, dark(GOLD, 0.6), 6) +
      stroke(`M153 ${y + 4}V${y - 22}M143 ${y - 12}H163`, light(GOLD, 0.3), 3.4);
    return {
      back: cloth ? headcloth(cloth)(d, f).back! : '',
      front:
        (cloth ? headcloth(cloth)(d, f).front! : '') +
        cross +
        store.reverse().join('') +
        band(d, 106, 13, GOLD, true, 4) +
        trace(lift(rim(106, 4), 6), 9)
          .map(([x, b], i) => jewel(x, b, 3.6, i % 2 ? '#3f8f5a' : '#b0302a'))
          .join(''),
    };
  };
/** A cloth tied round the head, with the ends behind. */
export const headcloth =
  (colour: string, edge?: string): Draw =>
  (d) => {
    const folds = strands(
      [
        [
          [92, 108],
          [130, 104],
          [214, 92],
        ],
        [
          [104, 66],
          [146, 56],
          [206, 70],
        ],
      ],
      7,
      [dark(colour, 0.4), light(colour, 0.5)],
      { width: 1.5 },
    );
    return {
      back: solid(
        d,
        shape([206, 98], [228, 120], [236, 170], [246, 214], [226, 222], [216, 180], [204, 130]),
        colour,
        200,
        246,
      ),
      front:
        shadow(110) +
        solid(d, dome(111, 52, 3), colour, 86, 220, 'cloth', folds) +
        (edge ? stroke(line(lift(rim(110, 2), 3)), edge, 4) : ''),
    };
  };
/** A dark hat with a wide brim over a white headcloth, as in photographs of Menelik II. */
export const brimHat = (): Draw => (d, f) => {
  const c = '#3b3230';
  const brim = shape(
    [38, 84],
    [72, 70],
    [150, 62],
    [232, 62],
    [272, 72],
    [250, 88],
    [196, 98],
    [136, 102],
    [78, 98],
  );
  const top = shape(
    [100, 78, 1],
    [104, 40],
    [122, 22],
    [152, 18],
    [188, 22],
    [204, 42],
    [206, 74, 1],
    [150, 80],
  );
  const cloth = headcloth('#efe9df')(d, f);
  return {
    back: cloth.back!,
    front: `${cloth.front}${soft(
      stroke(
        line([
          [92, 100],
          [140, 106],
          [206, 96],
        ]),
        '#24100f',
        8,
        { opacity: '0.4' },
      ),
      4,
    )}${solid(d, top, c, 100, 206)}${stroke(
      line([
        [101, 74],
        [150, 77],
        [206, 70],
      ]),
      '#15100f',
      9,
    )}${solid(d, brim, c, 38, 272)}`,
  };
};
/** Rows of thin braids drawn back over the head. */
export const cornrows =
  (colour: string): Draw =>
  (d, f) => {
    const base = crop(colour, { bare: 0.1, down: -0.1 })(d, f).front!;
    const rows = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;
      const pts: Pt[] = [
        [98 + t * 100, 112 - Math.sin(t * Math.PI) * 26 + t * 6],
        [104 + t * 104, 80 - Math.sin(t * Math.PI) * 14 + t * 8],
        [150 + t * 68, 54 + t * 50],
      ];
      return (
        soft(stroke(line(pts), '#000000', 7, { opacity: '0.8' }), 2) +
        stroke(line(pts), light(colour, 0.1), 6) +
        stroke(line(pts), light(colour, 0.24), 3.4, { 'stroke-dasharray': '1.5 4' })
      );
    });
    return {
      back: solid(
        d,
        shape([200, 120], [226, 130], [236, 180], [230, 226], [212, 224], [206, 170]),
        colour,
        200,
        236,
        'cloth',
        strands(
          [
            [
              [204, 120],
              [212, 224],
            ],
            [
              [226, 130],
              [230, 226],
            ],
          ],
          7,
          ['#000000', light(colour, 0.25)],
          { width: 2 },
        ),
      ),
      front: base + rows.join(''),
    };
  };

// ---- Europe ----

/** A cone of iron with a bar over the nose. */
export const nasalHelm = (): Draw => (d) => {
  const iron = '#8d949c';
  const cone = shape(
    [88, 108, 1],
    [90, 72],
    [116, 24],
    [150, -14, 1],
    [186, 20],
    [214, 66],
    [218, 98, 1],
    [190, 109],
    [160, 116],
    [130, 118],
    [104, 115],
  );
  const nose = shape([122, 108, 1], [139, 108, 1], [136, 150], [134, 178, 1], [122, 178, 1], [122, 150]);
  return over(
    shadow(114),
    solid(d, cone, iron, 88, 218, 'metal', stroke('M150 -14C142 30 134 70 132 118', dark(iron, 0.6), 2)),
    band(d, 116, 12, mix(iron, GOLD, 0.6), true, 2),
    solid(d, nose, light(iron, 0.35), 116, 146, 'dull'),
    beads(lift(rim(116, 2), 6), 15, 2, '#d8d8d4'),
  );
};
/** The royal crown over a mail hood. */
export const mailHood =
  (crownShape?: CrownShape): Draw =>
  (d) => {
    const iron = '#7e868e';
    const hood = shape(
      [88, 108],
      [84, 78],
      [104, 54],
      [150, 46],
      [200, 56],
      [224, 88],
      [228, 140],
      [232, 200],
      [250, 250, 1],
      [160, 274],
      [66, 262, 1],
      [84, 224],
      [82, 170],
      [84, 130],
    );
    const rings = (all: string): string => {
      let r = '';
      for (let y = 46; y < 276; y += 5)
        for (let x = 60 + (y % 2) * 3; x < 256; x += 6) r += `M${x} ${y}a2.6 2.6 0 1 1 3.6 3.4`;
      return stroke(r, all, 1, { opacity: '0.75' });
    };
    const collar = shape(
      [88, 108],
      [86, 150],
      [90, 196],
      [110, 233],
      [138, 245],
      [178, 233],
      [202, 200],
      [208, 150],
      [214, 96],
      [226, 100],
      [230, 150],
      [234, 206],
      [252, 258, 1],
      [160, 282],
      [62, 268, 1],
      [80, 226],
      [78, 170],
      [80, 128],
    );
    return {
      back: fill(hood, dark(iron, 0.6)),
      front:
        solid(d, collar, iron, 70, 250, 'dull', rings(light(iron, 0.35)) + rings(dark(iron, 0.6))) +
        solid(d, dome(108, 48, 3), iron, 84, 222, 'dull', rings(light(iron, 0.35))) +
        (crownShape ? crownOf(d, crownShape) : ''),
    };
  };
/** A flat cap of the Renaissance. */
export const flatCap =
  ({
    colour = black,
    plume,
    gem,
    fold,
  }: {
    colour?: string;
    plume?: string;
    gem?: string;
    fold?: string;
  } = {}): Draw =>
  (d) => {
    const top = shape(
      [70, 82],
      [84, 56],
      [122, 40],
      [170, 38],
      [216, 50],
      [240, 76],
      [226, 96],
      [190, 100],
      [140, 106],
      [92, 102],
    );
    const brim = ribbon(rim(104, 5), lift(rim(104, 5), 17, -4));
    const spine: Pt[] = [
      [92, 74],
      [130, 48],
      [186, 40],
      [238, 64],
      [258, 100],
    ];
    const feather = plume
      ? strands(
          [spine, spine.map(([x, y], i): Pt => [x - 6 + i * 2, y - 17 + i * 2])],
          60,
          [dark(plume, 0.3), plume, light(plume, 0.6)],
          { width: 1.7, loose: 3 },
        ) +
        strands(
          [spine, spine.map(([x, y], i): Pt => [x + i * 2, y + 13])],
          50,
          [dark(plume, 0.4), plume, light(plume, 0.4)],
          { width: 1.7, loose: 3 },
        ) +
        stroke(line(spine), light(plume, 0.6), 1.6)
      : '';
    return over(
      shadow(106, 4),
      solid(
        d,
        top,
        colour,
        70,
        240,
        'cloth',
        strands(
          [
            [
              [84, 90],
              [110, 56],
              [160, 42],
            ],
            [
              [190, 96],
              [214, 70],
              [200, 48],
            ],
          ],
          12,
          [dark(colour, 0.6), light(colour, 0.3)],
          { width: 1.6, opacity: 0.4 },
        ),
      ),
      feather,
      solid(d, brim, fold ?? colour, 80, 224),
      gem ? jewel(112, 98, 5.5, gem) + beads(lift(rim(104, 5), 8), 9, 2.4, GOLD) : '',
    );
  };
/** Napoleon's hat, worn across the head. */
export const bicorne = (): Draw => (d) => {
  const path = shape(
    [28, 92, 1],
    [52, 60],
    [88, 24],
    [128, 8],
    [162, 6],
    [206, 20],
    [250, 58],
    [280, 88, 1],
    [240, 88],
    [200, 94],
    [150, 106],
    [96, 104],
    [56, 94],
  );
  const fold = line([
    [28, 92],
    [70, 58],
    [130, 38],
    [180, 38],
    [236, 58],
    [280, 88],
  ]);
  return over(
    shadow(106, 4),
    solid(
      d,
      path,
      black,
      28,
      280,
      'cloth',
      sheen([
        [66, 80],
        [104, 40],
        [140, 26],
      ]) + soft(stroke(fold, '#000000', 5, { opacity: '0.8' }), 2),
    ),
    stroke(fold, light(black, 0.32), 1.6),
    oval(108, 66, 11, 11, '#b0302a'),
    oval(108, 66, 7.4, 7.4, '#efe9df'),
    oval(108, 66, 3.8, 3.8, '#2a4d8f'),
    stroke('M108 66L114 100', GOLD, 3),
  );
};
export const fez =
  (gem?: string): Draw =>
  (d) => {
    const red = '#a3231f';
    const path = shape(
      [92, 104, 1],
      [94, 60],
      [98, 22, 1],
      [150, 14],
      [200, 20, 1],
      [210, 60],
      [216, 92, 1],
      [190, 103],
      [160, 110],
      [130, 112],
      [104, 109],
    );
    const tassel = strands(
      [
        [
          [150, 16],
          [192, 14],
          [222, 40],
          [230, 122],
        ],
        [
          [154, 18],
          [196, 22],
          [216, 50],
          [214, 120],
        ],
      ],
      34,
      ['#0f1730', '#27396a', '#4b63a0'],
      { width: 1.7, loose: 1.2 },
    );
    return over(
      shadow(106),
      solid(d, path, red, 92, 216),
      tassel,
      oval(150, 16, 5, 3, '#27396a'),
      gem ? plumes(130, 62, -16, 18, 5, 58, ['#efe9df', '#d8d2c4']) + jewel(131, 66, 9, gem, 1.2) : '',
    );
  };
/** Gold and jewels on a rim of dark fur, with a cross: the cap of the grand princes of Moscow. */
export const furCrown = (): Draw => (d) => {
  const cone = shape(
    [96, 92, 1],
    [100, 54],
    [122, 24],
    [152, 8],
    [184, 22],
    [208, 50],
    [212, 84, 1],
    [150, 98],
  );
  const fur = shape(
    [82, 108],
    [78, 90],
    [92, 78],
    [130, 84],
    [170, 80],
    [206, 68],
    [226, 72],
    [226, 92],
    [212, 104],
    [170, 116],
    [120, 118],
  );
  const c = '#4a3022';
  const cross = 'M152 8V-20M143 -10H161M146 -2H158';
  return over(
    shadow(112, 4),
    stroke(cross, dark(GOLD, 0.6), 6) + stroke(cross, light(GOLD, 0.3), 3.4),
    solid(
      d,
      cone,
      GOLD,
      96,
      212,
      'metal',
      stroke(
        'M152 8C130 30 118 60 114 96M152 8C152 40 150 70 150 100M152 8C178 30 190 60 192 92',
        dark(GOLD, 0.5),
        2.2,
      ),
    ),
    jewel(134, 58, 6, '#b0302a'),
    jewel(170, 56, 6, '#3f8f5a'),
    jewel(110, 74, 4.6, '#2d6ea8'),
    jewel(198, 68, 4.6, '#2d6ea8'),
    pearl(152, 34, 4),
    solid(
      d,
      fur,
      c,
      78,
      226,
      'cloth',
      strands(
        [
          [
            [84, 108],
            [84, 78],
          ],
          [
            [130, 118],
            [134, 84],
          ],
          [
            [180, 114],
            [184, 76],
          ],
          [
            [222, 98],
            [226, 66],
          ],
        ],
        150,
        [dark(c, 0.5), light(c, 0.2), light(c, 0.4)],
        { width: 1.5, loose: 3 },
      ),
    ),
  );
};
/** A small crown on hair or a veil. */
export const smallCrown =
  (veil?: string): Draw =>
  (d) => {
    const lace = veil
      ? shape(
          [92, 112],
          [92, 76],
          [120, 52],
          [156, 46],
          [198, 56],
          [224, 90],
          [236, 150],
          [258, 230],
          [262, 262, 1],
          [228, 262, 1],
          [216, 200],
          [206, 140],
          [196, 104],
          [150, 84],
          [112, 94],
        )
      : '';
    return {
      front:
        (lace
          ? `<g opacity="0.94">${solid(
              d,
              lace,
              veil!,
              90,
              262,
              'cloth',
              strands(
                [
                  [
                    [110, 90],
                    [170, 74],
                    [230, 160],
                    [240, 262],
                  ],
                  [
                    [130, 60],
                    [200, 66],
                    [244, 160],
                    [262, 262],
                  ],
                ],
                16,
                [dark(veil!, 0.25), '#ffffff'],
                { width: 1.4 },
              ) +
                stroke(
                  line([
                    [96, 110],
                    [118, 94],
                    [150, 86],
                    [194, 104],
                    [205, 140],
                    [215, 200],
                    [228, 262],
                  ]),
                  dark(veil!, 0.3),
                  3,
                  { 'stroke-dasharray': '1 4' },
                ),
            )}</g>`
          : '') +
        `<g transform="translate(77 6) scale(0.5)">${crownOf(d, { arches: true, at: 104, out: 0, points: 'leaf', tall: 22, metal: '#cfd3d8', gems: ['#8fb6d8', '#e8eef4'] })}</g>`,
    };
  };
/** Pearls and jewels set in hair. */
export const hairJewels =
  (gem = '#b0302a'): Draw =>
  () =>
    over(
      beads(
        [
          [96, 92],
          [120, 74],
          [152, 68],
          [186, 74],
          [212, 96],
        ],
        19,
        3.2,
      ),
      beads(
        [
          [104, 78],
          [128, 58],
          [156, 52],
          [190, 60],
          [212, 82],
        ],
        9,
        2.4,
      ),
      jewel(136, 74, 6.5, gem, 1.2),
      pearl(136, 86, 3.6),
    );
/** The iron helmet of Goguryeo's riders. */
export const lamellarHelm = (): Draw => (d) => {
  const iron = '#6d7078';
  const plates = Array.from({ length: 8 }, (_, i) =>
    line([
      [86 + i * 18, 118],
      [92 + i * 17, 74],
      [128 + i * 7, 26],
    ]),
  ).join('');
  const guard = (dir: 1 | -1): string => {
    const x = dir < 0 ? 86 : 216;
    return solid(
      d,
      dir < 0
        ? shape([84, 108], [94, 114], [96, 160], [104, 208], [88, 206], [78, 160])
        : shape([202, 104], [222, 98], [234, 150], [228, 210], [204, 222], [206, 160]),
      light(iron, 0.3),
      x - 20,
      x + 20,
      'dull',
      stroke(
        Array.from({ length: 7 }, (_, i) => `M${x - 24} ${116 + i * 15}h48`).join(''),
        dark(iron, 0.65),
        1.6,
      ),
    );
  };
  const hair = '#a02a22';
  return over(
    shadow(112),
    guard(-1),
    guard(1),
    mass(
      d,
      hair,
      shape([148, 4], [128, -16], [140, -38], [176, -36], [204, -6], [216, 30], [190, 14], [162, 2]),
      [
        [
          [150, 2],
          [134, -20],
          [146, -34],
        ],
        [
          [156, 2],
          [186, -22],
          [208, 24],
        ],
      ],
      60,
      4,
      1.7,
    ),
    solid(
      d,
      shape(
        [88, 108, 1],
        [88, 72],
        [110, 38],
        [138, 16],
        [150, 2],
        [166, 16],
        [196, 36],
        [216, 66],
        [218, 98, 1],
        [190, 109],
        [160, 116],
        [130, 118],
        [104, 115],
      ),
      iron,
      88,
      218,
      'metal',
      stroke(plates, dark(iron, 0.65), 1.8),
    ),
    band(d, 115, 12, GOLD, true, 2),
    jewel(131, 114, 5, '#b0302a'),
  );
};
/** An iron helmet wrapped in cloth, for a West African commander. */
export const wrappedHelm =
  (cloth: string): Draw =>
  (d, f) => {
    const iron = '#7c7a76';
    const wrap = turban(cloth, { high: -0.15, wide: 0.12, tail: true })(d, f);
    return {
      back: wrap.back!,
      front:
        solid(
          d,
          shape(
            [98, 80, 1],
            [108, 46],
            [134, 22],
            [153, 2, 1],
            [172, 20],
            [200, 44],
            [208, 76, 1],
            [150, 86],
          ),
          iron,
          98,
          208,
          'metal',
        ) +
        pearl(153, 0, 4.5, GOLD) +
        wrap.front!,
    };
  };

// ---- Glasses and small things ----

export const glasses =
  (cord = true): Draw =>
  () => {
    const g = '#5a4a30';
    const glass = (x: number, y: number, r: number): string =>
      oval(x, y, r, r * 0.92, '#e8f2f4', { opacity: '0.16' }) +
      ring(x, y, r, g) +
      stroke(`M${x - r * 0.6} ${y - r * 0.2}L${x - r * 0.1} ${y - r * 0.65}`, '#ffffff', 1.6, {
        opacity: '0.6',
      });
    return over(
      glass(112.5, 156, 14),
      glass(163, 155, 16),
      stroke('M126 152Q134 145 147 151', g, 2.2),
      cord ? stroke('M179 158C196 190 196 230 206 280', '#1d1512', 1.1) : '',
    );
  };
const ring = (x: number, y: number, r: number, c: string): string =>
  stroke(
    `M${x - r} ${y}a${r} ${r * 0.92} 0 1 1 ${r * 2} 0a${r} ${r * 0.92} 0 1 1 ${-r * 2} 0`,
    light(c, 0.2),
    1.7,
  );

/** A long, narrow beard of plaited gold and blue, tied on, as the kings of Egypt wore it. */
export const falseBeard = (): Draw => (d) => {
  const path = shape(
    [125, 234, 1],
    [143, 234, 1],
    [146, 262],
    [149, 292],
    [142, 300],
    [129, 298],
    [124, 288],
    [125, 260],
  );
  const rows = Array.from({ length: 10 }, (_, i) => `M120 ${240 + i * 6.5}l14 4l16 -4`).join('');
  return over(
    stroke('M97 172C98 200 108 224 126 236M203 176C200 204 176 228 143 238', '#1f2f55', 1.8),
    solid(d, path, '#2b4a86', 124, 149, 'cloth', stroke(rows, GOLD, 2.2)),
  );
};
/** Several things worn together. */
export const all =
  (...draws: Draw[]): Draw =>
  (d, f) => {
    const made = draws.map((w) => w(d, f));
    return { back: made.map((m) => m.back ?? '').join(''), front: made.map((m) => m.front ?? '').join('') };
  };
