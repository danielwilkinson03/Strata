/**
 * Plays the tune of a country in four ways, for four parts of history: one instrument, a small band, the orchestra of
 * the nineteenth century, and a full modern orchestra with a choir. The tunes are in countries.ts.
 */
import { TUNES, type Tune } from './countries.ts';
import { Piece } from './score.ts';

// Instruments, by General MIDI number.
const VIOLA = 41;
const CELLO = 42;
const LOW_STRINGS = 43;
const PLUCKED = 45;
const HARP = 46;
const TIMPANI = 47;
const STRINGS = 48;
const SOFT_STRINGS = 49;
const CHOIR = 52;
const TRUMPET = 56;
const TROMBONE = 57;
const HORN = 60;
const BASSOON = 70;
const FLUTE = 73;
const TUBULAR_BELLS = 14;
const GLOCKENSPIEL = 9;
const TAIKO = 116;

const HARD_CYMBAL = 49;

const count = (chords: string): number =>
  chords
    .trim()
    .split(/\s+/)
    .reduce((sum, c) => sum + Number(c.split(':')[1]), 0);

/** The parts of a tune, with where each begins. */
function plan(t: Tune, intro: number) {
  const last = t.last ?? t.a;
  const bars = (chords: string) => {
    const n = count(chords) / t.beats;
    if (!Number.isInteger(n)) throw new Error(`Chords that end inside a bar: ${chords}`);
    return n;
  };
  const b = intro + bars(t.a[1]);
  const z = b + bars(t.b[1]);
  return { a: intro, b, z, end: z + bars(last[1]), last };
}
const setup = ({ bpm, beats, home, scale }: Tune, pace = 1) => ({ bpm: bpm * pace, beats, home, scale });
/** The home chord, or an open fifth, for some bars. */
const home = (t: Tune, bars: number) => `${t.scale === 'phrygian' ? '1s' : '1'}:${t.beats * bars}`;
const drone = (t: Tune, bars: number) => `1,+5,:${t.beats} `.repeat(bars);
/** The highest note, by MIDI number, that still sounds good on each. */
const TOP = { violins: 91, flute: 93, bells: 96, middle: 79, trumpet: 80, horn: 75, bass: 64 };
/** The octave that brings a tune as high as an instrument plays well. */
function octaveFor(p: Piece, tune: string, player: keyof typeof TOP): number {
  const notes = tune.match(/[b#]?[1-7][',]*(?=[:+])/g)!;
  return Math.floor((TOP[player] - Math.max(...notes.map((n) => p.pitch(n)))) / 12);
}

/** One player, then a held fifth and a drum that come in quietly. */
function alone(t: Tune): Piece {
  const p = new Piece(setup(t, 0.92));
  const { b, z, end, last } = plan(t, 0);
  const solo = p.part({ sound: t.solo, volume: 100, pan: -0.1 });
  const low = p.part({ sound: CELLO, volume: 58, pan: 0.2 });
  const pluck = p.part({ sound: t.pluck, volume: 62, pan: 0.35 });
  const drum = p.part({ sound: 'drums', volume: 46 });
  solo.line(0, t.a[0], { loud: 74, swell: true });
  solo.line(b, t.b[0], { loud: 78, swell: true });
  low.line(b, drone(t, end - b), { octave: -1, loud: 48, swell: true });
  solo.line(z, last[0], { loud: 80, swell: true });
  pluck.bass(z, last[1], 'o', t.beats, { around: 52, loud: 58, hold: 1.6 });
  drum.beat(z, end - z - 1, 0.5, t.hand, 44);
  solo.line(end, `1:${t.beats * 1.5}`, { loud: 56, swell: true });
  low.line(end, `1,+5,:${t.beats * 1.5}`, { octave: -1, loud: 42, swell: true });
  return p.slow(end + 1, 2);
}

/** A few players with the instruments of the place. */
function band(t: Tune): Piece {
  const p = new Piece(setup(t));
  const { a, b, z, end, last } = plan(t, 2);
  const solo = p.part({ sound: t.solo, volume: 92, pan: -0.25 });
  const second = p.part({ sound: t.second, volume: 80, pan: 0.3 });
  const pluck = p.part({ sound: t.pluck, volume: 82, pan: 0.15 });
  const inner = p.part({ sound: VIOLA, volume: 58, pan: 0.4 });
  const low = p.part({ sound: CELLO, volume: 74, pan: -0.1 });
  const drum = p.part({ sound: 'drums', volume: 62 });
  const all = `${home(t, 2)} ${t.a[1]} ${t.b[1]} ${last[1]}`;
  pluck.arp(0, all, t.figure, 0.5, { around: 57, loud: 58 });
  drum.beat(1, end - 1, 0.5, t.hand, 54);
  solo.line(a, t.a[0], { loud: 74, swell: true });
  low.bass(a, `${t.a[1]} ${t.b[1]} ${last[1]}`, 'o', t.beats / (t.beats === 4 ? 2 : 1), {
    ...{ around: 43, loud: 56 },
  });
  second.line(b, t.b[0], { octave: octaveFor(p, t.b[0], 'middle'), loud: 74, swell: true });
  inner.guide(b, `${t.b[1]} ${last[1]}`, { around: 60, loud: 50 });
  solo.line(z, last[0], { loud: 82, swell: true });
  second.line(z, last[0], { octave: octaveFor(p, last[0], 'middle'), loud: 60, swell: true });
  solo.line(end, `1:${t.beats}`, { loud: 58, swell: true });
  second.line(end, `1:${t.beats}`, { octave: octaveFor(p, last[0], 'middle'), loud: 54, swell: true });
  pluck.arp(end, home(t, 1), '0 1 2 3 . . . .', 0.5, { around: 57, loud: 52, hold: 3 });
  low.line(end, `1,:${t.beats}`, { octave: -1, loud: 50 });
  return p.slow(end + 1, 2, 0.8);
}

/** Strings, winds, horns and kettledrums. The country's own instrument has the middle to itself. */
function orchestra(t: Tune): Piece {
  const p = new Piece(setup(t, 0.96));
  const { a, b, z, end, last } = plan(t, 2);
  const wind = p.part({ sound: t.wind, volume: 94, pan: -0.15 });
  const own = p.part({ sound: t.solo, volume: 92, pan: 0.15 });
  const flute = p.part({ sound: FLUTE, volume: 66, pan: 0.1 });
  const violins = p.part({ sound: STRINGS, volume: 94, pan: -0.4 });
  const strings = p.part({ sound: SOFT_STRINGS, volume: 68 });
  const plucked = p.part({ sound: PLUCKED, volume: 66, pan: 0.25 });
  const harp = p.part({ sound: HARP, volume: 72, pan: 0.5 });
  const low = p.part({ sound: LOW_STRINGS, volume: 78, pan: 0.35 });
  const horn = p.part({ sound: HORN, volume: 84, pan: -0.3 });
  const brass = p.part({ sound: TROMBONE, volume: 58, pan: 0.3 });
  const drum = p.part({ sound: TIMPANI, volume: 78 });
  const half = z - Math.floor((z - b) / 2);
  strings.pad(0, home(t, 2), { loud: 46 });
  horn.line(0, `r:${t.beats} 5,:${t.beats}`, { octave: t.home >= 67 ? -1 : 0, loud: 54, swell: true });
  wind.line(a, t.a[0], {
    octave: t.wind === BASSOON ? octaveFor(p, t.a[0], 'bass') : 0,
    loud: 76,
    swell: true,
  });
  strings.pad(a, `${t.a[1]} ${t.b[1]}`, { loud: 50, around: 58 });
  plucked.arp(a, t.a[1], t.strings, 0.5, { around: 55, loud: 56, hold: 0.8 });
  low.bass(a, t.a[1], t.bass, 1, { loud: 60 });
  own.line(b, t.b[0], { loud: 78, swell: true });
  harp.arp(b, t.b[1], t.strings, 0.5, { around: 57, loud: 54 });
  low.bass(b, t.b[1], 'o', t.beats, { loud: 54 });
  horn.guide(b, t.b[1], { around: 57, loud: 52 });
  drum.roll(half, (z - half) * t.beats, near(t.home + 7, 43), 14, 74);
  violins.line(z, last[0], { octave: octaveFor(p, last[0], 'violins'), loud: 88, swell: true });
  flute.line(z, last[0], { octave: octaveFor(p, last[0], 'flute'), loud: 64, swell: true });
  strings.arp(z, last[1], t.strings, 0.5, { around: 60, loud: 60, hold: 1 });
  horn.guide(z, last[1], { around: 58, loud: 74 });
  brass.pad(z, last[1], { around: 52, loud: 58 });
  low.bass(z, last[1], t.bass, 1, { loud: 78 });
  drum.bass(z, last[1], 'o', t.beats, { around: 45, loud: 70 });
  const close = home(t, 2);
  strings.pad(end, close, { loud: 56 });
  low.bass(end, close, 'o', t.beats * 2, { loud: 60 });
  horn.line(end, `5,:${t.beats} 1:${t.beats}`, { octave: t.home >= 67 ? -1 : 0, loud: 56, swell: true });
  harp.arp(end, home(t, 1), '0 1 2 3 4 5 6 7', 0.5, { around: 55, loud: 52, hold: 3 });
  return p.slow(end + 1, 2);
}

/** Everyone at once, with a choir, deep drums and the country's own instruments in the middle of it. */
function everyone(t: Tune): Piece {
  const p = new Piece(setup(t));
  const { a, b, z, end, last } = plan(t, 2);
  const own = p.part({ sound: t.solo, volume: 98, pan: -0.15 });
  const second = p.part({ sound: t.second, volume: 74, pan: 0.25 });
  const pluck = p.part({ sound: t.pluck, volume: 74, pan: 0.35 });
  const violins = p.part({ sound: STRINGS, volume: 96, pan: -0.4 });
  const strings = p.part({ sound: STRINGS, volume: 72, pan: 0.1 });
  const low = p.part({ sound: LOW_STRINGS, volume: 88, pan: 0.35 });
  const choir = p.part({ sound: CHOIR, volume: 88 });
  const horn = p.part({ sound: HORN, volume: 94, pan: -0.25 });
  const trumpet = p.part({ sound: TRUMPET, volume: 70, pan: 0.2 });
  const brass = p.part({ sound: TROMBONE, volume: 66, pan: 0.3 });
  const bells = p.part({ sound: TUBULAR_BELLS, volume: 54, pan: 0.4 });
  const shine = p.part({ sound: GLOCKENSPIEL, volume: 42, pan: 0.45 });
  const drum = p.part({ sound: TIMPANI, volume: 86 });
  const deep = p.part({ sound: TAIKO, volume: 80 });
  const kit = p.part({ sound: 'drums', volume: 60 });
  const start = `${home(t, 2)} ${t.a[1]}`;
  deep.beat(0, z, 0.5, { 38: t.deep }, 58);
  strings.arp(0, start, t.strings, 0.5, { around: 57, loud: 58, hold: 0.8 });
  low.bass(0, start, t.bass, 1, { loud: 68, hold: 0.8 });
  own.line(a, t.a[0], { loud: 84, swell: true });
  pluck.arp(a, t.a[1], t.figure, 0.5, { around: 60, loud: 56 });
  kit.beat(a, z - a, 0.5, t.hand, 48);
  horn.guide(a, t.a[1], { around: 58, loud: 62 });
  choir.line(b, t.b[0], { octave: octaveFor(p, t.b[0], 'middle'), loud: 84, swell: true });
  violins.line(b, t.b[0], { octave: octaveFor(p, t.b[0], 'violins'), loud: 64, swell: true });
  second.line(b, t.b[0], { octave: octaveFor(p, t.b[0], 'middle'), loud: 60, swell: true });
  strings.arp(b, t.b[1], t.strings, 0.5, { around: 57, loud: 60 });
  low.bass(b, t.b[1], t.bass, 1, { loud: 70 });
  horn.guide(b, t.b[1], { around: 58, loud: 68 });
  drum.roll(z - 1, t.beats, near(t.home + 7, 43), 24, 100);
  if (t.rises) p.shift(2);
  violins.line(z, last[0], { octave: octaveFor(p, last[0], 'violins'), loud: 94, swell: true });
  horn.line(z, last[0], { octave: octaveFor(p, last[0], 'horn'), loud: 88, swell: true });
  trumpet.line(z, last[0], { octave: octaveFor(p, last[0], 'trumpet'), loud: 76, swell: true });
  own.line(z, last[0], { octave: octaveFor(p, last[0], 'violins'), loud: 72, swell: true });
  shine.line(z, last[0], { octave: octaveFor(p, last[0], 'bells'), loud: 48 });
  choir.pad(z, last[1], { around: 64, loud: 78 });
  strings.arp(z, last[1], t.strings, 0.5, { around: 62, loud: 72, hold: 1 });
  pluck.arp(z, last[1], t.figure, 0.5, { around: 64, loud: 62 });
  brass.pad(z, last[1], { around: 52, loud: 74 });
  low.bass(z, last[1], t.bass, 1, { loud: 88 });
  drum.bass(z, last[1], 'o', t.beats, { around: 45, loud: 86 });
  deep.beat(z, end - z, 0.5, { 38: t.deep }, 74);
  kit.beat(z, end - z, 0.5, t.hand, 58);
  const close = home(t, 2);
  for (const part of [strings, choir]) part.pad(end, close, { around: 62, loud: 80 });
  brass.pad(end, close, { around: 52, loud: 72 });
  horn.line(end, `1:${t.beats * 2}`, { octave: t.home >= 67 ? -1 : 0, loud: 78, swell: true });
  low.bass(end, close, 'o', t.beats * 2, { loud: 84 });
  for (const bar of [z, end]) {
    bells.line(bar, `1:${t.beats}`, { octave: t.home >= 67 ? -1 : 0, loud: 74, hold: 2 });
    kit.beat(bar, 1, t.beats, { [HARD_CYMBAL]: 'x' }, 66);
  }
  drum.line(end, `1,:${t.beats}`, { octave: t.home >= 66 ? -1 : 0, loud: 94 });
  return p.slow(end + 1, 1.5, 0.76);
}

/** The octave of a note that lies closest to another. */
const near = (pitch: number, to: number): number => pitch - 12 * Math.round((pitch - to) / 12);

/** Every recording of a country's tune, by the name of its file: `egypt-1` to `egypt-4`, and so on. */
export const THEMES: Record<string, () => Piece> = Object.fromEntries(
  Object.entries(TUNES).flatMap(([civ, tune]) =>
    [alone, band, orchestra, everyone].map((way, i) => [`${civ}-${i + 1}`, () => way(tune)]),
  ),
);
