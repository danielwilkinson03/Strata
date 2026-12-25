/**
 * A small way to write music as text, and turn it into a MIDI file.
 * Notes are steps of the piece's scale: "5,:1 1:1 b3':0.5 r:2" is the fifth below for one beat, the home note
 * for one, a flattened third an octave up for half, then two beats of silence. "+" plays notes together.
 * Chords are named the same way: "1:4 57:2 6m/3:2" is a triad on 1, a seventh on 5, a minor chord on 6 over 3.
 */
import { seededRng } from '../../packages/engine/src/index.ts';

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  hijaz: [0, 1, 4, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};
export type Scale = keyof typeof SCALES;
const TICKS = 480;
const DRUMS = 9;

interface Setup {
  /** Beats a minute. */
  bpm: number;
  /** Beats in a bar. */
  beats: number;
  /** MIDI number of the home note. 60 is middle C. */
  home: number;
  scale: Scale;
}
interface Voice {
  /** General MIDI instrument number, from 0. */
  sound: number | 'drums';
  /** 0 to 127. */
  volume?: number;
  /** -1 is left, 1 is right. */
  pan?: number;
}
interface Chord {
  notes: number[];
  bass: number;
  beats: number;
}
type Message = { tick: number; order: number; bytes: number[] };
type Note = { channel: number; pitch: number; velocity: number; from: number; to: number };

const accidental = (sign: string | undefined): number => (sign === 'b' ? -1 : sign === '#' ? 1 : 0);

export class Piece {
  private readonly messages: Message[] = [];
  private readonly notes: Note[] = [];
  private channels = 0;
  private readonly rng = seededRng(7);
  readonly setup: Setup;
  constructor(setup: Setup) {
    this.setup = setup;
    this.tempo(0, setup.bpm);
  }

  /** Changes the speed from this bar on. */
  tempo(bar: number, bpm: number): this {
    const us = Math.round(60_000_000 / bpm);
    this.add(bar * this.setup.beats, 0, [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]);
    return this;
  }
  /** Slows down gently over the last bars before `end`. */
  slow(end: number, bars: number, to = 0.72): this {
    const steps = bars * 4;
    for (let i = 1; i <= steps; i++)
      this.tempo(end - bars + (i * bars) / steps, this.setup.bpm * (1 - (1 - to) * (i / steps)));
    return this;
  }

  part({ sound, volume = 90, pan = 0 }: Voice): Part {
    let channel = DRUMS;
    if (sound !== 'drums') {
      if (this.channels === 15) throw new Error('A piece can have 15 instruments');
      channel = this.channels++;
      if (channel >= DRUMS) channel++;
      this.add(0, 1, [0xc0 | channel, sound]);
    }
    this.add(0, 1, [0xb0 | channel, 7, volume]);
    this.add(0, 1, [0xb0 | channel, 10, Math.round(64 + pan * 60)]);
    return new Part(this, channel);
  }

  /** Moves everything written after this up or down by some semitones. */
  shift(semitones: number): this {
    this.setup.home += semitones;
    return this;
  }

  /** One note. Timing and loudness vary very slightly, as they would when played by a person. */
  note(channel: number, beat: number, beats: number, pitch: number, loud: number): void {
    const early = channel === DRUMS ? 0.004 : 0.012;
    const start = Math.max(0, beat + (this.rng() - 0.5) * early * 2);
    const velocity = Math.max(1, Math.min(127, Math.round(loud + (this.rng() - 0.5) * 10)));
    this.notes.push({ channel, pitch, velocity, from: start, to: Math.max(start + 0.03, beat + beats) });
  }
  /** Swells or fades a held note. 0 to 127. */
  swell(channel: number, beat: number, value: number): void {
    this.add(beat, 1, [0xb0 | channel, 11, Math.round(value)]);
  }
  private add(beat: number, order: number, bytes: number[]): void {
    this.messages.push({ tick: Math.round(beat * TICKS), order, bytes });
  }

  pitch(step: string): number {
    const m = /^([b#]?)([1-7])([',]*)$/.exec(step);
    if (!m) throw new Error(`Not a note: ${step}`);
    const octave = [...m[3]!].reduce((n, c) => n + (c === "'" ? 12 : -12), 0);
    return this.setup.home + SCALES[this.setup.scale][Number(m[2]) - 1]! + accidental(m[1]) + octave;
  }

  chords(text: string): Chord[] {
    return text
      .trim()
      .split(/\s+/)
      .map((token) => {
        const m = /^([b#]?)([1-7])([Mm]?)([79s]?)(?:\/([b#]?[1-7]))?:([\d.]+)$/.exec(token);
        if (!m) throw new Error(`Not a chord: ${token}`);
        const [, sign, step, kind, extra, over, beats] = m;
        const scale = SCALES[this.setup.scale];
        const at = Number(step) - 1;
        const root = scale[at]! + accidental(sign);
        const above = (n: number) => scale[(at + n) % 7]! + (at + n >= 7 ? 12 : 0);
        const third = kind === 'M' ? root + 4 : kind === 'm' ? root + 3 : above(2);
        const fifth = kind ? root + 7 : above(4);
        const notes = [root, extra === 's' ? above(3) : third, fifth];
        if (extra === '7' || extra === '9') notes.push(kind === 'M' ? root + 10 : above(6));
        if (extra === '9') notes.push(above(8 % 7) + 12);
        const home = this.setup.home % 12;
        return {
          notes: notes.map((n) => (n + home) % 12),
          bass: (over ? this.pitch(over) : root + home) % 12,
          beats: Number(beats),
        };
      });
  }

  bytes(): Uint8Array {
    // An instrument has one string for each pitch: striking it again ends the old note first, never the new one.
    const sounding = new Map<number, Note>();
    for (const note of this.notes.toSorted((a, b) => a.from - b.from)) {
      const key = note.channel * 128 + note.pitch;
      const old = sounding.get(key);
      if (old) old.to = Math.min(old.to, Math.max(old.from + 0.01, note.from - 0.01));
      sounding.set(key, note);
    }
    const struck = this.notes.flatMap(({ channel, pitch, velocity, from, to }): Message[] => [
      { tick: Math.round(from * TICKS), order: 3, bytes: [0x90 | channel, pitch, velocity] },
      { tick: Math.round(to * TICKS), order: 2, bytes: [0x80 | channel, pitch, 0] },
    ]);
    const sorted = [...this.messages, ...struck]
      .map((m, i) => ({ ...m, i }))
      .sort((a, b) => a.tick - b.tick || a.order - b.order || a.i - b.i);
    const track: number[] = [];
    let now = 0;
    for (const { tick, bytes } of sorted) {
      const wait = tick - now;
      now = tick;
      const parts = [wait & 127];
      for (let rest = wait >> 7; rest > 0; rest >>= 7) parts.unshift((rest & 127) | 128);
      track.push(...parts, ...bytes);
    }
    track.push(0, 0xff, 0x2f, 0);
    const size = [24, 16, 8, 0].map((s) => (track.length >> s) & 255);
    const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
    return Uint8Array.from([
      ...text('MThd'),
      ...[0, 0, 0, 6, 0, 0, 0, 1, TICKS >> 8, TICKS & 255],
      ...text('MTrk'),
      ...size,
      ...track,
    ]);
  }
}

interface Line {
  /** Octaves up or down. */
  octave?: number;
  /** How hard it is played, 1 to 127. */
  loud?: number;
  /** How much of each note's length is held. Above 1 the notes overlap. */
  hold?: number;
  /** Let long notes grow and fade, for bowed and blown instruments. */
  swell?: boolean;
}
interface Harmony extends Line {
  /** The pitch the chord sits around. */
  around?: number;
}

export class Part {
  private readonly piece: Piece;
  private readonly channel: number;
  constructor(piece: Piece, channel: number) {
    this.piece = piece;
    this.channel = channel;
  }
  private start(bar: number): number {
    return bar * this.piece.setup.beats;
  }
  private shape(beat: number, beats: number): void {
    const peak = beats >= 1.5 ? 122 : 108;
    for (let i = 0; i <= 8; i++)
      this.piece.swell(
        this.channel,
        beat + (beats * i) / 8.5,
        84 + (peak - 84) * Math.sin(Math.PI * (0.12 + 0.76 * (i / 8))),
      );
  }

  /** A melody, starting at a bar. A bar such as 3.75 starts partway through. */
  line(bar: number, text: string, { octave = 0, loud = 80, hold = 0.97, swell }: Line = {}): this {
    let beat = this.start(bar);
    for (const token of text.trim().split(/\s+/)) {
      if (token === '|') {
        const over = beat % this.piece.setup.beats;
        if (Math.min(over, this.piece.setup.beats - over) > 0.01)
          throw new Error(`A bar line falls ${over} beats into a bar: ${text.slice(0, 40)}`);
        continue;
      }
      const [steps, length] = token.split(':');
      const beats = Number(length);
      if (!(beats > 0)) throw new Error(`Not a note: ${token}`);
      if (steps !== 'r') {
        if (swell) this.shape(beat, beats);
        const strong = Math.abs(beat % this.piece.setup.beats) < 0.01 ? 6 : 0;
        for (const step of steps!.split('+'))
          this.piece.note(
            this.channel,
            beat,
            beats * hold,
            this.piece.pitch(step) + octave * 12,
            loud + strong,
          );
      }
      beat += beats;
    }
    return this;
  }

  /** Held chords. Each one moves as little as it can from the one before. */
  pad(bar: number, text: string, { around = 60, loud = 58, hold = 1, swell = true }: Harmony = {}): this {
    let beat = this.start(bar);
    let centre = around;
    for (const chord of this.piece.chords(text)) {
      // A note held a semitone above another sounds sour, so leave it to the bass.
      const notes = near(chord.notes, centre).filter((n, _, all) => !all.includes(n - 1));
      centre = around + (notes.reduce((a, b) => a + b, 0) / notes.length - around) * 0.5;
      if (swell) this.shape(beat, chord.beats);
      for (const n of notes) this.piece.note(this.channel, beat, chord.beats * hold, n, loud);
      beat += chord.beats;
    }
    return this;
  }

  /** One slow line through the chords, going to the nearest note each time, as the inner voices of a choir do. */
  guide(bar: number, text: string, { around = 57, loud = 58, hold = 0.98 }: Harmony = {}): this {
    let beat = this.start(bar);
    let last = around;
    for (const chord of this.piece.chords(text)) {
      const choices = near(chord.notes, last).filter((n) => Math.abs(n - around) <= 9);
      // Moving a step is more of a tune than staying, and the third says most about a chord.
      const effort = (n: number) =>
        (n === last ? 2.5 : Math.abs(n - last)) - ((n - chord.notes[1]!) % 12 === 0 ? 1.5 : 0);
      last = choices.sort((a, b) => effort(a) - effort(b))[0] ?? near(chord.notes, around)[0]!;
      this.shape(beat, chord.beats);
      this.piece.note(this.channel, beat, chord.beats * hold, last, loud);
      beat += chord.beats;
    }
    return this;
  }

  /**
   * Broken chords. `pattern` picks notes of the chord, counting up from 0 and carrying on into the next octave,
   * and "." is a silence. It starts again with each chord.
   */
  arp(
    bar: number,
    text: string,
    pattern: string,
    step: number,
    { around = 60, loud = 60, hold = 1.6 }: Harmony = {},
  ): this {
    const picks = pattern.trim().split(/\s+/);
    let beat = this.start(bar);
    for (const chord of this.piece.chords(text)) {
      const notes = near(chord.notes, around);
      for (let i = 0; i * step < chord.beats - 0.001; i++) {
        const pick = picks[i % picks.length]!;
        if (pick === '.') continue;
        for (const p of pick.split('+').map(Number)) {
          const pitch = notes[p % notes.length]! + 12 * Math.floor(p / notes.length);
          this.piece.note(
            this.channel,
            beat + i * step,
            step * hold,
            pitch,
            loud + (i % picks.length ? 0 : 8),
          );
        }
      }
      beat += chord.beats;
    }
    return this;
  }

  /**
   * The lowest line. `pattern` has one letter a step: "o" the bass note, "5" the fifth above, "8" the octave. It starts
   * again with each chord, and no note is held into the next one.
   */
  bass(
    bar: number,
    text: string,
    pattern: string,
    step: number,
    { around = 40, loud = 72, hold = 0.95 }: Harmony = {},
  ): this {
    let beat = this.start(bar);
    for (const chord of this.piece.chords(text)) {
      const low = near([chord.bass], around)[0]!;
      const fifth = chord.notes.find((n) => (n - chord.notes[0]! + 12) % 12 === 7) ?? chord.bass;
      const count = Math.ceil(chord.beats / step - 0.001);
      for (let i = 0; i < count; i++) {
        const letter = pattern[i % pattern.length]!;
        if (letter === '.') continue;
        let length = 1;
        while (i + length < count && pattern[(i + length) % pattern.length] === '.') length++;
        const pitch =
          letter === '8' ? low + 12 : letter === '5' ? low + ((((fifth - low) % 12) + 12) % 12) : low;
        const beats = Math.min(step * length, chord.beats - i * step);
        this.piece.note(this.channel, beat + i * step, beats * hold, pitch, loud);
      }
      beat += chord.beats;
    }
    return this;
  }

  /** Repeats a drum pattern for some bars. "x" is a hit, "X" a hard one, "o" a soft one. */
  beat(bar: number, bars: number, step: number, hits: Record<number, string>, loud = 76): this {
    const { beats } = this.piece.setup;
    const steps = Math.round((bars * beats) / step);
    for (const [drum, pattern] of Object.entries(hits)) {
      const marks = pattern.replaceAll(' ', '');
      for (let i = 0; i < steps; i++) {
        const mark = marks[i % marks.length];
        if (mark === '.') continue;
        const force = loud + (mark === 'X' ? 22 : mark === 'o' ? -28 : 0);
        this.piece.note(this.channel, this.start(bar) + i * step, step * 0.9, Number(drum), force);
      }
    }
    return this;
  }

  /** A roll that grows or fades, on one note. */
  roll(bar: number, beats: number, pitch: number, from: number, to: number): this {
    const count = Math.round(beats * 8);
    for (let i = 0; i < count; i++)
      this.piece.note(this.channel, this.start(bar) + i / 8, 0.12, pitch, from + ((to - from) * i) / count);
    return this;
  }
}

/** Places each note of a chord in the octave closest to `centre`, lowest first. */
function near(classes: number[], centre: number): number[] {
  return classes
    .map((c) => {
      const low = Math.floor(centre) - 6;
      return low + ((((c - low) % 12) + 12) % 12);
    })
    .sort((a, b) => a - b);
}
