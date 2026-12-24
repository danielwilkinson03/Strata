import type { View } from '@strata/engine';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { feelCues } from '../touch.ts';
import { cuesFor } from './cues.ts';
import { sound, type Volumes } from './sound.ts';
import { playlistFor, TITLE } from './tracks.ts';

/** Plays the title music while the start screens are open. */
export function useTitleMusic(playing: boolean): void {
  useEffect(() => {
    if (playing) sound.setMusic(TITLE);
  }, [playing]);
}

/**
 * Plays the music and effects of a match, and lets the phone vibrate with them. `films` tells whether the map plays
 * back turns and films wonders, which have sounds and vibrations of their own.
 */
export function useMatchSound(view: View, films: () => boolean): void {
  const latest = useRef(films);
  latest.current = films;
  const before = useRef<View | null>(null);
  useEffect(() => {
    const filmed = latest.current();
    const cues = cuesFor(before.current, view, filmed);
    before.current = view;
    if (cues[0] === 'order' || cues[0] === 'end-turn') sound.tap(cues[0]);
    else sound.tell(cues);
    feelCues(cues, filmed);
  }, [view]);
  useEffect(() => () => sound.hush(), []);
  const { era } = view.you;
  const atWar = !view.ending && view.players.some((p) => p.atWar && p.alive);
  useEffect(() => sound.setMusic(playlistFor(era, atWar)), [era, atWar]);
}

export const useVolumes = (): Volumes => useSyncExternalStore(sound.subscribe, sound.getVolumes);
