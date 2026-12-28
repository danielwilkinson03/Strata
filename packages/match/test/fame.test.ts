import { seededRng } from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { aboutToWin } from '../../engine/test/helpers.ts';
import { hallFor, type MatchResult, MemoryStore, Room, type resultOf } from '../src/index.ts';

type Seat = Partial<MatchResult['players'][number]>;
const result = (id: string, players: Seat[], over: Partial<MatchResult> = {}): MatchResult => ({
  version: 1,
  id,
  speed: 'blitz',
  world: 'continents',
  turn: 100,
  turnLimit: 100,
  reason: 'time',
  players: players.map((p, i) => ({
    uid: null,
    name: `Bot ${i}`,
    civ: 'rome',
    left: false,
    alive: true,
    score: 500 - i,
    medals: [],
    marks: {},
    ...p,
  })),
  ...over,
});
const ann: Seat = { uid: 'uid-ann', name: 'Ann' };
const ben: Seat = { uid: 'uid-ben', name: 'Ben' };
const names = new Map([
  ['uid-ann', 'Annie'],
  ['uid-ben', 'Ben'],
]);

describe('the hall of fame', () => {
  it('counts wins, countries and medals of matches between friends', () => {
    const medal = { id: 'builder' as const, value: 9 };
    const hall = hallFor(
      'uid-ann',
      [
        { at: 1, result: result('m1', [{ ...ann, civ: 'egypt', medals: [medal] }, ben]) },
        { at: 2, result: result('m2', [ben, { ...ann, civ: 'egypt', medals: [medal] }]) },
        { at: 3, result: result('m3', [{ ...ann, civ: 'mali' }, ben, {}]) },
        // Alone against bots.
        { at: 4, result: result('m4', [{ ...ann, score: 9999 }, {}, {}]) },
      ],
      names,
    );
    expect(hall.friends).toEqual([
      {
        name: 'Annie',
        you: true,
        played: 3,
        won: 2,
        favourite: { civ: 'egypt', times: 2 },
        medals: [{ id: 'builder', times: 2 }],
      },
      { name: 'Ben', you: false, played: 3, won: 1, favourite: { civ: 'rome', times: 3 }, medals: [] },
    ]);
    expect(hall.matches.map((m) => [m.at, m.counts])).toEqual([
      [4, false],
      [3, true],
      [2, true],
      [1, true],
    ]);
    expect(hall.records.find((r) => r.id === 'score')!.value).toBe(500);
    // Neither accounts nor match codes, which would let anyone join.
    expect(JSON.stringify(hall)).not.toMatch(/uid|m1|m4/);
  });

  it('lists a match with realistic power without counting it, and compares a later start by the turns played', () => {
    const hall = hallFor(
      'uid-ann',
      [
        { at: 1, result: result('m1', [ann, ben], { reason: 'science', turn: 80 }) },
        // Won after 29 of 50 turns, so earlier than 80 of 100.
        { at: 2, result: result('m2', [ben, ann], { reason: 'science', turn: 79, from: 51 }) },
        { at: 3, result: result('m3', [{ ...ann, score: 9999 }, ben], { power: true }) },
      ],
      names,
    );
    expect(hall.friends.map((f) => [f.name, f.played, f.won])).toEqual([
      ['Annie', 2, 1],
      ['Ben', 2, 1],
    ]);
    expect(hall.matches.map((m) => m.counts)).toEqual([false, true, true]);
    expect(hall.matches[0]).toMatchObject({ power: true });
    expect(hall.records.find((r) => r.id === 'early')).toMatchObject({
      value: 79,
      from: 51,
      holders: [{ name: 'Ben' }],
    });
    expect(hall.records.find((r) => r.id === 'score')!.value).toBeLessThan(9999);
  });

  it('gives nothing to someone who left, and forgets who was taken off the list', () => {
    const left = { ...ann, left: true, medals: [{ id: 'peace' as const, value: 90 }], marks: { peace: 90 } };
    const results = [{ at: 1, result: result('m1', [left, { ...ben, marks: { peace: 60 } }]) }];
    const hall = hallFor('uid-ben', results, names);
    expect(hall.friends.find((f) => f.name === 'Annie')).toMatchObject({ played: 1, won: 0, medals: [] });
    expect(hall.records.find((r) => r.id === 'peace')).toMatchObject({
      value: 60,
      holders: [{ name: 'Ben', you: true }],
    });
    const later = hallFor('uid-ben', results, new Map([['uid-ben', 'Ben']]));
    expect(later.friends.map((f) => f.name)).toEqual(['Ben']);
    expect(later.matches[0]!.players[0]!.name).toBe('Ann');
  });

  it('compares turns as a share of the match, and names everyone who shares a record', () => {
    const slow = { speed: 'epic' as const, turnLimit: 400 };
    const hall = hallFor(
      'uid-ann',
      [
        {
          at: 1,
          result: result('a', [{ ...ann, marks: { peace: 80 } }, ben], { reason: 'science', turn: 70 }),
        },
        {
          at: 2,
          result: result('b', [{ ...ben, marks: { peace: 200 } }, ann], {
            ...slow,
            reason: 'culture',
            turn: 200,
          }),
        },
      ],
      names,
    );
    expect(hall.records.find((r) => r.id === 'peace')).toMatchObject({ value: 80, speed: 'blitz' });
    expect(hall.records.find((r) => r.id === 'early')).toMatchObject({ value: 200, speed: 'epic' });
    expect(hall.records.find((r) => r.id === 'score')!.holders.map((h) => h.name)).toEqual(['Annie', 'Ben']);
  });
});

describe('the result of a match', () => {
  it('is there once the match is over, and leaving afterwards does not change it', () => {
    const store = new MemoryStore();
    const room = new Room(store, seededRng(1), () => 1_000_000);
    room.create('match', { uid: 'uid-ann', name: 'Ann', civ: 'egypt' }, 'blitz');
    expect(room.result()).toBeNull();
    room.join({ uid: 'uid-ben', name: 'Ben', civ: null });
    room.start('uid-ann');
    expect(room.result()).toBeNull();
    const { game } = room as unknown as { game: Parameters<typeof resultOf>[1] };
    aboutToWin(game);
    for (const uid of ['uid-ann', 'uid-ben'])
      room.act(uid, { id: `end-${uid}`, turn: game.turn, action: { type: 'confirm' } });
    while (room.advance());
    const ended = room.result()!;
    expect(ended.players).toHaveLength(5);
    expect(
      ended.players
        .filter((p) => p.uid)
        .map((p) => p.name)
        .sort(),
    ).toEqual(['Ann', 'Ben']);
    expect(room.endedAt).toBe(1_000_000);
    expect(room.leave('uid-ann')).toEqual({ ok: true });
    // Someone who left hears nothing more, but keeps what they earned.
    expect(room.people()!.find((p) => p.uid === 'uid-ann')).toMatchObject({ away: true });
    expect(room.result()).toEqual(ended);

    // A match that ended before that was written down. Coming back does not turn a bot's win into theirs.
    const { end: _, ...old } = JSON.parse(store.read('meta')!);
    const before = new MemoryStore();
    before.write('meta', JSON.stringify({ ...old, version: 7 }));
    before.write('state', store.read('state')!);
    const later = new Room(before, seededRng(1), () => 2_000_000);
    expect(later.endedAt).toBeNull();
    const left = () => later.result()!.players.flatMap((p) => (p.left ? [p.name] : []));
    expect(left()).toEqual(['Ann']);
    expect(later.join({ uid: 'uid-ann', name: 'Ann', civ: null })).toEqual({ ok: true });
    expect(left()).toEqual(['Ann']);
    expect(new Room(before, seededRng(1), () => 3_000_000).result()).toEqual(later.result());
  });
});
