/**
 * Plays the scores in this folder and saves them as the game's sound files, in packages/app/public/audio.
 * Only needed after changing a score. Needs FluidSynth, FFmpeg and the free MuseScore_General instruments:
 *   sudo apt-get install fluidsynth ffmpeg musescore-general-soundfont
 * Usage: npm run audio, or npm run audio -- marble tap to redo only those.
 */
import { execFile } from 'node:child_process';
import { accessSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { seededRng } from '../../packages/engine/src/index.ts';
import { EFFECTS, RATE } from './effects.ts';
import { MUSIC } from './music.ts';
import type { Piece } from './score.ts';
import { THEMES } from './themes.ts';

const INSTRUMENTS = process.env.SOUNDFONT ?? '/usr/share/sounds/sf3/MuseScore_General.sf3';
const OUT = fileURLToPath(new URL('../../packages/app/public/audio/', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'strata-audio-'));
const run = promisify(execFile);

function wav(channels: Float32Array[]): Buffer {
  const frames = channels[0]!.length;
  const size = frames * channels.length * 4;
  const out = Buffer.alloc(44 + size);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + size, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(3, 20);
  out.writeUInt16LE(channels.length, 22);
  out.writeUInt32LE(RATE, 24);
  out.writeUInt32LE(RATE * channels.length * 4, 28);
  out.writeUInt16LE(channels.length * 4, 32);
  out.writeUInt16LE(32, 34);
  out.write('data', 36);
  out.writeUInt32LE(size, 40);
  for (let i = 0; i < frames; i++)
    channels.forEach((c, n) => {
      out.writeFloatLE(c[i]!, 44 + (i * channels.length + n) * 4);
    });
  return out;
}

/** The echo of a large hall: noise that fades over two seconds and grows duller, different in each ear. */
function hall(): Float32Array[] {
  return [11, 12].map((seed) => {
    const rng = seededRng(seed);
    let soft = 0;
    const out = Float32Array.from({ length: Math.round(2.6 * RATE) }, (_, i) => {
      const t = i / RATE;
      soft += (0.12 + 0.5 * Math.exp(-t / 0.35)) * (rng() * 2 - 1 - soft);
      return t < 0.018 ? 0 : soft * Math.exp(-t / 0.42) * Math.min(1, (t - 0.018) / 0.02);
    });
    const energy = Math.sqrt(out.reduce((sum, x) => sum + x * x, 0));
    return out.map((x) => x / energy);
  });
}

async function play(name: string, piece: Piece): Promise<string> {
  const score = join(work, `${name}.mid`);
  const sound = join(work, `${name}.wav`);
  writeFileSync(score, piece.bytes());
  const options = ['-ni', '-q', '-R', '0', '-C', '0', '-g', '0.35', '-r', String(RATE), '-O', 'float'];
  await run('fluidsynth', [...options, '-T', 'wav', '-F', sound, INSTRUMENTS, score]);
  return sound;
}

const TRIM =
  'silenceremove=start_periods=1:start_threshold=-60dB:stop_periods=-1:stop_duration=1:stop_threshold=-58dB';
const room = (amount: number) =>
  `[0:a]aformat=channel_layouts=stereo,highpass=f=28,apad=pad_dur=2.6,asplit[dry][send];` +
  `[send]highpass=f=180[in];[in][1:a]afir=gtype=none[echo];[dry][echo]amix=weights='1 ${amount}':normalize=0`;

async function levels(file: string): Promise<Record<string, string>> {
  const measure = ['-af', 'loudnorm=print_format=json', '-f', 'null', '-'];
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, ...measure]);
  return JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));
}

async function finish(
  source: string,
  target: string,
  wet: number,
  gain: (levels: Record<string, string>) => number,
  quality: string[],
): Promise<void> {
  const mixed = `${source}.mixed.wav`;
  const ff = ['-hide_banner', '-loglevel', 'error', '-y'];
  const graph = `${room(wet)},${TRIM}`;
  await run('ffmpeg', [
    ...[...ff, '-i', source, '-i', join(work, 'hall.wav'), '-filter_complex', graph],
    ...['-c:a', 'pcm_f32le', '-ar', String(RATE), mixed],
  ]);
  const boost = gain(await levels(mixed));
  await run('ffmpeg', [
    ...[...ff, '-i', mixed, '-af', `volume=${boost}dB,alimiter=limit=0.84:level=false`],
    ...['-map_metadata', '-1', '-c:a', 'libmp3lame', ...quality, target],
  ]);
}

/** All music is equally loud, so moving between eras never makes a player reach for the volume. */
const MUSIC_LOUDNESS = -19;

/** A country's tune grows louder with its orchestra, but only a little. */
const THEME_LOUDNESS = [-20.5, -20, -19.5, -19];

const THEME_SIZE = ['-ar', '32000', '-b:a', '64k'];

const only = process.argv.slice(2);
const wanted = (name: string) => !only.length || only.includes(name);
const jobs: [string, () => Promise<void>][] = [
  ...Object.entries(MUSIC).map(([name, compose]): [string, () => Promise<void>] => [
    name,
    async () => {
      const gain = (l: Record<string, string>) => MUSIC_LOUDNESS - Number(l.input_i);
      await finish(await play(name, compose()), join(OUT, 'music', `${name}.mp3`), 0.3, gain, [
        '-b:a',
        '96k',
      ]);
    },
  ]),
  ...Object.entries(THEMES).map(([name, compose]): [string, () => Promise<void>] => [
    name,
    async () => {
      const loudness = THEME_LOUDNESS[Number(name.at(-1)) - 1]!;
      const gain = (l: Record<string, string>) => loudness - Number(l.input_i);
      // There are 80 of these, so they take a third less room than the other pieces.
      await finish(await play(name, compose()), join(OUT, 'music', `${name}.mp3`), 0.3, gain, THEME_SIZE);
    },
  ]),
  ...Object.entries(EFFECTS).map(([name, design]): [string, () => Promise<void>] => [
    name,
    async () => {
      const { phrase, noise, room: wet, peak } = design();
      const source = phrase ? await play(name, phrase) : join(work, `${name}.wav`);
      if (noise) writeFileSync(source, wav([noise, noise]));
      const gain = (l: Record<string, string>) => peak - Number(l.input_tp);
      await finish(source, join(OUT, 'effects', `${name}.mp3`), wet, gain, ['-q:a', '4']);
    },
  ]),
];
const chosen = jobs.filter(([name]) => wanted(name));
if (only.length !== 0 && chosen.length !== only.length)
  throw new Error(`Unknown name in: ${only.join(', ')}`);

try {
  accessSync(INSTRUMENTS);
  for (const folder of ['music', 'effects']) mkdirSync(join(OUT, folder), { recursive: true });
  writeFileSync(join(work, 'hall.wav'), wav(hall()));
  const queue = [...chosen];
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        await job[1]();
        console.log(`Made ${job[0]}`);
      }
    }),
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}
