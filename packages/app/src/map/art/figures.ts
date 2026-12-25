/** Every unit as a small painted figure. People stand about 26 units tall with their feet near y = 13. */
import { TECHS, UNITS, type UnitDef } from '@strata/engine';
import { type Colour, dark, INK, light, mix, type Pen } from './pen.ts';

const STEEL = 0xb9c4cf;
const IRON = 0x707b88;
const WOOD = 0x8a5f38;
const LEATHER = 0x7a5232;
const BRONZE = 0xc98f3f;
const OLIVE = 0x68704a;
const SKINS = [0xc68a5e, 0x8d5a3a, 0xe0ac82];

type Head =
  | 'bare'
  | 'band'
  | 'hood'
  | 'straw'
  | 'helm'
  | 'plume'
  | 'great'
  | 'kettle'
  | 'tricorne'
  | 'shako'
  | 'steel'
  | 'visor';
type Hold =
  | 'none'
  | 'club'
  | 'sword'
  | 'spear'
  | 'pike'
  | 'bow'
  | 'crossbow'
  | 'musket'
  | 'rifle'
  | 'pick'
  | 'staff'
  | 'laser';
interface Person {
  coat: Colour;
  trim?: Colour;
  head: Head;
  hold: Hold;
  shield?: 'round' | 'tall' | 'kite';
  legs?: Colour;
  pack?: Colour;
  mail?: Colour;
  skin?: number;
}

function person(p: Pen, o: Person): void {
  const skin = SKINS[o.skin ?? 0]!;
  const trim = o.trim ?? light(o.coat);
  const legs = o.legs ?? 0x4b3d35;
  if (o.pack !== undefined) p.box(-7.6, -7, 5.4, 9, o.pack, 1.6);
  p.bar([-1.8, 4, -2.8, 11.5], 2.6, legs).bar([2, 4, 2.8, 11.5], 2.6, dark(legs, 0.2));
  // Coat, with a lit left side.
  p.blob([-5, -8, 5, -8, 5.8, 0, 6.4, 6.6, 0, 7.4, -6.4, 6.6, -5.8, 0], o.coat);
  p.poly([-3.8, -6.2, -1, -6.4, -1.4, 5.4, -4.6, 5], light(o.coat, 0.28), false);
  if (o.mail !== undefined) p.blob([-4.8, -8, 4.8, -8, 5.2, 0.6, 0, 2, -5.2, 0.6], o.mail);
  p.bar([-4.6, 1.6, 4.8, 1.6], 1.5, trim, false);
  // Head.
  p.dot(0.6, -11.6, 4.1, skin);
  const h = o.head;
  if (h === 'bare') p.blob([-3.6, -12, -3.2, -16.4, 1, -17, 4.6, -15.4, 4, -13.4, 0, -13.8], 0x33251d);
  if (h === 'band') {
    p.blob([-3.6, -12, -3.2, -16.4, 1, -17, 4.6, -15.4, 4, -13.4, 0, -13.8], 0x2a1f1a);
    p.bar([-3, -13, 4.4, -13.4], 1.3, trim, false);
  }
  if (h === 'hood')
    p.blob([-5, -8, -4.8, -15, 0, -18.4, 5, -15, 3, -13.6, 1.6, -10, 0, -7.6], dark(o.coat, 0.15));
  if (h === 'straw') p.poly([-7.4, -12.4, 0.6, -18.4, 8.6, -12.4], 0xe0c27a);
  if (h === 'helm' || h === 'plume') {
    p.blob([-4, -10.4, -4.6, -17, 0.6, -18, 5.4, -16.6, 5, -12.6, 1.4, -13], BRONZE);
    if (h === 'plume') p.curve(-4.6, -13, -4, -21.5, 5, -19, 2.6, 0xb93a32);
  }
  if (h === 'great') {
    p.blob([-4, -7.6, -4.2, -16.6, 0.6, -17.6, 5.2, -16.6, 5, -7.6, 0.6, -6.6], STEEL);
    p.bar([1, -12, 4.6, -12], 1.1, INK, false);
  }
  if (h === 'kettle') {
    p.blob([-4, -12.6, -3, -17.6, 0.6, -18.2, 4.4, -17.6, 5.2, -12.6], STEEL);
    p.bar([-5.8, -13.2, 7, -13.2], 1.5, STEEL);
  }
  if (h === 'tricorne')
    p.blob([-7.4, -13.4, -4, -17.6, 1, -18.6, 5.4, -17.2, 8.4, -13.4, 0.6, -14.4], 0x2b2733);
  if (h === 'shako') {
    p.box(-3.4, -20.4, 8, 7.4, dark(o.coat, 0.45), 0.8);
    p.bar([-3.8, -13.4, 6.8, -13], 1.4, 0x1c1820, false).dot(0.8, -17.4, 1.2, trim, false);
  }
  if (h === 'steel') p.blob([-5.6, -11.6, -4.6, -17.4, 0.6, -18.2, 5.6, -17.2, 6.8, -11.8, 0.6, -13], OLIVE);
  if (h === 'visor') {
    p.blob([-4.6, -8, -4.8, -16.8, 0.6, -17.8, 5.6, -16.8, 5.4, -8, 0.6, -7], 0x3a4552);
    p.blob([0, -13.8, 5.6, -13.8, 5.4, -10.2, 0.6, -10], 0x65e6f2, false);
  }
  // What they carry, in the right hand, with the arm over it.
  const hand: [number, number] = [8, -1];
  switch (o.hold) {
    case 'club':
      p.blob([7, 0, 9, 0, 13.4, -11, 10.4, -13.4, 7.6, -11], WOOD);
      break;
    case 'sword':
      p.poly([7.4, -2, 9.2, -1.2, 14.4, -14.6, 13.4, -16.4], STEEL).bar([5.8, -3, 10.6, -1], 1.6, BRONZE);
      break;
    case 'spear':
      p.bar([8, 11, 8, -17], 1.3, WOOD).poly([6, -16, 8, -23, 10, -16], STEEL);
      break;
    case 'pike':
      p.bar([5, 12, 10, -23], 1.3, WOOD).poly([8.2, -22, 11, -29, 12, -21.6], STEEL);
      break;
    case 'staff':
      p.bar([8, 11.6, 8.8, -14], 1.5, WOOD);
      break;
    case 'bow':
      p.curve(7, -14, 15.6, -2, 7, 9, 1.6, WOOD).bar([7, -14, 5, -2, 7, 9], 0.6, 0xf1e6cc, false);
      p.bar([3, -2, 14.4, -2], 0.9, 0xd9c7a0).poly([13.6, -3.8, 17.2, -2, 13.6, -0.2], STEEL);
      hand[1] = -2;
      break;
    case 'crossbow':
      p.bar([1, -1, 13, -2.6], 2, WOOD).curve(10, -8.6, 15.6, -2.8, 11, 3.6, 1.5, IRON);
      break;
    case 'musket':
      p.bar([-1.6, 3.6, 3.6, 0.4], 3, WOOD).bar([3.6, 0.4, 17, -8], 1.6, IRON);
      break;
    case 'rifle':
      p.bar([-2, 2.8, 3, 0.6], 3, 0x4c3b2c)
        .bar([3, 0.6, 14.4, -4.6], 1.9, 0x3a3f47)
        .bar([4.6, 1, 5.4, 4], 1.6, 0x3a3f47);
      break;
    case 'laser':
      p.bar([-1.6, 2.6, 13, -3.6], 3.2, 0x505d6c).bar([4, 0.6, 12, -2.9], 1, 0x65e6f2, false);
      break;
    case 'pick':
      p.bar([5.4, 7, 10.6, -11], 1.5, WOOD).curve(4.6, -10, 11, -15.6, 16, -8.4, 1.8, IRON);
      break;
  }
  p.bar([3.6, -5.4, 6.4, -1.4, hand[0], hand[1]], 2.4, dark(o.coat, 0.12)).dot(hand[0], hand[1], 1.5, skin);
  if (o.shield === 'round') {
    p.dot(-4.4, 0.4, 6.2, trim).dot(-4.4, 0.4, 4.4, o.coat, false).dot(-4.4, 0.4, 1.7, BRONZE);
  }
  if (o.shield === 'tall') {
    p.blob([-10, -7, -1, -7, -0.4, 2, -1, 10, -10, 10, -10.6, 2], o.coat);
    p.bar([-5.5, -4, -5.5, 7], 1.2, trim, false).dot(-5.5, 1.4, 1.9, BRONZE);
  }
  if (o.shield === 'kite') {
    p.poly([-10.6, -6, -1.4, -6, -1.8, 2.6, -6, 10, -10.2, 2.6], o.coat).bar(
      [-6, -4.6, -6, 7],
      1.4,
      trim,
      false,
    );
    p.bar([-9.4, -1.6, -2.6, -1.6], 1.4, trim, false);
  }
}

/** Three of the same person, so soldiers read as a company and not one hero. */
function troop(p: Pen, o: Person, count = 3): void {
  const spots =
    count === 3
      ? [
          [-10, -4, 0.78],
          [9.5, -5, 0.78],
          [-1, 1.5, 0.98],
        ]
      : [
          [-7.5, -2.5, 0.86],
          [6, 1, 0.98],
        ];
  spots.forEach(([x, y, s], i) => {
    person(p.at(x!, y!, s), { ...o, skin: i });
  });
}

function horse(p: Pen, coat: number, cloth: Colour, armoured = false): void {
  const back = dark(coat, 0.25);
  p.bar([-9, 4, -11, 13], 2.4, back).bar([6, 4, 9.4, 12], 2.4, back);
  p.bar([-7, 4, -6, 13.4], 2.6, coat).bar([8, 3, 6, 13.4], 2.6, coat);
  p.curve(-11, -2, -17, 0, -15.4, 9, 2.8, dark(coat, 0.45));
  p.blob([-12, -4, 0, -5.6, 9, -6, 11.6, 0, 8, 6, -2, 5.6, -11.4, 5.4, -13, 0], coat);
  p.blob([6, -2, 9.4, -13, 13, -17.4, 20.4, -12.4, 20, -9, 14.6, -9, 12, 2], coat);
  p.poly([12.4, -16, 13.4, -20, 15.4, -15.6], coat).curve(
    6.6,
    -4,
    7.4,
    -13,
    12.6,
    -17,
    2.4,
    dark(coat, 0.45),
    false,
  );
  p.dot(15.8, -12.8, 0.8, INK, false);
  p.blob([-7, -5.6, 5, -6, 6, 4, 0, 7, -7.4, 4.6], cloth);
  if (armoured) p.blob([8.6, -9, 13, -17.4, 19.6, -12.6, 14, -9.8], STEEL);
}
function rider(p: Pen, o: Person, coat: number, armoured = false): void {
  horse(p.at(0, 1.5), coat, o.coat, armoured);
  const q = p.at(-1, -8.5, 0.82);
  person(q, { ...o, legs: o.legs ?? 0x4b3d35 });
}

function wheel(p: Pen, x: number, y: number, r: number, solid = false): void {
  p.dot(x, y, r, WOOD).dot(x, y, r * 0.68, solid ? dark(WOOD) : light(WOOD, 0.35), false);
  if (!solid)
    for (let a = 0; a < Math.PI; a += Math.PI / 4)
      p.bar(
        [
          x - Math.cos(a) * r * 0.8,
          y - Math.sin(a) * r * 0.8,
          x + Math.cos(a) * r * 0.8,
          y + Math.sin(a) * r * 0.8,
        ],
        r * 0.14,
        dark(WOOD),
        false,
      );
  p.dot(x, y, r * 0.24, IRON);
}
function gunOnWheels(p: Pen, main: Colour, long: number, metal: number, shield = false): void {
  p.bar([-3, 3, -16, 11.5], 3, WOOD);
  p.poly([-8, -1, -6, 4, 4 + long, -7 - long * 0.42, 2.6 + long, -11 - long * 0.42], metal);
  p.bar([1, -4.4, 2.6, -0.8], 1.6, dark(metal), false);
  if (shield) p.poly([-1, -13, 5.6, -11, 6.4, 5, -1, 6], main);
  wheel(p, 1, 5.6, 7.6);
}

function tracked(p: Pen, main: Colour, modern: boolean, turret: (p: Pen) => void): void {
  const hull = mix(OLIVE, main, 0.5);
  p.blob([-18, 3, 17, 3, 20, 7.4, 15, 13.4, -15, 13.4, -20, 7.6], 0x34343a);
  for (let x = -13; x <= 13; x += 6.5) p.dot(x, 8.6, 2.9, 0x74767c).dot(x, 8.6, 1.1, 0x34343a, false);
  p.poly(
    modern ? [-18, 4.4, -16, -1.6, 12, -2.4, 20, 3.6, 18, 5] : [-17, 4.4, -16, -2, 10, -2.6, 17, 1, 17, 4.6],
    hull,
  );
  p.bar([-14, -0.4, 10, -1], 1, light(hull, 0.4), false);
  turret(p);
}
const cannonTurret = (main: Colour, modern: boolean) => (p: Pen) => {
  const c = mix(OLIVE, main, 0.62);
  p.bar([6, -6.6, 24, -8.6], 2.4, dark(c, 0.3));
  if (modern)
    p.poly([-11, -2.6, -8.6, -10, 4, -10.8, 11, -5.6, 7, -2.6], c).bar([-6, -11, -6, -17], 0.7, INK, false);
  else p.blob([-9, -2, -8.4, -11, 0, -12, 8, -10, 9, -2], c).box(-3.4, -14, 5, 3, dark(c, 0.15), 1);
};
const tubes = (main: Colour, count: number) => (p: Pen) => {
  const c = mix(OLIVE, main, 0.62);
  p.poly([-6, -2, 4, -2, 2, -6, -4, -6], dark(c, 0.2));
  for (let i = 0; i < count; i++)
    p.bar([-9 + i * 1.5, -5 - i * 3.4, 10 + i * 1.5, -11.4 - i * 3.4], 2.8, i % 2 ? c : light(c, 0.2));
};
function truck(p: Pen, main: Colour, load: (p: Pen) => void): void {
  const c = mix(OLIVE, main, 0.5);
  p.box(-19, 1, 36, 6, dark(c, 0.25), 1.5);
  load(p);
  p.blob([8, 2, 8, -9, 14, -9.4, 19, -2.6, 19.6, 5, 8, 5.4], c).poly(
    [11.4, -6.6, 14, -6.6, 16.6, -2.6, 11.4, -2.6],
    0xbfe2ea,
  );
  for (const x of [-13.5, -5, 13]) p.dot(x, 8.6, 4, 0x2f2f35).dot(x, 8.6, 1.7, 0x8c8f96, false);
}

function hull(p: Pen, w: number, colour: Colour, top = 4, deep = 11): void {
  p.shade(0, deep + 1, w * 0.95, 3.4, 0.25);
  p.blob(
    [-w - 2, top - 3, -w + 1, top + 1, w - 2, top + 1, w + 4, top - 5, w - 1, deep, -w + 4, deep],
    colour,
  );
  p.bar([-w + 1, top + 2.4, w - 1, top + 2], 1, light(colour, 0.4), false);
  wake(p, w, deep);
}
const wake = (p: Pen, w: number, y: number) =>
  p.curve(-w, y + 1.4, -w * 0.3, y + 3.6, w * 0.6, y + 1.2, 1.2, 0xe8f6f6, false);
function sail(p: Pen, x: number, y: number, w: number, h: number, cloth: Colour, mark?: Colour): void {
  p.bar([x, y + h + 5, x, y - 2.5], 1.4, WOOD);
  p.blob(
    [x - w, y, x + w, y, x + w * 1.35, y + h * 0.55, x + w, y + h, x - w, y + h, x - w * 0.6, y + h * 0.5],
    cloth,
  );
  if (mark !== undefined) p.dot(x + w * 0.14, y + h * 0.5, Math.min(w, h) * 0.34, mark, false);
}
function warship(p: Pen, w: number, main: Colour, guns: number, tower: number, funnels = 1): void {
  const grey = 0x8793a0;
  p.box(-6, -2 - tower, 11, 6 + tower, light(grey, 0.25), 1).box(-3.6, -7 - tower, 7, 6, light(grey, 0.4), 1);
  for (let i = 0; i < funnels; i++) p.box(-13 - i * 5, -5, 4, 9, dark(grey, 0.15), 0.8);
  p.bar([0, -7 - tower, 0, -13 - tower], 1, IRON);
  for (let i = 0; i < guns; i++) {
    const x = 11 + i * 0 - (i === 1 ? 30 : 0) - (i === 2 ? -5 : 0);
    const y = i === 2 ? -1 : 1;
    p.bar([x, y - 0.6, x + (i === 1 ? -9 : 9), y - 3.4], 1.6, IRON).box(x - 3.4, y - 3, 6.8, 5, grey, 1.4);
  }
  hull(p, w, mix(grey, 0x3e4a57, 0.35));
  p.bar([-w + 3, 7.4, w - 1, 7.2], 2.4, main, false);
  p.poly([0, -13 - tower, 7, -11 - tower, 0, -9 - tower], main);
}

function plane(p: Pen, main: Colour, kind: 'prop' | 'jet' | 'drone' | 'bomber' | 'wing'): void {
  p.shade(0, 13, 14, 3, 0.25);
  const body =
    kind === 'prop'
      ? mix(OLIVE, main, 0.4)
      : kind === 'bomber'
        ? 0x7d8a78
        : kind === 'wing'
          ? 0x3c434e
          : 0x93a1b0;
  const q = p.at(0, -3);
  if (kind === 'wing') {
    q.poly([18, -2, -8, -17, -14, -14, -8, -5, -13, -1, -8, 3, -14, 12, -8, 14], body).poly(
      [14, -2, 0, -7, -3, -2, 0, 3],
      light(body, 0.18),
      false,
    );
    q.poly([-6, -13, -2, -11, -6, -9], main, false).poly([-6, 10, -2, 8, -6, 6], main, false);
    return;
  }
  const span = kind === 'bomber' ? 18 : 14;
  // Seen from above, nose to the right, wings swept according to type.
  const sweep = kind === 'prop' || kind === 'bomber' ? 2 : 11;
  q.poly([5, -3, 5 - sweep, -span, -1 - sweep, -span, -5, -3], mix(body, 0x20242c, 0.12));
  q.poly([5, 3, 5 - sweep, span, -1 - sweep, span, -5, 3], mix(body, 0x20242c, 0.12));
  q.poly([-12, -2, -17, -8, -20, -8, -18, 0, -20, 8, -17, 8, -12, 2], dark(body, 0.12));
  q.blob([20, 0, 14, -3.4, -4, -4, -19, -1.6, -19, 1.6, -4, 4, 14, 3.4], body);
  if (kind === 'drone') q.blob([14, 0, 9, -2.6, 4, 0, 9, 2.6], 0x65e6f2, false);
  else q.blob([12, 0, 8, -2.4, 2, -1.8, 2, 1.8, 8, 2.4], 0x9fdcea);
  for (const y of [-1, 1])
    q.dot(1 - sweep * 0.72, y * span * 0.72, 2.6, main).dot(
      1 - sweep * 0.72,
      y * span * 0.72,
      1,
      light(main, 0.6),
      false,
    );
  if (kind === 'prop') q.bar([19.6, -6, 19.6, 6], 1, 0xe5e0d2);
  if (kind === 'bomber')
    for (const y of [-9, 9])
      q.oval(4, y, 4.4, 1.7, dark(body)).bar([8.6, y - 3.4, 8.6, y + 3.4], 0.8, 0xe5e0d2);
}
function bomb(p: Pen, main: Colour, tall: boolean): void {
  p.shade(0, 13, 9, 3, 0.3);
  if (tall) {
    p.poly([-4, 8, -9, 13, -4, 12], main).poly([4, 8, 9, 13, 4, 12], main);
    p.blob([0, -26, 4.4, -16, 4.4, 12, -4.4, 12, -4.4, -16], 0xe4e6e4);
    p.box(-4.2, -6, 8.4, 3, main, 0, false).blob([0, -25, 3.2, -16.4, -3.2, -16.4], 0xc6412f, false);
  } else {
    p.poly([-7, -13, 7, -13, 4, -6, -4, -6], 0x5b6470);
    p.blob([0, 14, 8.6, 6, 8, -5, 0, -9, -8, -5, -8.6, 6], 0x77808b);
    p.bar([-6.6, 0, 6.6, 0], 2.4, main, false);
  }
}
function robot(p: Pen, main: Colour): void {
  p.shade(0, 13, 13, 3.4);
  person(p.at(0, 0, 1.2), {
    coat: 0x54606e,
    trim: main,
    head: 'visor',
    hold: 'laser',
    mail: main,
    legs: 0x39424e,
  });
  p.dot(-6.6, -8, 3.6, main).dot(6.4, -8, 3.6, main);
}

type Draw = (p: Pen, main: string, trim: string) => void;
const COTTON = 0xe9dcc0;

const FIGURES: Partial<Record<string, Draw>> = {
  settler: (p, m, t) => {
    // A family with an ox cart.
    const q = p.at(-6, 0, 1);
    q.blob([-13, 2, -13, -10, -4, -14, 5, -10, 5, 2], COTTON).curve(
      -7.6,
      1,
      -8,
      -8,
      -5,
      -12,
      0.9,
      dark(COTTON),
      false,
    );
    q.box(-14, 1, 20, 4.6, WOOD, 1);
    wheel(q, -9, 8, 5);
    wheel(q, 2, 8, 5);
    person(p.at(11, 1, 0.92), { coat: m, trim: t, head: 'hood', hold: 'staff' });
  },
  worker: (p, m, t) => {
    person(p.at(-6, -2, 0.88), { coat: COTTON, trim: m, head: 'straw', hold: 'staff', skin: 1 });
    person(p.at(5, 1, 1), { coat: m, trim: t, head: 'straw', hold: 'pick' });
  },
  healers: (p, m, t) => {
    person(p.at(-6, -2, 0.88), { coat: COTTON, trim: m, head: 'hood', hold: 'staff', skin: 1 });
    person(p.at(5, 1, 1), { coat: m, trim: t, head: 'hood', hold: 'staff', pack: LEATHER });
    // A white apron.
    p.at(5, 1, 1).blob([-3, -4, 3, -4, 3.8, 6, -3.8, 6], 0xf6f1e4);
  },
  migrants: (p, m, t) => {
    person(p.at(-9, -3, 0.84), { coat: 0x8c6f52, trim: t, head: 'hood', hold: 'staff', skin: 1 });
    person(p.at(9, -2, 0.7), { coat: 0xa8895c, trim: t, head: 'bare', hold: 'staff', skin: 2 });
    person(p.at(1, 2, 1), { coat: m, trim: t, head: 'hood', hold: 'staff', pack: LEATHER });
  },
  scout: (p, m, t) => {
    person(p.at(-3, 0, 1.12), { coat: m, trim: t, head: 'hood', hold: 'staff', pack: LEATHER });
    // A dog to run ahead.
    const q = p.at(12, 6, 0.6);
    q.bar([-6, 2, -7, 10], 2.4, 0x9a6b41)
      .bar([5, 2, 6, 10], 2.4, 0x9a6b41)
      .curve(-8, -2, -13, -5, -13, -10, 2.2, 0x9a6b41);
    q.blob([-9, -4, 6, -5, 8, 3, -8, 4], 0xb98553).blob([5, -10, 10, -11, 16, -6, 10, -3, 5, -3], 0xb98553);
  },
  warrior: (p, m, t) => troop(p, { coat: m, trim: t, head: 'band', hold: 'club', shield: 'round' }),
  archer: (p, m, t) => troop(p, { coat: m, trim: t, head: 'band', hold: 'bow' }),
  spearman: (p, m, t) => troop(p, { coat: m, trim: t, head: 'plume', hold: 'spear', shield: 'round' }),
  swordsman: (p, m, t) =>
    troop(p, { coat: m, trim: t, head: 'helm', hold: 'sword', shield: 'tall', mail: IRON }),
  crossbowman: (p, m, t) => troop(p, { coat: m, trim: t, head: 'kettle', hold: 'crossbow', mail: IRON }),
  pikeman: (p, m, t) => troop(p, { coat: m, trim: t, head: 'kettle', hold: 'pike', mail: STEEL }),
  musketeer: (p, m, t) => troop(p, { coat: m, trim: t, head: 'tricorne', hold: 'musket', legs: 0xe5dcc8 }),
  rifleman: (p, m, t) =>
    troop(p, { coat: m, trim: t, head: 'shako', hold: 'musket', pack: LEATHER, legs: 0x4a4f63 }),
  infantry: (p, m, t) =>
    troop(p, { coat: mix(OLIVE, m, 0.45), trim: t, head: 'steel', hold: 'rifle', pack: mix(OLIVE, 0, 0.25) }),
  chariot: (p, m, t) => {
    horse(p.at(6, 0, 0.88), 0xc9a27a, m);
    person(p.at(-13, -4, 0.86), { coat: m, trim: t, head: 'helm', hold: 'spear' });
    p.blob([-21, -4, -7, -5, -6, 5, -20, 6], m)
      .bar([-7, 3, 2, 1], 1.4, WOOD)
      .bar([-20, -3, -8, -4], 1.2, t, false);
    wheel(p, -14, 8, 6);
  },
  general: (p, m, t) => {
    // A banner behind the rider, so that this is not one more horseman.
    p.bar([-8, 4, -8, -27], 1.5, WOOD).poly([-8, -27, -20, -25, -16.6, -20, -20, -14.4, -8, -15.4], m);
    p.dot(-13, -20.6, 2.1, 0xe2b347, false).dot(-8, -27.6, 1.5, 0xe2b347);
    rider(p, { coat: m, trim: t, head: 'plume', hold: 'sword', mail: 0xd9a441 }, 0xe4dccb);
  },
  horseman: (p, m, t) => rider(p, { coat: m, trim: t, head: 'helm', hold: 'spear' }, 0x9b6a40),
  knight: (p, m, t) =>
    rider(p, { coat: m, trim: t, head: 'great', hold: 'pike', shield: 'kite', mail: STEEL }, 0xd9d2c6, true),
  cavalry: (p, m, t) =>
    rider(p, { coat: m, trim: t, head: 'shako', hold: 'sword', legs: 0xe5dcc8 }, 0x5c3c28),
  catapult: (p, m) => {
    p.bar([-4, 2, 12, -18], 2.4, WOOD).dot(13, -18, 4, 0x8c8a86);
    p.poly([-3, 4, 1, -12, 4, -12, 7, 4], light(WOOD, 0.1))
      .box(-18, 2, 34, 4.6, WOOD, 1)
      .box(-18, 2, 6, 4.6, m, 1);
    wheel(p, -11, 8.4, 5, true);
    wheel(p, 10, 8.4, 5, true);
  },
  trebuchet: (p, m) => {
    p.bar([-13, 11, 0, -11], 2.2, WOOD)
      .bar([13, 11, 0, -11], 2.2, WOOD)
      .bar([-16, 11, 16, 11], 2.8, dark(WOOD, 0.15));
    p.bar([-10, 0, 14, -24], 2, light(WOOD, 0.2))
      .box(-16, -2, 9, 8.6, m, 1)
      .curve(14, -24, 20, -16, 16, -10, 0.9, COTTON)
      .dot(16, -9, 3, 0x8c8a86);
    p.dot(0, -11, 2, IRON);
  },
  cannon: (p, m) => gunOnWheels(p, m, 8, 0x4b4a50),
  artillery: (p, m) => gunOnWheels(p, m, 12, 0x6d7564, true),
  howitzer: (p, m) =>
    tracked(p, m, false, (q) =>
      q.bar([0, -7, 17, -21], 3.4, IRON).blob([-14, -2, -13, -13, 2, -13, 6, -2], mix(OLIVE, m, 0.62)),
    ),
  'gatling-gun': (p, m, t) => {
    person(p.at(-12, -1, 0.9), { coat: m, trim: t, head: 'shako', hold: 'none', legs: 0x4a4f63 });
    for (const y of [-6, -4, -2]) p.bar([0, y + 1.5, 19, y - 1.4], 1.7, y === -4 ? BRONZE : IRON);
    p.box(-4, -7.4, 7, 7.6, BRONZE, 1.6);
    p.bar([-2, 2, -13, 12], 2.4, WOOD);
    wheel(p, 2, 6, 7);
  },
  'machine-gun': (p, m, t) => {
    const c = mix(OLIVE, m, 0.45);
    person(p.at(-10, -3, 0.88), { coat: c, trim: t, head: 'steel', hold: 'none' });
    p.bar([4, 1, -2, 12], 1.6, IRON).bar([4, 1, 11, 12], 1.6, IRON).bar([4, 1, 5, 12], 1.6, IRON);
    p.bar([4, -2, 21, -3.4], 2.2, IRON).box(-3, -6, 11, 6.4, 0x4e555e, 1.4).box(0, 0, 5.6, 5, m, 0.8);
  },
  'mechanized-infantry': (p, m) =>
    tracked(p, m, true, (q) =>
      q
        .poly([-15, -2, -13, -9, 9, -9, 14, -2], mix(OLIVE, m, 0.6))
        .bar([2, -11, 16, -12.4], 1.4, IRON)
        .box(-4, -13, 7, 4, mix(OLIVE, m, 0.4), 1),
    ),
  tank: (p, m) => tracked(p, m, false, cannonTurret(m, false)),
  'modern-tank': (p, m) => tracked(p, m, true, cannonTurret(m, true)),
  'robotic-tank': (p, m) =>
    tracked(p, m, true, (q) => {
      q.bar([2, -7.6, 23, -10.4], 1.5, IRON).bar([2, -4.6, 23, -7], 1.5, IRON);
      q.poly([-12, -2.4, -6, -10, 7, -9, 10, -2.4], 0x4a5664)
        .poly([-1, -8.6, 6, -7.8, 7.6, -5.4, -2, -5.6], 0x65e6f2, false)
        .dot(-6, -5, 1.8, m);
    }),
  'rocket-artillery': (p, m) => truck(p, m, (q) => tubes(m, 4)(q.at(-6, 1))),
  'missile-launcher': (p, m) =>
    truck(p, m, (q) => {
      for (const x of [-13, -8, -3])
        q.bar([x - 3, 0, x + 6, -17], 3, 0xe4e6e4).poly([x + 4.6, -17, x + 8.6, -23, x + 8, -16], m);
    }),
  'anti-air-gun': (p, m) => {
    p.bar([-13, 12, 0, 5, 13, 12], 2.4, IRON).box(-6, -3, 12, 9, mix(OLIVE, m, 0.6), 1.6);
    p.bar([-1, -3, 11, -23], 1.9, IRON).bar([4, -2, 16, -22], 1.9, IRON).box(-9, -4, 5, 7, m, 1);
  },
  'railgun-battery': (p, m) =>
    tracked(p, m, true, (q) => {
      q.bar([-4, -5, 20, -19], 2, 0x4a5664)
        .bar([-2, -1.6, 22, -15.6], 2, 0x4a5664)
        .bar([0, -4, 20, -16], 1.3, 0x65e6f2, false);
      q.poly([-13, -2, -10, -9, 2, -9, 5, -2], mix(0x54606e, m, 0.4));
    }),
  'exosuit-infantry': (p, m) => {
    robot(p.at(-8, -3, 0.74), m);
    robot(p.at(6, 1, 0.9), m);
  },
  helicopter: (p, m) => {
    p.shade(0, 13, 15, 3, 0.25);
    const c = mix(OLIVE, m, 0.55);
    p.bar([-6, -5, -22, -8], 3, c).poly([-24, -14, -20, -13, -20, -6, -23, -5], m);
    p.blob([-8, -10, 6, -12, 15, -5, 13, 3, -4, 4, -10, -2], c).blob(
      [5, -9.6, 11, -8, 13.4, -2.6, 6, -2.6],
      0xbfe2ea,
    );
    p.bar([-5, 4, -6, 8], 1, IRON).bar([7, 4, 8, 8], 1, IRON).bar([-10, 8.4, 13, 8.4], 1.4, IRON);
    p.bar([1, -11, 1, -15], 1.6, IRON).bar([-20, -16, 22, -14.6], 1.4, 0x3a3f47);
  },
  'drone-squad': (p, m) => {
    for (const [x, y, s] of [
      [-10, -6, 0.75],
      [10, -9, 0.7],
      [1, 3, 1],
    ] as const) {
      const q = p.at(x, y, s);
      q.shade(0, 12, 10, 2.4, 0.22);
      q.bar([-10, -5, 10, 1], 1.5, 0x3d4650).bar([10, -5, -10, 1], 1.5, 0x3d4650);
      for (const [a, b] of [
        [-10, -5],
        [10, -5],
        [-10, 1],
        [10, 1],
      ] as const)
        q.oval(a, b - 1.6, 5.2, 1.7, 0xd5dde4);
      q.blob([-5, -5, 5, -5, 6, 0, 0, 3, -6, 0], m).dot(2, -1, 1.5, 0x65e6f2);
    }
  },
  galley: (p, m, t) => {
    sail(p, 0, -16, 9, 13, COTTON, m);
    hull(p, 16, WOOD);
    for (let x = -9; x <= 9; x += 4.5) p.bar([x, 5, x - 3.6, 12.6], 1, light(WOOD, 0.4), false);
    p.curve(-17, 2, -23, -4, -19, -9, 2, WOOD).dot(17, 1.4, 1.6, t);
  },
  trireme: (p, m, t) => {
    sail(p, -1, -18, 10, 12, m, t);
    hull(p, 18, 0x9a4f35);
    for (let x = -13; x <= 11; x += 3) p.bar([x, 4.4, x - 4, 13], 0.9, light(WOOD, 0.5), false);
    p.poly([19, 5, 27, 9, 18, 10], BRONZE)
      .curve(-19, 2, -26, -6, -19, -12, 2.2, 0x9a4f35)
      .dot(16, 1.8, 1.7, 0xf6efdd)
      .dot(16.3, 1.8, 0.8, INK, false);
  },
  cog: (p, m, t) => {
    sail(p, 1, -20, 11, 17, m, t);
    p.box(-18, -4, 8, 6, WOOD, 0.6).box(11, -3, 7, 5, WOOD, 0.6);
    hull(p, 16, dark(WOOD, 0.12), 3, 12);
  },
  galleon: (p, m, t) => {
    sail(p, -10, -14, 6, 12, COTTON);
    sail(p, 9, -14, 6, 12, COTTON);
    sail(p, 0, -21, 8, 9, COTTON);
    sail(p, 0, -11, 9.4, 10, COTTON, m);
    p.poly([0, -28, 8, -26, 0, -24], m).box(-20, -5, 9, 8, 0x9c6a3a, 0.8);
    hull(p, 17, dark(WOOD, 0.1), 3, 12);
    p.bar([-13, 6.4, 13, 6], 1.7, t, false);
  },
  frigate: (p, m, t) => {
    for (const x of [-11, 0, 11]) {
      sail(p, x, -22 + Math.abs(x) * 0.3, 5, 8, COTTON);
      sail(p, x, -13 + Math.abs(x) * 0.2, 6, 10, COTTON, x === 0 ? m : undefined);
    }
    hull(p, 19, 0x2e2a30, 3, 11);
    p.bar([-15, 6, 15, 5.6], 2.6, t, false);
    for (let x = -12; x <= 12; x += 4) p.box(x - 0.9, 5, 1.8, 1.8, INK, 0, false);
    p.poly([0, -28, 8, -26, 0, -24], m);
  },
  ironclad: (p, m) => {
    p.box(-4, -9, 5, 12, 0x3a3a40, 0.6)
      .box(-10, -1, 20, 5, IRON, 2.4)
      .blob([4, 2, 4, -4, 13, -4, 13, 2], 0x59626d)
      .bar([11, -1.6, 20, -2.4], 2, 0x3a3a40);
    hull(p, 19, 0x4b535d, 4, 10);
    p.bar([-14, -9, -14, 3], 1, IRON)
      .poly([-14, -9, -6, -7, -14, -5], m)
      .blob([-2, -10, -8, -16, -14, -17, -8, -12], 0xcfd2d4, false);
  },
  destroyer: (p, m) => warship(p, 20, m, 2, 2),
  battleship: (p, m) => warship(p, 23, m, 3, 7, 2),
  'missile-cruiser': (p, m) => {
    for (const x of [-13, -17]) p.bar([x, 2, x + 4, -9], 2.2, 0xe4e6e4);
    warship(p, 22, m, 1, 5, 0);
    p.oval(0, -15, 4.4, 2, 0xdfe5ea);
  },
  carrier: (p, m) => {
    p.box(4, -10, 8, 11, 0x9aa5b0, 1).bar([8, -10, 8, -17], 1, IRON).poly([8, -17, 15, -15, 8, -13], m);
    p.poly([-24, 0, 23, -1, 26, 3, -22, 4], 0x59636f);
    p.bar([-18, 2, 20, 1.2], 0.9, 0xf0e6c0, false);
    for (const x of [-15, -6]) p.poly([x + 6, -2, x, -5, x + 1.6, -2, x, 0], 0xcfd8e0);
    hull(p, 20, 0x74808c, 5, 12);
  },
  submarine: (p, m) => submarine(p, m, 0x55606b),
  'nuclear-submarine': (p, m) => submarine(p.at(0, 0, 1.12), m, 0x2f3740),
  fighter: (p, m) => plane(p, m, 'prop'),
  'jet-fighter': (p, m) => plane(p, m, 'jet'),
  'drone-fighter': (p, m) => plane(p, m, 'drone'),
  bomber: (p, m) => plane(p, m, 'bomber'),
  'stealth-bomber': (p, m) => plane(p, m, 'wing'),
  'atomic-bomb': (p, m) => bomb(p, m, false),
  'nuclear-missile': (p, m) => bomb(p, m, true),
};
function submarine(p: Pen, m: Colour, c: number): void {
  p.shade(0, 11, 20, 3, 0.25);
  p.poly([-3, -9, 6, -9, 7, 1, -5, 1], c).bar([2, -9, 2, -15, 5, -15], 1.2, IRON);
  p.poly([-19, 2, -25, -4, -24, 9], c).blob([-21, 5, -14, 0, 14, 0, 23, 5, 14, 10, -14, 10], c);
  p.bar([-13, 3, 13, 3], 1.1, light(c, 0.4), false).box(-1.6, -6.4, 5, 3.4, m, 0.6);
  p.curve(-20, 10, 0, 13, 20, 9, 1.4, 0xe8f6f6, false);
}

/** Units like this one, closest first, for when it has no picture or model of its own. */
export function standInFor(id: string): string[] {
  const def = UNITS[id as keyof typeof UNITS] as (Omit<UnitDef, 'domain'> & { domain: string }) | undefined;
  const era = def?.tech ? (TECHS[def.tech]?.era ?? 0) : 0;
  const from = (names: string[]) => {
    const best = Math.min(names.length - 1, Math.floor((era / 9) * names.length));
    return [...names].sort((a, b) => Math.abs(names.indexOf(a) - best) - Math.abs(names.indexOf(b) - best));
  };
  if (id === 'migrants') return ['settler', 'worker'];
  if (!def || def.kind === 'civilian') return ['worker', 'settler'];
  if (def.domain === 'air') return from(['fighter', 'jet-fighter']);
  if (def.domain === 'sea')
    return from(['galley', 'cog', 'galleon', 'ironclad', 'destroyer', 'missile-cruiser']);
  if (def.ranged)
    return from(['archer', 'crossbowman', 'cannon', 'artillery', 'rocket-artillery', 'railgun-battery']);
  return from([
    'warrior',
    'swordsman',
    'pikeman',
    'musketeer',
    'infantry',
    'mechanized-infantry',
    'exosuit-infantry',
  ]);
}
export const figure = (id: string): Draw =>
  FIGURES[id] ?? FIGURES[UNITS[id as keyof typeof UNITS]?.replaces ?? ''] ?? FIGURES[standInFor(id)[0]!]!;

export const isCivilian = (id: string): boolean => UNITS[id as keyof typeof UNITS]?.kind === 'civilian';
