import { type CivId, ERAS } from '@strata/engine';
import { recall, remember } from '../ui/storage.ts';

/** Each country's tune is recorded four times. The first is for one player, the last for a full orchestra and choir. */
export const VERSIONS = 4;
/** Which recording belongs to each era. */
const BY_ERA: Record<(typeof ERAS)[number]['id'], number> = {
  ancient: 1,
  classical: 1,
  medieval: 2,
  renaissance: 2,
  industrial: 3,
  modern: 3,
  atomic: 4,
  information: 4,
  future: 4,
};
export const versionIn = (era: number): number => BY_ERA[ERAS[era]!.id];
export const themeOf = (civ: CivId, version: number): string => `${civ}-${version}`;

const KEPT = 20;
type Heard = [match: string, version: number][];
/**
 * Notes which version a match has reached, and tells whether that is a later one than this phone last played there.
 * Most turns end while the app is closed, so this has to outlast it.
 */
export function hasGrown(match: string, version: number): boolean {
  const saved = recall<Heard>('tunes', []);
  const all = Array.isArray(saved) ? saved : [];
  const last = all.find(([m]) => m === match)?.[1];
  if (last !== version)
    remember('tunes', [[match, version], ...all.filter(([m]) => m !== match)].slice(0, KEPT));
  return last !== undefined && version > last;
}

/** The first era that uses a version, such as "Medieval". */
export const versionName = (version: number): string =>
  ERAS[ERAS.findIndex((_, era) => versionIn(era) === version)]!.name.replace(' Era', '');

const wiki = (page: string) => `https://en.wikipedia.org/wiki/${page}`;

/** Tunes that are older than Strata. The rest were written for it, and are not real old music. */
export const OLD_TUNES: Partial<Record<CivId, { about: string; source: string }>> = {
  england: {
    about: 'Bonny at Morn, a song from Northumberland printed in 1882',
    source: wiki('Northumbrian_Minstrelsy'),
  },
  greece: {
    about:
      'The song of Seikilos, carved in stone in the 1st or 2nd century, with an answer written for Strata',
    source: wiki('Seikilos_epitaph'),
  },
  japan: { about: 'Sakura Sakura, a town song of the Edo period', source: wiki('Sakura_Sakura') },
  china: {
    about: 'Mo Li Hua, a song about jasmine usually dated to the 18th century',
    source: wiki('Mo_Li_Hua'),
  },
  korea: { about: 'Arirang, a folk song in the version known since a film of 1926', source: wiki('Arirang') },
  france: {
    about: 'À la claire fontaine, an old folk song, with a middle written for Strata',
    source: 'https://fr.wikipedia.org/wiki/%C3%80_la_claire_fontaine',
  },
  russia: {
    about: 'The Birch Tree, a folk song that Tchaikovsky used too, with a middle written for Strata',
    source: 'https://www.mfiles.co.uk/scores/the-birch-tree.htm',
  },
  america: { about: 'Simple Gifts, a Shaker song of 1848', source: wiki('Simple_Gifts') },
};
