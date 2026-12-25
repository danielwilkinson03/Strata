import { ERAS } from '@strata/engine';

type EraId = (typeof ERAS)[number]['id'];

/** Two pieces for each era. The files are made from the scores in tools/audio. */
const BY_ERA: Record<EraId, readonly string[]> = {
  ancient: ['first-fires', 'river-valley'],
  classical: ['marble', 'legion-road'],
  medieval: ['market-day', 'cloister'],
  renaissance: ['greensleeves', 'bach-prelude'],
  industrial: ['ode-to-joy', 'new-world-largo'],
  modern: ['jupiter-hymn', 'boulevards'],
  atomic: ['open-road', 'cold-light'],
  information: ['signals', 'glass-towers'],
  future: ['among-the-stars', 'long-horizon'],
};

export interface Playlist {
  /** Starts at once when this playlist takes over. Without one, any piece may come first. */
  lead: string | null;
  pieces: readonly string[];
}

export const TITLE: Playlist = { lead: 'title', pieces: ['title'] };

/** Played over the film of a finished wonder. */
export const WONDER_PIECE = 'wonder';

/** Played over the story of a finished match. */
export const STORY: Playlist = { lead: 'new-world-largo', pieces: ['new-world-largo'] };

/** The era from which war sounds modern. */
const GUNS = ERAS.findIndex((e) => e.id === 'industrial');

/** What may play in a match. At war, the war music comes first and then takes turns with the era's own. */
export function playlistFor(era: number, atWar: boolean): Playlist {
  const own = BY_ERA[ERAS[era]!.id];
  if (!atWar) return { lead: null, pieces: own };
  const lead = era >= GUNS ? 'guns-of-war' : 'drums-of-war';
  return { lead, pieces: [lead, ...own] };
}

/** Where a playlist starts. Varied, so someone who plays one turn a day does not always hear the same piece. */
export const firstTrack = ({ lead, pieces }: Playlist): string =>
  lead ?? pieces[Math.floor(Math.random() * pieces.length)]!;

/** The piece after this one. A playlist runs in order and starts again. */
export const nextTrack = ({ pieces }: Playlist, last: string): string =>
  pieces[(pieces.indexOf(last) + 1) % pieces.length]!;

/** Whether a piece already playing suits a new playlist, so it need not be cut short. */
export const fits = ({ lead, pieces }: Playlist, playing: string): boolean =>
  lead ? playing === lead : pieces.includes(playing);
