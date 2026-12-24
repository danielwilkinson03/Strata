/**
 * Lets the phone vibrate: a light tick for a touch, more for the moments that matter. It only follows what is
 * already on screen, so it can never give anything away. Android vibrates by itself, and also in its browser. An
 * iPhone does it in the installed app only, because Apple does not offer it to web pages.
 */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import type { Cue } from './audio/cues.ts';
import type { Beat } from './map/MapView.ts';
import { settings } from './settings.ts';

const iphone = Capacitor.getPlatform() === 'ios' && Capacitor.isNativePlatform();
export const canVibrate = iphone || typeof navigator.vibrate === 'function';

type Feeling =
  | Exclude<Cue, 'met' | 'learned' | 'built' | 'battle-steel' | 'battle-guns'>
  | Beat
  | 'battle'
  | 'pick'
  | 'refused'
  | 'wonder';

/** Milliseconds of vibration and rest, in turn. Longer is stronger. `small` ones answer a touch. */
const FEELINGS: Record<Feeling, { small?: true; beats: readonly number[] }> = {
  tap: { small: true, beats: [5] },
  pick: { small: true, beats: [7] },
  order: { small: true, beats: [11] },
  'end-turn': { small: true, beats: [10, 70, 20] },
  refused: { small: true, beats: [18, 50, 18] },
  stone: { small: true, beats: [8] },
  hit: { beats: [22] },
  boom: { beats: [45] },
  quake: { beats: [90, 40, 160, 60, 90, 80, 40] },
  battle: { beats: [22, 110, 34] },
  'new-turn': { beats: [16, 100, 16] },
  founded: { beats: [18, 80, 40] },
  peace: { beats: [14, 140, 14] },
  warning: { beats: [30, 70, 30] },
  war: { beats: [50, 90, 50, 90, 90] },
  era: { beats: [20, 80, 30, 80, 60] },
  triumph: { beats: [20, 60, 20, 60, 70] },
  loss: { beats: [110, 90, 60] },
  wonder: { beats: [35, 50, 25, 60, 90] },
  victory: { beats: [25, 60, 25, 60, 25, 60, 120] },
  defeat: { beats: [130, 120, 80] },
};

const length = (beats: readonly number[]): number => beats.reduce((a, b) => a + b, 0);
/** Until when a big moment may not be cut short by a small one. */
let busy = 0;
let last = 0;
const GAP = 45;

export function feel(name: Feeling): void {
  const level = settings().touch;
  const { small, beats } = FEELINGS[name];
  const now = performance.now();
  if (!canVibrate || level === 'off' || (small && level === 'big') || document.hidden) return;
  if (small && (now < busy || now < last + GAP)) return;
  last = now;
  if (!small) busy = now + length(beats);
  if (iphone) pulse(beats);
  // Browsers refuse until the first touch, and complain about it.
  else if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate([...beats]);
}

let timers: ReturnType<typeof setTimeout>[] = [];
/** An iPhone has taps of three strengths in place of longer and shorter ones. */
function pulse(beats: readonly number[]): void {
  for (const t of timers) clearTimeout(t);
  timers = beats.flatMap((ms, i) => {
    if (i % 2) return [];
    const style = ms < 13 ? ImpactStyle.Light : ms < 35 ? ImpactStyle.Medium : ImpactStyle.Heavy;
    return [setTimeout(() => void Haptics.impact({ style }).catch(() => {}), length(beats.slice(0, i)))];
  });
}

/**
 * The one feeling that goes with the sounds of a match. A new turn gets that of its most important news.
 * `played` means the map shows battles blow by blow, and each blow is felt then.
 */
export function feelingFor(cues: readonly Cue[], played: boolean): Feeling | null {
  const felt = cues.flatMap((cue): Feeling[] => {
    if (cue === 'battle-steel' || cue === 'battle-guns') return played ? [] : ['battle'];
    return cue === 'met' || cue === 'learned' || cue === 'built' ? [] : [cue];
  });
  return felt.find((f) => f !== 'new-turn') ?? felt[0] ?? null;
}
export function feelCues(cues: readonly Cue[], played: boolean): void {
  const feeling = feelingFor(cues, played);
  if (feeling) feel(feeling);
}

/** Call once. Every button and slider gets the lightest tick there is. */
export function listenForTouch(): void {
  if (!canVibrate) return;
  document.addEventListener(
    'click',
    (e) => {
      const button = e.target instanceof Element ? e.target.closest('button') : null;
      if (button && !button.disabled && !button.classList.contains('backdrop')) feel('tap');
    },
    { capture: true },
  );
  document.addEventListener('input', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range') feel('tap');
  });
}
