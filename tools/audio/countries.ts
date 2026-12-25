/**
 * A tune for each country, and what makes it sound like that country. themes.ts plays every tune in four ways, from
 * one instrument to a full orchestra. Eight tunes are old enough to be free for anyone to use; their sources are in
 * docs/CREDITS.md. The others were written for Strata with scales and instruments that suggest the place, and are
 * not real old music.
 */
import type { CivId } from '../../packages/engine/src/index.ts';
import type { Scale } from './score.ts';

export interface Tune {
  bpm: number;
  beats: number;
  /** MIDI number of the home note. The tune is written around it. */
  home: number;
  scale: Scale;
  /** The tune and its chords. */
  a: readonly [string, string];
  /** The part that answers it. */
  b: readonly [string, string];
  /** How the tune ends the last time, if not as `a`. */
  last?: readonly [string, string];
  /** Instruments, by General MIDI number: the first voice, the one that answers, and the plucked or struck one. */
  solo: number;
  second: number;
  pluck: number;
  /** The orchestra's own wind instrument for this tune. */
  wind: number;
  /** Which notes of a chord the plucked instrument picks, half a beat each. */
  figure: string;
  /** The same for the strings in the age of orchestras. */
  strings: string;
  /** The bass, one letter for each beat. */
  bass: string;
  /** Hand drums by drum number, half a beat for each mark. */
  hand: Record<number, string>;
  /** The deep drums of the full orchestra, half a beat for each mark. */
  deep: string;
  /** Rises a tone for its last time through. */
  rises: boolean;
}

// Instruments, by General MIDI number.
const DULCIMER = 15;
const MARIMBA = 12;
const ACCORDION = 21;
const NYLON_GUITAR = 24;
const STEEL_GUITAR = 25;
const FIDDLE = 40;
const HARP = 46;
const TRUMPET = 56;
const OBOE = 68;
const ENGLISH_HORN = 69;
const BASSOON = 70;
const CLARINET = 71;
const FLUTE = 73;
const RECORDER = 74;
const PAN_FLUTE = 75;
const SHAKUHACHI = 77;
const OCARINA = 79;
const SITAR = 104;
const BANJO = 105;
const KOTO = 107;
const SHAWM = 111;

// Drums, by number.
const SIDE_STICK = 37;
const CLAP = 39;
const LOW_TOM = 41;
const HIGH_TOM = 45;
const CYMBAL = 51;
const TAMBOURINE = 54;
const HIGH_BONGO = 60;
const LOW_BONGO = 61;
const MUTED_CONGA = 62;
const CONGA = 63;
const LOW_CONGA = 64;
const CABASA = 69;
const MARACAS = 70;
const CLAVES = 75;
const WOODBLOCK = 76;
const LOW_WOODBLOCK = 77;
const TRIANGLE = 81;
const SHAKER = 82;

export const TUNES: Record<CivId, Tune> = {
  egypt: {
    ...{ bpm: 80, beats: 4, home: 62, scale: 'hijaz', rises: false },
    a: [
      `1:1 5:1.5 4:0.5 3:1 | 4:0.5 3:0.5 2:1 1:2 | 3:1 4:0.5 5:0.5 6:1 5:1 | 4:1 3:0.5 2:0.5 3:2 |
       1:1 5:1.5 6:0.5 5:1 | 7:1 6:0.5 5:0.5 4:2 | 3:0.5 4:0.5 3:0.5 2:0.5 3:1 2:1 | 1:4 |`,
      '1:4 2:2 1:2 1:2 4:2 7:2 1:2 1:4 7:2 4:2 1:3 2:1 1:4',
    ],
    b: [
      `1':1.5 7:0.5 6:1 5:1 | 6:0.5 5:0.5 4:0.5 5:0.5 6:2 | 7:1 1':0.5 2':0.5 1':1 7:1 | 6:1 5:3 |
       5:1 6:0.5 5:0.5 4:1 3:1 | 4:0.5 5:0.5 4:0.5 3:0.5 2:2 | 3:1 2:0.5 3:0.5 4:1 2:1 | 1:4 |`,
      '1:2 4:2 4:4 7:2 4:1 7:1 4:1 1:3 1:2 4:1 1:1 2:4 1:2 7:2 1:4',
    ],
    ...{ solo: FLUTE, second: OBOE, pluck: HARP, wind: OBOE },
    ...{ figure: '0 2 3 2 1 2 3 2', strings: '0 1 2 1 0 1 2 3', bass: 'o..5' },
    hand: { [LOW_CONGA]: 'X..x..x.', [CONGA]: '..o..o.o', [TAMBOURINE]: '....o...' },
    deep: 'X..x..x.',
  },
  rome: {
    ...{ bpm: 88, beats: 4, home: 62, scale: 'mixolydian', rises: true },
    a: [
      `1:1.5 1:0.5 5:2 | 4:0.75 5:0.25 6:1 5:2 | 1':1.5 7:0.5 6:1 5:1 | 4:1 3:1 2:2 |
       1:1.5 1:0.5 5:2 | 6:0.75 7:0.25 1':1 6:2 | 5:1 4:0.5 3:0.5 4:1 2:1 | 1:4 |`,
      '1:4 4:2 1:2 4:3 1:1 7:4 1:4 4:4 1:2 7:2 1:4',
    ],
    b: [
      `3:2 5:1 3:1 | 4:1.5 3:0.5 2:2 | 4:2 6:1 4:1 | 5:4 |
       6:1.5 5:0.5 4:1 6:1 | 1':2 7:1 6:1 | 5:1.5 4:0.5 2:1 7,:1 | 1:4 |`,
      '1:4 7:4 4:4 1:4 4:4 4:2 7:1 4:1 5:4 1:4',
    ],
    ...{ solo: OBOE, second: TRUMPET, pluck: HARP, wind: BASSOON },
    ...{ figure: '0 2 1 2 3 2 1 2', strings: '0 0 1 0 2 0 1 0', bass: 'o.o5' },
    hand: { [LOW_TOM]: 'X..xx...', [TAMBOURINE]: '..o...o.' },
    deep: 'X..xx.x.',
  },
  mali: {
    ...{ bpm: 104, beats: 4, home: 65, scale: 'major', rises: false },
    a: [
      `5:1 3:0.5 5:1 6:0.5 5:1 | 3:0.5 2:0.5 1:1 2:2 | 5:1 3:0.5 5:1 6:0.5 1':1 | 6:0.5 5:0.5 3:1 5:2 |
       6:1 5:0.5 6:1 5:0.5 3:1 | 4:0.5 3:0.5 2:1 4:2 | 3:0.5 5:0.5 3:0.5 2:1 1:0.5 2:1 | 1:4 |`,
      '1:4 1:2 5:2 1:4 1:4 6:4 2:4 1:2 5:2 1:4',
    ],
    b: [
      `1':1.5 6:0.5 5:1 6:1 | 1':0.5 6:0.5 5:1 3:2 | 4:1 6:0.5 4:1 3:0.5 2:1 | 3:0.5 4:0.5 3:0.5 2:0.5 1:2 |
       1':1.5 6:0.5 5:1 6:1 | 5:0.5 6:0.5 1':1 2':2 | 1':0.5 6:0.5 5:0.5 3:1 2:0.5 5,:1 | 1:4 |`,
      '4:2 1:1 4:1 1:4 2:4 1:4 4:2 1:1 4:1 1:2 5:2 1:2 5:2 1:4',
    ],
    ...{ solo: FLUTE, second: MARIMBA, pluck: NYLON_GUITAR, wind: CLARINET },
    ...{ figure: '0 3 1 4 2 3 1 2', strings: '0 2 . 1 3 . 2 1', bass: 'o.5o' },
    hand: { [LOW_CONGA]: 'X..x..xx', [HIGH_BONGO]: '.xo.xo..', [SHAKER]: 'o.xoo.xo' },
    deep: 'X..x..xo',
  },
  // Sakura Sakura
  japan: {
    ...{ bpm: 69, beats: 4, home: 64, scale: 'phrygian', rises: false },
    a: [
      `4:1 4:1 5:2 | 4:1 4:1 5:2 | 4:1 5:1 6:1 5:1 | 4:1 5:0.5 4:0.5 2:2 |
       1:1 6,:1 1:1 2:1 | 1:1 1:0.5 6,:0.5 5,:2 |`,
      '4:2 1s:2 4:2 1s:2 4:4 2:4 4:3 2:1 1s:4',
    ],
    b: [
      '4:1 5:1 6:1 5:1 | 4:1 5:0.5 4:0.5 2:2 | 1:1 6,:1 1:1 2:1 | 1:1 1:0.5 6,:0.5 5,:2 |',
      '4:4 2:4 4:3 2:1 1s:4',
    ],
    last: ['4:1 4:1 5:2 | 4:1 4:1 5:2 | 1:1 2:1 5:0.5 4:0.5 2:1 | 1:4 |', '4:2 1s:2 4:2 1s:2 1s:1 2:3 1s:4'],
    ...{ solo: SHAKUHACHI, second: FIDDLE, pluck: KOTO, wind: FLUTE },
    ...{ figure: '0 . 1 2 3 . 2 .', strings: '0 1 2 3 4 3 2 1', bass: 'o...' },
    hand: { [WOODBLOCK]: 'x.......', [LOW_TOM]: 'X.....o.' },
    deep: 'X.....xo',
  },
  inca: {
    ...{ bpm: 92, beats: 4, home: 69, scale: 'minor', rises: false },
    a: [
      `5:1 7:0.5 5:0.5 4:1 3:0.5 4:0.5 | 5:1 3:0.5 1:0.5 1:2 | 3:1 4:0.5 5:0.5 7:1 5:0.5 7:0.5 |
       1':1 7:0.5 5:0.5 5:2 | 1':1 3':0.5 1':0.5 7:1 5:0.5 7:0.5 | 1':0.5 7:0.5 5:0.5 4:0.5 3:2 |
       4:1 5:0.5 4:0.5 3:1 1:0.5 7,:0.5 | 1:2 1:2 |`,
      '3:2 7:2 1:4 3:4 1:4 1:2 3:2 3:4 7:2 1:2 1:4',
    ],
    b: [
      `1':1.5 7:0.5 1':1 3':1 | 1':0.5 7:0.5 5:1 7:2 | 5:1 7:0.5 5:0.5 4:1 5:1 | 4:0.5 3:0.5 1:1 3:2 |
       1':1.5 7:0.5 1':1 3':1 | 4':1 3':0.5 1':0.5 7:2 | 5:1 4:0.5 3:0.5 4:0.5 3:0.5 7,:1 | 1:4 |`,
      '6:4 3:4 3:2 7:1 3:1 1:4 6:4 7:4 3:2 7:2 1:4',
    ],
    ...{ solo: PAN_FLUTE, second: OCARINA, pluck: NYLON_GUITAR, wind: FLUTE },
    ...{ figure: '0 . 2 3 0 . 2 3', strings: '0 . 1 2 0 . 1 2', bass: 'o.o.' },
    hand: { [LOW_TOM]: 'X.xxX.xx', [SHAKER]: 'o.o.o.oo' },
    deep: 'X.xxX.x.',
  },
  // Bonny at Morn
  england: {
    ...{ bpm: 100, beats: 6, home: 67, scale: 'minor', rises: false },
    a: [
      `5:1.5 6:0.5 5:0.5 4:0.5 5:1 1:1 2:0.5 3:0.5 | 4:1.5 3:0.5 2:0.5 1:0.5 7,:1 1:1 2:1 |
       5:1.5 6:0.5 5:0.5 4:0.5 5:1 1:1 2:1 | 4:1 2:1 7,:1 1:2 2:1 |
       5:1.5 6:0.5 5:0.5 4:0.5 5:1 1:1 2:0.5 3:0.5 | 4:1.5 3:0.5 2:0.5 1:0.5 7,:1 1:1 2:1 |
       1:0.5 7,:0.5 1:0.5 2:0.5 3:0.5 4:0.5 5:1 1':1 7:1 | 5:1 7:1 2:1 1:3 |`,
      '1:6 4:3 7:3 1:6 7:3 1:3 1:6 4:3 7:3 3:3 1:3 5:3 1:3',
    ],
    b: [
      `1:1 1':1 1':1 1:2 3:1 | 2:1 7:1 7:1 7,:2 2:1 | 1:1.5 2:0.5 3:0.5 4:0.5 5:1 1':1 7:1 |
       5:1 7:1 2:1 1:2 2:1 |`,
      '1:6 7:6 3:3 1:3 5:3 1:3',
    ],
    last: [
      `5:1.5 6:0.5 5:0.5 4:0.5 5:1 1:1 2:0.5 3:0.5 | 4:1.5 3:0.5 2:0.5 1:0.5 7,:1 1:1 2:1 |
       1:0.5 7,:0.5 1:0.5 2:0.5 3:0.5 4:0.5 5:1 1':1 7:1 | 5:1 7:1 2:1 1:3 |`,
      '1:6 4:3 7:3 3:3 1:3 5:3 1:3',
    ],
    ...{ solo: RECORDER, second: FIDDLE, pluck: HARP, wind: ENGLISH_HORN },
    ...{ figure: '0 1 2 3 2 1', strings: '0 2 3 2 1 2', bass: 'o..o..' },
    hand: { [LOW_TOM]: 'x.....o.....', [TAMBOURINE]: '....o.....o.' },
    deep: 'X.....x...o.',
  },
  persia: {
    ...{ bpm: 72, beats: 3, home: 64, scale: 'dorian', rises: false },
    a: [
      `5:0.5 1':1 7:0.5 6:0.5 7:0.5 | 5:1.5 4:0.5 5:1 | 6:0.5 5:0.5 4:0.5 3:0.5 4:0.5 5:0.5 | 4:1 2:2 |
       3:0.5 4:0.5 5:1 4:0.5 3:0.5 | 2:0.5 3:0.5 4:1 3:0.5 2:0.5 | 1:0.5 2:0.5 3:0.5 2:0.5 1:0.5 7,:0.5 | 1:3 |`,
      '1:3 1:3 4:3 7:3 3:3 7:3 1:1.5 5:1.5 1:3',
    ],
    b: [
      `1':1.5 2':0.5 3':1 | 2':0.5 1':0.5 7:0.5 1':0.5 5:1 | 6:1.5 7:0.5 1':1 | 7:0.5 6:0.5 5:2 |
       5:0.5 6:0.5 5:0.5 4:0.5 3:1 | 4:0.5 5:0.5 4:0.5 3:0.5 2:1 | 1:0.5 3:0.5 2:0.5 1:0.5 7,:1 | 1:3 |`,
      '1:3 1:3 4:3 1:3 3:3 7:3 1:1.5 7:1.5 1:3',
    ],
    ...{ solo: FLUTE, second: FIDDLE, pluck: DULCIMER, wind: CLARINET },
    ...{ figure: '0 2 3 1 2 3', strings: '0 1 2 3 2 1', bass: 'o.5' },
    hand: { [LOW_CONGA]: 'X..xo.', [HIGH_BONGO]: '.oo..o' },
    deep: 'X..xo.',
  },
  maurya: {
    ...{ bpm: 76, beats: 4, home: 62, scale: 'lydian', rises: false },
    a: [
      `3:1 5:0.5 6:0.5 1':2 | 7:0.5 6:0.5 5:1 4:0.5 5:0.5 3:1 | 2:1 3:0.5 5:0.5 4:0.5 3:0.5 2:1 | 7,:0.5 2:0.5 1:3 |
       3:1 5:0.5 6:0.5 1':1 2':1 | 1':0.5 7:0.5 6:1 5:2 | 6:0.5 5:0.5 4:0.5 3:0.5 2:1 3:0.5 2:0.5 | 1:4 |`,
      '1:4 1:4 5:4 1:4 1:4 6:2 1:2 2:2 5:2 1:4',
    ],
    b: [
      `5:1 1':1.5 7:0.5 1':1 | 2':1 1':0.5 7:0.5 6:1 5:1 | 6:0.5 7:0.5 1':1 7:0.5 6:0.5 5:1 | 4:0.5 5:0.5 3:3 |
       3:0.5 4:0.5 5:1 6:0.5 5:0.5 4:1 | 3:0.5 4:0.5 3:0.5 2:0.5 1:2 | 2:0.5 3:0.5 5:1 4:0.5 3:0.5 2:1 | 1:4 |`,
      '1:4 5:4 6:2 5:2 1:4 1:2 2:2 1:4 5:4 1:4',
    ],
    ...{ solo: FLUTE, second: SHAWM, pluck: SITAR, wind: OBOE },
    ...{ figure: '2 . 3 3 0 . . .', strings: '0 2 1 2 3 2 1 2', bass: 'o...' },
    hand: { [LOW_CONGA]: 'X...x.o.', [HIGH_BONGO]: '.xoo.xox', [LOW_BONGO]: '..x...x.' },
    deep: 'X..x..xo',
  },
  // The Seikilos epitaph, then an answer written for Strata
  greece: {
    ...{ bpm: 72, beats: 3, home: 69, scale: 'mixolydian', rises: false },
    a: [
      `1:0.5 5:1 5:1.5 | 3:0.5 4:0.5 5:0.5 4:1.5 | 3:1 4:0.5 5:0.5 4:0.5 3:0.5 | 2:0.5 1:1 2:0.5 7,:1 |
       1:0.5 3:0.5 5:0.5 4:0.5 3:0.5 4:0.5 | 3:0.5 1:1 2:0.5 7,:1 | 1:0.5 3:0.5 2:0.5 4:0.5 5:0.5 3:0.5 |
       1:0.5 1:1 1:0.5 6,:0.5 5,:0.5 |`,
      '1:3 1:1.5 4:1.5 1:3 5:1.5 7:1.5 1:3 1:1.5 7:1.5 1:3 1:3',
    ],
    b: [
      `5:1.5 6:1 5:0.5 | 4:1 5:0.5 3:1.5 | 4:1 3:0.5 2:1 4:0.5 | 3:3 |
       5:1.5 7:1 6:0.5 | 5:1 4:0.5 3:1.5 | 2:1 3:0.5 4:1 2:0.5 | 1:3 |`,
      '1:3 4:1.5 1:1.5 7:3 1:3 5:3 1:3 7:3 1:3',
    ],
    ...{ solo: OBOE, second: FLUTE, pluck: HARP, wind: CLARINET },
    ...{ figure: '0 2 1 3 2 1', strings: '0 1 2 3 2 1', bass: 'o..' },
    hand: { [TAMBOURINE]: 'o..o.o', [LOW_TOM]: 'x..o..' },
    deep: 'X..x..',
  },
  // Mo Li Hua, "Jasmine Flower"
  china: {
    ...{ bpm: 80, beats: 4, home: 65, scale: 'major', rises: true },
    a: [
      `3:1 3:0.5 5:0.5 6:0.5 1':0.5 1':0.5 6:0.5 | 5:1 5:0.5 6:0.5 5:2 |
       3:1 3:0.5 5:0.5 6:0.5 1':0.5 1':0.5 6:0.5 | 5:1 5:0.5 6:0.5 5:2 |
       5:1 5:1 5:1 3:0.5 5:0.5 | 6:1 6:1 5:2 | 3:1 2:0.5 3:0.5 5:1 3:0.5 2:0.5 | 1:1 1:0.5 2:0.5 1:2 |`,
      '1:2 6:2 1:4 6:4 1:4 1:4 4:2 1:2 1:2 5:2 1:4',
    ],
    b: [
      `3:0.5 2:0.5 1:0.5 3:0.5 2:1.5 3:0.5 | 5:1 6:0.5 1':0.5 5:2 | 2:1 3:0.5 5:0.5 2:0.5 3:0.5 1:0.5 6,:0.5 |
       5,:2 6,:1 1:1 | 2:1.5 3:0.5 1:0.5 2:0.5 1:0.5 6,:0.5 | 5,:4 |`,
      '1:2 5:2 1:4 5:2 6:2 1:2 6:2 5:2 6:2 1:4',
    ],
    ...{ solo: FLUTE, second: FIDDLE, pluck: KOTO, wind: CLARINET },
    ...{ figure: '0 1 2 3 4 3 2 1', strings: '0 1 2 3 2 1 2 1', bass: 'o.5.' },
    hand: { [WOODBLOCK]: 'x...o...', [TRIANGLE]: '....o...' },
    deep: 'X...x.o.',
  },
  ethiopia: {
    ...{ bpm: 100, beats: 3, home: 67, scale: 'minor', rises: false },
    a: [
      `5:1 6:0.5 5:1 3:0.5 | 2:1 3:0.5 2:1 1:0.5 | 2:1 3:0.5 5:1 6:0.5 | 5:3 |
       1':1 6:0.5 5:1 6:0.5 | 5:1 3:0.5 2:1 3:0.5 | 5:0.5 3:0.5 2:0.5 3:1 2:0.5 | 1:3 |`,
      '1:3 5:3 5:1.5 3:1.5 1:3 6:1.5 3:1.5 3:1.5 5:1.5 1:1.5 3:1 5:0.5 1:3',
    ],
    b: [
      `1':1.5 2':1 3':0.5 | 2':1 1':0.5 6:1.5 | 5:1 6:0.5 1':1 6:0.5 | 5:3 |
       3:1 5:0.5 6:1 5:0.5 | 3:1 2:0.5 1:1.5 | 2:0.5 3:0.5 5:0.5 3:1 2:0.5 | 1:3 |`,
      '1:1.5 5:1.5 5:1.5 6:1.5 1:1.5 6:1.5 1:3 3:1.5 6:1.5 1:3 5:1.5 3:1 5:0.5 1:3',
    ],
    ...{ solo: FLUTE, second: FIDDLE, pluck: NYLON_GUITAR, wind: ENGLISH_HORN },
    ...{ figure: '0 2 1 3 . 2', strings: '0 . 1 2 . 1', bass: 'o.o' },
    hand: { [LOW_CONGA]: 'X..x.x', [CLAP]: '...o..', [CABASA]: 'o.oo.o' },
    deep: 'X..x.x',
  },
  ottomans: {
    ...{ bpm: 92, beats: 4, home: 62, scale: 'minor', rises: true },
    a: [
      `1:1 1:0.5 2:0.5 3:1 1:1 | 5:1.5 #4:0.5 5:2 | 6:0.5 5:0.5 4:0.5 3:0.5 4:1 2:1 | 3:0.5 2:0.5 1:1 #7,:2 |
       1:1 1:0.5 2:0.5 3:1 5:1 | 1':1.5 #7:0.5 1':2 | 6:0.5 5:0.5 4:0.5 3:0.5 2:1 #7,:1 | 1:2 1:2 |`,
      '1:4 1:4 4:2 7:2 1:2 5M:2 1:4 1:4 4:2 5M:2 1:4',
    ],
    b: [
      `5:1 1':1 1':0.5 2':0.5 1':1 | 7:0.5 6:0.5 5:1 6:2 | 4:1 7:1 7:0.5 1':0.5 7:1 | 6:0.5 5:0.5 #4:1 5:2 |
       5:1 1':1 3':0.5 2':0.5 1':1 | 2':0.5 1':0.5 #7:1 1':2 | 6:0.5 5:0.5 4:1 3:0.5 2:0.5 #7,:1 | 1:4 |`,
      '1:4 3:2 4:2 7:4 1:4 1:4 5M:2 1:2 4:2 5M:2 1:4',
    ],
    ...{ solo: SHAWM, second: CLARINET, pluck: DULCIMER, wind: OBOE },
    ...{ figure: '0 2 1 2 3 2 1 2', strings: '0 . 1 1 0 . 2 1', bass: 'o.oo' },
    hand: { [LOW_TOM]: 'X.x.X...', [HIGH_TOM]: '...o..xo', [CYMBAL]: 'o...o...' },
    deep: 'X.x.X.o.',
  },
  // À la claire fontaine, with a middle written for Strata
  france: {
    ...{ bpm: 76, beats: 4, home: 67, scale: 'major', rises: true },
    a: [
      `1:1 1:0.5 3:0.5 3:0.5 2:0.5 3:0.5 2:0.5 | 1:1 1:0.5 3:0.5 3:0.5 2:0.5 3:1 |
       3:1 3:0.5 2:0.5 1:0.5 3:0.5 5:0.5 3:0.5 | 5:1 5:0.5 3:0.5 1:0.5 3:0.5 2:1 |
       1:1 1:0.5 3:0.5 3:0.5 2:0.25 1:0.25 3:0.5 1:0.5 | 3:1 3:0.5 2:0.25 1:0.25 3:0.5 2:0.5 1:1 |`,
      '1:3 5:1 6:2 1:2 6:2 1:2 1:3 5:1 1:2 6:2 1:2 5:1 1:1',
    ],
    b: [
      `5:1 5:0.5 6:0.5 5:0.5 3:0.5 2:1 | 3:1 3:0.5 4:0.5 3:0.5 2:0.5 1:1 | 6,:1 1:0.5 2:0.5 3:1 5:1 |
       4:0.5 3:0.5 2:3 |`,
      '1:3 5:1 6:4 6:2 1:2 5:4',
    ],
    ...{ solo: RECORDER, second: ACCORDION, pluck: HARP, wind: OBOE },
    ...{ figure: '0 2 1 2 3 2 1 2', strings: '0 2 1 2 0 2 1 2', bass: 'o.5.' },
    hand: { [TAMBOURINE]: 'x..oo...', [LOW_TOM]: 'x...o...' },
    deep: 'X...x...',
  },
  khmer: {
    ...{ bpm: 88, beats: 4, home: 67, scale: 'major', rises: false },
    a: [
      `6:1 5:0.5 6:0.5 1':1 6:1 | 5:0.5 6:0.5 5:0.5 3:0.5 2:2 | 3:1 2:0.5 3:0.5 5:1 3:1 | 2:0.5 3:0.5 2:0.5 1:0.5 6,:2 |
       1:1 6,:0.5 1:0.5 2:1 3:1 | 5:0.5 3:0.5 5:0.5 6:0.5 5:2 | 6:0.5 5:0.5 3:1 2:0.5 3:0.5 1:1 | 6,:4 |`,
      '6:4 5:4 1:4 6:4 6:4 1:4 6:4 6:4',
    ],
    b: [
      `1':1.5 2':0.5 3':1 2':1 | 1':0.5 2':0.5 1':0.5 6:0.5 5:2 | 6:1 1':0.5 6:0.5 5:1 3:1 | 5:0.5 6:0.5 5:0.5 3:0.5 2:2 |
       3:1.5 5:0.5 6:1 5:1 | 1':0.5 6:0.5 5:1 6:2 | 5:0.5 3:0.5 2:1 3:0.5 2:0.5 1:1 | 6,:4 |`,
      '1:4 1:4 6:2 1:2 5:4 6:3 1:1 6:1 1:1 6:2 5:2 1:2 6:4',
    ],
    ...{ solo: OBOE, second: FLUTE, pluck: MARIMBA, wind: BASSOON },
    ...{ figure: '0 1 2 1 3 2 1 2', strings: '0 . 2 . 1 . 2 .', bass: 'o...' },
    hand: { [LOW_CONGA]: 'X..o..xo', [TRIANGLE]: 'o...x...' },
    deep: 'X...o.x.',
  },
  maya: {
    ...{ bpm: 100, beats: 3, home: 65, scale: 'dorian', rises: false },
    a: [
      `1:1 3:0.5 5:1 3:0.5 | 4:1 3:0.5 1:1.5 | 1:1 3:0.5 5:1 6:0.5 | 7:1.5 5:1.5 |
       1':1 7:0.5 5:1 7:0.5 | 6:1 5:0.5 4:1.5 | 5:0.5 4:0.5 3:0.5 4:1 2:0.5 | 1:3 |`,
      '1:3 4:3 1:3 3:3 1:3 4:3 7:3 1:3',
    ],
    b: [
      `5:1.5 5:0.5 6:0.5 7:0.5 | 1':1.5 7:1.5 | 6:1.5 6:0.5 5:0.5 4:0.5 | 5:3 |
       4:1.5 4:0.5 5:0.5 6:0.5 | 7:1.5 5:1.5 | 4:0.5 3:0.5 2:0.5 3:1 7,:0.5 | 1:3 |`,
      '1:3 1:1.5 3:1.5 4:3 1:3 4:3 3:3 7:1.5 3:1 7:0.5 1:3',
    ],
    ...{ solo: OCARINA, second: PAN_FLUTE, pluck: MARIMBA, wind: FLUTE },
    ...{ figure: '0 2 1 3 2 1', strings: '0 1 2 0 1 2', bass: 'o.5' },
    hand: { [LOW_WOODBLOCK]: 'x..x..', [WOODBLOCK]: '..o.oo', [MARACAS]: 'x.ox.o' },
    deep: 'X..x.o',
  },
  aztec: {
    ...{ bpm: 108, beats: 4, home: 64, scale: 'minor', rises: true },
    a: [
      `1:1 1:0.5 7,:0.5 1:1 3:1 | 4:0.5 3:0.5 1:1 1:2 | 1:1 1:0.5 3:0.5 4:1 5:1 | 7:0.5 5:0.5 4:1 5:2 |
       7:1 5:0.5 7:0.5 1':1 7:1 | 5:0.5 4:0.5 3:1 4:2 | 3:0.5 4:0.5 3:0.5 1:0.5 7,:1 3:1 | 1:4 |`,
      '1:4 4:2 1:2 1:2 4:1 1:1 3:1 7:1 3:2 3:4 3:2 7:2 1:2 3:2 1:4',
    ],
    b: [
      `1':2 7:1 1':1 | 3':1 1':1 7:2 | 5:1.5 7:0.5 5:1 4:1 | 5:4 |
       1':2 7:1 5:1 | 7:1 5:1 4:2 | 3:1 4:0.5 3:0.5 1:1 7,:1 | 1:4 |`,
      '6:2 3:1 6:1 1:2 3:2 3:3 7:1 1:4 1:2 3:2 3:2 7:2 1:3 7:1 1:4',
    ],
    ...{ solo: PAN_FLUTE, second: OCARINA, pluck: MARIMBA, wind: BASSOON },
    ...{ figure: '0 . 0 2 . 1 0 .', strings: '0 0 1 0 0 2 0 1', bass: 'o.o.' },
    hand: { [LOW_TOM]: 'X..xX.x.', [HIGH_TOM]: '.xx..x.x', [MARACAS]: 'o.o.o.oo' },
    deep: 'X..xX.xx',
  },
  // Arirang
  korea: {
    ...{ bpm: 80, beats: 3, home: 67, scale: 'major', rises: true },
    a: [
      `5,:1.5 6,:0.5 5,:0.5 6,:0.5 | 1:1.5 2:0.5 1:0.5 2:0.5 | 3:1 2:0.5 3:0.5 1:0.5 6,:0.5 |
       5,:1.5 6,:0.5 5,:0.5 6,:0.5 | 1:1.5 2:0.5 1:0.5 2:0.5 | 3:0.5 2:0.5 1:0.5 6,:0.5 5,:0.5 6,:0.5 |
       1:1.5 2:0.5 1:1 | 1:3 |`,
      '1:3 1:3 6:3 1:3 1:3 6:1.5 1:1.5 4:3 1:3',
    ],
    b: [
      `5:2 5:1 | 5:1 3:1 2:1 | 3:1 2:0.5 3:0.5 1:0.5 6,:0.5 | 5,:1.5 6,:0.5 5,:0.5 6,:0.5 |
       1:1.5 2:0.5 1:0.5 2:0.5 | 3:0.5 2:0.5 1:0.5 6,:0.5 5,:0.5 6,:0.5 | 1:1.5 2:0.5 1:1 | 1:3 |`,
      '1:3 1:2 5:1 6:3 1:3 4:3 6:1.5 1:1.5 4:3 1:3',
    ],
    ...{ solo: SHAKUHACHI, second: FIDDLE, pluck: KOTO, wind: OBOE },
    ...{ figure: '0 . 2 3 2 .', strings: '0 1 2 3 2 1', bass: 'o..' },
    hand: { [LOW_CONGA]: 'X...o.', [SIDE_STICK]: '..x.xo' },
    deep: 'X...xo',
  },
  // The Birch Tree, with a middle written for Strata
  russia: {
    ...{ bpm: 80, beats: 6, home: 64, scale: 'minor', rises: false },
    a: [
      `5:0.5 5:0.5 5:0.5 5:0.5 4:1 3:0.5 3:0.5 2:1 1:1 | 5:0.5 5:0.5 7:0.5 5:0.5 4:1 3:0.5 3:0.5 2:1 1:1 |
       2:1 4:1 3:0.5 3:0.5 2:0.5 2:0.5 1:2 | 2:0.5 3:0.5 4:1 3:0.5 3:0.5 2:1 1:2 |`,
      '1:2 7:1 3:1 5M:1 1:1 1:2 7:1 3:1 5M:1 1:1 7:2 3:1 5M:1 1:2 7:2 3:1 5M:1 1:2',
    ],
    b: [
      `5:1 1':1 7:0.5 1':0.5 5:1 6:0.5 5:0.5 4:1 | 4:1 7:1 6:0.5 7:0.5 4:1 5:0.5 4:0.5 3:1 |
       3:1 6:1 5:0.5 6:0.5 3:1 4:0.5 3:0.5 2:1 | 2:1 5:1 4:0.5 3:0.5 2:1 #7,:1 5:1 |`,
      '1:4 4:2 7:4 3:2 6:4 7:2 5M:6',
    ],
    ...{ solo: CLARINET, second: ACCORDION, pluck: STEEL_GUITAR, wind: BASSOON },
    ...{ figure: '0 1 2 1', strings: '0 1 2 1 0 1 2 3 2 1 2 1', bass: 'o.o.o.' },
    hand: { [TAMBOURINE]: 'x.o.x.o.x.oo', [LOW_TOM]: 'x...o...x...' },
    deep: 'X...x...X.x.',
  },
  brazil: {
    ...{ bpm: 88, beats: 4, home: 65, scale: 'major', rises: false },
    a: [
      `5,:0.5 1:0.25 3:0.5 5:0.5 3:0.25 6:1 5:1 | #4:0.5 5:0.25 3:0.5 1:0.75 2:2 |
       5,:0.5 7,:0.25 2:0.5 4:0.5 2:0.25 5:1 4:1 | #2:0.5 3:0.25 5:0.5 3:0.75 1:2 |
       6:0.5 1':0.25 6:0.5 5:0.5 #4:0.25 5:1 3:1 | b7:0.5 6:0.25 5:0.5 3:0.75 6:2 |
       4:0.5 6:0.25 5:0.5 4:0.5 3:0.25 2:1 7,:1 | 1:1 5:0.5 3:0.5 1:2 |`,
      '1:4 1:2 5:2 57:4 1:4 4:2 1:2 1M7:2 4:2 2:2 57:2 1:4',
    ],
    b: [
      `1':0.5 7:0.25 1':0.5 6:0.5 3:0.25 6:1 1':1 | 7:0.5 6:0.25 7:0.5 3:0.75 #5:2 |
       7:0.5 #6:0.25 7:0.5 #5:0.5 3:0.25 2':1 7:1 | 1':0.5 7:0.25 6:0.5 3:0.75 6:2 |
       6:0.5 b7:0.25 6:0.5 5:0.5 3:0.25 #1':1 5:1 | 4:0.5 5:0.25 6:0.5 1':0.75 2':2 |
       1':0.5 7:0.25 6:0.5 5:0.5 #4:0.25 6:1 5:1 | 5:4 |`,
      '6:4 3M:4 3M7:4 6:4 1M7:2 6M7:2 2:4 2M7:3 5:1 57:4',
    ],
    ...{ solo: FLUTE, second: CLARINET, pluck: NYLON_GUITAR, wind: CLARINET },
    ...{ figure: '0 1+2 . 1+2 0 . 1+2 .', strings: '. 1 2 . 1 . 2 1', bass: 'o.5.' },
    hand: { [MUTED_CONGA]: '..x..xo.', [LOW_CONGA]: 'o...X...', [SHAKER]: 'xooxxoox', [CLAVES]: 'x..x..x.' },
    deep: 'o...X..x',
  },
  // Simple Gifts
  america: {
    ...{ bpm: 88, beats: 4, home: 67, scale: 'major', rises: true },
    a: [
      `1:1 1:0.5 2:0.5 3:0.5 1:0.5 3:0.5 4:0.5 | 5:1 5:0.5 4:0.5 3:1 2:0.5 1:0.5 | 2:1 2:1 2:1 2:0.5 3:0.5 |
       2:0.5 7,:0.5 5,:1 5,:1 5,:1 | 1:0.5 7,:0.5 1:0.5 2:0.5 3:1 2:0.5 2:0.5 | 3:1 4:1 5:1 5,:1 |
       5,:1 5,:1 2:1 2:0.5 3:0.5 | 2:1 1:1 1:2 |`,
      '1:4 1:4 5:4 5:4 1:3 5:1 1:4 1:2 5:2 5:1 1:3',
    ],
    b: [
      `5:2 3:1.5 2:0.5 | 3:0.5 4:0.5 3:0.5 2:0.5 1:1.5 2:0.5 | 3:1 3:0.5 4:0.5 5:1.5 4:0.5 | 3:1 2:1 2:1 5,:1 |
       1:1.5 1:0.5 2:1.5 2:0.5 | 3:0.5 2:0.5 3:0.5 4:0.5 5:1.5 4:0.5 | 2:1 2:0.5 3:0.5 2:1 1:1 | 1:4 |`,
      '1:4 1:2 6:2 1:4 1:1 5:3 1:2 5:2 1:4 5:3 1:1 1:4',
    ],
    ...{ solo: FLUTE, second: FIDDLE, pluck: BANJO, wind: CLARINET },
    ...{ figure: '0 2 3 1 2 3 1 2', strings: '0 . 2 1 0 . 2 1', bass: 'o.5.' },
    hand: { [SIDE_STICK]: '..o...o.', [TAMBOURINE]: '....o..o' },
    deep: 'X...x.x.',
  },
};
