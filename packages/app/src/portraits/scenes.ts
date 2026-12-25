/** What stands behind a ruler: a sky in the country's colours and a far view of something it built or lived among. */
import type { CivId } from '@strata/engine';
import type { Mood } from './face.ts';
import { type Defs, dark, fill, line, mix, type Pt, shape, soft } from './paint.ts';

const box = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}Z`;
const peak = (x: number, y: number, half: number, foot = 340): string =>
  `M${x - half} ${foot}L${x} ${y}L${x + half} ${foot}Z`;
const steps = (x: number, top: number, count: number, w: number, h: number): string =>
  Array.from({ length: count }, (_, i) => box(x - w * (i + 1.2), top + i * h, w * (i + 1.2) * 2, h + 1)).join(
    '',
  );
/** A roof that turns up at the ends. */
const eaves = (x: number, y: number, half: number, h: number): string =>
  `M${x - half} ${y}Q${x - half * 0.5} ${y - h * 0.3} ${x - half * 0.35} ${y - h}H${x + half * 0.35}Q${x + half * 0.5} ${y - h * 0.3} ${x + half} ${y}Q${x} ${y + 3} ${x - half} ${y}Z`;
const domed = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}A${r} ${r * 0.9} 0 0 1 ${x + r} ${y}Z${box(x - 0.8, y - r * 0.9 - 12, 1.6, 13)}`;
const onion = (x: number, y: number, r: number): string =>
  `M${x - r * 0.7} ${y}C${x - r * 1.5} ${y - r} ${x - r * 0.5} ${y - r * 1.6} ${x} ${y - r * 2.7}C${x + r * 0.5} ${y - r * 1.6} ${x + r * 1.5} ${y - r} ${x + r * 0.7} ${y}Z`;
const hills = (...pts: Pt[]): string => `${line([[-10, 340, 1], ...pts, [310, 340, 1]], true)}`;
const row = (from: number, to: number, step: number, of: (x: number) => string): string => {
  let s = '';
  for (let x = from; x <= to; x += step) s += of(x);
  return s;
};
const palm = (x: number, y: number, s: number): string =>
  [-2.6, -2, -1.2, -0.4, 0.4, 1]
    .map(
      (a) =>
        `M${x} ${y}Q${x + Math.cos(a) * 22 * s} ${y + Math.sin(a) * 24 * s} ${x + Math.cos(a) * 40 * s} ${y + Math.sin(a) * 18 * s + 14 * s}Q${x + Math.cos(a) * 18 * s} ${y + Math.sin(a) * 14 * s + 3 * s} ${x} ${y}Z`,
    )
    .join('') +
  `M${x - 2 * s} ${y}Q${x + 6 * s} ${y + 60} ${x - 2} 340h${6 * s}Q${x + 12 * s} ${y + 60} ${x + 2 * s} ${y}Z`;
const spire = (x: number, y: number, w: number, foot = 340): string =>
  `${box(x - w, y, w * 2, foot - y)}M${x - w * 1.3} ${y}L${x} ${y - w * 4.2}L${x + w * 1.3} ${y}Z`;
const lotus = (x: number, y: number, s: number): string =>
  `M${x} ${y - 74 * s}C${x + 8 * s} ${y - 58 * s} ${x + 22 * s} ${y - 34 * s} ${x + 22 * s} ${y}H${x - 22 * s}C${x - 22 * s} ${y - 34 * s} ${x - 8 * s} ${y - 58 * s} ${x} ${y - 74 * s}Z${box(x - 27 * s, y, 54 * s, 340 - y)}`;

/** The far view and the nearer one. */
const VIEWS: Record<CivId, readonly [string, string]> = {
  egypt: [peak(250, 60, 150), peak(38, 120, 120) + palm(286, 150, 0.8)],
  rome: [
    hills([40, 250], [150, 230], [260, 250]),
    row(-14, 300, 62, (x) => `M${x} 340V150h62V340h-9V200a22 24 0 0 0 -44 0V340Z`) + box(-10, 138, 330, 13),
  ],
  mali: [
    hills([60, 270], [200, 262]),
    row(
      16,
      290,
      66,
      (x) =>
        `M${x - 15} 340L${x - 10} 110Q${x} 82 ${x + 10} 110L${x + 15} 340Z${row(130, 240, 28, (y) => box(x - 19, y, 38, 3))}`,
    ) + box(-10, 190, 330, 160),
  ],
  japan: [
    `M-20 340C70 250 90 130 120 116H172C200 130 230 250 330 340Z`,
    [0, 1, 2, 3]
      .map((i) => eaves(262, 130 + i * 44, 34 + i * 7, 18) + box(246 - i * 3, 128 + i * 44, 32 + i * 6, 34))
      .join('') + box(260.6, 82, 2.6, 34),
  ],
  inca: [
    peak(230, 20, 110) + peak(80, 70, 120),
    hills([30, 210], [90, 236], [250, 190], [290, 200]) +
      row(196, 330, 22, (y) => box(-10, y, 60 + (y - 190) * 0.4, 12)),
  ],
  england: [
    hills([80, 260], [220, 250]),
    box(10, 150, 60, 190) +
      row(10, 62, 17, (x) => box(x, 138, 9, 13)) +
      spire(256, 110, 16) +
      spire(226, 170, 9) +
      spire(286, 170, 9) +
      box(-10, 220, 330, 120) +
      row(-6, 310, 17, (x) => box(x, 209, 9, 12)),
  ],
  persia: [
    hills([70, 200], [180, 230], [280, 190]),
    row(20, 290, 54, (x) => box(x - 5, 110, 10, 230) + box(x - 12, 100, 24, 9) + box(x - 9, 109, 18, 7)) +
      box(-10, 88, 330, 11),
  ],
  maurya: [
    hills([60, 270], [240, 262]),
    `M152 340V230A92 92 0 0 1 336 230V340Z${box(228, 118, 32, 22)}${box(242.6, 80, 3, 40)}${box(228, 96, 32, 4)}${box(233, 86, 22, 4)}` +
      box(34, 130, 13, 210) +
      `M26 130Q40 96 55 130Z`,
  ],
  greece: [
    hills([50, 250], [160, 240], [290, 215]),
    `M-10 132L150 76L310 132Z${box(-4, 134, 308, 12)}${row(4, 300, 40, (x) => box(x - 8, 146, 17, 200))}`,
  ],
  china: [
    peak(60, 110, 100) + peak(170, 150, 90),
    eaves(232, 130, 74, 30) +
      box(188, 128, 88, 30) +
      eaves(232, 196, 104, 36) +
      box(160, 194, 144, 150) +
      eaves(20, 226, 60, 26) +
      box(-14, 224, 66, 120),
  ],
  ethiopia: [
    `M-10 340V180L30 176L44 150H96L110 200L190 206L206 120H262L276 170L310 176V340Z`,
    `M24 340L30 90Q40 70 50 90L56 340Z${hills([80, 300], [200, 290], [280, 270])}`,
  ],
  ottomans: [
    hills([80, 260], [240, 250]),
    domed(216, 190, 72) +
      domed(130, 220, 34) +
      domed(296, 220, 30) +
      box(-10, 214, 330, 130) +
      box(146, 190, 142, 40) +
      spire(36, 90, 6) +
      spire(284, 80, 6),
  ],
  france: [
    hills([60, 270], [240, 260]),
    `${spire(40, 150, 26) + spire(250, 130, 30) + spire(292, 176, 15)}M-10 236L16 196H284L310 236V340H-10Z`,
  ],
  khmer: [
    hills([60, 260], [240, 250]),
    lotus(60, 190, 0.9) +
      lotus(236, 170, 1.15) +
      lotus(290, 220, 0.8) +
      lotus(8, 226, 0.7) +
      box(-10, 262, 330, 90),
  ],
  maya: [
    hills([40, 230], [120, 250], [260, 225]),
    steps(226, 130, 9, 12, 24) +
      box(204, 92, 44, 38) +
      box(214, 66, 24, 26) +
      hills([10, 270], [40, 256], [80, 284], [140, 300], [290, 312]),
  ],
  aztec: [
    peak(66, 90, 130) + peak(150, 150, 90),
    steps(228, 158, 8, 16, 25) +
      box(196, 112, 28, 46) +
      box(236, 112, 28, 46) +
      box(192, 104, 36, 9) +
      box(232, 104, 36, 9),
  ],
  korea: [
    hills([20, 200], [80, 150], [140, 210], [210, 140], [290, 200]),
    eaves(60, 206, 88, 34) + box(4, 204, 112, 140) + eaves(262, 236, 60, 24) + box(222, 234, 80, 110),
  ],
  russia: [
    hills([80, 280], [240, 270]),
    onion(238, 130, 22) +
      box(222, 130, 32, 210) +
      onion(190, 176, 14) +
      box(180, 176, 20, 170) +
      onion(286, 172, 15) +
      box(275, 172, 22, 170) +
      onion(44, 156, 18) +
      box(31, 156, 26, 190) +
      box(-10, 250, 330, 90),
  ],
  brazil: [
    `M-10 340V260C60 250 80 236 100 160C112 116 150 112 166 164C180 220 210 250 310 250V340Z`,
    palm(272, 120, 1.15) + palm(18, 170, 0.95) + hills([60, 312], [160, 322], [270, 306]),
  ],
  america: [
    hills([60, 280], [240, 276]),
    domed(234, 150, 44) +
      box(196, 150, 76, 60) +
      row(200, 270, 12, (x) => box(x - 1, 160, 5, 44)) +
      box(150, 206, 170, 140) +
      `M-10 230L34 210L78 230Z${box(-10, 230, 88, 110)}`,
  ],
};

const LIGHT: Record<Mood, readonly [string, number]> = {
  calm: ['#f3dcae', 0.34],
  pleased: ['#ffd98c', 0.5],
  wary: ['#b9c4d6', 0.26],
  angry: ['#e8613a', 0.42],
};

export function scene(d: Defs, civ: CivId, colour: string, mood: Mood): string {
  const [glow, much] = LIGHT[mood];
  const deep = mix(dark(colour, mood === 'angry' ? 0.55 : 0.42), '#2a3140', 0.22);
  const sky = mix(deep, glow, much);
  const [far, near] = VIEWS[civ];
  return (
    fill('M0 -40H300V340H0Z', d.along([0, -40], [0, 330], mix(deep, sky, 0.25), sky, mix(sky, glow, 0.25))) +
    fill('M0 -40H300V340H0Z', d.around(84, 90, 190, glow, `${glow}80`, `${glow}00`), {
      opacity: String(much * 1.5),
    }) +
    soft(fill(far, mix(deep, sky, 0.62)), 2) +
    fill(near, d.along([0, 80], [0, 330], mix(deep, sky, 0.3), mix(deep, sky, 0.55)), { opacity: '0.9' }) +
    soft(
      fill(
        shape([-20, 300], [80, 286], [220, 292], [320, 280], [320, 350], [-20, 350]),
        mix(sky, glow, 0.4),
        { opacity: '0.5' },
      ),
      9,
    )
  );
}
/** Darker corners, drawn over everything. */
export const frame = (d: Defs): string =>
  fill('M0 -40H300V340H0Z', d.around(140, 130, 250, '#00000000', '#00000000', '#0a060a99'));
