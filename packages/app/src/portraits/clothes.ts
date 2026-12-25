/** What rulers wear from the neck down. Drawn over the neck and under the head. */
import type { Draw } from './hair.ts';
import {
  beads,
  dark,
  dice,
  fill,
  GOLD,
  jewel,
  light,
  line,
  oval,
  type Pt,
  pearl,
  shape,
  shine,
  soft,
  solid,
  strands,
  stroke,
  trace,
} from './paint.ts';

const SILVER = '#c9ccd2';
/** The shoulders, open down to a point below the neck. */
const body = (l: Pt, low: Pt, r: Pt, broad = 0): string =>
  shape(
    [l[0], l[1], 1],
    [68 - broad, 272],
    [28 - broad, 294],
    [8 - broad, 330, 1],
    [300 + broad, 330, 1],
    [288 + broad, 294],
    [252 + broad, 270],
    [r[0], r[1], 1],
    [(r[0] + low[0]) / 2 + 8, (r[1] + low[1]) / 2 + 6],
    [low[0], low[1], 1],
    [(l[0] + low[0]) / 2 - 7, (l[1] + low[1]) / 2 + 6],
  );
const folds = (colour: string, guides: readonly (readonly Pt[])[], count = 14, seed = 3): string =>
  soft(strands(guides, count, [dark(colour, 0.6)], { width: 4, loose: 4, seed, opacity: 0.4 }), 2) +
  strands(guides, count, [dark(colour, 0.5), light(colour, 0.1 + shine(colour) * 0.25)], {
    width: 1.3,
    loose: 4,
    seed,
    opacity: 0.5,
  });
/** Folds that hang from both shoulders. */
const hang = (colour: string): string =>
  folds(
    colour,
    [
      [
        [70, 274],
        [40, 300],
        [26, 330],
      ],
      [
        [112, 262],
        [96, 296],
        [92, 330],
      ],
      [
        [134, 290],
        [138, 310],
        [136, 330],
      ],
    ],
    9,
    3,
  ) +
  folds(
    colour,
    [
      [
        [180, 280],
        [176, 306],
        [172, 330],
      ],
      [
        [216, 262],
        [226, 296],
        [224, 330],
      ],
      [
        [252, 272],
        [276, 300],
        [292, 330],
      ],
    ],
    9,
    4,
  );
const under = (y = 268): string =>
  soft(
    fill(
      shape([108, y - 10], [160, y + 10], [220, y - 14], [214, y + 6], [160, y + 24], [112, y + 6]),
      '#1d0f16',
      { opacity: '0.45' },
    ),
    4,
  );

/** A cloth or robe with a round neck, and a border along it. */
export const tunic =
  (
    colour: string,
    edge?: string,
    { pattern = '', deep = 0 }: { pattern?: string; deep?: number } = {},
  ): Draw =>
  (d) => {
    const low = 278 + deep * 26;
    const neck2: Pt[] = [
      [104, 260],
      [122, low - 6],
      [156, low + 2],
      [192, low - 8],
      [218, 256],
    ];
    return {
      front:
        solid(d, body([104, 260], [156, low], [218, 256]), colour, 10, 300, 'cloth', hang(colour) + pattern) +
        (edge
          ? stroke(line(neck2), dark(edge, 0.5), 9.5) +
            stroke(line(neck2), edge, 7.5) +
            stroke(line(neck2), light(edge, 0.4), 1.6, { 'stroke-dasharray': '3 3' })
          : ''),
    };
  };

/** A wide collar of coloured beads, as in Egypt. */
export const beadCollar =
  (colours: readonly string[] = ['#2b4a86', GOLD, '#2f8f86', GOLD, '#a8382a'], linen = '#ece3d0'): Draw =>
  (d) => {
    const ring = (k: number): Pt[] => [
      [104 - k * 9, 262 + k * 0.6],
      [122 - k * 5, 276 + k * 6],
      [156, 283 + k * 8.6],
      [194 + k * 5, 274 + k * 6],
      [218 + k * 9, 257 + k * 1.2],
    ];
    const rows = colours
      .map(
        (c, i) =>
          stroke(line(ring(i)), dark(c, 0.5), 9.6) +
          stroke(line(ring(i)), c, 8) +
          stroke(line(ring(i)), i % 2 ? dark(c, 0.4) : light(c, 0.35), 5, {
            'stroke-dasharray': i % 2 ? '1.5 3' : '2 2.6',
          }),
      )
      .join('');
    const drops = trace(ring(colours.length - 0.15), 25)
      .map(
        ([x, y]) =>
          oval(x, y + 2, 2.6, 4.4, dark(GOLD, 0.3)) + oval(x - 0.4, y + 1.4, 1.8, 3.4, light(GOLD, 0.25)),
      )
      .join('');
    return {
      front:
        solid(d, body([66, 280], [156, 326], [252, 274]), linen, 10, 300, 'cloth', hang(linen)) +
        under(272) +
        rows +
        drops,
    };
  };

/** A toga or cloak of thick folds, thrown over the shoulder on the right. */
export const toga =
  (colour = '#efe8da', edge = '#7a1f4a', inner = '#e6dcc8'): Draw =>
  (d) => {
    const fold = shape(
      [192, 250],
      [230, 252],
      [280, 280],
      [306, 330, 1],
      [30, 330, 1],
      [70, 312],
      [130, 302],
      [178, 280],
    );
    const roll = shape(
      [188, 254],
      [212, 254],
      [214, 276],
      [176, 308],
      [110, 330, 1],
      [40, 332, 1],
      [96, 308],
      [156, 284],
    );
    return {
      front:
        solid(d, body([104, 260], [152, 284], [218, 256]), inner, 10, 300, 'cloth', hang(inner)) +
        solid(
          d,
          fold,
          colour,
          40,
          300,
          'cloth',
          folds(
            colour,
            [
              [
                [200, 252],
                [170, 296],
                [60, 330],
              ],
              [
                [230, 254],
                [220, 300],
                [180, 332],
              ],
              [
                [270, 276],
                [286, 300],
                [290, 332],
              ],
            ],
            22,
          ),
        ) +
        solid(
          d,
          roll,
          light(colour, 0.1),
          40,
          214,
          'cloth',
          folds(
            colour,
            [
              [
                [192, 256],
                [156, 288],
                [46, 330],
              ],
              [
                [212, 262],
                [176, 304],
                [110, 332],
              ],
            ],
            9,
          ),
        ) +
        stroke(
          line([
            [190, 254],
            [158, 284],
            [98, 308],
            [36, 331],
          ]),
          dark(edge, 0.2),
          6,
        ) +
        stroke(
          line([
            [189, 253],
            [157, 283],
            [97, 307],
            [35, 330],
          ]),
          light(edge, 0.15),
          2,
        ),
    };
  };

/** Shaped armour with a cloak held by a brooch. */
export const cuirass =
  (metal = '#b58a45', cloak = '#a3231f', gem = '#d9a336'): Draw =>
  (d) => {
    const chest = body([92, 266], [154, 292], [226, 262]);
    const medal = [
      [118, 312],
      [190, 308],
    ]
      .map(
        ([x, y]) =>
          oval(x!, y!, 11, 11, dark(metal, 0.5)) +
          oval(x! - 0.6, y! - 0.6, 8.6, 8.6, light(metal, 0.25)) +
          oval(x!, y!, 4, 4, dark(metal, 0.3)),
      )
      .join('');
    const strap = shape([92, 264, 1], [112, 260, 1], [124, 300], [118, 330, 1], [96, 330, 1], [96, 296]);
    return {
      front:
        solid(d, body([100, 262], [154, 282], [220, 258]), '#e8dfce', 10, 300) +
        solid(
          d,
          chest,
          metal,
          20,
          290,
          'metal',
          stroke('M154 292C150 306 152 318 152 332', dark(metal, 0.55), 2.4) +
            soft(oval(104, 312, 26, 12, light(metal, 0.7), { opacity: '0.4' }), 9),
        ) +
        beads(
          [
            [92, 268],
            [120, 285],
            [154, 294],
            [196, 282],
            [226, 264],
          ],
          17,
          2.4,
          light(metal, 0.2),
        ) +
        solid(d, strap, dark(metal, 0.15), 92, 124, 'metal') +
        medal +
        solid(
          d,
          shape([184, 262], [222, 252], [262, 266], [292, 292], [308, 332, 1], [236, 332, 1], [220, 296]),
          cloak,
          184,
          306,
          'cloth',
          folds(
            cloak,
            [
              [
                [200, 260],
                [228, 296],
                [240, 332],
              ],
              [
                [250, 262],
                [286, 296],
                [304, 332],
              ],
            ],
            15,
          ),
        ) +
        solid(
          d,
          shape([70, 270], [96, 262], [88, 292], [60, 332, 1], [2, 332, 1], [24, 294]),
          cloak,
          2,
          96,
          'cloth',
          folds(
            cloak,
            [
              [
                [88, 268],
                [66, 300],
                [54, 332],
              ],
              [
                [60, 274],
                [24, 300],
                [8, 332],
              ],
            ],
            9,
          ),
        ) +
        jewel(204, 268, 9, gem),
    };
  };

/** A cloak fastened at the neck or on one shoulder. */
export const cloak =
  (
    colour: string,
    {
      inner = '#d8ccb4',
      edge = GOLD,
      pin = GOLD,
      fur,
      side = true,
    }: { inner?: string; edge?: string; pin?: string; fur?: string; side?: boolean } = {},
  ): Draw =>
  (d) => {
    const near = side
      ? shape(
          [112, 258],
          [170, 278],
          [204, 256],
          [254, 268],
          [290, 292],
          [308, 332, 1],
          [110, 332, 1],
          [172, 304],
          [186, 288],
          [140, 284],
          [104, 270],
        )
      : shape(
          [198, 254],
          [222, 252],
          [262, 268],
          [292, 292],
          [308, 332, 1],
          [196, 332, 1],
          [178, 300],
          [186, 276],
        );
    const far = shape(
      [110, 258],
      [70, 270],
      [28, 292],
      [4, 332, 1],
      [side ? 70 : 118, 332, 1],
      [side ? 96 : 130, 300],
      [124, 278],
    );
    const border = side
      ? [
          [104, 268],
          [140, 286],
          [186, 288],
        ]
      : [
          [198, 256],
          [184, 278],
          [180, 302],
          [196, 332],
        ];
    const other = side
      ? []
      : [
          [112, 260],
          [126, 280],
          [130, 302],
          [118, 332],
        ];
    const trim = (p: number[][]): string =>
      p.length
        ? fur
          ? strands([p as unknown as Pt[], p.map(([x, y]) => [x! + 2, y! + 1] as const)], 6, [fur], {
              width: 15,
              loose: 2,
            }) +
            strands(
              [p.map(([x, y]) => [x! - 9, y! - 2] as const), p.map(([x, y]) => [x! + 9, y! + 4] as const)],
              34,
              [dark(fur, 0.45), light(fur, 0.35)],
              { width: 1.6, loose: 5 },
            )
          : stroke(line(p as unknown as Pt[]), dark(edge, 0.45), 8) +
            stroke(line(p as unknown as Pt[]), edge, 6) +
            stroke(line(p as unknown as Pt[]), dark(edge, 0.5), 2, { 'stroke-dasharray': '2 3' })
        : '';
    return {
      front:
        solid(d, body([104, 260], [154, 284], [218, 256]), inner, 10, 300, 'cloth', hang(inner)) +
        under(270) +
        solid(
          d,
          far,
          colour,
          0,
          130,
          'cloth',
          folds(
            colour,
            [
              [
                [100, 262],
                [66, 296],
                [60, 332],
              ],
              [
                [60, 274],
                [24, 300],
                [10, 332],
              ],
            ],
            10,
          ),
        ) +
        solid(
          d,
          near,
          colour,
          side ? 104 : 180,
          306,
          'cloth',
          folds(
            colour,
            [
              [
                [side ? 130 : 200, 276],
                [190, 300],
                [side ? 130 : 206, 332],
              ],
              [
                [230, 258],
                [246, 296],
                [240, 332],
              ],
              [
                [264, 270],
                [290, 300],
                [302, 332],
              ],
            ],
            18,
          ),
        ) +
        trim(border) +
        trim(other) +
        (side
          ? jewel(114, 268, 9, pin)
          : `${beads(
              [
                [116, 266],
                [152, 284],
                [196, 262],
              ],
              12,
              3,
              GOLD,
            )}${jewel(118, 268, 6, pin)}${jewel(195, 263, 6, pin)}`),
    };
  };

/** A robe whose left side crosses over the right, with the edges of the robes under it. */
export const crossed =
  (
    colour: string,
    layers: readonly string[] = ['#f0e8da'],
    { edge, pattern = '' }: { edge?: string; pattern?: string } = {},
  ): Draw =>
  (d) => {
    const inner = layers.map((c, i) => {
      const o = i * 6;
      return solid(
        d,
        shape(
          [100 + o * 0.1, 256 + o, 1],
          [70, 272 + o],
          [20, 334, 1],
          [292, 334, 1],
          [250, 272 + o],
          [222, 252 + o, 1],
          [200, 268 + o],
          [160, 292 + o * 1.1, 1],
          [126, 276 + o],
        ),
        c,
        20,
        290,
      );
    });
    const o = layers.length * 6;
    const right = shape(
      [102, 256 + o * 0.7, 1],
      [66, 274],
      [28, 294],
      [8, 332, 1],
      [190, 332, 1],
      [160, 296 + o],
      [126, 280 + o],
    );
    const left = shape(
      [222, 252 + o * 0.6, 1],
      [252, 270],
      [288, 292],
      [304, 332, 1],
      [84, 332, 1],
      [128, 318],
      [170, 288 + o * 0.6],
      [204, 266 + o * 0.6],
    );
    const collar: Pt[] = [
      [218, 255 + o * 0.6],
      [198, 274 + o * 0.6],
      [160, 300 + o * 0.6],
      [96, 332],
    ];
    const other: Pt[] = [
      [105, 260 + o * 0.7],
      [126, 283 + o],
      [156, 302 + o],
    ];
    const band = (p: Pt[]): string =>
      edge
        ? stroke(line(p), dark(edge, 0.55), 13) +
          stroke(line(p), edge, 11) +
          stroke(line(p), light(edge, 0.25), 1.2)
        : '';
    return {
      front:
        inner.join('') +
        under(266) +
        solid(d, right, colour, 10, 190, 'cloth', hang(colour) + pattern) +
        band(other) +
        solid(
          d,
          left,
          colour,
          90,
          300,
          'cloth',
          folds(
            colour,
            [
              [
                [214, 264],
                [170, 306],
                [110, 332],
              ],
              [
                [236, 262],
                [226, 300],
                [200, 332],
              ],
              [
                [264, 274],
                [286, 300],
                [292, 332],
              ],
            ],
            15,
          ) + pattern,
        ) +
        band(collar),
    };
  };

const swirl = (x: number, y: number, r: number, c: string): string =>
  stroke(
    `M${x - r} ${y}a${r} ${r} 0 1 1 ${r} ${r}a${r * 0.7} ${r * 0.7} 0 1 1 ${r * 0.5} ${-r}a${r * 0.4} ${r * 0.4} 0 1 1 ${-r * 0.5} ${r * 0.1}`,
    c,
    r * 0.17,
  );
/** The round collar of a dragon robe, with a gold roundel. */
export const dragonRobe =
  (colour: string, { gold = true, cloud }: { gold?: boolean; cloud?: string } = {}): Draw =>
  (d) => {
    const roundel = (x: number, y: number, r: number): string => {
      const roll = dice(Math.round(x));
      const coil = trace(
        [
          [x - r * 0.6, y + r * 0.2],
          [x - r * 0.35, y - r * 0.55],
          [x + r * 0.4, y - r * 0.5],
          [x + r * 0.55, y + r * 0.25],
          [x, y + r * 0.6],
          [x - r * 0.25, y + r * 0.1],
          [x + r * 0.15, y - r * 0.1],
        ],
        30,
      );
      return (
        oval(x, y, r, r, dark(colour, 0.35)) +
        stroke(line(coil), dark(GOLD, 0.45), r * 0.27) +
        stroke(line(coil), GOLD, r * 0.18) +
        stroke(line(coil), light(GOLD, 0.6), r * 0.09, { 'stroke-dasharray': '1 1.8' }) +
        coil
          .filter((_, i) => i % 4 === 0)
          .map(([a, b]) =>
            stroke(
              `M${a} ${b}l${(roll() - 0.5) * r * 0.5} ${(roll() - 0.5) * r * 0.5}`,
              light(GOLD, 0.2),
              1.4,
            ),
          )
          .join('') +
        jewel(x + r * 0.12, y - r * 0.12, r * 0.1, '#b0302a') +
        stroke(`M${x - r} ${y}a${r} ${r} 0 1 1 ${r * 2} 0a${r} ${r} 0 1 1 ${-r * 2} 0`, GOLD, 2.4)
      );
    };
    const clouds = cloud
      ? [
          [70, 306],
          [112, 320],
          [214, 322],
          [252, 300],
          [90, 284],
        ]
          .map(([x, y]) => swirl(x!, y!, 8, cloud))
          .join('')
      : '';
    const round: Pt[] = [
      [106, 256],
      [120, 270],
      [152, 278],
      [194, 268],
      [216, 252],
    ];
    return {
      front:
        solid(d, body([102, 250], [154, 268], [220, 246]), '#f0e8da', 80, 240) +
        solid(d, body([104, 258], [154, 280], [218, 254]), colour, 10, 300, 'cloth', hang(colour) + clouds) +
        stroke(line(round), dark(colour, 0.5), 10) +
        stroke(line(round), light(colour, 0.1), 7.6) +
        (gold ? stroke(line(round), GOLD, 1.8) : '') +
        (gold ? roundel(156, 322, 30) + roundel(38, 314, 21) + roundel(274, 312, 21) : ''),
    };
  };

/** A wide West African robe with stitching round the neck. */
export const wideRobe =
  (colour: string, stitch = GOLD, inner?: string): Draw =>
  (d) => {
    const v: Pt[] = [
      [108, 262],
      [126, 284],
      [150, 326],
    ];
    const v2: Pt[] = [
      [216, 257],
      [196, 282],
      [158, 326],
    ];
    const rows = [0, 7, 14]
      .map(
        (o) =>
          stroke(
            line(v.map(([x, y]): Pt => [x - o, y + o * 0.6])),
            stitch,
            o === 7 ? 3.6 : 1.5,
            o === 7 ? { 'stroke-dasharray': '3 3' } : {},
          ) +
          stroke(
            line(v2.map(([x, y]): Pt => [x + o, y + o * 0.6])),
            stitch,
            o === 7 ? 3.6 : 1.5,
            o === 7 ? { 'stroke-dasharray': '3 3' } : {},
          ),
      )
      .join('');
    return {
      front:
        (inner ? solid(d, body([104, 258], [154, 280], [218, 254]), inner, 20, 290) : '') +
        solid(
          d,
          shape(
            [106, 258, 1],
            [60, 274],
            [20, 294],
            [-4, 332, 1],
            [308, 332, 1],
            [292, 294],
            [256, 272],
            [218, 254, 1],
            [196, 284],
            [156, 334, 1],
            [126, 288],
          ),
          colour,
          0,
          306,
          'cloth',
          hang(colour),
        ) +
        rows +
        swirl(212, 314, 13, stitch) +
        swirl(96, 316, 13, stitch),
    };
  };
export const necklace =
  (r = 4, ...colours: string[]): Draw =>
  () => ({
    front: beads(
      [
        [104, 266],
        [122, 290],
        [154, 304],
        [194, 288],
        [220, 262],
      ],
      Math.round(150 / (r * 2)),
      r,
      ...(colours.length ? colours : [GOLD]),
    ),
  });
/** A heavy chain with a pendant. */
export const chain =
  (gem = '#b0302a', colour = GOLD): Draw =>
  () => ({
    front:
      trace(
        [
          [84, 272],
          [108, 302],
          [154, 322],
          [206, 300],
          [238, 268],
        ],
        17,
      )
        .map(([x, y], i) =>
          i % 2
            ? jewel(x, y, 4.4, i % 4 === 1 ? gem : '#2d6ea8')
            : oval(x, y, 6, 5, dark(colour, 0.4)) + oval(x - 0.5, y - 0.5, 4.4, 3.4, light(colour, 0.2)),
        )
        .join('') + jewel(154, 328, 9, gem),
  });

/** A bare chest with a broad gold collar and a sash of cloth over one shoulder. */
export const bareChest =
  ({ collar = GOLD, gem = '#b0302a', sash }: { collar?: string; gem?: string; sash?: string } = {}): Draw =>
  (d, f) => {
    const wide = shape(
      [100, 264],
      [124, 282],
      [156, 290],
      [196, 280],
      [222, 260],
      [246, 272],
      [212, 308],
      [158, 326],
      [102, 312],
      [72, 282],
    );
    const s = dark(f.skin, 0.55);
    return {
      front:
        soft(stroke('M154 296C150 310 152 322 152 332', s, 6, { opacity: '0.5' }), 4) +
        soft(
          stroke(
            line([
              [52, 292],
              [66, 312],
              [70, 332],
            ]),
            s,
            6,
            { opacity: '0.45' },
          ),
          4,
        ) +
        soft(
          stroke(
            line([
              [262, 288],
              [246, 310],
              [242, 332],
            ]),
            s,
            7,
            { opacity: '0.5' },
          ),
          4,
        ) +
        (sash
          ? solid(
              d,
              shape([206, 256], [244, 266], [274, 286], [262, 332, 1], [96, 332, 1], [160, 312], [204, 284]),
              sash,
              90,
              280,
              'cloth',
              folds(
                sash,
                [
                  [
                    [212, 260],
                    [190, 300],
                    [100, 332],
                  ],
                  [
                    [262, 280],
                    [250, 312],
                    [240, 332],
                  ],
                ],
                14,
              ),
            )
          : '') +
        under(280) +
        solid(d, wide, collar, 70, 246, 'metal') +
        beads(
          [
            [100, 268],
            [126, 287],
            [156, 295],
            [196, 285],
            [224, 264],
          ],
          21,
          2.6,
          light(collar, 0.3),
        ) +
        beads(
          [
            [76, 284],
            [106, 309],
            [158, 322],
            [208, 304],
            [242, 274],
          ],
          29,
          2.6,
          light(collar, 0.3),
        ) +
        [
          [106, 293],
          [130, 304],
          [158, 309],
          [188, 302],
          [214, 288],
        ]
          .map(([x, y], i) => jewel(x!, y!, i === 2 ? 7.4 : 5, i % 2 ? '#3f8f7a' : gem))
          .join(''),
    };
  };

/** A collar of large jade beads over a woven cape. */
export const jadeCollar =
  (cape = '#b98a4a', jade = '#4aa07e'): Draw =>
  (d) => {
    const rows = [0, 1, 2].map((i) =>
      beads(
        [
          [100 - i * 12, 264 + i * 5],
          [122 - i * 6, 280 + i * 13],
          [156, 288 + i * 15],
          [196 + i * 6, 278 + i * 13],
          [220 + i * 12, 259 + i * 5],
        ],
        15 + i * 3,
        6.4,
        jade,
        light(jade, 0.15),
        dark(jade, 0.14),
      ),
    );
    return {
      front:
        solid(
          d,
          body([96, 262], [154, 286], [226, 258]),
          cape,
          10,
          300,
          'cloth',
          hang(cape) +
            stroke(
              line([
                [24, 300],
                [90, 322],
                [156, 340],
              ]),
              '#8f2f24',
              6,
            ),
        ) +
        under(274) +
        rows.join('') +
        solid(
          d,
          shape([132, 322, 1], [182, 320, 1], [180, 340, 1], [134, 340, 1]),
          light(jade, 0.1),
          130,
          184,
        ),
    };
  };

/** A cloak knotted on the shoulder, as Aztec lords wore it. */
export const knotted =
  (colour: string, border = '#b0302a', device = GOLD): Draw =>
  (d) => {
    const cape = shape(
      [196, 260],
      [226, 254],
      [264, 272],
      [292, 296],
      [308, 334, 1],
      [6, 334, 1],
      [26, 298],
      [70, 276],
      [106, 282],
      [150, 296],
    );
    const edge: Pt[] = [
      [40, 290],
      [72, 276],
      [110, 283],
      [152, 296],
      [192, 266],
    ];
    const knot =
      solid(
        d,
        shape([186, 258], [204, 246], [222, 254], [220, 274], [202, 282], [186, 274]),
        colour,
        184,
        224,
      ) +
      solid(d, shape([190, 274, 1], [204, 278], [196, 304], [176, 314, 1], [180, 292]), colour, 176, 206) +
      solid(d, shape([206, 278, 1], [220, 272], [230, 298], [222, 312, 1], [210, 298]), colour, 204, 232);
    const rings2 = [
      [74, 312],
      [120, 320],
      [196, 326],
      [252, 306],
    ]
      .map(
        ([x, y]) =>
          stroke(`M${x! - 11} ${y}a11 11 0 1 1 22 0a11 11 0 1 1 -22 0`, device, 4) +
          oval(x!, y!, 4, 4, border),
      )
      .join('');
    return {
      front:
        solid(
          d,
          cape,
          colour,
          6,
          304,
          'cloth',
          folds(
            colour,
            [
              [
                [204, 262],
                [160, 310],
                [60, 334],
              ],
              [
                [226, 262],
                [230, 300],
                [220, 334],
              ],
              [
                [264, 276],
                [288, 304],
                [298, 334],
              ],
            ],
            16,
          ) + rings2,
        ) +
        stroke(line(edge), dark(border, 0.3), 9) +
        stroke(line(edge), border, 6.4) +
        stroke(line(edge), light(border, 0.6), 1.6, { 'stroke-dasharray': '2 4' }) +
        knot,
    };
  };

/** The fine squares woven for Inca nobles, under a cloak held with a pin. */
export const incaTunic =
  (
    base = '#8f2f24',
    colours: readonly string[] = ['#d9a336', '#1d1a20', '#efe6d6', '#2f5f8a', '#b0302a'],
    cape = '#3a2a4a',
  ): Draw =>
  (d) => {
    const roll = dice(base.length + colours.length * 3);
    let squares = '';
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 13; x++) {
        const [px, py] = [40 + x * 18, 268 + y * 18];
        const c = colours[Math.floor(roll() * colours.length)]!;
        const c2 = colours[Math.floor(roll() * colours.length)]!;
        const kind = Math.floor(roll() * 4);
        squares +=
          fill(`M${px} ${py}h17v17h-17Z`, c) +
          (kind === 0
            ? fill(`M${px + 5} ${py + 5}h7v7h-7Z`, c2)
            : kind === 1
              ? fill(`M${px} ${py}h8.5v8.5h8.5v8.5h-8.5v-8.5h-8.5Z`, c2)
              : kind === 2
                ? fill(`M${px} ${py}l17 17h-17Z`, c2)
                : stroke(`M${px + 3} ${py + 3}h11v11h-11v-6h6`, c2, 2.4));
      }
    const v: Pt[] = [
      [108, 260],
      [132, 278],
      [156, 290, 1],
      [184, 276],
      [216, 256],
    ];
    return {
      front:
        solid(
          d,
          body([106, 258], [156, 290], [218, 254]),
          base,
          10,
          300,
          'cloth',
          squares + soft(fill('M190 250H310V340H200Z', '#1d0f16', { opacity: '0.45' }), 9),
        ) +
        stroke(line(v), dark(GOLD, 0.4), 6) +
        stroke(line(v), GOLD, 4) +
        solid(
          d,
          shape([206, 256], [250, 266], [290, 290], [308, 334, 1], [232, 334, 1], [226, 296]),
          cape,
          206,
          306,
          'cloth',
          folds(
            cape,
            [
              [
                [214, 262],
                [236, 300],
                [240, 334],
              ],
              [
                [262, 272],
                [290, 304],
                [300, 334],
              ],
            ],
            12,
          ),
        ) +
        solid(
          d,
          shape([94, 262], [56, 274], [22, 296], [2, 334, 1], [62, 334, 1], [78, 300]),
          cape,
          2,
          94,
          'cloth',
          folds(
            cape,
            [
              [
                [86, 268],
                [66, 300],
                [54, 334],
              ],
              [
                [50, 280],
                [24, 304],
                [10, 334],
              ],
            ],
            8,
          ),
        ) +
        stroke('M196 262L226 282', GOLD, 4) +
        oval(196, 261, 8, 7, light(GOLD, 0.2)) +
        oval(196, 261, 4, 3.6, dark(GOLD, 0.3)),
    };
  };

/** A long coat with loops across the chest, and often a collar of fur. */
export const kaftan =
  (
    colour: string,
    {
      fur,
      loops = GOLD,
      inner = '#efe6d6',
      pattern,
    }: { fur?: string; loops?: string; inner?: string; pattern?: string } = {},
  ): Draw =>
  (d) => {
    const flowers = pattern
      ? [
          [44, 300],
          [82, 290],
          [70, 324],
          [112, 316],
          [212, 318],
          [242, 296],
          [270, 316],
          [226, 278],
        ]
          .map(
            ([x, y]) =>
              `<g transform="translate(${x} ${y})">${fill('M0 11C-9 2 -8 -8 0 -13C8 -8 9 2 0 11Z', pattern)}${fill('M0 7C-4 1 -4 -4 0 -8C4 -4 4 1 0 7Z', dark(colour, 0.25))}${oval(0, 0, 1.6, 2.4, light(pattern, 0.4))}</g>`,
          )
          .join('')
      : '';
    const lines2 = [290, 304, 318]
      .map(
        (y) =>
          stroke(`M118 ${y}Q136 ${y + 5} 152 ${y + 2}Q172 ${y + 5} 192 ${y - 2}`, dark(loops, 0.4), 4.4) +
          stroke(`M118 ${y}Q136 ${y + 5} 152 ${y + 2}Q172 ${y + 5} 192 ${y - 2}`, loops, 2.8) +
          pearl(152, y + 2, 3.6, GOLD),
      )
      .join('');
    const strip = (p: Pt[]): string =>
      fur
        ? strands([p, p.map(([x, y]): Pt => [x + 1, y + 1])], 8, [fur], { width: 19, loose: 2, opacity: 1 }) +
          strands(
            [p.map(([x, y]): Pt => [x - 11, y - 2]), p.map(([x, y]): Pt => [x + 11, y + 4])],
            60,
            [dark(fur, 0.5), light(fur, 0.2), light(fur, 0.4)],
            { width: 1.5, loose: 6 },
          )
        : '';
    return {
      front:
        solid(d, body([102, 252], [152, 272], [220, 248]), inner, 60, 250) +
        solid(
          d,
          body([104, 258], [152, 286], [218, 254]),
          colour,
          10,
          300,
          'cloth',
          hang(colour) + flowers + stroke('M152 286V334', dark(colour, 0.6), 2),
        ) +
        lines2 +
        strip([
          [110, 258],
          [92, 286],
          [84, 332],
        ]) +
        strip([
          [214, 254],
          [226, 284],
          [230, 332],
        ]),
    };
  };

/** A standing white ruff over a rich gown or coat. */
export const ruff =
  (
    colour: string,
    { trim = GOLD, open = false, gems = '#b0302a' }: { trim?: string; open?: boolean; gems?: string } = {},
  ): Draw =>
  (d) => {
    const cx = 158;
    const cy = 250;
    const petals = (rx: number, ry: number, n: number, from: number, to: number): string =>
      Array.from({ length: n }, (_, i) => {
        const a = from + ((to - from) * i) / (n - 1);
        const [x, y] = [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
        const [ix, iy] = [cx + Math.cos(a) * rx * 0.5, cy + Math.sin(a) * ry * 0.42];
        return (
          stroke(`M${ix} ${iy}L${x} ${y}`, i % 2 ? '#c9c2b8' : '#fbf7ee', 9) +
          stroke(`M${ix} ${iy}L${x} ${y}`, '#8d8780', 0.9) +
          oval(x, y, 5.4, 4.6, '#fdfaf3', { stroke: '#a8a198', 'stroke-width': '0.9' })
        );
      }).join('');
    const gown = solid(
      d,
      body([90, 262], [156, 288], [232, 258], 6),
      colour,
      0,
      306,
      'cloth',
      hang(colour) +
        [70, 112, 204, 246]
          .map(
            (x) =>
              stroke(`M${x} 262L${x + (x - 156) * 0.18} 336`, trim, 3.4) +
              beads(
                [
                  [x, 270],
                  [x + (x - 156) * 0.18, 336],
                ],
                8,
                2.5,
              ),
          )
          .join(''),
    );
    return {
      back: open ? petals(104, 92, 41, Math.PI * 0.94, Math.PI * 2.06) : '',
      front:
        gown +
        (open
          ? ''
          : soft(oval(cx, cy + 14, 84, 26, '#1d0f16', { opacity: '0.5' }), 4) +
            petals(84, 27, 40, -0.35, Math.PI + 0.35)) +
        (open
          ? beads(
              [
                [112, 262],
                [132, 292],
                [156, 308],
                [188, 290],
                [214, 258],
              ],
              21,
              4,
            ) + jewel(156, 318, 9, gems, 1.2)
          : jewel(152, 300, 8, gems)),
    };
  };

/** A gown that leaves the shoulders bare, with lace, and a sash if she ruled. */
export const gown =
  (
    colour: string,
    {
      lace = '#f4efe4',
      sash,
      star,
      high = false,
    }: { lace?: string; sash?: string; star?: boolean; high?: boolean } = {},
  ): Draw =>
  (d) => {
    const y = high ? 0 : 26;
    const path = shape(
      [high ? 100 : 40, 262 + y, 1],
      [20, 300],
      [4, 334, 1],
      [306, 334, 1],
      [292, 300],
      [high ? 222 : 268, 258 + y, 1],
      [204, 272 + y * 1.1],
      [156, 284 + y * 0.9],
      [108, 276 + y * 1.1],
    );
    const edge: Pt[] = [
      [high ? 102 : 42, 264 + y],
      [108, 278 + y * 1.1],
      [156, 286 + y * 0.9],
      [204, 274 + y * 1.1],
      [high ? 220 : 266, 260 + y],
    ];
    const frill = trace(edge, 30)
      .map(([x, b], i) =>
        oval(x, b + 2, 6.5, 5.4, i % 2 ? dark(lace, 0.16) : lace, {
          stroke: dark(lace, 0.35),
          'stroke-width': '0.7',
        }),
      )
      .join('');
    return {
      front:
        solid(
          d,
          path,
          colour,
          4,
          304,
          'cloth',
          hang(colour) +
            (sash
              ? solid(
                  d,
                  shape([222, 262 + y, 1], [262, 268 + y, 1], [150, 344, 1], [96, 344, 1]),
                  sash,
                  100,
                  262,
                  'cloth',
                  stroke(
                    line([
                      [230, 264 + y],
                      [104, 344],
                    ]),
                    light(sash, 0.4),
                    1.6,
                  ),
                )
              : ''),
        ) +
        frill +
        (star ? starMedal(104, 322, 17) : ''),
    };
  };
const starMedal = (x: number, y: number, r: number): string =>
  fill(
    line(
      Array.from({ length: 16 }, (_, i): Pt => {
        const a = (i * Math.PI) / 8;
        const k = i % 2 ? 0.45 : 1;
        return [x + Math.sin(a) * r * k, y - Math.cos(a) * r * k, 1];
      }),
      true,
    ),
    SILVER,
    { stroke: dark(SILVER, 0.55), 'stroke-width': '0.9' },
  ) + jewel(x, y, r * 0.3, '#2d4f9a');

/** A military coat: stiff collar, gold, and whatever orders its owner had. */
export const uniform =
  (
    colour: string,
    {
      collar = '#a3231f',
      lapel,
      epaulettes = true,
      sash,
      medals = 0,
      braid = true,
      cravat,
    }: {
      collar?: string;
      lapel?: string;
      epaulettes?: boolean;
      sash?: string;
      medals?: number;
      braid?: boolean;
      cravat?: boolean;
    } = {},
  ): Draw =>
  (d) => {
    const stand = shape(
      [108, 244, 1],
      [128, 262],
      [152, 268, 1],
      [190, 258],
      [214, 238, 1],
      [220, 262, 1],
      [190, 282],
      [154, 294, 1],
      [122, 286],
      [102, 268, 1],
    );
    const gold = (pts: Pt[]): string =>
      stroke(line(pts), dark(GOLD, 0.45), 4.6) +
      stroke(line(pts), light(GOLD, 0.1), 3, { 'stroke-dasharray': '3 1.4' });
    const shoulder = (dir: 1 | -1): string => {
      const x = dir < 0 ? 38 : 280;
      const fringe = Array.from({ length: 13 }, (_, i) => {
        const a = -1.25 + (i / 12) * 2.5;
        const px = x + dir * Math.cos(a) * 25;
        const py = 288 + Math.sin(a) * 13;
        return (
          stroke(`M${px} ${py}l${dir * 2} 21`, dark(GOLD, 0.35), 4) +
          stroke(`M${px - 0.6} ${py}l${dir * 2} 20`, light(GOLD, 0.25), 1.6)
        );
      }).join('');
      return (
        fringe +
        solid(
          d,
          shape(
            [x - dir * 34, 270],
            [x - dir * 8, 270],
            [x + dir * 22, 280],
            [x + dir * 24, 296],
            [x - dir * 4, 298],
            [x - dir * 34, 286],
          ),
          GOLD,
          x - 34,
          x + 34,
          'metal',
        ) +
        stroke(`M${x - 18} 285a18 8 0 1 1 36 0a18 8 0 1 1 -36 0`, dark(GOLD, 0.4), 1.6)
      );
    };
    const front = lapel
      ? solid(
          d,
          shape(
            [128, 284, 1],
            [152, 292, 1],
            [186, 280, 1],
            [206, 300],
            [196, 336, 1],
            [104, 336, 1],
            [104, 300],
          ),
          lapel,
          100,
          206,
        )
      : '';
    return {
      front:
        solid(
          d,
          body([104, 254], [152, 282], [220, 250]),
          colour,
          10,
          300,
          'cloth',
          hang(colour) +
            front +
            stroke('M152 290V334', dark(colour, 0.65), 2) +
            (sash
              ? solid(
                  d,
                  shape([224, 250, 1], [262, 262, 1], [140, 350, 1], [86, 350, 1]),
                  sash,
                  100,
                  262,
                  'cloth',
                  stroke('M234 254L94 350', light(sash, 0.45), 2),
                )
              : ''),
        ) +
        (braid
          ? gold([
              [126, 288],
              [104, 304],
              [104, 334],
            ]) +
            gold([
              [186, 282],
              [206, 304],
              [198, 334],
            ])
          : '') +
        [300, 318].map((y) => pearl(143, y, 3.8, GOLD) + pearl(166, y - 1, 3.8, GOLD)).join('') +
        solid(d, stand, collar, 100, 222, 'cloth') +
        (braid
          ? gold([
              [108, 247],
              [128, 265],
              [152, 271],
              [190, 261],
              [213, 242],
            ]) +
            gold([
              [104, 266],
              [122, 282],
              [153, 290],
              [190, 278],
              [218, 260],
            ])
          : '') +
        (cravat
          ? solid(
              d,
              shape([116, 238], [150, 254], [202, 236], [206, 252], [152, 272], [114, 256]),
              '#efe9df',
              112,
              206,
            )
          : '') +
        (epaulettes ? shoulder(-1) + shoulder(1) : '') +
        Array.from({ length: medals }, (_, i) =>
          i === 0
            ? starMedal(86, 314, 15)
            : stroke(`M${88 + i * 17} 296v10`, ['#a3231f', '#2d4f9a', '#3f8f5a'][i % 3]!, 7) +
              oval(88 + i * 17, 312, 6, 6, dark(GOLD, 0.2)) +
              oval(87.6 + i * 17, 311.6, 3.6, 3.6, light(GOLD, 0.4)),
        ).join(''),
    };
  };

type Tie = 'bow' | 'cravat' | 'long' | 'lace' | 'jabot';
/** A dark coat over a white shirt. */
export const suit =
  (
    colour = '#22202a',
    {
      tie = 'bow',
      waistcoat,
      tieColour = '#17151c',
      chain: watch = false,
      sash,
    }: { tie?: Tie; waistcoat?: string; tieColour?: string; chain?: boolean; sash?: string } = {},
  ): Draw =>
  (d) => {
    const white = '#efeae0';
    const w = waistcoat ?? dark(colour, 0.2);
    const wing = (dir: 1 | -1): string =>
      solid(
        d,
        dir < 0
          ? shape([112, 240, 1], [140, 268, 1], [126, 282, 1], [104, 260, 1])
          : shape([210, 234, 1], [166, 268, 1], [186, 282, 1], [218, 254, 1]),
        white,
        60,
        290,
      );
    const ties: Record<Tie, string> = {
      bow:
        solid(d, shape([152, 274], [128, 262], [120, 274], [126, 288], [152, 278]), tieColour, 118, 154) +
        solid(d, shape([154, 274], [180, 260], [190, 270], [184, 286], [154, 278]), tieColour, 150, 192) +
        oval(153, 276, 5.4, 6, dark(tieColour, 0.2)) +
        stroke('M150 274Q153 270 156 274', light(tieColour, 0.35), 1),
      long:
        solid(
          d,
          shape([144, 268, 1], [164, 267, 1], [161, 282], [170, 336, 1], [138, 336, 1], [147, 282]),
          tieColour,
          136,
          172,
        ) + pearl(154, 300, 3.4),
      cravat:
        solid(
          d,
          shape([110, 238], [152, 256], [208, 234], [212, 254], [178, 276], [152, 280], [118, 270]),
          white,
          90,
          280,
          'cloth',
          strands(
            [
              [
                [112, 246],
                [152, 262],
                [208, 242],
              ],
              [
                [118, 266],
                [152, 276],
                [208, 254],
              ],
            ],
            6,
            [dark(white, 0.35)],
            { width: 1.3 },
          ),
        ) +
        solid(
          d,
          shape([142, 270], [168, 268], [178, 292], [156, 306], [134, 294]),
          white,
          132,
          178,
          'cloth',
          strands(
            [
              [
                [146, 272],
                [140, 296],
              ],
              [
                [164, 270],
                [170, 294],
              ],
            ],
            6,
            [dark(white, 0.35)],
            { width: 1.3 },
          ),
        ),
      lace:
        solid(
          d,
          shape([112, 240], [152, 258], [208, 236], [212, 256], [178, 274], [152, 278], [116, 270]),
          white,
          90,
          280,
        ) +
        [0, 1, 2]
          .map((i) =>
            solid(
              d,
              shape(
                [140 - i * 5, 268 + i * 18, 1],
                [168 + i * 5, 267 + i * 18, 1],
                [178 + i * 5, 290 + i * 18],
                [166, 296 + i * 18],
                [154, 291 + i * 18],
                [142, 297 + i * 18],
                [130 - i * 5, 291 + i * 18],
              ),
              white,
              126,
              184,
              'cloth',
              stroke(
                Array.from({ length: 7 }, (_, j) => `M${136 + j * 6} ${272 + i * 18}v20`).join(''),
                dark(white, 0.3),
                1,
              ),
            ),
          )
          .reverse()
          .join(''),
      jabot:
        solid(
          d,
          shape([112, 242], [152, 258], [206, 238], [212, 256], [178, 272], [152, 276], [116, 268]),
          white,
          90,
          280,
        ) +
        solid(
          d,
          shape([142, 268, 1], [170, 266, 1], [182, 300], [170, 336, 1], [138, 336, 1], [130, 300]),
          white,
          128,
          184,
          'cloth',
          strands(
            [
              [
                [148, 270],
                [136, 300],
                [142, 336],
              ],
              [
                [164, 270],
                [176, 300],
                [168, 336],
              ],
            ],
            11,
            [dark(white, 0.4), '#ffffff'],
            { width: 1.8 },
          ),
        ),
    };
    return {
      front:
        solid(
          d,
          body([106, 250], [154, tie === 'bow' || tie === 'long' ? 274 : 290], [216, 246]),
          white,
          60,
          280,
        ) +
        solid(
          d,
          shape([112, 278, 1], [154, 330, 1], [204, 272, 1], [214, 336, 1], [98, 336, 1]),
          w,
          96,
          214,
        ) +
        (watch
          ? beads(
              [
                [120, 322],
                [142, 332],
                [166, 330],
              ],
              12,
              1.8,
              GOLD,
            )
          : '') +
        solid(
          d,
          shape([106, 252, 1], [66, 272], [24, 296], [6, 334, 1], [130, 334, 1], [116, 300]),
          colour,
          6,
          132,
          'cloth',
          hang(colour),
        ) +
        solid(
          d,
          shape([216, 247, 1], [254, 268], [288, 292], [304, 334, 1], [176, 334, 1], [196, 296]),
          colour,
          176,
          304,
          'cloth',
          hang(colour),
        ) +
        solid(
          d,
          shape(
            [104, 250, 1],
            [86, 270],
            [78, 294, 1],
            [92, 300, 1],
            [90, 310, 1],
            [128, 338, 1],
            [118, 300],
          ),
          light(colour, 0.05),
          76,
          130,
        ) +
        solid(
          d,
          shape(
            [217, 245, 1],
            [236, 266],
            [246, 288, 1],
            [232, 296, 1],
            [236, 306, 1],
            [180, 338, 1],
            [196, 298],
          ),
          light(colour, 0.05),
          178,
          246,
        ) +
        (sash
          ? d.inside(
              shape([112, 278, 1], [154, 330, 1], [204, 272, 1], [214, 336, 1], [98, 336, 1]),
              solid(d, shape([190, 262, 1], [222, 280, 1], [130, 350, 1], [90, 350, 1]), sash, 100, 220),
            )
          : '') +
        (tie === 'bow' || tie === 'long' ? wing(-1) + wing(1) : '') +
        ties[tie],
    };
  };

/** Small iron plates laced together, or shining plate armour. */
export const armour =
  (
    colour = '#7c828c',
    { lace = '#a3231f', plate = false, sash }: { lace?: string; plate?: boolean; sash?: string } = {},
  ): Draw =>
  (d) => {
    let scales = '';
    if (!plate)
      for (let y = 0; y < 7; y++)
        for (let x = 0; x < 24; x++) {
          const [px, py] = [2 + x * 13 + (y % 2) * 6, 256 + y * 12];
          scales +=
            fill(`M${px} ${py}h11v11q-5.5 6 -11 0Z`, x > 15 ? dark(colour, 0.35) : light(colour, 0.12), {
              stroke: dark(colour, 0.7),
              'stroke-width': '0.9',
            }) + stroke(`M${px + 5.5} ${py + 1}v5`, lace, 1.8);
        }
    const collar = shape(
      [102, 254, 1],
      [122, 272],
      [154, 280],
      [194, 268],
      [220, 248, 1],
      [228, 268],
      [194, 292],
      [154, 302],
      [116, 292],
      [92, 272],
    );
    return {
      front:
        solid(
          d,
          body([98, 262], [154, 292], [224, 258]),
          colour,
          10,
          300,
          plate ? 'metal' : 'dull',
          scales +
            (plate
              ? stroke('M152 298V334', dark(colour, 0.6), 2.4) +
                [270, 292]
                  .map((y) =>
                    stroke(
                      `M${20} ${y + 24}Q60 ${y} 96 ${y + 16}M300 ${y + 20}Q262 ${y - 2} 220 ${y + 14}`,
                      dark(colour, 0.6),
                      2.2,
                    ),
                  )
                  .join('')
              : ''),
        ) +
        (sash
          ? solid(
              d,
              shape([196, 258, 1], [244, 262, 1], [130, 346, 1], [70, 346, 1]),
              sash,
              80,
              244,
              'cloth',
              folds(
                sash,
                [
                  [
                    [204, 262],
                    [80, 344],
                  ],
                  [
                    [238, 266],
                    [124, 344],
                  ],
                ],
                6,
              ),
            )
          : '') +
        solid(d, collar, plate ? colour : lace, 92, 228, plate ? 'metal' : 'cloth') +
        beads(
          [
            [94, 270],
            [118, 289],
            [154, 299],
            [194, 289],
            [226, 266],
          ],
          19,
          2.2,
          GOLD,
        ),
    };
  };
