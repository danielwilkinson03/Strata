import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  CIV_IDS,
  createMatch,
  deserialize,
  effectsOf,
  foundersOf,
  type GameState,
  GIFTS,
  heirsOf,
  nextSuccession,
  parseAction,
  previewFight,
  prowessUnder,
  quarterOf,
  REIGNS,
  RULERS,
  type RulerId,
  rulersOf,
  SPEEDS,
  type SpeedId,
  seededRng,
  serialize,
  successionTurns,
  viewFor,
} from '../src/index.ts';
import { defenceOf, heirNotice } from '../src/society.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

/** A quiet world, with everyone's first ruler, on the last turn of the first quarter. */
function eve(): { s: GameState; first: number } {
  const { state: s } = arena([]);
  const first = successionTurns(s.turnLimit)[0]!;
  s.turn = first;
  for (const p of s.players) p.society.reigns = [{ ruler: foundersOf(p.civ)[0]!, stage: 0, from: 1 }];
  return { s, first };
}
const leader = (s: GameState, seat: number) => s.players[seat]!.society.reigns.at(-1)!;

describe('the rulers there are', () => {
  it('are enough for every country, and each good at something else', () => {
    for (const civ of CIV_IDS) {
      const all = rulersOf(civ);
      expect(all, civ).toHaveLength(REIGNS + 1);
      expect(new Set(all.map((r) => RULERS[r].gift)).size, civ).toBe(all.length);
    }
  });
  it('bring something in every quarter, and never less than before', () => {
    const size = (v: unknown): number =>
      typeof v === 'number' ? v : Object.values(v as object).reduce((n: number, x) => n + size(x), 0);
    for (const [id, gift] of Object.entries(GIFTS)) {
      const all = Array.from({ length: REIGNS }, (_, n) =>
        size([gift.effects[n], 'prowess' in gift ? gift.prowess[n] : {}]),
      );
      expect(
        all.every((n, i) => n > 0 && n >= (all[i - 1] ?? 0)),
        id,
      ).toBe(true);
    }
  });
});

describe('when rulers change', () => {
  it('is after each quarter, at every speed', () => {
    for (const speed of Object.keys(SPEEDS) as SpeedId[]) {
      const limit = SPEEDS[speed].turns;
      const turns = successionTurns(limit);
      expect(turns).toHaveLength(REIGNS - 1);
      turns.forEach((t, i) => {
        expect([quarterOf(t, limit), quarterOf(t + 1, limit)]).toEqual([i, i + 1]);
        expect(nextSuccession(t, limit)).toBe(t);
      });
      expect(nextSuccession(turns.at(-1)! + 1, limit)).toBeNull();
      expect(quarterOf(limit, limit)).toBe(REIGNS - 1);
    }
  });

  it('happens to everyone at once, with a warning first', () => {
    const { s, first } = eve();
    s.turn = first - heirNotice(s.speed);
    endTurn(s);
    for (const p of s.players)
      expect(p.events.filter((e) => e.type === 'heirs')).toMatchObject([{ on: first }]);
    while (s.turn < first) endTurn(s);
    expect(s.players.every((p) => p.society.reigns.length === 1)).toBe(true);
    endTurn(s);
    for (const p of s.players) expect(leader(s, p.seat)).toMatchObject({ stage: 1, from: first + 1 });
    endTurn(s);
    expect(s.players.every((p) => p.society.reigns.length === 2)).toBe(true);
  });

  it('follows the choice, or else the first in line, and offers whoever was passed over again', () => {
    const { s } = eve();
    const [a, b] = heirsOf(s.players[0]!.civ, s.players[0]!.society.reigns) as [RulerId, RulerId];
    expect(act(s, 0, { type: 'heir', ruler: a }).ok).toBe(true);
    expect(act(s, 0, { type: 'heir', ruler: b }).ok).toBe(true);
    const other = heirsOf(s.players[1]!.civ, s.players[1]!.society.reigns)[0];
    endTurn(s);
    expect(leader(s, 0).ruler).toBe(b);
    expect(leader(s, 1).ruler).toBe(other);
    expect(s.players[0]!.society.heir).toBeNull();
    expect(heirsOf(s.players[0]!.civ, s.players[0]!.society.reigns)).toContain(a);
    // The other founder waits until last.
    const { civ } = s.players[0]!;
    expect(heirsOf(civ, s.players[0]!.society.reigns)).not.toContain(foundersOf(civ)[1]);
  });

  it('leaves someone to choose from at every succession', () => {
    for (const civ of CIV_IDS)
      for (const founder of foundersOf(civ))
        for (const pick of [0, 1]) {
          const reigns = [{ ruler: founder }];
          while (reigns.length < REIGNS) {
            const heirs = heirsOf(civ, reigns);
            expect(heirs).toHaveLength(2);
            reigns.push({ ruler: heirs[pick]! });
          }
          expect(new Set(reigns.map((r) => r.ruler)).size).toBe(REIGNS);
        }
  });

  it('gives a bot the name of its new ruler, and leaves people theirs', () => {
    const { s } = eve();
    s.players[1]!.kind = 'bot';
    s.players[1]!.name = RULERS[leader(s, 1).ruler].name;
    endTurn(s);
    expect(s.players[1]!.name).toBe(RULERS[leader(s, 1).ruler].name);
    expect(s.players[0]!.name).toBe('Ann');
  });

  it('skips countries that are out, and tells only those who met', () => {
    const { s } = eve();
    s.players[0]!.met = [1];
    s.players[4]!.alive = false;
    endTurn(s);
    expect(s.players[4]!.society.reigns).toHaveLength(1);
    const heard = s.players[0]!.events.flatMap((e) => (e.type === 'ruler' ? [e.seat] : []));
    expect(heard).toEqual([0, 1]);
  });
});

describe('what rulers do', () => {
  it('replaces what the last one brought', () => {
    const { s } = eve();
    const p = s.players[0]!;
    Object.assign(p, { civ: 'france' });
    p.society.reigns = [{ ruler: 'louis-xiv', stage: 0, from: 1 }];
    const before = effectsOf(p, s.turn, []);
    expect(before.everywherePercent.science).toBe(GIFTS.learning.effects[0]!.everywherePercent.science);
    expect(act(s, 0, { type: 'heir', ruler: 'philip-ii' }).ok).toBe(true);
    endTurn(s);
    const after = effectsOf(p, s.turn, []);
    expect(after.everywherePercent.science).toBe(0);
    expect(after.defence).toBe(GIFTS.bulwark.effects[1]!.defence);
    expect(defenceOf(p, s.turn, [])).toBe(after.defence);
  });

  it('adds to what soldiers are good at, in the preview too', () => {
    expect(prowessUnder('aztec', { ruler: 'ahuitzotl', stage: 3, from: 1 })).toEqual({
      attack: 5 + 7,
      defend: 0,
      home: 0,
    });
    const fight = (reign: boolean) => {
      const { state } = arena([
        { type: 'warrior', owner: 0, at: 1000 },
        { type: 'warrior', owner: 1, at: 1001 },
      ]);
      war(state, 0, 1);
      if (reign) state.players[1]!.society.reigns = [{ ruler: 'philip-ii', stage: 3, from: 1 }];
      state.tiles[1001]!.o = 1;
      syncVision(state);
      const view = viewFor(state, 0);
      return previewFight(view, view.units.find((u) => u.id === 'u0')!, 1001);
    };
    expect(fight(true)).not.toEqual(fight(false));
  });
});

describe('fair play', () => {
  it('accepts only someone in line, on the open turn, before confirming, and for oneself', () => {
    const { s } = eve();
    const p = s.players[0]!;
    const no = (error: string) => ({ ok: false, error });
    const [heir] = heirsOf(p.civ, p.society.reigns);
    expect(act(s, 0, { type: 'heir', ruler: leader(s, 0).ruler })).toEqual(no('not-allowed'));
    expect(act(s, 0, { type: 'heir', ruler: foundersOf(p.civ)[1]! })).toEqual(no('not-allowed'));
    expect(act(s, 0, { type: 'heir', ruler: heirsOf(s.players[1]!.civ, [])[0]! })).toEqual(no('not-allowed'));
    for (const ruler of [null, 'nobody', 'constructor', 3])
      expect(parseAction({ type: 'heir', ruler })).toBeNull();
    s.turn = successionTurns(s.turnLimit).at(-1)! + 1;
    expect(act(s, 0, { type: 'heir', ruler: heir! })).toEqual(no('not-allowed'));
    s.turn = 5;
    act(s, 0, { type: 'confirm' });
    expect(act(s, 0, { type: 'heir', ruler: heir! })).toEqual(no('already-confirmed'));
    expect(p.society.heir).toBeNull();
    expect(s.players.slice(1).every((o) => o.society.heir === null)).toBe(true);
  });

  it('never shows whom a rival has chosen', () => {
    const { s } = eve();
    const before = JSON.stringify(viewFor(s, 0));
    const p = s.players[1]!;
    act(s, 1, { type: 'heir', ruler: heirsOf(p.civ, p.society.reigns)[1]! });
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
  });

  it('starts only under a founder of the country', () => {
    const start = (ruler?: RulerId) =>
      leader(
        createMatch(
          { speed: 'blitz', seats: [{ kind: 'human', name: 'A', civ: 'rome', ruler }] },
          seededRng(1),
        ),
        0,
      ).ruler;
    expect([start(), start('trajan'), start('hadrian'), start('solon')]).toEqual([
      'augustus',
      'trajan',
      'augustus',
      'augustus',
    ]);
  });
});

describe('bots', () => {
  it('choose shortly before a succession, and never for a person they stand in for', () => {
    const { s, first } = eve();
    s.cities.a = { ...city('a', 0, 1000), size: 5, capital: true };
    s.tiles[1000]!.o = 0;
    syncVision(s);
    const choices = (mode: 'play' | 'cover') =>
      planTurn(viewFor(s, 0), seededRng(1), mode).filter((a) => a.type === 'heir');
    expect(choices('play')).toHaveLength(1);
    expect(choices('cover')).toHaveLength(0);
    s.turn = first - heirNotice(s.speed);
    expect(choices('play')).toHaveLength(0);
  });
});

describe('a match that began before there were rulers', () => {
  const load = () => {
    const file = new URL('./fixtures/match-v19.json.gz', import.meta.url);
    return deserialize(gunzipSync(readFileSync(file)).toString());
  };
  it('goes on under the leader each country had, and joins in at the next succession', () => {
    const s = load();
    for (const p of s.players) {
      expect(leader(s, p.seat)).toEqual({ ruler: foundersOf(p.civ)[0], stage: 1, from: 1 });
      if (p.kind === 'bot') expect(p.name).toBe(RULERS[leader(s, p.seat).ruler].name);
    }
    playTo(s, successionTurns(s.turnLimit)[1]! + 1);
    for (const p of s.players) if (p.alive) expect(p.society.reigns.map((r) => r.stage)).toEqual([1, 2]);
  });
  it('knows the first ruler of every country', () => {
    const old = JSON.parse(serialize(newMatch(0)));
    for (const civ of CIV_IDS) {
      const saved = structuredClone(old);
      saved.version = 19;
      for (const p of saved.players) {
        p.civ = civ;
        delete p.society.reigns;
        delete p.society.heir;
      }
      expect(leader(deserialize(JSON.stringify(saved)), 0).ruler, civ).toBe(foundersOf(civ)[0]);
    }
  });
});
