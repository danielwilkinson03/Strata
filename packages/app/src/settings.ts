import { useSyncExternalStore } from 'react';
import { recall, remember } from './ui/storage.ts';

export interface Settings {
  text: 'normal' | 'large' | 'largest';
  /** Stronger outlines and brighter text. */
  contrast: boolean;
  /** No sliding or pulsing. The phone's own "remove animations" setting does the same. */
  calm: boolean;
  /** Simpler map graphics, for an older phone or a longer battery life. */
  light: boolean;
  /** Clouds, rain, snow and seasons on the map. */
  weather: boolean;
  /** Day turns into night on the map. */
  night: boolean;
  /** Shows how smoothly the map moves. */
  speed: boolean;
  /** How much the phone vibrates: with everything, only with big moments, or not at all. */
  touch: 'all' | 'big' | 'off';
  tips: boolean;
  /** Ask before ending a turn that still has something waiting. */
  askEnd: boolean;
}
export const DEFAULTS: Settings = {
  text: 'normal',
  contrast: false,
  calm: false,
  light: false,
  weather: true,
  night: true,
  speed: false,
  touch: 'all',
  tips: true,
  askEnd: true,
};
const TOUCH: readonly Settings['touch'][] = ['all', 'big', 'off'];
const SIZES: Record<Settings['text'], string> = { normal: '16px', large: '18.5px', largest: '21px' };

/** Keeps only settings this version knows, so an old or damaged save cannot break the app. */
export function cleanSettings(saved: unknown): Settings {
  const from = (typeof saved === 'object' && saved ? saved : {}) as Partial<Settings>;
  const flag = (k: Exclude<keyof Settings, 'text' | 'touch'>) =>
    typeof from[k] === 'boolean' ? from[k] : DEFAULTS[k];
  return {
    text: from.text && Object.hasOwn(SIZES, from.text) ? from.text : DEFAULTS.text,
    contrast: flag('contrast'),
    calm: flag('calm'),
    light: flag('light'),
    weather: flag('weather'),
    night: flag('night'),
    speed: flag('speed'),
    touch: TOUCH.includes(from.touch!) ? from.touch! : DEFAULTS.touch,
    tips: flag('tips'),
    askEnd: flag('askEnd'),
  };
}

let current = cleanSettings(recall('settings', null));
const listeners = new Set<() => void>();

export const settings = (): Settings => current;
export function changeSettings(change: Partial<Settings>): void {
  current = { ...current, ...change };
  remember('settings', current);
  applySettings();
  for (const l of listeners) l();
}
export function applySettings(): void {
  const root = document.documentElement;
  root.style.fontSize = SIZES[current.text];
  root.toggleAttribute('data-contrast', current.contrast);
  root.toggleAttribute('data-calm', current.calm);
}
export const useSettings = (): Settings =>
  useSyncExternalStore((on) => {
    listeners.add(on);
    return () => listeners.delete(on);
  }, settings);
