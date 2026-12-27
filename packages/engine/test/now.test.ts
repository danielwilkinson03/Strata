/** Moves and new cities that happen while the turn is still open. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  type Action,
  applyAction,
  coverSeat,
  deserialize,
  type GameState,
  MOVE_PARTS,
  type Order,
  RAIDERS,
  seededRng,
  serialize,
  viewFor,
} from '../src/index.ts';
import { act, arena, endTurn, newMatch, playTo, war } from './helpers.ts';

const rng = seededRng(3);
/** Gives an order the way a real player does. */
const go = (s: GameState, seat: number, unit: string, order: Order | null, turn = s.turn) =>
  applyAction(s, seat, turn, { type: 'order', unit, order }, rng);
const news = (s: GameState, seat: number, type: string) =>
  s.players[seat]!.events.filter((e) => e.turn === s.turn && e.type === type);
const views = (s: GameState, but: number) =>
  s.players.filter((p) => p.seat !== but).map((p) => JSON.stringify(viewFor(s, p.seat)));
const M = 1000;

describe('in peace', () => {
  it('moves at once, once for each point of movement, and rests when the turn ends', () => {
    const { state: s, unit } = arena([{ type: 'warrior', owner: 0, at: M }]);
    const u = unit[0]!;
    expect(go(s, 0, u.id, { do: 'move', to: M + 1 }).ok).toBe(true);
    expect(u).toMatchObject({ at: M + 1, order: null });
    expect(viewFor(s, 0).units.find((o) => o.id === u.id)!.left).toBe(MOVE_PARTS);
    expect(go(s, 0, u.id, { do: 'move', to: M + 2 }).ok).toBe(true);
    expect(u.at).toBe(M + 2);
    expect(go(s, 0, u.id, { do: 'fortify' })).toEqual({ ok: false, error: 'no-moves' });
    // Further away is fine, but it takes until the next turns.
    expect(go(s, 0, u.id, { do: 'move', to: M + 6 }).ok).toBe(true);
    expect(u.at).toBe(M + 2);
    endTurn(s);
    expect(s.units[u.id]).toMatchObject({ at: M + 2, order: { do: 'move', to: M + 6 } });
    expect(s.units[u.id]!.went).toBeUndefined();
    endTurn(s);
    expect(s.units[u.id]!.at).toBe(M + 4);
    endTurn(s);
    expect(s.units[u.id]).toMatchObject({ at: M + 6, order: null });
  });

  it('never gives a unit more movement than one turn allows', () => {
    const { state: s, unit } = arena([{ type: 'warrior', owner: 0, at: M }]);
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 5 });
    expect(unit[0]!.at).toBe(M + 2);
    go(s, 0, unit[0]!.id, null);
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 5 });
    endTurn(s);
    expect(s.units[unit[0]!.id]!.at).toBe(M + 2);
  });

  it('shows new land at once, and tells others nothing before the turn ends', () => {
    const { state: s, unit } = arena([
      { type: 'scout', owner: 0, at: M },
      { type: 'warrior', owner: 1, at: M + 5 },
    ]);
    for (const p of s.players) p.met = [];
    const before = views(s, 0);
    const known = viewFor(s, 0).tiles.filter(Boolean).length;
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 3 });
    expect(viewFor(s, 0).tiles.filter(Boolean).length).toBeGreaterThan(known);
    expect(viewFor(s, 0).units.some((u) => u.id === unit[1]!.id)).toBe(true);
    expect(s.players[0]!.met).toEqual([1]);
    expect(views(s, 0)).toEqual(before);
    endTurn(s);
    expect(s.players[1]!.met).toEqual([0]);
    expect(viewFor(s, 1).units.find((u) => u.id === unit[0]!.id)!.at).toBe(M + 3);
  });

  it('founds a city at once, which others see only when the turn ends', () => {
    const { state: s, unit } = arena([
      { type: 'warrior', owner: 1, at: M + 2 },
      { type: 'settler', owner: 0, at: M },
      { type: 'warrior', owner: 1, at: M + 3 },
    ]);
    const before = views(s, 0);
    expect(go(s, 0, unit[1]!.id, { do: 'found' }).ok).toBe(true);
    const mine = viewFor(s, 0);
    const born = mine.cities.find((c) => c.at === M)!;
    expect(born.own).toBeTruthy();
    expect(mine.units.some((u) => u.id === unit[1]!.id)).toBe(false);
    expect(news(s, 0, 'founded')).toHaveLength(1);
    expect(views(s, 0)).toEqual(before);
    // It can be told what to make straight away.
    const made = { type: 'produce', city: born.id, item: 'unit:warrior' } as const;
    expect(applyAction(s, 0, s.turn, made, rng).ok).toBe(true);
    // Whoever tries to do something with a city they cannot know about learns nothing.
    const nobody = { type: 'trade', city: 'none', to: born.id } as Action;
    expect(applyAction(s, 1, s.turn, nobody, rng).ok).toBe(false);
    endTurn(s);
    expect(viewFor(s, 1).cities.some((c) => c.id === born.id)).toBe(true);
    expect(s.cities[born.id]!.born).toBeUndefined();
  });

  it('gives a contested tile to whoever comes first, and does not tell the other who that was', () => {
    const { state: s, unit } = arena([
      { type: 'warrior', owner: 0, at: M },
      { type: 'warrior', owner: 1, at: M + 2 },
    ]);
    go(s, 1, unit[1]!.id, { do: 'move', to: M + 1 });
    expect(go(s, 0, unit[0]!.id, { do: 'move', to: M + 1 }).ok).toBe(true);
    expect(unit[0]).toMatchObject({ at: M, order: null });
    expect(unit[1]!.at).toBe(M + 1);
    expect(news(s, 0, 'blocked')).toEqual([{ turn: s.turn, type: 'blocked', unit: 'warrior', at: M }]);
    expect(viewFor(s, 0).units.find((u) => u.id === unit[1]!.id)!.at).toBe(M + 2);
  });

  it('gives contested land to whoever founds first, and the other keeps the Settlers', () => {
    const { state: s, unit } = arena([
      { type: 'settler', owner: 0, at: M },
      { type: 'settler', owner: 1, at: M + 2 },
    ]);
    go(s, 1, unit[1]!.id, { do: 'found' });
    go(s, 0, unit[0]!.id, { do: 'found' });
    expect(Object.values(s.cities).flatMap((c) => (c.owner < 5 ? [c.owner] : []))).toEqual([1]);
    expect(s.units[unit[0]!.id]).toMatchObject({ order: null });
    expect(news(s, 0, 'found-failed')).toHaveLength(1);
    expect(viewFor(s, 0).cities.filter((c) => c.owner < 5)).toEqual([]);
  });

  it('lets nobody act after confirming, on another turn or for someone else', () => {
    const { state: s, unit } = arena([
      { type: 'settler', owner: 0, at: M },
      { type: 'warrior', owner: 0, at: M + 1 },
    ]);
    for (const p of s.players) p.kind = 'human';
    for (const [id, order] of [
      [unit[0]!.id, { do: 'found' }],
      [unit[1]!.id, { do: 'move', to: M + 2 }],
    ] as const) {
      expect(go(s, 0, id, order, s.turn - 1)).toEqual({ ok: false, error: 'wrong-turn' });
      expect(go(s, 0, id, order, s.turn + 1)).toEqual({ ok: false, error: 'wrong-turn' });
      expect(go(s, 1, id, order)).toEqual({ ok: false, error: 'not-yours' });
    }
    act(s, 0, { type: 'confirm' });
    const before = serialize(s);
    expect(go(s, 0, unit[0]!.id, { do: 'found' })).toEqual({ ok: false, error: 'already-confirmed' });
    expect(go(s, 0, unit[1]!.id, { do: 'move', to: M + 2 }).ok).toBe(false);
    expect(serialize(s)).toBe(before);
  });

  it('does not heal or dig in after moving, and leaves its trenches behind', () => {
    const { state: s, unit } = arena([{ type: 'warrior', owner: 0, at: M, hp: 50 }]);
    unit[0]!.dug = 2;
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 1 });
    expect(unit[0]!.dug).toBeUndefined();
    endTurn(s);
    expect(s.units[unit[0]!.id]!.hp).toBe(50);
  });

  it('waits to attack raiders, however peaceful everyone else is', () => {
    const { state: s, unit } = arena([
      { type: 'warrior', owner: 0, at: M },
      { type: 'warrior', owner: RAIDERS, at: M + 1, hp: 10 },
    ]);
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 1 });
    expect(unit[0]).toMatchObject({ at: M, order: { do: 'move' } });
    expect(unit[1]!.hp).toBe(10);
  });
});

describe('at war', () => {
  it('lets armies wait for the end of the turn, while Settlers and Workers go at once', () => {
    const { state: s, unit } = arena([
      { type: 'warrior', owner: 0, at: M },
      { type: 'worker', owner: 0, at: M + 200 },
      { type: 'settler', owner: 0, at: M + 400 },
    ]);
    war(s, 0, 3);
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 1 });
    go(s, 0, unit[1]!.id, { do: 'move', to: M + 201 });
    go(s, 0, unit[2]!.id, { do: 'found' });
    expect(unit[0]).toMatchObject({ at: M, order: { do: 'move' } });
    expect(unit[1]!.at).toBe(M + 201);
    expect(Object.values(s.cities).filter((c) => c.owner === 0)).toHaveLength(1);
    // Until then the order can be taken back.
    expect(go(s, 0, unit[0]!.id, null).ok).toBe(true);
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 1 });
    endTurn(s);
    expect(s.units[unit[0]!.id]!.at).toBe(M + 1);
  });

  it('does not count a war between others, or one declared this turn', () => {
    const { state: s, unit } = arena([{ type: 'warrior', owner: 0, at: M }]);
    war(s, 1, 2);
    act(s, 0, { type: 'declare-war', seat: 1, on: true });
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 1 });
    expect(unit[0]!.at).toBe(M + 1);
  });

  it('judges an attack by what the player can see, not by what happened since', () => {
    const { state: s, unit } = arena([
      { type: 'warrior', owner: 0, at: M },
      { type: 'worker', owner: 1, at: M + 1 },
    ]);
    war(s, 0, 1);
    go(s, 1, unit[1]!.id, { do: 'move', to: M + 2 });
    expect(unit[1]!.at).toBe(M + 2);
    // The attacker still sees the Worker, so the order stands, and finds nobody there as the turn ends.
    expect(go(s, 0, unit[0]!.id, { do: 'move', to: M + 1 }).ok).toBe(true);
    expect(unit[0]!.at).toBe(M);
    endTurn(s);
    expect(s.units[unit[0]!.id]!.at).toBe(M + 1);
    expect(s.units[unit[1]!.id]!.owner).toBe(1);
  });
});

describe('those who go together', () => {
  it('keeps a whole army waiting when it is sent at raiders, even if nobody can reach them yet', () => {
    const { state: s, unit } = arena([
      { type: 'general', owner: 0, at: M },
      { type: 'archer', owner: 0, at: M + 1 },
      { type: 'scout', owner: 0, at: M + 5 },
      { type: 'warrior', owner: RAIDERS, at: M + 6 },
    ]);
    unit[1]!.army = unit[0]!.id;
    const lead = (to: number) =>
      applyAction(s, 0, s.turn, { type: 'lead', general: unit[0]!.id, order: { do: 'move', to } }, rng);
    expect(lead(M + 6).ok).toBe(true);
    expect([unit[0]!.at, unit[1]!.at]).toEqual([M, M + 1]);
    // Anywhere else, everyone sets out at once.
    expect(lead(M + 200).ok).toBe(true);
    expect(unit[0]!.at).not.toBe(M);
  });

  it('leaves aircraft fresh when only their carrier sailed, and drops a strike that is now too far', () => {
    const { state: s, unit } = arena([
      { type: 'carrier', owner: 0, at: M },
      { type: 'fighter', owner: 0, at: M },
      { type: 'warrior', owner: RAIDERS, at: M - 2 },
      { type: 'scout', owner: 0, at: M - 3 },
    ]);
    for (let i = 0; i < 12; i++) s.tiles[M + i] = { t: 'coast' };
    s.players[0]!.known = s.tiles.map((t) => ({ ...t })) as never;
    const [ship, plane, raider] = unit;
    const before = views(s, 0);
    expect(go(s, 0, plane!.id, { do: 'shoot', to: raider!.at }).ok).toBe(true);
    expect(go(s, 0, ship!.id, { do: 'move', to: M + 1 }).ok).toBe(true);
    expect(plane).toMatchObject({ at: M + 1, order: { do: 'shoot' } });
    expect(viewFor(s, 0).units.find((u) => u.id === plane!.id)!.left).toBeUndefined();
    expect(views(s, 0)).toEqual(before);
    for (let i = 0; i < 4 && plane!.order; i++) {
      delete ship!.went;
      go(s, 0, ship!.id, { do: 'move', to: ship!.at + 2 });
    }
    expect(plane).toMatchObject({ at: ship!.at, order: null });
    expect(views(s, 0).length).toBe(before.length);
  });
});

describe('late in a match', () => {
  it('keeps everything done in an open turn from everyone else', () => {
    let moved = 0;
    let founded = 0;
    for (const [turn, humans] of [
      [12, 5],
      [70, 5],
    ] as const) {
      const s = newMatch(humans, 4);
      playTo(s, turn);
      for (const p of s.players) {
        p.kind = 'human';
        p.confirmed = false;
      }
      for (const seat of [0, 1, 2, 3, 4]) {
        const before = views(s, seat);
        const at = new Map(Object.values(s.units).map((u) => [u.id, u.at]));
        for (const a of planTurn(viewFor(s, seat), seededRng(seat), 'play'))
          applyAction(s, seat, s.turn, a, rng);
        moved += Object.values(s.units).filter((u) => at.get(u.id) !== u.at).length;
        founded += Object.values(s.cities).filter((c) => c.born?.by.owner === seat).length;
        expect(views(s, seat)).toEqual(before);
      }
      // A match saved in the middle of a turn goes on in exactly the same way.
      const copy = deserialize(serialize(s));
      endTurn(s);
      endTurn(copy);
      expect(serialize(copy)).toBe(serialize(s));
      expect(serialize(s)).not.toMatch(/"went"|"born"/);
    }
    expect(moved).toBeGreaterThan(20);
    expect(founded).toBeGreaterThan(0);
  });

  it('leaves whoever has moved where they are when a bot finishes the turn', () => {
    const { state: s, unit } = arena([{ type: 'warrior', owner: 0, at: M }]);
    go(s, 0, unit[0]!.id, { do: 'move', to: M + 1 });
    coverSeat(s, 0, seededRng(1));
    expect(s.units[unit[0]!.id]).toMatchObject({ at: M + 1, order: null });
  });

  it('carries out orders from before moves could happen at once', () => {
    const file = new URL('./fixtures/match-v34.json.gz', import.meta.url);
    const old = JSON.parse(gunzipSync(readFileSync(file)).toString());
    const u = Object.values(old.units as GameState['units']).find(
      (x) => x.owner === 0 && x.type === 'worker',
    )!;
    const s = deserialize(JSON.stringify(old));
    const to = u.at;
    const next = [1, -1, s.grid.width, -s.grid.width].find(
      (d) => act(s, 0, { type: 'order', unit: u.id, order: { do: 'move', to: to + d } }).ok,
    )!;
    const saved = JSON.parse(serialize(s));
    saved.version = 34;
    const loaded = deserialize(JSON.stringify(saved));
    expect(loaded.units[u.id]).toMatchObject({ at: to, order: { do: 'move', to: to + next } });
    endTurn(loaded);
    expect(loaded.units[u.id]!.at).toBe(to + next);
  });
});
