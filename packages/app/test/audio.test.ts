import { CIV_IDS, ERAS, type GameEvent, viewFor } from '@strata/engine';
import { describe, expect, it, vi } from 'vitest';
import { act, newMatch, playTo } from '../../engine/test/helpers.ts';
import { CUES, cuesFor } from '../src/audio/cues.ts';
import { hasGrown, OLD_TUNES, themeOf, VERSIONS, versionIn, versionName } from '../src/audio/themes.ts';
import {
  firstTrack,
  fits,
  grown,
  metBy,
  nextTrack,
  playlistFor,
  TITLE,
  WONDER_PIECE,
} from '../src/audio/tracks.ts';

const files = Object.keys(import.meta.glob('../public/audio/*/*.mp3'));
const names = (folder: string) =>
  files.filter((f) => f.includes(`/${folder}/`)).map((f) => f.split('/').at(-1)!.replace('.mp3', ''));

describe('music', () => {
  const used = new Set(
    ERAS.flatMap((_, era) =>
      [false, true].flatMap((atWar) => playlistFor(era, atWar, 'egypt', CIV_IDS).pieces),
    ).concat(TITLE.pieces, WONDER_PIECE),
  );
  it('has a recording for every piece and effect, and no unused files', () => {
    expect(names('music').sort()).toEqual([...used].sort());
    expect(names('effects').sort()).toEqual([...CUES].sort());
  });
  it('gives each era its own music and moves through all of it', () => {
    expect(new Set(ERAS.map((_, era) => playlistFor(era, false, 'egypt', []).pieces.join())).size).toBe(
      ERAS.length,
    );
    const war = playlistFor(0, true, 'egypt', []);
    const heard = [firstTrack(war)];
    while (heard.length < 5) heard.push(nextTrack(war, heard.at(-1)!));
    expect(heard).toEqual(['drums-of-war', 'egypt-1', 'first-fires', 'river-valley', 'drums-of-war']);
  });
  it('changes for a new war, but lets a piece finish when it still suits', () => {
    const list = (era: number, atWar: boolean) => playlistFor(era, atWar, 'egypt', []);
    expect(fits(list(0, true), 'first-fires')).toBe(false);
    expect(fits(list(0, false), 'drums-of-war')).toBe(false);
    expect(fits(list(0, false), 'first-fires')).toBe(true);
    expect(fits(list(1, false), 'first-fires')).toBe(false);
    // The country's tune is the same in both eras.
    expect(fits(list(1, false), 'egypt-1')).toBe(true);
  });
  it('lets a country’s tune grow through the eras, and starts with it when it has', () => {
    const versions = ERAS.map((_, era) => versionIn(era));
    expect(versions).toEqual(versions.toSorted());
    expect(new Set(versions).size).toBe(VERSIONS);
    expect(versionName(2)).toBe('Medieval');
    const medieval = playlistFor(2, false, 'japan', []);
    expect(medieval.pieces).toContain('japan-2');
    expect(firstTrack(grown(medieval, 2, 'japan'))).toBe('japan-2');
    expect(firstTrack(grown(playlistFor(6, true, 'japan', []), 6, 'japan'))).toBe('japan-4');
  });
  it('notices growth that happened while the app was closed, once for each match', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
    });
    expect(hasGrown('one', 2)).toBe(false);
    expect(hasGrown('two', 1)).toBe(false);
    expect(hasGrown('one', 3)).toBe(true);
    expect(hasGrown('one', 3)).toBe(false);
    // A new practice match starts over.
    expect(hasGrown('one', 1)).toBe(false);
    expect(hasGrown('one', 2)).toBe(true);
    vi.unstubAllGlobals();
  });
  it('plays the tunes of countries the player has met, and of nobody else', () => {
    const state = newMatch(5);
    const own = state.players[0]!.civ;
    const heard = () => playlistFor(0, false, own, metBy(viewFor(state, 0))).pieces;
    expect(heard()).toHaveLength(3);
    state.players[0]!.met.push(2);
    state.players[2]!.met.push(0);
    expect(heard()).toHaveLength(4);
    expect(heard()).toContain(themeOf(state.players[2]!.civ, 1));
    expect(new Set(heard()).size).toBe(4);
  });
  it('gives a source for every tune that is older than the game', () => {
    for (const tune of Object.values(OLD_TUNES)) expect(tune.source).toMatch(/^https:/);
  });
});

describe('sound effects', () => {
  const start = () => {
    const state = newMatch(5);
    return { state, before: viewFor(state, 0) };
  };
  const news = (events: object[]) => {
    const { state, before } = start();
    state.players[0]!.events = events.map((e) => ({ turn: 1, ...e }) as GameEvent);
    state.turn = 2;
    return cuesFor(before, viewFor(state, 0));
  };

  it('stays quiet when a match is opened or nothing changed', () => {
    const { state, before } = start();
    expect(cuesFor(null, before)).toEqual([]);
    expect(cuesFor(before, viewFor(state, 0))).toEqual([]);
  });
  it('answers an order and the end of a turn once', () => {
    const { state, before } = start();
    const unit = before.units.find((u) => u.owner === 0)!;
    act(state, 0, { type: 'order', unit: unit.id, order: { do: 'wait' } });
    const ordered = viewFor(state, 0);
    expect(cuesFor(before, ordered)).toEqual(['order']);
    act(state, 0, { type: 'confirm' });
    const confirmed = viewFor(state, 0);
    expect(cuesFor(ordered, confirmed)).toEqual(['end-turn']);
    expect(cuesFor(confirmed, viewFor(state, 0))).toEqual([]);
  });
  it('plays the most important news of a new turn, and no more than two pieces of it', () => {
    expect(news([])).toEqual(['new-turn']);
    expect(
      news([
        { type: 'learned', tech: 'mining' },
        { type: 'learned', tech: 'mining' },
      ]),
    ).toEqual(['new-turn', 'learned']);
    expect(
      news([
        { type: 'met', seat: 1 },
        { type: 'learned', tech: 'mining' },
        { type: 'era', era: 1 },
        { type: 'war', seat: 1, byMe: false },
      ]),
    ).toEqual(['new-turn', 'era', 'war']);
  });
  it('fires guns only when a unit in the battle has them', () => {
    const fight = (mine: string | null, theirs: string | null) =>
      news([{ type: 'fight', at: 0, mine, theirs, seat: 1, dealt: 1, taken: 1, won: false, lost: false }])[1];
    expect(fight('warrior', null)).toBe('battle-steel');
    expect(fight('musketeer', 'warrior')).toBe('battle-guns');
    expect(fight(null, 'cannon')).toBe('battle-guns');
  });
  it('tells a win from a loss, once', () => {
    const { state, before } = start();
    state.ending = { reason: 'time', winner: 0, scores: [5, 4, 3, 2, 1] };
    const over = viewFor(state, 0);
    expect(cuesFor(before, over)).toEqual(['victory']);
    expect(cuesFor(before, viewFor(state, 1))).toEqual(['defeat']);
    expect(cuesFor(over, viewFor(state, 0))).toEqual([]);
  });
  it("celebrates your own wonder, not a rival's", () => {
    expect(news([{ type: 'wonder-built', wonder: 'petra', seat: 0 }])).toEqual(['new-turn', 'triumph']);
    expect(news([{ type: 'wonder-built', wonder: 'petra', seat: 1 }])).toEqual(['new-turn']);
  });
  it('leaves a wonder to its film, which has music of its own', () => {
    const { state, before } = start();
    state.players[0]!.events = [{ turn: 1, type: 'wonder-built', wonder: 'petra', seat: 0 }];
    state.turn = 2;
    expect(cuesFor(before, viewFor(state, 0), true)).toEqual(['new-turn']);
  });
  it('makes no sound for what rivals plan or do out of sight', () => {
    const state = newMatch(5, 3);
    playTo(state, 30);
    const before = viewFor(state, 0);
    for (const u of Object.values(state.units))
      if (u.owner !== 0) act(state, u.owner, { type: 'order', unit: u.id, order: { do: 'wait' } });
    for (const seat of [1, 2, 3, 4]) {
      state.players[seat]!.events.push({ turn: 30, type: 'covered' });
      act(state, seat, { type: 'confirm' });
    }
    expect(cuesFor(before, viewFor(state, 0))).toEqual([]);
  });
});
