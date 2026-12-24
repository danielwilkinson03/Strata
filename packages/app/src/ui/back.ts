import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useEffect, useRef } from 'react';

/** What "back" should do right now. The newest screen answers first. */
const handlers: (() => void)[] = [];

export function goBack(): boolean {
  const newest = handlers.at(-1);
  newest?.();
  return !!newest;
}

/** While this component is on screen, Android's back gesture and the Escape key call `handler`. */
export function useBack(handler: () => void): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    const mine = () => latest.current();
    handlers.push(mine);
    return () => {
      handlers.splice(handlers.indexOf(mine), 1);
    };
  }, []);
}

/** Call once. iPhones have no back button, so nothing depends on it: every screen also has its own. */
export function listenForBack(): void {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') goBack();
  });
  if (Capacitor.getPlatform() === 'android')
    void App.addListener('backButton', () => {
      if (!goBack()) void App.minimizeApp();
    });
}
