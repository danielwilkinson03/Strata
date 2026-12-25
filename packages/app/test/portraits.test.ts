import {
  applyAction,
  createMatch,
  foundersOf,
  type GameEvent,
  RULER_IDS,
  seededRng,
  viewFor,
} from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { MOODS } from '../src/portraits/face.ts';
import { LINES, lineOf, MOMENTS } from '../src/portraits/lines.ts';
import { paint } from '../src/portraits/looks.ts';
import { audiences, momentOf, moodOf } from '../src/portraits/mood.ts';

const match = () => {
  const state = createMatch(
    {
      seats: [
        { kind: 'human', name: 'Ann', civ: 'egypt' },
        { kind: 'human', name: 'Ben', civ: 'japan' },
      ],
      speed: 'standard',
    },
    seededRng(7),
  );
  const met = (a: number, b: number) => {
    state.players[a]!.met.push(b);
    state.players[b]!.met.push(a);
  };
  for (const p of state.players)
    for (const o of state.players) if (p.seat < o.seat && !p.met.includes(o.seat)) met(p.seat, o.seat);
  return state;
};

describe('portraits', () => {
  it('paints every ruler in every mood, the same way each time', () => {
    const calm = new Set<string>();
    for (const id of RULER_IDS) {
      const moods = MOODS.map((m) => paint(id, m));
      expect(new Set(moods).size, id).toBe(MOODS.length);
      for (const svg of [...moods, paint(id, 'calm', true)]) {
        expect(svg, id).not.toMatch(/NaN|undefined|Infinity|null/);
        // Every shade, blur and edge that a shape points to is there.
        const there = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
        for (const [, to] of svg.matchAll(/url\(#([^)]+)\)/g))
          expect(there.has(to), `${id}: ${to}`).toBe(true);
      }
      expect(paint(id, 'calm')).toBe(moods[0]);
      calm.add(moods[0]!);
    }
    expect(calm.size).toBe(RULER_IDS.length);
  }, 60_000);

  it('gives every ruler words of their own for every occasion', () => {
    expect(Object.keys(LINES).sort()).toEqual([...RULER_IDS].sort());
    const all = RULER_IDS.flatMap((id) => MOMENTS.map((m) => lineOf(id, m)));
    expect(new Set(all).size).toBe(all.length);
    for (const line of all) {
      expect(line).toMatch(/[.!?]$/);
      expect(line.length, line).toBeLessThanOrEqual(130);
    }
  });
});

describe('moods', () => {
  it('follow what stands between two countries', () => {
    const state = match();
    const look = () => [moodOf(viewFor(state, 0), 1), momentOf(viewFor(state, 0), 1)];
    expect(look()).toEqual(['calm', 'meet']);
    expect(momentOf(viewFor(state, 0), 1, true)).toBe('trade');
    state.embargoes.push({ by: 1, on: 0, since: 1 } as never);
    expect(look()).toEqual(['wary', 'meet']);
    state.embargoes = [];
    state.pacts.push({ pair: [0, 1], kind: 'alliance', since: 1 });
    expect(look()).toEqual(['pleased', 'meet']);
    state.pacts = [{ pair: [0, 1], kind: 'truce', since: 1, until: 20 }];
    expect(look()).toEqual(['wary', 'peace']);
  });

  it('give nothing away about what the other side has planned', () => {
    const state = match();
    const before = viewFor(state, 0);
    const [mood, moment] = [moodOf(before, 1), momentOf(before, 1)];
    expect(applyAction(state, 1, state.turn, { type: 'declare-war', seat: 0, on: true }).ok).toBe(true);
    const after = viewFor(state, 0);
    expect(state.players[1]!.plan.declare).toEqual([0]);
    expect([moodOf(after, 1), momentOf(after, 1)]).toEqual([mood, moment]);
    expect(audiences(after, 0)).toEqual(audiences(before, 0));
  });
});

describe('audiences', () => {
  const heard = (seat: number, turn: number, type: string): GameEvent => ({ type, seat, turn }) as never;
  const later = (events: GameEvent[], war: number[] = []) => {
    const view = viewFor(match(), 0);
    view.turn = 10;
    view.you.events = events;
    for (const s of war) view.players[s]!.atWar = true;
    return view;
  };
  const told = (view: ReturnType<typeof later>, since = 9) =>
    audiences(view, since).map((a) => [a.seat, a.what]);

  it('come once, for the turns since the last visit', () => {
    const view = later([heard(1, 5, 'met'), heard(2, 9, 'met'), heard(3, 10, 'met')]);
    expect(told(view)).toEqual([[2, 'met']]);
    expect(told(view, 5)).toEqual([
      [1, 'met'],
      [2, 'met'],
    ]);
    expect(told(view, 10)).toEqual([]);
  });

  it('are about what still holds, wars first, and never more than three', () => {
    const over = [heard(1, 7, 'war'), heard(1, 8, 'peace'), heard(2, 9, 'war'), heard(2, 9, 'met')];
    expect(told(later(over, [2]), 5)).toEqual([
      [2, 'war'],
      [1, 'peace'],
    ]);
    expect(told(later([heard(1, 9, 'ally-war')], [1]))).toEqual([[1, 'war']]);
    expect(told(later([1, 2, 3, 4].map((s) => heard(s, 9, 'met'))))).toHaveLength(3);
  });

  it('leave out countries that fell, and matches begun before there were rulers', () => {
    const view = later([heard(1, 9, 'met'), heard(2, 9, 'met')]);
    view.players[1]!.alive = false;
    delete view.players[2]!.reign;
    expect(told(view)).toEqual([]);
  });

  it('leave out independent towns, which have wars but no ruler', () => {
    expect(told(later([heard(101, 9, 'war'), heard(102, 9, 'peace'), heard(1, 9, 'met')]))).toEqual([
      [1, 'met'],
    ]);
  });

  it('hold the first ruler of each country', () => {
    const [a] = audiences(later([heard(1, 9, 'met')]), 9);
    expect(foundersOf('japan')).toContain(a!.ruler);
  });
});
