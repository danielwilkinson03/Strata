import { createMatch, distance, nextStep, runStep, seededRng, type View, viewFor } from '@strata/engine';
import { describe, expect, it } from 'vitest';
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
      for (const id of [...moved.map((m) => m.id), ...gone, ...fresh]) expect(sent.has(id)).toBe(true);
      for (const [id, at] of was) {
        if (!is.has(id)) expect(gone.filter((g) => g === id)).toHaveLength(1);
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

  it('only joins a turn to the one straight before it', () => {
    watch(3, 8, (a, b) => {
      const m: Moment = momentOf(a);
      expect(follows({ ...m, turn: m.turn - 1 }, b)).toBe(false);
      expect(follows({ ...m, over: true }, b)).toBe(false);
    });
  });

  it('keeps nothing about the inside of a city', () => {
    watch(12, 3, (a) => {
      for (const c of momentOf(a).cities) expect(c).not.toHaveProperty('own');
    });
  });
});
