/** The game's sound effects: short musical phrases, and noises such as steel and gunfire made from scratch. */
import { seededRng } from '../../packages/engine/src/index.ts';
import { Piece } from './score.ts';

export const RATE = 44_100;

export interface Effect {
  /** A phrase played by instruments. */
  phrase?: Piece;
  /** Sound added on top, as one channel of samples. */
  noise?: Float32Array;
  /** How much of a large room to add, 0 to 1. */
  room: number;
  /** Loudest point, in decibels below full. Quiet for things heard all the time. */
  peak: number;
}

const D = 62;
const piece = (bpm: number, scale: 'major' | 'minor' | 'dorian' = 'major') =>
  new Piece({ bpm, beats: 4, home: D, scale });

/** Layers sounds that start at different moments. */
function mix(seconds: number, ...parts: [at: number, volume: number, samples: Float32Array][]): Float32Array {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const [at, volume, samples] of parts) {
    const from = Math.round(at * RATE);
    for (let i = 0; i < samples.length && from + i < out.length; i++) out[from + i]! += samples[i]! * volume;
  }
  return out;
}
function make(seconds: number, wave: (t: number) => number): Float32Array {
  return Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => {
    const t = i / RATE;
    // The first and last moments are faded so no sound starts or stops with a click.
    return wave(t) * Math.min(1, t / 0.0015, (seconds - t) / 0.02);
  });
}
/** Noise with the highs rolled off above one pitch and the lows below another. Both may change over time. */
function hiss(
  seconds: number,
  seed: number,
  high: (t: number) => number,
  low: number,
  shape: (t: number) => number,
): Float32Array {
  const rng = seededRng(seed);
  let a = 0;
  let b = 0;
  let slow = 0;
  return make(seconds, (t) => {
    const k = 1 - Math.exp((-2 * Math.PI * high(t)) / RATE);
    a += k * (rng() * 2 - 1 - a);
    b += k * (a - b);
    slow += (1 - Math.exp((-2 * Math.PI * low) / RATE)) * (b - slow);
    return (b - slow) * shape(t);
  });
}
/** Struck metal: overtones that do not line up, the high ones dying first. */
function metal(seconds: number, pitch: number, seed: number, ring: number): Float32Array {
  const rng = seededRng(seed);
  const tones = [1, 1.51, 2.33, 2.76, 3.42, 4.17, 5.4, 6.79, 8.21].map((ratio, i) => ({
    f: pitch * ratio * (1 + (rng() - 0.5) * 0.03),
    level: 1 / (1 + i * 0.45),
    fade: ring / (1 + i * 0.35),
    phase: rng() * 6.28,
  }));
  const body = make(seconds, (t) =>
    tones.reduce((sum, o) => sum + Math.sin(6.2832 * o.f * t + o.phase) * o.level * Math.exp(-t / o.fade), 0),
  );
  const scrape = hiss(
    seconds,
    seed + 1,
    () => 9000,
    2500,
    (t) => Math.exp(-t / 0.03),
  );
  return mix(seconds, [0, 0.22, body], [0, 1.1, scrape]);
}
/** A blast: a crack, a low thump that drops in pitch, and a rumble. */
function blast(seconds: number, seed: number, size: number): Float32Array {
  let turn = 0;
  const thump = make(seconds, (t) => {
    turn += (2 * Math.PI * (38 + 90 * Math.exp(-t / 0.05))) / RATE;
    return Math.sin(turn) * Math.exp(-t / (0.16 * size));
  });
  const crack = hiss(
    seconds,
    seed,
    (t) => 700 + 7000 * Math.exp(-t / 0.04),
    60,
    (t) => Math.exp(-t / 0.07),
  );
  const rumble = hiss(
    seconds,
    seed + 1,
    (t) => 160 + 500 * Math.exp(-t / 0.3),
    25,
    (t) => Math.exp(-t / (0.35 * size)),
  );
  return mix(seconds, [0, 0.8, thump], [0, 1.6, crack], [0, 2.6, rumble]);
}

export const EFFECTS: Record<string, () => Effect> = {
  tap: () => ({
    noise: make(0.07, (t) => Math.sin(6.2832 * (900 - 2500 * t) * t) * Math.exp(-t / 0.012)),
    room: 0,
    peak: -20,
  }),
  order: () => {
    const p = piece(120);
    p.part({ sound: 12 }).line(0, '1:0.25 5:0.5', { loud: 84 });
    return { phrase: p, room: 0.08, peak: -14 };
  },
  'end-turn': () => {
    const p = piece(120);
    p.part({ sound: 46 }).line(0, '5,:0.25 1:0.25 3:0.25 5:1.5', { loud: 84, hold: 2 });
    p.part({ sound: 116, volume: 70 }).line(0, 'r:0.75 1,:1', { loud: 70 });
    return { phrase: p, room: 0.2, peak: -11 };
  },
  'new-turn': () => {
    const p = piece(100);
    p.part({ sound: 14, volume: 90 }).line(0, '5:1 1:2', { loud: 78, hold: 1.8 });
    p.part({ sound: 49, volume: 70 }).pad(0, '1:3', { loud: 56 });
    return { phrase: p, room: 0.25, peak: -11 };
  },
  founded: () => {
    const p = piece(112);
    p.part({ sound: 60 }).line(0, '5,:0.5 1:0.5 3:0.5 5:2.5', { loud: 92 });
    p.part({ sound: 48, volume: 80 }).pad(0, '4:1.5 1:2.5', { loud: 72 });
    p.part({ sound: 47 }).line(0, 'r:1.5 1,:1', { loud: 84 });
    p.part({ sound: 9, volume: 60 }).line(0, "r:1.5 1':0.25 3':0.25 5':1", { octave: 1, loud: 66 });
    return { phrase: p, room: 0.3, peak: -7 };
  },
  built: () => ({
    noise: mix(
      1.6,
      [0, 0.75, metal(0.9, 690, 3, 0.16)],
      [0.24, 0.6, metal(0.9, 705, 9, 0.16)],
      [0.48, 1, metal(1, 680, 21, 0.28)],
    ),
    room: 0.16,
    peak: -13,
  }),
  learned: () => {
    const p = piece(120);
    p.part({ sound: 46 }).line(0, "1:0.125 2:0.125 3:0.125 5:0.125 6:0.125 1':0.125 2':0.125 3':0.125 5':2", {
      loud: 80,
      hold: 4,
    });
    p.part({ sound: 8, volume: 84 }).line(0, "r:1 5':0.25 1'':1.75", { loud: 78, hold: 1.5 });
    p.part({ sound: 49, volume: 80 }).pad(0, '4:1 1:2', { loud: 58 });
    return { phrase: p, room: 0.3, peak: -9 };
  },
  era: () => {
    const p = piece(92);
    p.part({ sound: 56, volume: 84, pan: 0.2 }).line(0, '5,:0.5 1:0.5 2:0.5 3:0.5 5:1.5 3:0.5 5:4', {
      loud: 92,
    });
    p.part({ sound: 60, pan: -0.3 }).line(0, '5,:0.5 1:0.5 2:0.5 3:0.5 5:1.5 3:0.5 5:4', {
      octave: -1,
      loud: 90,
    });
    p.part({ sound: 57, volume: 80, pan: 0.3 }).pad(0, '1:2 4:2 1:4', { around: 53, loud: 78 });
    p.part({ sound: 48 }).pad(0, '1:2 4:2 1:4', { around: 65, loud: 82 });
    p.part({ sound: 52, volume: 80 }).pad(1, '1:4', { around: 65, loud: 80 });
    p.part({ sound: 47 }).roll(0.5, 2, 45, 30, 96).line(1, '1,:2', { loud: 104 });
    p.part({ sound: 'drums', volume: 66 }).beat(1, 1, 4, { 49: 'x' }, 84);
    return { phrase: p, room: 0.4, peak: -5 };
  },
  met: () => {
    const p = piece(96);
    p.part({ sound: 73, pan: -0.3 }).line(0, '5:0.5 6:0.25 5:0.75', { loud: 80 });
    p.part({ sound: 68, volume: 84, pan: 0.3 }).line(0, 'r:1.5 3:0.5 2:0.25 1:1.25', { loud: 74 });
    p.part({ sound: 46, volume: 70 }).arp(0, '1:4', '0 1 2 3', 0.5, { loud: 56 });
    return { phrase: p, room: 0.25, peak: -9 };
  },
  'battle-steel': () => ({
    noise: mix(
      2.2,
      [0, 1, metal(1.2, 1480, 4, 0.22)],
      [0.27, 0.8, metal(1.2, 1130, 14, 0.18)],
      [0.42, 0.6, metal(1.2, 1760, 24, 0.14)],
      [0.78, 1.1, metal(1.4, 1290, 34, 0.32)],
      [0.02, 0.5, blast(0.5, 5, 0.4)],
      [0.8, 0.6, blast(0.6, 15, 0.5)],
    ),
    room: 0.2,
    peak: -8,
  }),
  'battle-guns': () => ({
    noise: mix(
      2.8,
      [0, 0.55, blast(0.7, 31, 0.3)],
      [0.13, 0.45, blast(0.7, 41, 0.3)],
      [0.31, 0.6, blast(0.7, 51, 0.3)],
      [0.44, 0.4, blast(0.7, 61, 0.3)],
      [0.8, 1.2, blast(2, 71, 1.3)],
    ),
    room: 0.25,
    peak: -7,
  }),
  triumph: () => {
    const p = piece(120);
    p.part({ sound: 56, volume: 88, pan: 0.2 }).line(0, '5,:0.33 5,:0.33 5,:0.34 1:1 5,:0.5 1:0.5 3:2', {
      loud: 98,
    });
    p.part({ sound: 57, volume: 86, pan: -0.2 }).pad(0, '1:1 1:1 4:1 1:2', { around: 53, loud: 84 });
    p.part({ sound: 48 }).pad(0, '1:1 1:1 4:1 1:2', { loud: 80 });
    p.part({ sound: 47 }).line(0, '5,,:1 1,:1 5,,:1 1,:1', { loud: 96 });
    return { phrase: p, room: 0.35, peak: -6 };
  },
  loss: () => {
    const p = piece(72, 'minor');
    p.part({ sound: 60, pan: -0.2 }).line(0, '5:0.75 4:0.25 3:1 2:1', { octave: -1, loud: 82 });
    p.part({ sound: 43 }).line(0, '1,:2 5,,:1.5', { loud: 88 });
    p.part({ sound: 49, volume: 86 }).pad(0, '1:2 5M:1.5', { around: 56, loud: 68 });
    p.part({ sound: 47 }).line(0, '1,:1 r:1 5,,:1', { loud: 80 });
    return { phrase: p, room: 0.35, peak: -8 };
  },
  war: () => {
    const p = piece(104, 'minor');
    p.part({ sound: 116 }).beat(0, 1, 0.5, { 36: 'X..xX.X.', 43: '..x..x..' }, 92);
    p.part({ sound: 60, volume: 104 }).line(0, 'r:2 1,+5,:0.5 1,+5,:0.5 b2+5:3', { octave: -1, loud: 100 });
    p.part({ sound: 57, volume: 84 }).line(0, 'r:2 1,:0.5 1,:0.5 b2,:3', { loud: 92 });
    p.part({ sound: 44, volume: 80 }).line(0, '1,+5,:3 b2,+5,:3', { loud: 70 });
    return { phrase: p, room: 0.35, peak: -6 };
  },
  peace: () => {
    const p = piece(84);
    p.part({ sound: 46 }).arp(0, '4:2 1:3', '0 1 2 3 4 5', 0.25, { around: 60, loud: 64, hold: 3 });
    p.part({ sound: 49 }).pad(0, '4:2 1:3', { loud: 66 });
    p.part({ sound: 73, volume: 84 }).line(0, "6:1 1':1 5:3", { loud: 70 });
    return { phrase: p, room: 0.35, peak: -9 };
  },
  warning: () => {
    const p = piece(108, 'minor');
    p.part({ sound: 45 }).line(0, '5+1:0.5 4:0.5 b2:1.5', { loud: 90 });
    p.part({ sound: 11, volume: 70 }).line(0, '5:0.5 4:0.5 b2:1.5', { loud: 76 });
    return { phrase: p, room: 0.2, peak: -11 };
  },
  victory: () => {
    const p = piece(96);
    const tune = "5,:0.5 1:0.5 2:0.5 3:0.5 | 5:1.5 5:0.5 6:1 7:1 | 1':6";
    const at = 0.5;
    p.part({ sound: 56, volume: 92, pan: 0.2 }).line(at, tune, { loud: 100 });
    p.part({ sound: 60, volume: 96, pan: -0.3 }).line(at, tune, { octave: -1, loud: 96 });
    p.part({ sound: 48 }).line(at, tune, { octave: 1, loud: 84 });
    p.part({ sound: 57, volume: 84, pan: 0.3 }).pad(at, '1:2 1/3:2 4:1 5:1 1:6', { around: 53, loud: 88 });
    p.part({ sound: 52, volume: 92 }).pad(1, '1/3:2 4:1 5:1 1:6', { around: 65, loud: 90 });
    p.part({ sound: 43 }).bass(at, '1:2 1/3:2 4:1 5:1 1:6', 'o', 1, { loud: 90 });
    p.part({ sound: 47 }).line(at, '1,:2 1,:2 4,,:1 5,,:1 1,:2', { loud: 100 }).roll(2, 3, 45, 60, 104);
    p.part({ sound: 14, volume: 70 }).line(2, '1:1 5:1 3:1 1:3', { loud: 84, hold: 2 });
    p.part({ sound: 'drums', volume: 72 }).beat(2, 1, 4, { 49: 'x' }, 88);
    return { phrase: p, room: 0.45, peak: -4 };
  },
  defeat: () => {
    const p = piece(60, 'minor');
    const tune = '5:1.5 4:0.5 3:1 2:1 | 1:1 7,:1 1:3';
    p.part({ sound: 69, pan: -0.1 }).line(0, tune, { octave: 0, loud: 82 });
    p.part({ sound: 49, volume: 92 }).pad(0, '1:2 6:1 4:1 1/5:1 5:1 1:3', { around: 57, loud: 66 });
    p.part({ sound: 43 }).bass(0, '1:2 6:1 4:1 1/5:1 5:1 1:3', 'o', 1, { loud: 70 });
    p.part({ sound: 14, volume: 60 }).line(0, '1,:4 1,:4', { loud: 66, hold: 1 });
    return { phrase: p, room: 0.45, peak: -6 };
  },
};
