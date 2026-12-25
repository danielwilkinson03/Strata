import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  type Action,
  deserialize,
  type GameState,
  LONGEST_NOTE,
  MOST_PINS,
  parseAction,
  seededRng,
  serialize,
  viewFor,
} from '../src/index.ts';
import { act, arena, endTurn, newMatch, playTo } from './helpers.ts';

const mark = (at: number, note = 'Harbour here', to: number[] = []): Action => ({
  type: 'pin',
  at,
  pin: { kind: 'city', note, to },
});
const ally = (s: GameState, a: number, b: number) =>
  s.pacts.push({ kind: 'alliance', pair: [Math.min(a, b), Math.max(a, b)], since: 1 });

describe('marks on the map', () => {
  it('keeps a mark through a save and a turn, and lets its author change and remove it', () => {
    let { state } = arena([]);
    expect(act(state, 0, mark(500)).ok).toBe(true);
    state = deserialize(serialize(state));
    endTurn(state);
    expect(viewFor(state, 0).pins).toEqual([{ at: 500, kind: 'city', note: 'Harbour here', by: 0, to: [] }]);
    act(state, 0, mark(500, 'Changed'));
    expect(viewFor(state, 0).pins.map((p) => p.note)).toEqual(['Changed']);
    act(state, 0, { type: 'pin', at: 500, pin: null });
    expect(viewFor(state, 0).pins).toEqual([]);
  });

  it('shows a private mark to nobody else, allies included', () => {
    const { state } = arena([]);
    ally(state, 0, 1);
    const before = [1, 2, 3, 4].map((seat) => JSON.stringify(viewFor(state, seat)));
    act(state, 0, mark(500));
    expect([1, 2, 3, 4].map((seat) => JSON.stringify(viewFor(state, seat)))).toEqual(before);
  });

  it('shows a mark only to the allies it is meant for, and only while they are allied', () => {
    const { state } = arena([]);
    ally(state, 0, 1);
    ally(state, 0, 2);
    const others = [2, 3, 4].map((seat) => JSON.stringify(viewFor(state, seat)));
    expect(act(state, 0, mark(500, 'Attack them', [1])).ok).toBe(true);
    // Whom else a mark is shown to is not said.
    expect(viewFor(state, 1).pins).toEqual([{ at: 500, kind: 'city', note: 'Attack them', by: 0 }]);
    expect([2, 3, 4].map((seat) => JSON.stringify(viewFor(state, seat)))).toEqual(others);
    state.pacts = state.pacts.filter((p) => !p.pair.includes(1));
    expect(viewFor(state, 1).pins).toEqual([]);
    expect(viewFor(state, 0).pins).toHaveLength(1);
  });

  it('does not bring old marks back when an alliance is renewed', () => {
    const { state } = arena([]);
    ally(state, 0, 1);
    act(state, 0, mark(500, 'Secret by now', [1]));
    state.pacts = [];
    endTurn(state);
    ally(state, 0, 1);
    expect(viewFor(state, 1).pins).toEqual([]);
    expect(viewFor(state, 0).pins).toMatchObject([{ note: 'Secret by now', to: [] }]);
  });

  it('refuses to show a mark to anyone who is not an ally', () => {
    const { state } = arena([]);
    ally(state, 1, 2);
    for (const to of [0, 1, 2, 4]) expect(act(state, 0, mark(500, '', [to])).ok, `${to}`).toBe(false);
    expect(state.players[0]!.pins).toEqual([]);
  });

  it('refuses marks after confirming, for another turn, and beyond the map or the limit', () => {
    const { state } = arena([]);
    expect(act(state, 0, mark(state.tiles.length)).ok).toBe(false);
    for (let i = 0; i < MOST_PINS; i++) expect(act(state, 0, mark(i)).ok).toBe(true);
    expect(act(state, 0, mark(700))).toEqual({ ok: false, error: 'too-many-pins' });
    // Changing one of them is still possible.
    expect(act(state, 0, mark(3, 'Changed')).ok).toBe(true);
    act(state, 0, { type: 'confirm' });
    expect(act(state, 0, mark(3))).toEqual({ ok: false, error: 'already-confirmed' });
    expect(act(state, 0, { type: 'pin', at: 3, pin: null }).ok).toBe(false);
  });

  it('gives the same answer for land the player has never seen', () => {
    const { state } = arena([]);
    const unseen = state.players[0]!.known.findIndex((k) => !k);
    expect(act(state, 0, mark(unseen))).toEqual({ ok: true });
    expect(viewFor(state, 0).tiles[unseen]).toBeNull();
  });

  it('rebuilds a request from known parts only', () => {
    const pin = { kind: 'note', note: ' a\u202Eb\n c ', to: [], extra: 1 };
    expect(parseAction({ type: 'pin', at: 5, pin, seat: 3 })).toEqual({
      type: 'pin',
      at: 5,
      pin: { kind: 'note', note: 'ab c', to: [] },
    });
    for (const bad of [
      { ...pin, kind: 'constructor' },
      { ...pin, note: 5 },
      { ...pin, note: 'x'.repeat(LONGEST_NOTE + 1) },
      { ...pin, to: [1, 1] },
      { ...pin, to: ['1'] },
      { ...pin, to: undefined },
      undefined,
    ])
      expect(parseAction({ type: 'pin', at: 5, pin: bad })).toBeNull();
    expect(parseAction({ type: 'pin', at: -1, pin: null })).toBeNull();
  });

  it('never changes what a bot does', () => {
    const s = newMatch(5);
    playTo(s, 60);
    ally(s, 0, 1);
    const plan = () => JSON.stringify(planTurn(viewFor(s, 1), seededRng(4), 'play'));
    const before = plan();
    for (let i = 0; i < 20; i++) act(s, 0, mark(i * 37, 'Go here', [1]));
    expect(viewFor(s, 1).pins).toHaveLength(20);
    expect(plan()).toBe(before);
  });
});
