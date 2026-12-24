/**
 * The game's music, written as text (see score.ts). Five pieces are old enough to be free for anyone to use and
 * are arranged here; their sources are in docs/CREDITS.md. The rest was written for Strata. Several of those
 * share one tune, THEME, so the same melody is heard growing up through history.
 */
import { Piece } from './score.ts';

/** Eight bars of four beats, and the eight that answer them. */
const THEME = `5,:1 1:1 2:1 3:1 | 2:1.5 1:0.5 6,:2 | 1:1 2:1 3:1 5:1 | 2:4 |
  5:1.5 5:0.5 3:1 2:1 | 6:1.5 5:0.5 3:2 | 4:1 3:1 2:1 7,:1 | 1:4`;
const ANSWER = `6:2 1':1 6:1 | 5:2 3:2 | 4:1.5 5:0.5 6:1 4:1 | 3:4 |
  6:2 1':1 2':1 | 3':2 1':2 | 2':1.5 1':0.5 7:1 6:1 | 5:4`;
const THEME_CHORDS = '1:4 6:4 1/3:4 5:4 1:4 6:4 2:2 5:2 1:4';
const ANSWER_CHORDS = '4:4 1/3:4 2:4 6:4 4:4 6:4 2:4 5:4';

// Instruments, by General MIDI number.
const PIANO = 0;
const ELECTRIC_PIANO = 4;
const HARPSICHORD = 6;
const CELESTA = 8;
const GLOCKENSPIEL = 9;
const VIBRAPHONE = 11;
const TUBULAR_BELLS = 14;
const DULCIMER = 15;
const ORGAN = 19;
const GUITAR = 24;
const UPRIGHT_BASS = 32;
const SYNTH_BASS = 38;
const FIDDLE = 40;
const VIOLA = 41;
const CELLO = 42;
const LOW_STRINGS = 43;
const TREMOLO = 44;
const PLUCKED = 45;
const HARP = 46;
const TIMPANI = 47;
const STRINGS = 48;
const SOFT_STRINGS = 49;
const CHOIR = 52;
const TRUMPET = 56;
const TROMBONE = 57;
const HORN = 60;
const OBOE = 68;
const ENGLISH_HORN = 69;
const BASSOON = 70;
const CLARINET = 71;
const FLUTE = 73;
const RECORDER = 74;
const PAN_FLUTE = 75;
const SOFT_LEAD = 80;
const NEW_AGE = 88;
const WARM = 89;
const HALO = 94;
const CRYSTAL = 98;
const TAIKO = 116;

const D = 62;

function title(): Piece {
  const p = new Piece({ bpm: 80, beats: 4, home: D, scale: 'major' });
  const strings = p.part({ sound: STRINGS, volume: 84 });
  const violins = p.part({ sound: STRINGS, volume: 92, pan: -0.4 });
  const low = p.part({ sound: LOW_STRINGS, volume: 92, pan: 0.4 });
  const horn = p.part({ sound: HORN, volume: 98, pan: -0.2 });
  const harp = p.part({ sound: HARP, volume: 84, pan: 0.5 });
  const flute = p.part({ sound: FLUTE, volume: 82, pan: 0.2 });
  const choir = p.part({ sound: CHOIR, volume: 66 });
  const drum = p.part({ sound: TIMPANI, volume: 88 });
  const brass = p.part({ sound: TROMBONE, volume: 70, pan: 0.3 });
  const bells = p.part({ sound: GLOCKENSPIEL, volume: 44, pan: 0.4 });
  const rise = '0 1 2 3 4 3 2 1';
  strings.pad(0, '1:8 4/1:4 5s:2 5:2', { loud: 44 });
  harp.arp(0, '1:8 4/1:4 5:4', rise, 0.5, { around: 57, loud: 54 });
  horn.line(4, THEME, { octave: -1, loud: 72, swell: true });
  strings.pad(4, THEME_CHORDS, { loud: 50 });
  harp.arp(4, THEME_CHORDS, rise, 0.5, { around: 57, loud: 50 });
  low.bass(4, THEME_CHORDS, 'o...', 1, { loud: 56 });
  flute.line(12, ANSWER, { loud: 72, swell: true });
  strings.pad(12, ANSWER_CHORDS, { loud: 56 });
  harp.arp(12, ANSWER_CHORDS, rise, 0.5, { around: 57, loud: 54 });
  low.bass(12, ANSWER_CHORDS, 'o.5.', 1, { loud: 60 });
  drum.roll(18, 8, 45, 24, 84);
  violins.line(20, THEME, { octave: 1, loud: 88, swell: true });
  horn.line(20, THEME, { loud: 84, swell: true });
  strings.pad(20, THEME_CHORDS, { loud: 70, around: 62 });
  choir.pad(20, THEME_CHORDS, { loud: 66, around: 64 });
  brass.pad(20, THEME_CHORDS, { loud: 58, around: 52 });
  low.bass(20, THEME_CHORDS, 'o.o5', 1, { loud: 82 });
  harp.arp(20, THEME_CHORDS, rise, 0.5, { around: 62, loud: 64 });
  bells.line(20, THEME, { octave: 2, loud: 52 });
  drum.line(20, '1,:3 5,,:1 1,:4 1,:3 5,,:1 5,,:4 1,:4 1,:4 5,,:2 5,,:2 1,:4', { loud: 72 });
  strings.pad(28, '4:4 1/3:4 4:2 5:2 1:8', { loud: 48 });
  harp.arp(28, '4:4 1/3:4 4:2 5:2 1:4', rise, 0.5, { around: 57, loud: 48 });
  flute.line(28, '6:2 5:2 | 3:4 | 4:2 2:2 | 1:8', { loud: 62, swell: true });
  low.bass(28, '4:4 1/3:4 4:2 5:2 1:8', 'o...', 1, { loud: 50 });
  return p.slow(33, 2);
}

function firstFires(): Piece {
  const p = new Piece({ bpm: 66, beats: 4, home: D, scale: 'minor' });
  const pipe = p.part({ sound: PAN_FLUTE, volume: 96, pan: -0.2 });
  const answer = p.part({ sound: FLUTE, volume: 72, pan: 0.5 });
  const harp = p.part({ sound: HARP, volume: 88, pan: 0.3 });
  const drone = p.part({ sound: CELLO, volume: 62 });
  const voices = p.part({ sound: CHOIR, volume: 48 });
  const drum = p.part({ sound: TAIKO, volume: 66 });
  const shaker = p.part({ sound: 'drums', volume: 50 });
  drone.line(0, '1,,+5,,:8 '.repeat(14), { loud: 48, swell: true });
  const pluck = '1,:1 5,:0.5 1:0.5 3:1 5,:1 | 1,:1 4,:0.5 1:0.5 4:1 5,:1 | ';
  harp.line(2, pluck.repeat(11), { loud: 60, hold: 2 });
  drum.beat(4, 8, 1, { 38: 'X..o x.o.' }, 58);
  drum.beat(16, 8, 0.5, { 38: 'X..o x.o. X..o x.oo' }, 62);
  shaker.beat(8, 16, 0.5, { 82: 'o.x. o.xo' }, 40);
  const call = "r:1 5:1 7:0.5 1':1.5 | 7:0.5 5:0.5 4:1 5:2 | r:1 4:1 5:0.5 3:1.5 | 1:1 7,:1 1:2 | ";
  const tail = "r:1 1':1 3':0.5 1':1.5 | 7:0.5 1':0.5 5:1 4:2 | r:0.5 3:0.5 4:1 5:0.5 4:0.5 3:1 | 1:4 | ";
  pipe.line(3, call + tail, { octave: 1, loud: 78, swell: true });
  answer.line(12, 'r:2 5:2 | 7:1 5:1 4:2 | r:2 3:2 | 4:1 3:1 1:2', { octave: 1, loud: 62, swell: true });
  voices.line(11, '1+5:8 1+4:8 1+5:8 ', { loud: 46, swell: true });
  pipe.line(16, call + tail, { octave: 1, loud: 84, swell: true });
  answer.line(16, 'r:8 1:4 r:4 1:8 3:4 1:4', { octave: 1, loud: 54, swell: true });
  voices.line(17, '1+5:8 1+4:8 1+5:8 ', { loud: 50, swell: true });
  pipe.line(25, 'r:1 5:1 7:0.5 5:1.5 | 1:4', { octave: 1, loud: 60, swell: true });
  return p.slow(27, 2);
}

function riverValley(): Piece {
  const p = new Piece({ bpm: 84, beats: 4, home: 64, scale: 'hijaz' });
  const reed = p.part({ sound: OBOE, volume: 82, pan: -0.25 });
  const flute = p.part({ sound: FLUTE, volume: 82, pan: 0.35 });
  const harp = p.part({ sound: HARP, volume: 90, pan: 0.2 });
  const lute = p.part({ sound: GUITAR, volume: 70, pan: -0.5 });
  const drone = p.part({ sound: SOFT_STRINGS, volume: 58 });
  const low = p.part({ sound: LOW_STRINGS, volume: 72 });
  const hand = p.part({ sound: 'drums', volume: 62 });
  const plucked =
    '1,:0.5 5,:0.5 1:0.5 5,:0.5 2:0.5 1:0.5 5,:0.5 4,:0.5 | 1,:0.5 5,:0.5 1:0.5 3:0.5 2:0.5 1:0.5 7,:0.5 5,:0.5 | ';
  drone.line(0, '1,+5,:8 '.repeat(17), { loud: 44, swell: true });
  harp.line(1, plucked.repeat(15), { loud: 62, hold: 1.8 });
  hand.beat(5, 26, 0.5, { 64: 'X..x..x.', 63: '..o..o.o', 54: '....o...' }, 56);
  low.line(9, '1,,:3 5,,:1 '.repeat(20), { loud: 54 });
  const one = '5:1.5 6:0.5 5:0.5 4:0.5 3:1 | 4:0.5 3:0.5 2:0.5 3:0.5 1:2 | 2:1 3:0.5 4:0.5 5:1 6:1 | 5:4 | ';
  const two =
    "1':1.5 7:0.5 6:0.5 5:0.5 6:1 | 5:0.5 4:0.5 3:0.5 4:0.5 5:2 | 4:0.5 3:0.5 2:1 3:0.5 2:0.5 7,:1 | 1:4 | ";
  reed.line(5, one + two, { loud: 74, swell: true });
  flute.line(13, one, { octave: 1, loud: 70, swell: true });
  lute.line(13, '1:1 r:0.5 5,:0.5 3:1 r:1 | '.repeat(16), { loud: 58, hold: 1.6 });
  reed.line(17, two, { loud: 74, swell: true });
  flute.line(17, 'r:4 1:4 7,:4 1:4', { octave: 1, loud: 54, swell: true });
  reed.line(21, one + two, { loud: 78, swell: true });
  flute.line(21, one + two, { octave: 1, loud: 68, swell: true });
  flute.line(30, '2:1 3:0.5 2:0.5 7,:1 2:1 | 1:8', { octave: 1, loud: 58, swell: true });
  return p.slow(33, 2);
}

function marble(): Piece {
  const p = new Piece({ bpm: 80, beats: 4, home: 62, scale: 'mixolydian' });
  const lyre = p.part({ sound: HARP, volume: 94, pan: 0.25 });
  const kithara = p.part({ sound: GUITAR, volume: 74, pan: -0.4 });
  const aulos = p.part({ sound: OBOE, volume: 76, pan: -0.15 });
  const flute = p.part({ sound: FLUTE, volume: 84, pan: 0.3 });
  const strings = p.part({ sound: SOFT_STRINGS, volume: 66 });
  const finger = p.part({ sound: 'drums', volume: 44 });
  const chords = '1:4 4:4 1/3:4 7:4 1:4 4:4 4:2 7:2 1:4';
  const reply = '4:4 1/3:4 7:4 1:4 4:4 1:4 7:4 1:4';
  const flow = '0 2 4 2 3 2 4 2';
  lyre.arp(0, '1:8 7/1:4 1:4', flow, 0.5, { around: 55, loud: 58, hold: 2 });
  lyre.arp(4, `${chords} ${reply} ${chords}`, flow, 0.5, { around: 55, loud: 54, hold: 2 });
  flute.line(4, THEME, { octave: 1, loud: 72, swell: true });
  strings.pad(12, `${reply} ${chords}`, { loud: 44, around: 57 });
  aulos.line(
    12,
    "4:2 6:1 4:1 | 5:2 3:2 | 2:1.5 3:0.5 4:1 2:1 | 3:4 | 6:2 1':1 6:1 | 5:2 3:2 | 4:1.5 3:0.5 2:1 7,:1 | 1:4",
    {
      loud: 68,
      swell: true,
    },
  );
  kithara.arp(12, `${reply} ${chords}`, '0 . 2 1 . 2 3 .', 0.5, { around: 62, loud: 50 });
  finger.beat(12, 16, 0.5, { 81: 'x.......', 54: '..o...o.' }, 44);
  flute.line(20, THEME, { octave: 1, loud: 76, swell: true });
  aulos.line(20, '3:4 | 4:4 | 5:4 | 4:4 | 5:4 | 4:4 | 6:2 4:2 | 3:4', { loud: 52, swell: true });
  lyre.arp(28, '4/1:4 7/1:4 1:8', flow, 0.5, { around: 55, loud: 48, hold: 2 });
  strings.pad(28, '4/1:4 7/1:4 1:8', { loud: 42, around: 57 });
  return p.slow(32, 2);
}

function legionRoad(): Piece {
  const p = new Piece({ bpm: 92, beats: 4, home: D, scale: 'dorian' });
  const horn = p.part({ sound: HORN, volume: 98, pan: -0.3 });
  const trumpet = p.part({ sound: TRUMPET, volume: 70, pan: 0.3 });
  const low = p.part({ sound: LOW_STRINGS, volume: 92 });
  const cello = p.part({ sound: CELLO, volume: 84, pan: 0.3 });
  const strings = p.part({ sound: STRINGS, volume: 74 });
  const drum = p.part({ sound: TAIKO, volume: 74 });
  const frame = p.part({ sound: 'drums', volume: 56 });
  const lyre = p.part({ sound: HARP, volume: 72, pan: 0.5 });
  const walk = '1:4 7:4 4:4 1:4 1:4 7:4 4:2 5:2 1:4';
  const field = '3:4 7:4 4:4 1:4 3:4 7:4 4:4 5:4';
  const tune =
    "1:1.5 2:0.5 3:1 5:1 | 4:1.5 3:0.5 2:2 | 4:1 6:1 5:1 4:1 | 5:4 | 1':1.5 7:0.5 5:1 3:1 | 4:1 2:1 7,:2 | 1:1 4:1 3:0.5 2:0.5 7,:1 | 1:4 |";
  const rest =
    "5:3 3:1 | 2:3 4:1 | 6:2 4:1 6:1 | 5:4 | 5:2 7:1 1':1 | 2':2 7:2 | 6:1.5 7:0.5 6:1 4:1 | 5:4 |";
  drum.beat(0, 30, 0.5, { 38: 'X...x.x.' }, 58);
  frame.beat(2, 28, 0.5, { 54: '..o...o.', 41: 'x.....oo' }, 46);
  low.bass(2, `1:8 ${walk} ${field} ${walk}`, 'o.o5', 1, { loud: 66, hold: 0.7 });
  cello.arp(4, `${walk} ${field} ${walk}`, '0 0 2 0 1 0 2 0', 0.5, { around: 50, loud: 54, hold: 0.7 });
  horn.line(4, tune, { octave: -1, loud: 74, swell: true });
  strings.pad(12, field, { loud: 54, around: 62 });
  lyre.arp(12, field, '0 1 2 3 4 3 2 1', 0.5, { around: 62, loud: 48 });
  horn.line(12, rest, { octave: -1, loud: 72, swell: true });
  strings.pad(20, walk, { loud: 62, around: 60 });
  horn.line(20, tune, { octave: -1, loud: 86, swell: true });
  trumpet.line(20, tune, { loud: 66, swell: true });
  strings.pad(28, '4:4 1:8', { loud: 46 });
  horn.line(28, '4:2 2:2 | 1:8', { octave: -1, loud: 60, swell: true });
  return p.slow(31, 2);
}

function marketDay(): Piece {
  // Six quick beats in a bar, counted here as three quarter notes.
  const p = new Piece({ bpm: 106, beats: 3, home: 67, scale: 'mixolydian' });
  const recorder = p.part({ sound: RECORDER, volume: 84, pan: -0.2 });
  const fiddle = p.part({ sound: FIDDLE, volume: 70, pan: 0.35 });
  const dulcimer = p.part({ sound: DULCIMER, volume: 70, pan: 0.1 });
  const lute = p.part({ sound: GUITAR, volume: 82, pan: -0.45 });
  const drone = p.part({ sound: VIOLA, volume: 54, pan: 0.2 });
  const hand = p.part({ sound: 'drums', volume: 62 });
  const a = `1:1 2:0.5 3:1 4:0.5 | 5:1 5:0.5 5:1 6:0.5 | 5:1 4:0.5 3:1 2:0.5 | 3:0.5 2:0.5 1:0.5 2:1.5 |
    1:1 2:0.5 3:1 4:0.5 | 5:1 6:0.5 7:1 6:0.5 | 5:0.5 4:0.5 3:0.5 2:1 7,:0.5 | 1:1.5 1:1.5 |`;
  const b = `5:1 6:0.5 7:1 1':0.5 | 7:1 6:0.5 5:1.5 | 4:1 5:0.5 6:1 7:0.5 | 6:1 5:0.5 4:1.5 |
    5:1 6:0.5 7:1 6:0.5 | 5:1 4:0.5 3:1 4:0.5 | 5:0.5 4:0.5 3:0.5 2:1 7,:0.5 | 1:1.5 1:1.5 |`;
  const ca = '1:6 1:3 5:3 1:3 7:3 4:1.5 7:1.5 1:3';
  const cb = '1:3 7:3 4:6 1:3 1:3 4:1.5 7:1.5 1:3';
  const strum = '0 . 2 1 . 2';
  drone.line(0, '1,+5,:6 '.repeat(27), { octave: -1, loud: 48, swell: true });
  hand.beat(2, 52, 0.5, { 41: 'X..o.o', 54: '..x..x' }, 52);
  lute.arp(2, `1:6 ${[ca, ca, cb, cb, ca, ca].join(' ')}`, strum, 0.5, { around: 55, loud: 60 });
  recorder.line(4, a, { octave: 0, loud: 72, hold: 0.85 });
  fiddle.line(12, a, { loud: 64, hold: 0.9 });
  dulcimer.arp(12, ca, '0 1 2 3 2 1', 0.5, { around: 67, loud: 50 });
  recorder.line(20, b, { loud: 74, hold: 0.85 });
  fiddle.line(28, b, { loud: 66, hold: 0.9 });
  recorder.line(28, '1:3 7,:3 1:3 4:3 3:3 3:3 4:1.5 2:1.5 1:3', { loud: 58 });
  dulcimer.arp(28, cb, '0 1 2 3 2 1', 0.5, { around: 67, loud: 52 });
  recorder.line(36, `${a} ${a}`, { loud: 78, hold: 0.85 });
  fiddle.line(36, `${a} ${a}`, { octave: -1, loud: 68, hold: 0.9 });
  dulcimer.line(44, a, { octave: 1, loud: 56 });
  lute.line(52, '1,+5,+1:3', { octave: -1, loud: 64, hold: 2 });
  recorder.line(52, '1:3', { loud: 66 });
  return p.slow(53, 1);
}

function cloister(): Piece {
  const p = new Piece({ bpm: 60, beats: 4, home: D, scale: 'dorian' });
  const voices = p.part({ sound: CHOIR, volume: 96, pan: -0.15 });
  const others = p.part({ sound: CHOIR, volume: 78, pan: 0.3 });
  const organ = p.part({ sound: ORGAN, volume: 40 });
  const bell = p.part({ sound: TUBULAR_BELLS, volume: 46, pan: 0.4 });
  const harp = p.part({ sound: HARP, volume: 58, pan: 0.4 });
  bell.line(0, '1:8 r:16 1:8 r:32 1:8 r:24 1:8', { octave: -1, loud: 52, hold: 2 });
  organ.line(0, '1,+5,:8 '.repeat(13), { octave: -1, loud: 46, swell: true });
  voices.line(1, THEME, { octave: -1, loud: 66, swell: true });
  // The second group sings a fourth below, as in the earliest written harmony.
  const chords = '1:4 4:4 1/3:4 7:4 1:4 4:4 4:2 5:2 1:4';
  voices.line(10, '4:2 6:1 5:1 | 4:2 3:2 | 2:1.5 3:0.5 4:1 2:1 | 1:4', { octave: -1, loud: 64, swell: true });
  others.line(10, '1:2 3:1 2:1 | 1:2 7,:2 | 6,:1.5 7,:0.5 1:1 6,:1 | 5,:4', {
    octave: -1,
    loud: 56,
    swell: true,
  });
  voices.line(15, THEME, { loud: 66, swell: true });
  others.pad(15, chords, { around: 55, loud: 54 });
  harp.arp(15, chords, '0 1 2 3 4 3 2 1', 0.5, { around: 57, loud: 44, hold: 2 });
  voices.line(23, '5:2 4:2 | 3:2 2:2 | 1:8', { octave: -1, loud: 56, swell: true });
  return p.slow(26, 2);
}

function greensleeves(): Piece {
  const p = new Piece({ bpm: 76, beats: 3, home: 69, scale: 'minor' });
  const lute = p.part({ sound: GUITAR, volume: 92, pan: 0.2 });
  const recorder = p.part({ sound: RECORDER, volume: 82, pan: -0.2 });
  const viol = p.part({ sound: FIDDLE, volume: 74, pan: -0.35 });
  const strings = p.part({ sound: SOFT_STRINGS, volume: 62 });
  const bass = p.part({ sound: CELLO, volume: 74, pan: 0.35 });
  const keys = p.part({ sound: HARPSICHORD, volume: 48, pan: 0.45 });
  const first = `3:1 4:0.5 5:0.75 #6:0.25 5:0.5 | 4:1 2:0.5 7,:0.75 1:0.25 2:0.5 | 3:1 1:0.5 1:0.75 #7,:0.25 1:0.5 | 2:1 #7,:0.5 5,:1 1:0.5 |
    3:1 4:0.5 5:0.75 #6:0.25 5:0.5 | 4:1 2:0.5 7,:0.75 1:0.25 2:0.5 | 3:0.75 2:0.25 1:0.5 #7,:0.75 #6,:0.25 #7,:0.5 | 1:1.5 1:1.5 |`;
  const second = `7:1.5 7:0.75 #6:0.25 5:0.5 | 4:1 2:0.5 7,:0.75 1:0.25 2:0.5 | 3:1 1:0.5 1:0.75 #7,:0.25 1:0.5 | 2:1 #7,:0.5 5,:1.5 |
    7:1.5 7:0.75 #6:0.25 5:0.5 | 4:1 2:0.5 7,:0.75 1:0.25 2:0.5 | 3:0.75 2:0.25 1:0.5 #7,:0.75 #6,:0.25 #7,:0.5 | 1:3 |`;
  const ca = '1:3 7:3 6:3 5M:3 1:3 7:3 1:1.5 5M:1.5 1:3';
  const cb = '3:3 7:3 6:3 5M:3 3:3 7:3 1:1.5 5M:1.5 1:3';
  const ripple = '0 1 2 3 2 1';
  lute.arp(0, `1:6 ${ca} ${cb}`, ripple, 0.5, { around: 53, loud: 60, hold: 2 });
  recorder.line(1.8333, `1:0.5 ${first} ${second}`, { loud: 70, swell: true });
  strings.pad(10, cb, { around: 57, loud: 44 });
  lute.arp(18, `${ca} ${cb}`, ripple, 0.5, { around: 53, loud: 58, hold: 2 });
  keys.arp(18, `${ca} ${cb}`, '0+2 . 3 1 . 3', 0.5, { around: 60, loud: 52, hold: 1 });
  strings.pad(18, `${ca} ${cb}`, { around: 57, loud: 50 });
  bass.bass(18, `${ca} ${cb}`, 'o.5', 1, { around: 45, loud: 58 });
  viol.line(17.8333, `1:0.5 ${first} ${second}`, { octave: 0, loud: 74, swell: true });
  recorder.line(26, second, { octave: 0, loud: 60, swell: true });
  lute.arp(34, '6:3 7:3 1:6', ripple, 0.5, { around: 53, loud: 50, hold: 2 });
  strings.pad(34, '6:3 7:3 1:6', { around: 57, loud: 40 });
  return p.slow(37, 2);
}

function bachPrelude(): Piece {
  const p = new Piece({ bpm: 69, beats: 4, home: 60, scale: 'major' });
  const piano = p.part({ sound: PIANO, volume: 100 });
  // Each bar is five notes, played as a rising pattern twice over.
  const bars =
    `1 3 5 1' 3'/1 2 6 2' 4'/7, 2 5 2' 4'/1 3 5 1' 3'/1 3 6 3' 6'/1 2 #4 6 2'/7, 2 5 2' 5'/7, 1 3 5 1'/
    6, 1 3 5 1'/2, 6, 2 #4 1'/5, 7, 2 5 7/5, b7, 3 5 #1'/4, 6, 2 6 2'/4, b6, 2 4 7/3, 5, 1 5 1'/3, 4, 6, 1 4/
    2, 4, 6, 1 4/5,, 2, 5, 7, 4/1, 3, 5, 1 3/1, 5, b7, 1 3/4,, 4, 6, 1 3/#4,, 1, 6, 1 b3/b6,, 4, 7, 1 2/5,, 4, 5, 7, 2/
    5,, 3, 5, 1 3/5,, 2, 5, 1 4/5,, 2, 5, 7, 4/5,, b3, 6, 1 #4/5,, 3, 5, 1 5/5,, 2, 5, 1 4/5,, 2, 5, 7, 4/1,, 1, 5, b7, 3`
      .split('/')
      .map((bar) => bar.trim().split(/\s+/));
  bars.forEach((notes, bar) => {
    const loud = 52 + 14 * Math.sin((Math.PI * bar) / bars.length);
    for (const half of [0, 0.5]) {
      piano.line(bar + half, `${notes[0]}:2`, { loud: loud + 4 });
      piano.line(bar + half, `r:0.25 ${notes[1]}:1.75`, { loud });
      piano.line(bar + half, `r:0.5 ${[2, 3, 4, 2, 3, 4].map((n) => `${notes[n]}:0.25`).join(' ')}`, {
        loud,
        hold: 1.8,
      });
    }
  });
  const run = (bar: number, low: string, rest: string) => {
    piano.line(bar, low, { loud: 56 });
    piano.line(
      bar,
      `r:0.5 ${rest
        .split(' ')
        .map((n) => `${n}:0.25`)
        .join(' ')}`,
      { loud: 54, hold: 1.8 },
    );
  };
  run(32, '1,,+1,:4', '4, 6, 1 4 1 6, 1 6, 4, 6, 4, 2, 4, 2,');
  run(33, '1,,+7,,:4', "5 7 2' 4' 2' 7 2' 7 5 7 2 4 3 2");
  piano.line(34, "1,,+1,+3+5+1':6", { loud: 48, hold: 1 });
  return p.slow(35, 3, 0.6);
}

function odeToJoy(): Piece {
  const p = new Piece({ bpm: 112, beats: 4, home: D, scale: 'major' });
  const low = p.part({ sound: LOW_STRINGS, volume: 92, pan: 0.35 });
  const cello = p.part({ sound: CELLO, volume: 92, pan: 0.25 });
  const viola = p.part({ sound: VIOLA, volume: 80, pan: 0.1 });
  const bassoon = p.part({ sound: BASSOON, volume: 74, pan: -0.1 });
  const violins = p.part({ sound: STRINGS, volume: 92, pan: -0.35 });
  const strings = p.part({ sound: STRINGS, volume: 72 });
  const trumpet = p.part({ sound: TRUMPET, volume: 76, pan: 0.2 });
  const horn = p.part({ sound: HORN, volume: 82, pan: -0.3 });
  const flute = p.part({ sound: FLUTE, volume: 74, pan: -0.1 });
  const drum = p.part({ sound: TIMPANI, volume: 86 });
  const tune = `3:1 3:1 4:1 5:1 | 5:1 4:1 3:1 2:1 | 1:1 1:1 2:1 3:1 | 3:1.5 2:0.5 2:2 |
    3:1 3:1 4:1 5:1 | 5:1 4:1 3:1 2:1 | 1:1 1:1 2:1 3:1 | 2:1.5 1:0.5 1:2 |
    2:1 2:1 3:1 1:1 | 2:1 3:0.5 4:0.5 3:1 1:1 | 2:1 3:0.5 4:0.5 3:1 2:1 | 1:1 2:1 5,:1 3:2
    3:1 4:1 5:1 | 5:1 4:1 3:1 2:1 | 1:1 1:1 2:1 3:1 | 2:1.5 1:0.5 1:2 |`;
  const chords = `1:4 5:4 1:4 5:4 1:4 5:4 1:4 5:1.5 1:2.5
    5:2 1:2 5:2 1:2 5:2 3M:2 6:1 2M:1 5:2 1:4 5:4 1:4 5:1.5 1:2.5`;
  cello.line(0, tune, { octave: -1, loud: 62 });
  low.line(0, tune, { octave: -2, loud: 54 });
  viola.line(16, tune, { loud: 66 });
  low.bass(16, chords, 'o.', 1, { loud: 58 });
  bassoon.arp(16, chords, '0 1 2 1', 1, { around: 55, loud: 58, hold: 0.9 });
  strings.pad(32, chords, { around: 57, loud: 52 });
  violins.line(32, tune, { octave: 1, loud: 76 });
  cello.arp(32, chords, '0 2 1 2', 0.5, { around: 52, loud: 52, hold: 0.8 });
  low.bass(32, chords, 'o.o.', 1, { loud: 66 });
  drum.roll(47, 4, 45, 30, 86);
  trumpet.line(48, tune, { loud: 82, hold: 0.9 });
  violins.line(48, tune, { octave: 1, loud: 88 });
  flute.line(48, tune, { octave: 2, loud: 62 });
  horn.pad(48, chords, { around: 57, loud: 68 });
  strings.pad(48, chords, { around: 62, loud: 70 });
  low.bass(48, chords, 'ooo5', 1, { loud: 82 });
  drum.line(48, '1,:1 r:1 1,:1 5,,:1 | 5,,:1 r:1 5,,:1 5,,:1 | '.repeat(8), { loud: 66 });
  for (const part of [strings, horn]) part.line(64, '1,+3,+5,+1:1 r:1 1,+3,+5,+1:4', { loud: 74 });
  trumpet.line(64, '1:1 r:1 1:4', { loud: 78 });
  low.line(64, '1,,:1 r:1 1,,:4', { loud: 82 });
  drum.line(64, '1,:1 r:1 1,:2', { loud: 84 });
  return p;
}

function newWorldLargo(): Piece {
  const p = new Piece({ bpm: 54, beats: 4, home: 61, scale: 'major' });
  const reed = p.part({ sound: ENGLISH_HORN, volume: 96, pan: -0.1 });
  const strings = p.part({ sound: SOFT_STRINGS, volume: 84 });
  const violins = p.part({ sound: STRINGS, volume: 78, pan: -0.35 });
  const low = p.part({ sound: LOW_STRINGS, volume: 80, pan: 0.35 });
  const horn = p.part({ sound: HORN, volume: 74, pan: 0.2 });
  const flute = p.part({ sound: FLUTE, volume: 64, pan: 0.3 });
  const a = `3:0.75 5:0.25 5:1 3:0.75 2:0.25 1:1 | 2:0.75 3:0.25 5:0.75 3:0.25 2:2 |
    3:0.75 5:0.25 5:1 3:0.75 2:0.25 1:1 | 2:0.75 3:0.25 2:0.75 1:0.25 1:2 |`;
  const b = `6:0.5 1':0.5 1':1 7:0.5 5:0.5 6:1 | 6:0.5 1':0.5 7:0.5 5:0.5 6:2 |
    6:0.5 1':0.5 1':1 7:0.5 5:0.5 6:1 | 6:0.5 1':0.5 7:0.5 5:0.5 6:2 |`;
  const end = `3:0.75 5:0.25 5:1 3:0.75 2:0.25 1:1 | 2:0.75 3:0.25 5:0.75 3:0.25 2:2 |
    3:0.75 5:0.25 5:1 1':0.75 2':0.25 3':1 | 2':0.75 1':0.25 2':0.75 6:0.25 1':2 |`;
  const ca = '1:4 5:4 1:4 5:2 1:2';
  const cb = '4:2 3:1 6:1 4:1 3:1 6:2 4:2 3:1 6:1 4:1 3:1 6:2';
  const ce = '1:4 5:4 1:2 6:2 2:2 1:2';
  horn.pad(0, '1:4 4m:4 1:4', { around: 54, loud: 50 });
  strings.pad(1, '4m:4 1:4', { around: 59, loud: 44 });
  strings.pad(3, `${ca} ${cb} ${ce}`, { around: 56, loud: 46 });
  low.bass(3, `${ca} ${cb} ${ce}`, 'o.', 1, { around: 38, loud: 48 });
  reed.line(3, `${a} ${b} ${end}`, { loud: 74, swell: true });
  violins.line(15, `${b} ${end}`, { loud: 68, swell: true });
  flute.line(15, b, { octave: 1, loud: 48, swell: true });
  strings.pad(15, `${cb} ${ce}`, { around: 58, loud: 54 });
  low.bass(15, `${cb} ${ce}`, 'o.', 1, { around: 38, loud: 56 });
  horn.pad(19, ce, { around: 54, loud: 44 });
  horn.pad(23, '1:4 4m:2 1:6', { around: 54, loud: 44 });
  strings.pad(23, '1:4 4m:2 1:6', { around: 59, loud: 40 });
  return p.slow(25, 2);
}

function jupiterHymn(): Piece {
  const p = new Piece({ bpm: 76, beats: 3, home: 63, scale: 'major' });
  const violins = p.part({ sound: STRINGS, volume: 92, pan: -0.35 });
  const strings = p.part({ sound: STRINGS, volume: 78 });
  const cello = p.part({ sound: CELLO, volume: 88, pan: 0.3 });
  const low = p.part({ sound: LOW_STRINGS, volume: 88, pan: 0.4 });
  const horn = p.part({ sound: HORN, volume: 88, pan: -0.2 });
  const brass = p.part({ sound: TROMBONE, volume: 66, pan: 0.2 });
  const trumpet = p.part({ sound: TRUMPET, volume: 62, pan: 0.1 });
  const harp = p.part({ sound: HARP, volume: 74, pan: 0.5 });
  const drum = p.part({ sound: TIMPANI, volume: 80 });
  const a = `6:1.5 1':0.5 7:0.75 5:0.25 | 1':0.5 2':0.5 1':1 7:1 | 6:0.5 7:0.5 6:1 5:1 | 3:2 3:0.5 5:0.5 |
    6:1.5 1':0.5 7:0.75 5:0.25 | 1':0.5 2':0.5 3':1 3':1 | 3':0.5 2':0.5 1':1 2':1 |`;
  const b = `5:0.5 3:0.5 | 2:1 2:1 1:0.5 3:0.5 | 2:1 5,:1 5:0.5 3:0.5 | 2:1 2:1 3:0.5 5:0.5 | 6:2 6:0.5 7:0.5 |
    1':1 7:1 6:1 | 5:1 1':1 3:1 | 2:0.5 1:0.5 2:1 3:1 |`;
  const verse = `3:0.5 5:0.5 ${a} 1':2 ${b} 5:2 3:0.5 5:0.5 ${a} 1':3`;
  const ca = '4:2 5:1 6:2 3:1 4:2 1/3:1 3:3 4:2 5:1 1:3 4:2 5:1 1:3';
  const cb = '5:3 5/7:3 5/7:2 1:1 4:3 6:1 3:1 4:1 1/5:3 2:2 1/3:1 5s:2 5:1';
  const chords = `${ca} ${cb} ${ca}`;
  const start = 8;
  // The first verse line alone, low down, then the whole hymn.
  cello.line(0, `r:2 3:0.5 5:0.5 ${a} 1':2`, { octave: -1, loud: 68, swell: true });
  strings.pad(1, ca, { around: 53, loud: 44 });
  low.bass(1, ca, 'o..', 1, { loud: 50 });
  violins.line(start + 2 / 3, verse, { loud: 76, swell: true });
  horn.line(start + 2 / 3, verse, { octave: -1, loud: 62, swell: true });
  strings.pad(start + 1, chords, { around: 58, loud: 54 });
  low.bass(start + 1, chords, 'o..', 1, { loud: 62 });
  harp.arp(start + 9, `${cb} ${ca}`, '0 1 2 3 2 1', 0.5, { around: 58, loud: 50 });
  brass.pad(start + 17, ca, { around: 53, loud: 56 });
  drum.roll(start + 16, 3, 46, 24, 72);
  trumpet.line(start + 17, `${a} 1':3`, { loud: 62, swell: true });
  violins.line(start + 17, `${a} 1':3`, { octave: 1, loud: 72, swell: true });
  drum.line(start + 17, '4,:3 6,,:3 4,:3 5,,:3 4,:3 1,:3 5,,:3 1,:3', { loud: 58 });
  strings.pad(start + 25, '4:3 1:6', { around: 58, loud: 46 });
  low.bass(start + 25, '4:3 1:6', 'o..', 1, { loud: 52 });
  horn.line(start + 25, '6:1.5 5:0.5 4:1 | 5:6', { octave: -1, loud: 52, swell: true });
  return p.slow(start + 28, 2);
}

function boulevards(): Piece {
  const p = new Piece({ bpm: 112, beats: 3, home: 65, scale: 'major' });
  const piano = p.part({ sound: PIANO, volume: 84, pan: 0.15 });
  const clarinet = p.part({ sound: CLARINET, volume: 86, pan: -0.25 });
  const violin = p.part({ sound: FIDDLE, volume: 70, pan: 0.35 });
  const bass = p.part({ sound: UPRIGHT_BASS, volume: 92 });
  const strings = p.part({ sound: SOFT_STRINGS, volume: 60 });
  const brushes = p.part({ sound: 'drums', volume: 40 });
  const ca = '17:3 1M7:3 47:3 4m:3 1/3:3 6M7:3 27:3 57:3 17:3 1M7:3 47:3 4m:3 1/5:3 57:3 1:6';
  const cb = '67:3 3m:3 67:3 3m:3 47:3 1/3:3 2M7:3 57:3 67:3 3m:3 47:3 4m:3 1/5:3 6M7:3 27:3 57:3';
  const a = `5:2 3:1 | b7:3 | 6:2 4:1 | b6:3 | 5:1 6:1 5:1 | #1':2 6:1 | 4:1 5:1 6:1 | 2:3 |
    5:2 3:1 | b7:3 | 6:2 1':1 | b6:1 4:1 b6:1 | 5:2 3:1 | 2:2 7,:1 | 1:6 |`;
  const b = `1':2 7:1 | 5:3 | 6:1 7:1 1':1 | 7:2 5:1 | 6:2 4:1 | 5:2 3:1 | #4:1 5:1 6:1 | 5:3 |
    1':2 3':1 | 2':1 7:1 5:1 | 6:2 1':1 | b6:2 4:1 | 5:1 1':1 3':1 | #1':2 6:1 | 4:1 6:1 1':1 | 7:3 |`;
  const comp = '. 1+2+3 1+2+3';
  piano.arp(0, `17:3 4m/1:3 17:3 57:3`, comp, 1, { around: 60, loud: 46, hold: 0.7 });
  bass.bass(0, `17:3 4m/1:3 17:3 57:3`, 'o..', 1, { around: 38, loud: 66, hold: 0.6 });
  piano.arp(4, `${ca} ${cb} ${ca}`, comp, 1, { around: 60, loud: 46, hold: 0.7 });
  bass.bass(4, `${ca} ${cb} ${ca}`, 'o..', 1, { around: 38, loud: 66, hold: 0.6 });
  brushes.beat(4, 48, 1, { 42: '.ox', 44: 'o..' }, 44);
  clarinet.line(4, a, { loud: 70, swell: true });
  violin.line(20, b, { loud: 68, swell: true });
  strings.pad(20, cb, { around: 58, loud: 42 });
  clarinet.line(36, a, { loud: 74, swell: true });
  violin.line(36, a, { octave: 1, loud: 56, swell: true });
  strings.pad(36, ca, { around: 58, loud: 46 });
  piano.line(52, '1,+3+5+6:6', { loud: 48 });
  return p.slow(52, 3);
}

function openRoad(): Piece {
  const p = new Piece({ bpm: 104, beats: 4, home: 65, scale: 'major' });
  const vibes = p.part({ sound: VIBRAPHONE, volume: 92, pan: -0.2 });
  const guitar = p.part({ sound: 26, volume: 62, pan: 0.45 });
  const bass = p.part({ sound: UPRIGHT_BASS, volume: 96 });
  const strings = p.part({ sound: STRINGS, volume: 66 });
  const horn = p.part({ sound: HORN, volume: 74, pan: -0.35 });
  const flute = p.part({ sound: FLUTE, volume: 74, pan: 0.25 });
  const kit = p.part({ sound: 'drums', volume: 50 });
  const ca = '19:4 67:4 1/3:4 5s:2 57:2 19:4 67:4 27:2 57:2 1:4';
  const cb = '47:4 1/3:4 27:4 67:4 47:4 67:4 27:4 57:4';
  const all = `${ca} ${cb} ${ca} ${cb} ${ca}`;
  bass.bass(0, '1:8', 'o5.5', 1, { around: 38, loud: 74, hold: 0.8 });
  bass.bass(2, all, 'o5o5', 1, { around: 38, loud: 74, hold: 0.8 });
  guitar.arp(2, all, '. 0+1+2 . 0+1+2', 1, { around: 60, loud: 50, hold: 0.4 });
  kit.beat(0, 42, 1 / 3, { 51: 'x..x.ox..x.o', 44: '...x.....x..' }, 46);
  vibes.line(2, THEME, { loud: 70, hold: 1.2 });
  flute.line(10, ANSWER, { loud: 66, swell: true });
  strings.pad(10, `${cb} ${ca}`, { around: 62, loud: 46 });
  vibes.line(18, THEME, { octave: 1, loud: 68, hold: 1.2 });
  horn.line(18, '3:4 1:4 5,:4 7,:4 3:4 1:4 2:2 7,:2 1:4', { loud: 50, swell: true });
  horn.line(26, ANSWER, { octave: -1, loud: 70, swell: true });
  strings.pad(26, `${cb} ${ca}`, { around: 65, loud: 54 });
  flute.line(34, THEME, { octave: 1, loud: 66, swell: true });
  vibes.line(34, THEME, { loud: 68, hold: 1.2 });
  strings.pad(42, '19:8', { around: 62, loud: 46 });
  vibes.line(42, "1+3+5+7+2':8", { loud: 54 });
  bass.line(42, '1,,:6', { loud: 60 });
  return p.slow(43, 1);
}

function coldLight(): Piece {
  const p = new Piece({ bpm: 72, beats: 4, home: 60, scale: 'minor' });
  const piano = p.part({ sound: PIANO, volume: 92 });
  const tremble = p.part({ sound: TREMOLO, volume: 50, pan: -0.3 });
  const strings = p.part({ sound: SOFT_STRINGS, volume: 78 });
  const bell = p.part({ sound: CELESTA, volume: 60, pan: 0.45 });
  const low = p.part({ sound: LOW_STRINGS, volume: 82, pan: 0.2 });
  const horn = p.part({ sound: HORN, volume: 66, pan: -0.4 });
  const tick = p.part({ sound: 'drums', volume: 34 });
  const loop = '1:4 6/1:4 4/1:4 5M:4';
  const wide = '1:4 3:4 6:4 4:4 1/5:4 5M:4 1:8';
  tick.beat(0, 30, 0.5, { 76: 'x.o.' }, 40);
  bell.arp(0, `${loop} ${loop} ${loop}`, '2 1 0 1 3 1 0 1', 0.5, { around: 74, loud: 48 });
  low.bass(2, `4:4 5M:4 ${loop} ${loop} ${wide} ${loop}`, 'o...', 1, { loud: 58 });
  piano.line(
    4,
    `r:1 5:1 1':1 7:1 | 5:1.5 4:0.5 3:2 | r:1 4:1 6:1 5:1 | #7,:2 2:2 |
    r:1 5:1 1':1 2':1 | 3':1.5 2':0.5 1':2 | r:1 6:1 5:1 4:1 | 5:4`,
    { loud: 64, hold: 1.2 },
  );
  tremble.pad(8, loop, { around: 62, loud: 48 });
  strings.pad(12, wide, { around: 60, loud: 62 });
  horn.line(12, `5:3 4:1 | 3:2 5:2 | 1':3 7:1 | 6:4 | 5:2 3:2 | 2:2 #7,:2 | 1:8`, {
    octave: -1,
    loud: 64,
    swell: true,
  });
  piano.arp(12, wide, '0 2 3 4 3 2 1 2', 0.5, { around: 55, loud: 50, hold: 2 });
  bell.arp(20, `${loop} 1:16`, '2 1 0 1 3 1 0 1', 0.5, { around: 74, loud: 44 });
  piano.line(
    20,
    `r:1 5:1 1':1 7:1 | 5:1.5 4:0.5 3:2 | r:1 4:1 6:1 5:1 | 2:2 #7,:2 | 1:4 | r:1 5:1 3:2 | 1:8`,
    {
      loud: 58,
      hold: 1.3,
    },
  );
  strings.pad(24, '1:8 1:8', { around: 58, loud: 40 });
  return p.slow(28, 2);
}

function signals(): Piece {
  const p = new Piece({ bpm: 104, beats: 4, home: 64, scale: 'major' });
  const pulse = p.part({ sound: SOFT_LEAD, volume: 30, pan: -0.45 });
  const pluck = p.part({ sound: CRYSTAL, volume: 52, pan: 0.45 });
  const pad = p.part({ sound: WARM, volume: 82 });
  const keys = p.part({ sound: ELECTRIC_PIANO, volume: 88, pan: -0.1 });
  const bass = p.part({ sound: SYNTH_BASS, volume: 78 });
  const strings = p.part({ sound: STRINGS, volume: 62, pan: 0.2 });
  const kit = p.part({ sound: 'drums', volume: 62 });
  const ca = '1:4 67:4 47:4 5s:4 1:4 67:4 47:4 1:4';
  const cb = '47:4 5:4 67:4 1/3:4 47:4 5:4 67:4 5s:4';
  const run = '0 2 3 1 2 4 3 2';
  pad.pad(0, `1:16 ${ca} ${cb} ${ca} 4:8 1:8`, { around: 59, loud: 58 });
  pluck.arp(0, `1:8 5s:8 ${ca} ${cb} ${ca} 4:8 1:4`, run, 0.5, { around: 69, loud: 50, hold: 1.2 });
  pulse.arp(4, `${ca} ${cb} ${ca}`, '0 0 2 0 1 0 2 0', 0.25, { around: 57, loud: 44, hold: 0.6 });
  bass.bass(4, `${ca} ${cb} ${ca}`, 'o..o..5.', 0.5, { around: 38, loud: 66 });
  kit.beat(4, 24, 0.5, { 36: 'X...x...', 42: '..x...x.' }, 52);
  kit.beat(12, 16, 0.5, { 37: '....x...', 70: 'oxoxoxox' }, 46);
  keys.line(4, THEME, { loud: 66, hold: 1.2 });
  keys.line(
    12,
    `6:1 5:0.5 6:1.5 1':1 | 7:1 5:3 | 6:1 5:0.5 3:1.5 5:1 | 3:4 | 6:1 5:0.5 6:1.5 1':1 | 2':2 7:2 | 1':1.5 7:0.5 5:2 | 5:4`,
    {
      loud: 68,
      hold: 1.1,
    },
  );
  strings.pad(12, `${cb} ${ca}`, { around: 66, loud: 48 });
  keys.line(20, THEME, { octave: 1, loud: 62, hold: 1.2 });
  strings.line(20, THEME, { loud: 54, swell: true });
  keys.line(28, '6:2 5:2 | 3:4 | 2:2 3:2 | 1:4', { loud: 54, hold: 1.2 });
  return p.slow(32, 1, 0.85);
}

function glassTowers(): Piece {
  // Two rhythms, one in threes and one in fours, drift against each other.
  const p = new Piece({ bpm: 92, beats: 4, home: 69, scale: 'minor' });
  const piano = p.part({ sound: PIANO, volume: 88, pan: -0.1 });
  const mallet = p.part({ sound: 12, volume: 62, pan: 0.45 });
  const pad = p.part({ sound: WARM, volume: 80 });
  const cello = p.part({ sound: CELLO, volume: 84, pan: 0.2 });
  const strings = p.part({ sound: SOFT_STRINGS, volume: 66, pan: -0.3 });
  const low = p.part({ sound: LOW_STRINGS, volume: 70 });
  const loop = '1:8 6:8 3:8 7:8';
  const lift = '4:8 1:8 6:8 7:8';
  pad.pad(0, `${loop} ${loop} ${lift} ${loop} 1:8`, { around: 57, loud: 54 });
  piano.arp(0, `${loop} ${loop} ${lift} ${loop}`, '0 2 3 1 2 4', 0.5, { around: 62, loud: 50, hold: 2 });
  mallet.arp(8, `${loop} ${lift} ${loop}`, '0 2 1 2', 0.75, { around: 69, loud: 44 });
  low.bass(8, `${loop} ${lift} ${loop}`, 'o.......', 1, { around: 38, loud: 52 });
  cello.line(8, '5:3 4:1 3:4 | 1:3 3:1 6,:4 | 5:3 7:1 5:4 | 4:2 3:2 2:4', {
    octave: -1,
    loud: 68,
    swell: true,
  });
  strings.pad(16, `${lift} ${loop}`, { around: 64, loud: 48 });
  cello.line(16, '6:3 5:1 4:4 | 5:3 3:1 1:4 | 3:3 4:1 6:4 | 5:2 4:2 2:4', {
    octave: -1,
    loud: 72,
    swell: true,
  });
  cello.line(24, '5:3 4:1 3:4 | 1:3 3:1 6,:4 | 5:3 7:1 5:4 | 4:2 2:2 1:4', {
    octave: -1,
    loud: 64,
    swell: true,
  });
  piano.line(32, '1,+5,+1+3:8', { loud: 44 });
  return p.slow(34, 2);
}

function amongTheStars(): Piece {
  const p = new Piece({ bpm: 66, beats: 4, home: 60, scale: 'lydian' });
  const halo = p.part({ sound: HALO, volume: 62 });
  const pad = p.part({ sound: WARM, volume: 84 });
  const choir = p.part({ sound: CHOIR, volume: 76 });
  const stars = p.part({ sound: CRYSTAL, volume: 48, pan: 0.5 });
  const bells = p.part({ sound: CELESTA, volume: 50, pan: -0.5 });
  const horn = p.part({ sound: HORN, volume: 84, pan: -0.15 });
  const strings = p.part({ sound: STRINGS, volume: 74 });
  const low = p.part({ sound: LOW_STRINGS, volume: 78 });
  const ca = '1:4 2M/1:4 6:4 5:4 1:4 6:4 2M:2 5:2 1:4';
  pad.pad(0, `1:8 2M/1:8 ${ca} ${ca} 2M/1:4 1:8`, { around: 55, loud: 58 });
  halo.pad(0, '1:8 2M/1:8', { around: 67, loud: 46 });
  stars.arp(0, `1:8 2M/1:8 ${ca} ${ca} 2M/1:4 1:4`, '4 2 3 1 2 0 3 1', 0.5, { around: 72, loud: 42 });
  choir.line(4, THEME, { loud: 62, swell: true });
  low.bass(4, `${ca} ${ca}`, 'o...', 1, { loud: 54 });
  bells.arp(8, '1:4 6:4 2M:2 5:2 1:4', '. 3 . 5 . 4 . 3', 0.5, { around: 72, loud: 44 });
  strings.pad(12, ca, { around: 62, loud: 60 });
  horn.line(12, THEME, { loud: 72, swell: true });
  choir.pad(12, ca, { around: 65, loud: 54 });
  bells.arp(12, ca, '. 3 . 5 . 4 . 3', 0.5, { around: 72, loud: 44 });
  halo.pad(20, '2M/1:4 1:8', { around: 67, loud: 42 });
  return p.slow(23, 2);
}

function longHorizon(): Piece {
  const p = new Piece({ bpm: 88, beats: 5, home: 62, scale: 'dorian' });
  const pulse = p.part({ sound: CRYSTAL, volume: 54, pan: -0.4 });
  const glow = p.part({ sound: NEW_AGE, volume: 62, pan: 0.3 });
  const pad = p.part({ sound: WARM, volume: 84 });
  const bass = p.part({ sound: SYNTH_BASS, volume: 72 });
  const lead = p.part({ sound: 85, volume: 60, pan: -0.1 });
  const strings = p.part({ sound: STRINGS, volume: 66 });
  const kit = p.part({ sound: 'drums', volume: 48 });
  const drum = p.part({ sound: TAIKO, volume: 52 });
  const loop = '1:5 4/1:5 7:5 1:5';
  const rise = '3:5 7:5 4:5 1:5 3:5 7:5 4:5 5:5';
  const all = `${loop} ${loop} ${rise} ${loop} ${loop}`;
  const five = '0 2 3 1 2 4 3 2 1 2';
  pad.pad(0, `${all} 1:10`, { around: 57, loud: 56 });
  pulse.arp(0, all, five, 0.5, { around: 69, loud: 50 });
  bass.bass(4, `${loop} ${rise} ${loop} ${loop}`, 'o..o......', 0.5, { around: 38, loud: 62 });
  drum.beat(4, 20, 0.5, { 38: 'x.....x...' }, 54);
  kit.beat(8, 16, 0.5, { 70: 'o.xo.xo.x.' }, 40);
  lead.line(4, '5:3 4:1 3:1 | 6:3 4:2 | 2:3 4:1 7:1 | 5:5', { loud: 58, swell: true });
  strings.pad(8, rise, { around: 65, loud: 54 });
  glow.line(
    8,
    "5:2 7:1 1':2 | 2':3 7:2 | 6:2 1':1 6:2 | 5:5 | 5:2 7:1 1':2 | 2':3 4':2 | 3':2 1':1 6:2 | 7:5",
    { loud: 60 },
  );
  strings.line(16, '5:3 4:1 3:1 | 6:3 4:2 | 2:3 4:1 7:1 | 5:5 | 5:3 4:1 3:1 | 6:3 4:2 | 2:3 3:1 2:1 | 1:5', {
    loud: 62,
    swell: true,
  });
  glow.arp(16, `${loop} ${loop}`, '. . 3 . . 4 . 2 . .', 0.5, { around: 72, loud: 44 });
  return p.slow(26, 2);
}

function drumsOfWar(): Piece {
  const p = new Piece({ bpm: 108, beats: 4, home: 62, scale: 'minor' });
  const drum = p.part({ sound: TAIKO, volume: 100 });
  const low = p.part({ sound: LOW_STRINGS, volume: 96, pan: 0.3 });
  const cello = p.part({ sound: CELLO, volume: 90, pan: -0.2 });
  const horn = p.part({ sound: HORN, volume: 100, pan: -0.3 });
  const brass = p.part({ sound: TROMBONE, volume: 78, pan: 0.3 });
  const strings = p.part({ sound: STRINGS, volume: 80 });
  const choir = p.part({ sound: CHOIR, volume: 70 });
  const kit = p.part({ sound: 'drums', volume: 66 });
  const loop = '1:4 1:4 6:4 7:4 1:4 1:4 4:4 5M:4';
  const wide = '6:4 7:4 1:8 6:4 7:4 5M:8';
  const all = `${loop} ${loop} ${wide} ${loop}`;
  drum.beat(0, 36, 0.5, { 36: 'X..x..x.', 43: '....x..x' }, 66);
  kit.beat(12, 24, 0.5, { 41: 'x..x..x.', 45: '......ox' }, 54);
  low.bass(4, all, 'oo.oo.o5', 0.5, { loud: 74, hold: 0.7 });
  cello.arp(4, all, '0 0 1 0 0 2 0 1', 0.5, { around: 50, loud: 62, hold: 0.6 });
  const call =
    "1:1.5 5:0.5 5:2 | 4:0.5 3:0.5 2:1 1:2 | 6:1.5 5:0.5 3:2 | 4:1 2:1 7,:2 | 1:1.5 5:0.5 1':2 | 7:0.5 5:0.5 4:1 5:2 | 6:1 5:1 4:1 3:1 | 2:2 #7,:2 |";
  horn.line(12, call, { octave: -1, loud: 86 });
  strings.pad(20, wide, { around: 62, loud: 70 });
  choir.pad(20, wide, { around: 62, loud: 68 });
  horn.line(20, '3:3 4:1 | 5:2 4:2 | 3:1 2:1 1:6 | 3:3 4:1 | 5:2 7:2 | #7:8 |', {
    octave: -1,
    loud: 80,
    swell: true,
  });
  horn.line(28, call, { octave: -1, loud: 92 });
  brass.line(28, call, { octave: -1, loud: 80 });
  strings.pad(28, loop, { around: 62, loud: 72 });
  for (const part of [horn, strings, brass]) part.line(36, '1,+5,+1:4', { octave: -1, loud: 84 });
  drum.line(36, '1,:4', { loud: 100 });
  return p;
}

function gunsOfWar(): Piece {
  const p = new Piece({ bpm: 118, beats: 4, home: 60, scale: 'minor' });
  const kit = p.part({ sound: 'drums', volume: 70 });
  const drum = p.part({ sound: TIMPANI, volume: 92 });
  const low = p.part({ sound: LOW_STRINGS, volume: 96, pan: 0.3 });
  const strings = p.part({ sound: STRINGS, volume: 84, pan: -0.2 });
  const plucked = p.part({ sound: PLUCKED, volume: 74, pan: 0.3 });
  const horn = p.part({ sound: HORN, volume: 98, pan: -0.3 });
  const trumpet = p.part({ sound: TRUMPET, volume: 74, pan: 0.2 });
  const brass = p.part({ sound: TROMBONE, volume: 84, pan: 0.35 });
  const loop = '1:4 1:4 b2M:4 1:4 6:4 4:4 5M:4 5M:4';
  const wide = '6:8 3:8 4:8 5M:8';
  const all = `${loop} ${loop} ${wide} ${loop}`;
  const march = 'X..xx.x. X..xxxxx'.replaceAll(' ', '');
  kit.beat(0, 40, 0.25, { 38: `${march}` }, 40);
  kit.beat(4, 36, 0.5, { 36: 'X...x...' }, 60);
  low.bass(4, all, 'o.oo.o5.', 0.5, { loud: 74, hold: 0.6 });
  plucked.arp(4, all, '0 2 1 2 0 2 1 2', 0.5, { around: 57, loud: 64, hold: 0.6 });
  const call =
    "5,:0.5 1:1.5 2:1 3:1 | 5:2 4:0.5 3:0.5 2:1 | b2:2 4:1 b2:1 | 1:4 | 3:1 4:1 5:1 6:1 | 1':2 6:2 | 5:1 4:1 2:1 #7,:1 | 5,:4 |";
  horn.line(12, call, { loud: 84 });
  strings.pad(20, wide, { around: 65, loud: 74 });
  trumpet.line(20, "1':3 7:1 6:4 | 5:3 7:1 5:4 | 4:3 5:1 6:2 1':2 | 7:2 6:2 5:4 |", {
    loud: 72,
    swell: true,
  });
  brass.pad(20, wide, { around: 50, loud: 66 });
  drum.roll(27, 4, 43, 30, 92);
  horn.line(28, call, { loud: 90 });
  trumpet.line(28, call, { loud: 74 });
  strings.arp(28, loop, '0 1 2 3 2 1 2 1', 0.5, { around: 65, loud: 66, hold: 0.8 });
  brass.pad(28, loop, { around: 50, loud: 72 });
  drum.bass(28, loop, 'o.oo', 1, { around: 43, loud: 74 });
  for (const part of [horn, strings, brass]) part.line(36, '1,+5,+1:1 r:1 1,+5,+1:4', { loud: 82 });
  low.line(36, '1,,:1 r:1 1,,:4', { loud: 90 });
  drum.line(36, '1,:1 r:1 1,:2', { loud: 96 });
  return p;
}

/** Each piece by the name of its file. */
/**
 * Played over the film of a finished wonder. It starts with the film, and the tune breaks through after four bars,
 * 9.2 seconds in, just as the last stone is laid: `BUILT` in packages/app/src/map/film.ts.
 */
function wonder(): Piece {
  const p = new Piece({ bpm: 104.35, beats: 4, home: D, scale: 'major' });
  const strings = p.part({ sound: STRINGS, volume: 88 });
  const violins = p.part({ sound: STRINGS, volume: 94, pan: -0.4 });
  const plucked = p.part({ sound: PLUCKED, volume: 88, pan: -0.3 });
  const low = p.part({ sound: LOW_STRINGS, volume: 94, pan: 0.4 });
  const harp = p.part({ sound: HARP, volume: 86, pan: 0.5 });
  const horn = p.part({ sound: HORN, volume: 100, pan: -0.2 });
  const trumpet = p.part({ sound: TRUMPET, volume: 78, pan: 0.2 });
  const brass = p.part({ sound: TROMBONE, volume: 78, pan: 0.3 });
  const choir = p.part({ sound: CHOIR, volume: 76 });
  const bells = p.part({ sound: TUBULAR_BELLS, volume: 74, pan: 0.3 });
  const drum = p.part({ sound: TIMPANI, volume: 94 });
  const deep = p.part({ sound: TAIKO, volume: 78 });
  const drums = p.part({ sound: 'drums', volume: 66 });
  // The work: a steady beat that gathers instruments and climbs.
  const build = '1:4 6:4 4:4 5s:2 5:2';
  plucked.arp(0, build, '0 2 1 2 3 2 1 2', 0.5, { around: 57, loud: 72 });
  strings.pad(0, build, { loud: 50 });
  low.bass(0, build, 'o...', 1, { loud: 66 });
  deep.beat(0, 4, 0.5, { 38: 'x...o.x.' }, 74);
  horn.line(1, '5,:1 1:1 2:1 3:1 | 4:2 6:2 | 5:4', { octave: -1, loud: 78, swell: true });
  harp.arp(2, '4:4 5s:2 5:2', '0 1 2 3 4 5 6 7', 0.25, { around: 57, loud: 62 });
  violins.line(2, "4:1 5:1 6:1 1':1 | 2':1 3':1 4':1 7:1", { loud: 78, swell: true });
  choir.pad(3, '5s:2 5:2', { loud: 64, around: 62 });
  drum.roll(3, 4, 45, 26, 104);
  // The tune, whole and shining.
  const chords = '1:4 6:4 4:2 5:2 1:8';
  const tune = '5,:1 1:1 2:1 3:1 | 2:1.5 1:0.5 6,:2 | 4:1 3:1 2:1 7,:1 | 1:8';
  violins.line(4, tune, { octave: 1, loud: 96, swell: true });
  horn.line(4, tune, { loud: 94, swell: true });
  trumpet.line(4, tune, { loud: 86 });
  strings.pad(4, chords, { loud: 80, around: 62 });
  choir.pad(4, chords, { loud: 80, around: 65 });
  brass.pad(4, chords, { loud: 74, around: 52 });
  low.bass(4, chords, 'o.o5', 1, { loud: 88 });
  harp.arp(4, chords, '0 1 2 3 4 3 2 1', 0.5, { around: 62, loud: 72 });
  bells.line(4, '1:4 r:4 r:4 1:4', { loud: 84, hold: 2 });
  drum.line(4, '1,:2 5,,:2 6,,:2 6,,:2 4,,:2 5,,:2 1,:4', { loud: 98 });
  drums.beat(4, 1, 4, { 49: 'X' }, 84).beat(7, 1, 4, { 49: 'x' }, 80);
  return p;
}

export const MUSIC: Record<string, () => Piece> = {
  title,
  wonder,
  'first-fires': firstFires,
  'river-valley': riverValley,
  marble,
  'legion-road': legionRoad,
  'market-day': marketDay,
  cloister,
  greensleeves,
  'bach-prelude': bachPrelude,
  'ode-to-joy': odeToJoy,
  'new-world-largo': newWorldLargo,
  'jupiter-hymn': jupiterHymn,
  boulevards,
  'open-road': openRoad,
  'cold-light': coldLight,
  signals,
  'glass-towers': glassTowers,
  'among-the-stars': amongTheStars,
  'long-horizon': longHorizon,
  'drums-of-war': drumsOfWar,
  'guns-of-war': gunsOfWar,
};
