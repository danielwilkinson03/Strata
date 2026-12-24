/** What is different when Strata runs as a web page instead of an installed app. iPhones use it this way. */
import { Capacitor } from '@capacitor/core';

export const IN_BROWSER = !Capacitor.isNativePlatform();
/** iPads call themselves Macs, but no Mac has a touch screen. */
export const ON_IPHONE =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
/** Opened from its own icon on the home screen. iPhones only allow notifications then. */
export const ON_HOME_SCREEN =
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

/** What the helper in public/sw.js tells the page. */
export interface FromHelper {
  strata: 'tapped' | 'arrived' | 'old';
  match: string;
  /** 'chat' when it is about messages. */
  about?: string;
  title: string;
}

export const HELPER = '/sw.js';
const RELOADED = 'strata.reloaded';
/**
 * Gets the newest version. Never twice within a minute, so that a fault cannot trap the player in a loop, and never
 * without a connection, because the game that is open may still work.
 */
async function renew(): Promise<void> {
  if (Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) < 60_000) return;
  const reachable = await fetch('/files.json', { cache: 'no-store' }).catch(() => null);
  if (!reachable?.ok) return;
  sessionStorage.setItem(RELOADED, String(Date.now()));
  location.reload();
}

/** Call once. Lets the page open without a connection, and replaces it when a release has removed its files. */
export function startHelper(): void {
  if (!IN_BROWSER || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.register(HELPER).catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e: MessageEvent<FromHelper>) => {
    if (e.data?.strata === 'old') void renew();
  });
  window.addEventListener('vite:preloadError', () => void renew());
}
