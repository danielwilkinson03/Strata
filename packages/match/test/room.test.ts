import { seededRng, TURN_LIMIT_MS } from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { cleanName, IDLE_TURNS_BEFORE_PAUSE, type MatchUpdate, MemoryStore, Room } from '../src/index.ts';

const T0 = 1_000_000;

function setup(players: string[]) {
  const store = new MemoryStore();
  const clock = { now: T0 };
  const open = () => new Room(store, seededRng(clock.now), () => clock.now);
  const room = open();
  room.create('match', { uid: players[0]!, name: players[0]!, civ: null }, 'blitz');
  for (const p of players.slice(1)) room.join({ uid: p, name: p, civ: null });
  expect(room.start(players[0]!)).toEqual({ ok: true });
  return { store, clock, room, open };
}
const view = (room: Room, uid: string) => (room.updateFor(uid) as MatchUpdate).view;
let n = 0;
const send = (room: Room, uid: string, action: unknown, turn = view(room, uid).turn) =>
  room.act(uid, { id: `request-${n++}`, turn, action });
const confirm = (room: Room, uid: string) => send(room, uid, { type: 'confirm' });

describe('lobby', () => {
  it('limits seats, keeps countries unique and only lets the host start', () => {
    const room = new Room(new MemoryStore(), seededRng(1), () => T0);
    expect(room.join({ uid: 'a', name: 'A', civ: null })).toEqual({ ok: false, error: 'not-found' });
    room.create('m', { uid: 'a', name: 'A', civ: 'rome' }, 'quick');
    expect(room.join({ uid: 'b', name: 'B', civ: 'rome' })).toEqual({ ok: false, error: 'country-taken' });
    for (const uid of ['b', 'c', 'd', 'e']) expect(room.join({ uid, name: uid, civ: null }).ok).toBe(true);
    expect(room.join({ uid: 'b', name: 'B2', civ: 'mali' }).ok).toBe(true);
    expect(room.join({ uid: 'f', name: 'F', civ: null })).toEqual({ ok: false, error: 'match-full' });
    expect(room.start('b')).toEqual({ ok: false, error: 'not-the-host' });
    expect(room.start('f')).toEqual({ ok: false, error: 'not-a-member' });
    expect(room.updateFor('f')).toBeNull();
    expect(JSON.stringify(room.updateFor('b'))).not.toContain('uid');
    expect(room.start('a').ok).toBe(true);
    expect(room.join({ uid: 'f', name: 'F', civ: null })).toEqual({ ok: false, error: 'already-started' });
    expect(view(room, 'b').players[1]).toMatchObject({ name: 'B2', civ: 'mali' });
  });

  it('plays on the chosen map, and still starts a lobby saved before maps could be chosen', () => {
    const store = new MemoryStore();
    const open = () => new Room(store, seededRng(1), () => T0);
    open().create('m', { uid: 'a', name: 'A', civ: null }, 'blitz', { type: 'earth', size: 'small' });
    expect(open().updateFor('a')).toMatchObject({ world: { type: 'earth', size: 'small' } });
    const { world: _, ...old } = JSON.parse(store.read('meta')!);
    const room = open();
    room.start('a');
    expect(view(room, 'a')).toMatchObject({ world: { type: 'earth' }, grid: { width: 48 } });

    const before = new MemoryStore();
    before.write('meta', JSON.stringify(old));
    const restored = new Room(before, seededRng(1), () => T0);
    expect(restored.start('a').ok).toBe(true);
    expect(view(restored, 'a').world).toEqual({ type: 'continents', size: 'standard' });
  });

  it('cleans names', () => {
    expect(cleanName('  Dan \u202e\n x ')).toBe('Dan x');
    expect(cleanName('a'.repeat(500))).toHaveLength(20);
    expect(cleanName('\u200b ')).toBeNull();
    expect(cleanName(5)).toBeNull();
  });
});

describe('turns', () => {
  it('waits for every player, then moves on exactly once', () => {
    const { room } = setup(['ann', 'ben']);
    expect(confirm(room, 'ann').ok).toBe(true);
    expect(room.advance()).toBe(false);
    expect(view(room, 'ann').turn).toBe(1);
    expect(room.updateFor('ann')).toMatchObject({ waitingFor: [1] });
    expect(confirm(room, 'ben').ok).toBe(true);
    room.advance();
    room.advance();
    expect(view(room, 'ann').turn).toBe(2);
  });

  it('applies a repeated request once, even after the turn has changed', () => {
    const { room } = setup(['ann']);
    const request = { id: 'same-request', turn: 1, action: { type: 'confirm' } };
    expect(room.act('ann', request).ok).toBe(true);
    room.advance();
    expect(room.act('ann', request).ok).toBe(true);
    room.advance();
    expect(view(room, 'ann').turn).toBe(2);
    expect(room.act('ann', { ...request, id: 'late-request' })).toEqual({ ok: false, error: 'wrong-turn' });
  });

  it('refuses strangers and nonsense', () => {
    const { room } = setup(['ann']);
    expect(room.act('eve', { id: 'request-x', turn: 1, action: { type: 'confirm' } })).toEqual({
      ok: false,
      error: 'not-a-member',
    });
    for (const bad of [
      { id: 'short', turn: 1, action: { type: 'confirm' } },
      { id: 'long-enough', turn: '1', action: { type: 'confirm' } },
      { id: 'long-enough', turn: 1, action: { type: 'win' } },
    ])
      expect(room.act('ann', bad)).toEqual({ ok: false, error: 'bad-request' });
  });

  it('finishes the turn by itself after a crash at any point, without losing or repeating anything', () => {
    // Four bots and one turn end make five saves. Crash during each of them in turn.
    for (let crashAt = 0; crashAt < 5; crashAt++) {
      const { room, store, open } = setup(['ann']);
      expect(send(room, 'ann', { type: 'research', tech: 'mining' }).ok).toBe(true);
      expect(confirm(room, 'ann').ok).toBe(true);
      for (let i = 0; i < crashAt; i++) room.advance(1);
      store.failNextWrite = true;
      expect(() => room.advance(1)).toThrow('Simulated crash');
      expect(view(room, 'ann').turn).toBe(1);
      const restarted = open();
      expect(restarted.nextWake()).toBe(T0);
      expect(view(restarted, 'ann').you).toMatchObject({ research: 'mining', confirmed: true });
      restarted.advance();
      expect(view(restarted, 'ann').turn).toBe(2);
      expect(view(restarted, 'ann').you.confirmed).toBe(false);
    }
  });

  it('does not accept an action it could not save', () => {
    const { room, store } = setup(['ann']);
    store.failNextWrite = true;
    expect(() => confirm(room, 'ann')).toThrow();
    expect(view(room, 'ann').you.confirmed).toBe(false);
    expect(confirm(room, 'ann').ok).toBe(true);
  });

  it('lets a bot finish the turn after 12 hours, and not before', () => {
    const { room, clock } = setup(['ann', 'ben']);
    expect(room.nextWake()).toBe(T0 + 12 * 60 * 60 * 1000);
    confirm(room, 'ann');
    clock.now += TURN_LIMIT_MS - 1;
    room.advance();
    expect(view(room, 'ben').turn).toBe(1);
    clock.now += 1;
    expect(confirm(room, 'ben')).toEqual({ ok: false, error: 'already-confirmed' });
    room.advance();
    expect(view(room, 'ben').turn).toBe(2);
    expect(view(room, 'ben').you.events.some((e) => e.type === 'covered')).toBe(true);
    expect(view(room, 'ann').you.events.some((e) => e.type === 'covered')).toBe(false);
    expect(confirm(room, 'ben').ok).toBe(true);
  });

  it('stops the clock when nobody plays, and restarts it when someone returns', () => {
    const { room, clock } = setup(['ann', 'ben']);
    for (let i = 0; i < 10; i++) {
      clock.now += TURN_LIMIT_MS;
      room.advance();
    }
    expect(view(room, 'ann').turn).toBe(1 + IDLE_TURNS_BEFORE_PAUSE);
    expect(room.nextWake()).toBeNull();
    expect(send(room, 'ann', { type: 'research', tech: 'mining' }).ok).toBe(true);
    expect(room.nextWake()).toBe(clock.now + TURN_LIMIT_MS);
  });

  it('never hurries a practice match', () => {
    const clock = { now: T0 };
    const room = new Room(new MemoryStore(), seededRng(1), () => clock.now, null);
    room.create('practice', { uid: 'me', name: 'Me', civ: null }, 'blitz');
    room.start('me');
    clock.now += TURN_LIMIT_MS * 30;
    room.advance();
    expect(view(room, 'me')).toMatchObject({ turn: 1, you: { confirmed: false } });
    expect(send(room, 'me', { type: 'research', tech: 'mining' }).ok).toBe(true);
    expect(room.nextWake()).toBeNull();
  });

  it('keeps recent copies of the match', () => {
    const { room, store } = setup(['ann']);
    for (let i = 0; i < 8; i++) {
      confirm(room, 'ann');
      room.advance();
    }
    expect([...store.snapshots.keys()].sort()).toEqual([5, 6, 7, 8, 9]);
  });
});
