import {
  createMatch,
  distance,
  makeUnit,
  nextStep,
  runStep,
  seededRng,
  type View,
  viewFor,
} from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { aftermath } from '../src/map/nature.ts';
import { follows, type Moment, momentOf, scenesBetween } from '../src/map/playback.ts';

/** Plays bots for some turns and hands over each seat's views before and after every turn. */
function watch(turns: number, seed: number, check: (before: View, after: View) => void): void {
  const rng = seededRng(seed);
  const state = createMatch({ speed: 'blitz', seats: [] }, rng);
  let old = state.players.map((p) => structuredClone(viewFor(state, p.seat)));
  while (state.turn <= turns && !state.ending) {
    const { turn } = state;
    while (state.turn === turn && !state.ending) runStep(state, nextStep(state)!, rng);
    const now = state.players.map((p) => structuredClone(viewFor(state, p.seat)));
    now.forEach((v, seat) => {
      check(old[seat]!, v);
    });
    old = now;
  }
}

describe('playing back a turn', () => {
  it('shows every unit that moved, came or went, and nothing the player was not sent', () => {
    let moves = 0;
    let fights = 0;
    watch(99, 5, (a, b) => {
      const before = momentOf(a);
      expect(follows(before, b)).toBe(true);
      const scenes = scenesBetween(before, b);
      const sent = new Set([...a.units, ...b.units].map((u) => u.id));
      const was = new Map(a.units.map((u) => [u.id, u.at]));
      const is = new Map(b.units.map((u) => [u.id, u.at]));
      const moved = scenes.flatMap((s) => s.moves);
      const gone = scenes.flatMap((s) => s.gone.map((g) => g.id));
      const fresh = scenes.flatMap((s) => s.fresh);
      const launched = scenes.flatMap((s) => s.launched);
      for (const id of [...moved.map((m) => m.id), ...gone, ...fresh]) expect(sent.has(id)).toBe(true);
      for (const [id, at] of was) {
        // A nuclear weapon that was launched is shown flying, and never as a unit that went away.
        if (!is.has(id)) expect([...gone, ...launched].filter((g) => g === id)).toHaveLength(1);
        // A general who was driven off leaves one place and turns up in another.
        else if (gone.includes(id)) expect(fresh).toContain(id);
        else if (is.get(id) !== at) expect(moved.find((m) => m.id === id)?.path.at(-1)).toBe(is.get(id));
      }
      for (const id of is.keys()) if (!was.has(id)) expect(fresh).toContain(id);
      // Fights are only ever those in the player's own news.
      const told = b.you.events.flatMap((e) => (e.type === 'fight' && e.turn === a.turn ? [e.at] : []));
      const shown = scenes.flatMap((s) => s.fights);
      expect(shown.map((f) => f.at).sort()).toEqual(told.sort());
      for (const f of shown)
        if (f.attacker) {
          expect(was.has(f.attacker.id)).toBe(true);
          if (!f.ranged) expect(distance(b.grid, f.attacker.from, f.at)).toBe(1);
        }
      moves += moved.length;
      fights += shown.length;
    });
    // The checks above mean nothing if nothing happened.
    expect(moves).toBeGreaterThan(200);
    expect(fights).toBeGreaterThan(5);
  });

  it('marches a general with a fast army, and lets one who was driven off disappear', () => {
    const rng = seededRng(4);
    const state = createMatch({ speed: 'blitz', seats: [] }, rng);
    const from = Object.values(state.units).find((u) => u.owner === 0)!.at;
    const g = { ...makeUnit(rng, 'general', 0, from), id: 'g' };
    state.units = { g };
    const before = momentOf(viewFor(state, 0));
    const show = (change: object) => {
      const after = viewFor(state, 0);
      return scenesBetween(before, {
        ...after,
        turn: after.turn + 1,
        tiles: after.tiles.map((t) => t ?? { t: 'plains', v: 0 as never }),
        units: after.units.map((u) => ({ ...u, ...change })),
      });
    };
    const far = from + 6;
    const marched = show({ at: far });
    expect(marched.flatMap((s) => s.gone)).toEqual([]);
    expect(marched.flatMap((s) => s.moves).map((m) => m.path.at(-1))).toEqual([far]);
    const fled = show({ at: far, hp: 1 });
    expect(fled.flatMap((s) => s.moves)).toEqual([]);
    expect(fled.flatMap((s) => s.gone.map((x) => x.id))).toEqual(['g']);
    expect(fled.flatMap((s) => s.fresh)).toEqual(['g']);
  });

  it('only joins a turn to the one straight before it', () => {
    watch(3, 8, (a, b) => {
      const m: Moment = momentOf(a);
      expect(follows({ ...m, turn: m.turn - 1 }, b)).toBe(false);
      expect(follows({ ...m, over: true }, b)).toBe(false);
    });
  });

  it('never shows one player what another saw on the same phone', () => {
    const rng = seededRng(4);
    const state = createMatch({ speed: 'blitz', seats: [] }, rng);
    const ann = momentOf(viewFor(state, 0));
    while (state.turn === 1) runStep(state, nextStep(state)!, rng);
    expect(follows(ann, viewFor(state, 0))).toBe(true);
    expect(follows(ann, viewFor(state, 1))).toBe(false);
  });

  it('only shows a rival falling when the news says so', () => {
    let fell = 0;
    watch(99, 5, (a, b) => {
      const news = b.you.events.flatMap((e) => (e.type === 'fight' && e.turn === a.turn ? [e] : []));
      const owner = new Map(a.units.map((u) => [u.id, u.owner]));
      for (const s of scenesBetween(momentOf(a), b))
        for (const g of s.gone)
          if (g.died && owner.get(g.id) !== b.seat) {
            fell++;
            expect(news.some((e) => e.won)).toBe(true);
          }
    });
    expect(fell).toBeGreaterThan(0);
  });

  it('shows the disasters in the player’s own news, once and where they happened', () => {
    let seen = 0;
    watch(60, 5, (a, b) => {
      const told = b.you.events.flatMap((e) => (e.type === 'disaster' && e.turn === a.turn ? [e.at] : []));
      const woes = scenesBetween(momentOf(a), b).flatMap((s) => s.woes);
      expect(woes.map((w) => w.at).sort()).toEqual(told.sort());
      // Water and ash lie only where the player saw the disaster.
      const { water, ash } = aftermath(b);
      const known = new Set(b.you.events.flatMap((e) => (e.type === 'disaster' ? e.tiles : [])));
      for (const i of [...water, ...ash]) expect(known.has(i)).toBe(true);
      seen += woes.length;
    });
    expect(seen).toBeGreaterThan(5);
  });

  it('launches a nuclear weapon before the blast, and shows no blast when it was stopped', () => {
    const state = createMatch({ speed: 'blitz', seats: [] }, seededRng(4));
    const view = viewFor(state, 0);
    const [first] = view.units;
    const before = momentOf(view);
    before.units = [{ ...first!, id: 'bomb', type: 'atomic-bomb' as never }];
    const after = (stopped: boolean): View => ({
      ...view,
      turn: 2,
      units: [],
      you: { ...view.you, events: [{ turn: 1, type: 'nuke', by: 0, at: 900, stopped } as never] },
    });
    const hit = scenesBetween(before, after(false));
    expect(hit.flatMap((s) => s.launched)).toEqual(['bomb']);
    expect(hit.flatMap((s) => s.gone)).toEqual([]);
    expect(hit.findIndex((s) => s.launched.length)).toBeLessThanOrEqual(
      hit.findIndex((s) => s.blasts.length),
    );
    expect(scenesBetween(before, after(true)).flatMap((s) => s.blasts)).toEqual([]);
  });

  it('keeps nothing about the inside of a city', () => {
    watch(12, 3, (a) => {
      for (const c of momentOf(a).cities) expect(c).not.toHaveProperty('own');
    });
  });
});
