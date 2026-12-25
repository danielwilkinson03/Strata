import { type CivId, ERAS, type View } from '@strata/engine';
import { themeOf, versionIn } from './themes.ts';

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
  /** Comes first about half the time. */
  favourite?: string;
}

export const TITLE: Playlist = { lead: 'title', pieces: ['title'] };

/** Played over the film of a finished wonder. */
export const WONDER_PIECE = 'wonder';

/** Played over the story of a finished match. */
export const STORY: Playlist = { lead: 'new-world-largo', pieces: ['new-world-largo'] };

/** The era from which war sounds modern. */
const GUNS = ERAS.findIndex((e) => e.id === 'industrial');

/**
 * What may play in a match: the tune of the player's own country, the music of the era, and in peace the tunes of the
 * countries they have met. All are in the style of the player's own era, so they tell nothing about a rival. At war,
 * the war music comes first and then takes turns with the rest.
 */
export function playlistFor(era: number, atWar: boolean, civ: CivId, met: readonly CivId[]): Playlist {
  const [first, second] = BY_ERA[ERAS[era]!.id] as readonly [string, string];
  const [own, ...guests] = [civ, ...met].map((c) => themeOf(c, versionIn(era)));
  if (atWar) {
    const lead = era >= GUNS ? 'guns-of-war' : 'drums-of-war';
    return { lead, pieces: [lead, own!, first, second] };
  }
  return {
    lead: null,
    favourite: own!,
    pieces: [own!, first, ...guests.slice(0, 1), second, ...guests.slice(1)],
  };
}

/** The same music, but starting with the country's own tune, for the moment when its orchestra has grown. */
export const grown = (playlist: Playlist, era: number, civ: CivId): Playlist => ({
  ...playlist,
  lead: themeOf(civ, versionIn(era)),
});

/** The countries whose tunes a player may hear besides their own. */
export const metBy = ({ players, seat }: Pick<View, 'players' | 'seat'>): CivId[] =>
  players.filter((p) => p.met && p.seat !== seat).map((p) => p.civ);

/** Where a playlist starts. Varied, so someone who plays one turn a day does not always hear the same piece. */
export const firstTrack = ({ lead, pieces, favourite }: Playlist): string =>
  lead ?? (favourite && Math.random() < 0.5 ? favourite : pieces[Math.floor(Math.random() * pieces.length)]!);

/** The piece after this one. A playlist runs in order and starts again. */
export const nextTrack = ({ pieces }: Playlist, last: string): string =>
  pieces[(pieces.indexOf(last) + 1) % pieces.length]!;

/** Whether a piece already playing suits a new playlist, so it need not be cut short. */
export const fits = ({ lead, pieces }: Playlist, playing: string): boolean =>
  lead ? playing === lead : pieces.includes(playing);
