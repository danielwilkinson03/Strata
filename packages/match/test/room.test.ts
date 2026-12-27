import { DEFAULT_RULES, seededRng, TURN_LIMIT_MS } from '@strata/engine';
import { describe, expect, it } from 'vitest';
import {
  ACTIONS_PER_TURN,
  cleanName,
  IDLE_TURNS_BEFORE_PAUSE,
  type MatchUpdate,
  MemoryStore,
  Room,
} from '../src/index.ts';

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
    const { world: _, ...saved } = JSON.parse(store.read('meta')!);
    const old = { ...saved, version: 2 };
    const room = open();
    room.start('a');
    expect(view(room, 'a')).toMatchObject({ world: { type: 'earth' }, grid: { width: 48 } });

    const before = new MemoryStore();
    before.write('meta', JSON.stringify(old));
    const restored = new Room(before, seededRng(1), () => T0);
    expect(restored.start('a').ok).toBe(true);
    expect(view(restored, 'a').world).toEqual({ type: 'continents', size: 'standard' });
  });

  it('plays against the chosen bots, and gives a lobby saved before that choice the normal ones', () => {
    const store = new MemoryStore();
    const open = () => new Room(store, seededRng(1), () => T0);
    open().create('m', { uid: 'a', name: 'A', civ: null }, 'blitz', undefined, 'hard');
    expect(open().updateFor('a')).toMatchObject({ kind: 'lobby', bots: 'hard' });
    const { bots: _, ...old } = JSON.parse(store.read('meta')!);
    const room = open();
    room.start('a');
    expect(view(room, 'a').bots).toBe('hard');

    const before = new MemoryStore();
    before.write('meta', JSON.stringify({ ...old, version: 3 }));
    const restored = new Room(before, seededRng(1), () => T0);
    expect(restored.start('a').ok).toBe(true);
    expect(view(restored, 'a').bots).toBe('normal');
  });

  it('starts under the chosen ruler, who goes when the country changes', () => {
    const store = new MemoryStore();
    const room = new Room(store, seededRng(1), () => T0);
    room.create('m', { uid: 'a', name: 'A', civ: 'rome', ruler: 'trajan' }, 'blitz');
    room.join({ uid: 'b', name: 'B', civ: 'mali', ruler: 'sundiata' });
    expect(room.updateFor('a')).toMatchObject({ kind: 'lobby', seats: [{ ruler: 'trajan' }, {}] });
    room.join({ uid: 'b', name: 'B', civ: 'egypt' });
    expect(room.updateFor('b')).toMatchObject({ kind: 'lobby', seats: [{}, { ruler: null }] });

    const old = JSON.parse(store.read('meta')!);
    for (const s of old.seats) delete s.ruler;
    room.start('a');
    const ruling = (r: Room) =>
      view(r, 'a')
        .players.slice(0, 2)
        .map((p) => p.reign?.ruler);
    expect(ruling(room)).toEqual(['trajan', 'hatshepsut']);
    expect(view(room, 'a').players[0]!.name).toBe('A');

    const before = new MemoryStore();
    before.write('meta', JSON.stringify({ ...old, version: 7 }));
    const restored = new Room(before, seededRng(1), () => T0);
    expect(restored.start('a').ok).toBe(true);
    expect(ruling(restored)).toEqual(['augustus', 'hatshepsut']);
  });

  it('allows only the chosen ways to win, and gives a lobby saved before that choice all of them', () => {
    const store = new MemoryStore();
    const open = () => new Room(store, seededRng(1), () => T0);
    open().create('m', { uid: 'a', name: 'A', civ: null }, 'blitz', undefined, undefined, ['science']);
    expect(open().updateFor('a')).toMatchObject({ kind: 'lobby', wins: ['science'] });
    const { wins: _, ...old } = JSON.parse(store.read('meta')!);
    const room = open();
    room.start('a');
    expect(view(room, 'a').wins).toEqual(['science']);

    const before = new MemoryStore();
    before.write('meta', JSON.stringify({ ...old, version: 4 }));
    const restored = new Room(before, seededRng(1), () => T0);
    expect(restored.start('a').ok).toBe(true);
    expect(view(restored, 'a').wins).toEqual(['science', 'culture', 'diplomacy']);
  });

  it('keeps the choice of natural disasters, and leaves them out of a lobby saved before there were any', () => {
    for (const on of [true, false]) {
      const store = new MemoryStore();
      const open = () => new Room(store, seededRng(1), () => T0);
      open().create('m', { uid: 'a', name: 'A', civ: null }, 'blitz', undefined, undefined, undefined, on);
      const room = open();
      expect(room.updateFor('a')).toMatchObject({ kind: 'lobby', disasters: on });
      const { disasters: _, ...old } = JSON.parse(store.read('meta')!);
      room.start('a');
      expect(view(open(), 'a').disasters).toEqual(on ? [] : null);

      const before = new MemoryStore();
      before.write('meta', JSON.stringify({ ...old, version: 6 }));
      const restored = new Room(before, seededRng(1), () => T0);
      expect(restored.start('a').ok).toBe(true);
      expect(view(restored, 'a').disasters).toBeNull();
    }
  });

  it('keeps the rules that were chosen, and has the usual ones in a lobby saved before there was a choice', () => {
    const store = new MemoryStore();
    const open = () => new Room(store, seededRng(1), () => T0);
    const rules = { ...DEFAULT_RULES, era: 2, nukes: false, shuffled: true, power: true, crises: false };
    open().create(
      'm',
      { uid: 'a', name: 'A', civ: null },
      'blitz',
      { type: 'earth', size: 'small' },
      undefined,
      undefined,
      true,
      rules,
    );
    const room = open();
    expect(room.updateFor('a')).toMatchObject({ kind: 'lobby', rules });
    const { rules: _, ...old } = JSON.parse(store.read('meta')!);
    expect(room.start('a').ok).toBe(true);
    const mine = view(open(), 'a');
    expect(mine.rules).toEqual(rules);
    expect(mine.turn).toBeGreaterThan(1);
    expect(mine.tree).not.toBeNull();
    // The clock and the turn number of a later start work like those of any other match.
    expect(room.act('a', { id: 'too-early', turn: 1, action: { type: 'confirm' } }).ok).toBe(false);
    expect(room.act('a', { id: 'on-time-1', turn: mine.turn, action: { type: 'confirm' } }).ok).toBe(true);

    const before = new MemoryStore();
    before.write('meta', JSON.stringify({ ...old, version: 9 }));
    const restored = new Room(before, seededRng(1), () => T0);
    expect(restored.updateFor('a')).toMatchObject({ kind: 'lobby', rules: DEFAULT_RULES });
    expect(restored.start('a').ok).toBe(true);
    expect(view(restored, 'a')).toMatchObject({ rules: DEFAULT_RULES, turn: 1 });

    // A lobby from just before crises could be switched off has all the other rules.
    const { crises: _c, ...fewer } = { ...DEFAULT_RULES, nukes: false };
    const later = new MemoryStore();
    later.write('meta', JSON.stringify({ ...old, rules: fewer, version: 10 }));
    expect(new Room(later, seededRng(1), () => T0).updateFor('a')).toMatchObject({
      rules: { ...DEFAULT_RULES, nukes: false },
    });
  });

  it('hands the lobby on when the host leaves, and closes it after the last player', () => {
    const room = new Room(new MemoryStore(), seededRng(1), () => T0);
    room.create('m', { uid: 'a', name: 'A', civ: 'rome' }, 'quick');
    room.join({ uid: 'b', name: 'B', civ: null });
    expect(room.leave('a').ok).toBe(true);
    expect(room.updateFor('a')).toBeNull();
    expect(room.updateFor('b')).toMatchObject({ host: true, you: 0 });
    expect(room.join({ uid: 'c', name: 'C', civ: 'rome' }).ok).toBe(true);
    room.leave('b');
    room.leave('c');
    expect(room.join({ uid: 'a', name: 'A', civ: null })).toEqual({ ok: false, error: 'not-found' });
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

  it('saves nothing when it refuses, and limits how much one player can send in a turn', () => {
    const { store, room } = setup(['ann', 'ben']);
    for (let i = 1; i < ACTIONS_PER_TURN; i++) store.addAction(0, `earlier-${i}`, 1);
    const before = new Map(store.data);
    let saves = 0;
    const write = store.write.bind(store);
    store.write = (key, value) => {
      saves++;
      write(key, value);
    };
    expect(send(room, 'ann', { type: 'declare-war', seat: 0, on: true }).ok).toBe(false);
    expect(saves).toBe(0);
    expect(store.data).toEqual(before);

    const plan = { type: 'research', tech: 'mining' };
    expect(send(room, 'ann', plan).ok).toBe(true);
    expect(send(room, 'ann', plan)).toEqual({ ok: false, error: 'too-many' });
    // Nobody else is held up by it, and the turn can always be ended.
    expect(send(room, 'ben', plan).ok).toBe(true);
    expect(confirm(room, 'ann').ok).toBe(true);
    confirm(room, 'ben');
    room.advance();
    expect(send(room, 'ann', { type: 'research', tech: 'pottery' }).ok).toBe(true);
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

  it('founds a city the moment it is confirmed, saves it, and does it only once', () => {
    const { room, store, open } = setup(['ann', 'ben']);
    const settler = view(room, 'ann').units.find((u) => u.type === 'settler' && u.owner === 0)!;
    const theirs = JSON.stringify(view(room, 'ben'));
    const request = {
      id: 'found-it-now',
      turn: 1,
      action: { type: 'order', unit: settler.id, order: { do: 'found' } },
    };
    const own = (r: Room) => view(r, 'ann').cities.filter((c) => c.own);

    // Had it not been saved, it would not have happened.
    store.failNextWrite = true;
    expect(() => room.act('ann', request)).toThrow();
    expect(own(room)).toHaveLength(0);
    expect(view(room, 'ann').units.some((u) => u.id === settler.id)).toBe(true);

    expect(room.act('ann', request).ok).toBe(true);
    expect(room.act('ann', request).ok).toBe(true);
    expect(own(room)).toHaveLength(1);
    // A restart in the middle of the turn takes nothing back and gives nothing away.
    const restarted = open();
    expect(own(restarted)).toEqual(own(room));
    expect(JSON.stringify(view(restarted, 'ben'))).toBe(theirs);
    expect(send(restarted, 'ann', { type: 'order', unit: settler.id, order: { do: 'found' } }).ok).toBe(
      false,
    );

    confirm(restarted, 'ann');
    confirm(restarted, 'ben');
    store.failNextWrite = true;
    expect(() => restarted.advance()).toThrow('Simulated crash');
    const again = open();
    again.advance();
    expect(view(again, 'ann').turn).toBe(2);
    expect(own(again)).toHaveLength(1);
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
    // Bots have studied for a few turns by now, so ask for something still on offer.
    const { tech } = view(room, 'ann').you.choices[0]!;
    expect(send(room, 'ann', { type: 'research', tech }).ok).toBe(true);
    expect(room.nextWake()).toBe(clock.now + TURN_LIMIT_MS);
  });

  it('lets a bot play on for someone who leaves, until they come back', () => {
    const { room, clock, open } = setup(['ann', 'ben', 'cat']);
    expect(room.leave('ben').ok).toBe(true);
    expect(room.leave('eve')).toEqual({ ok: false, error: 'not-a-member' });
    expect(confirm(room, 'ben')).toEqual({ ok: false, error: 'away' });
    expect(room.updateFor('ann')).toMatchObject({ away: [1], waitingFor: [0, 2] });
    for (let turn = 1; turn < 4; turn++) {
      confirm(room, 'ann');
      confirm(room, 'cat');
      room.advance();
      expect(view(room, 'ann').turn).toBe(turn + 1);
    }
    // Coming back does not reopen the turn the bot already finished.
    const restarted = open();
    expect(restarted.join({ uid: 'ben', name: 'Other', civ: null }).ok).toBe(true);
    expect(confirm(restarted, 'ben')).toEqual({ ok: false, error: 'already-confirmed' });
    confirm(restarted, 'ann');
    confirm(restarted, 'cat');
    restarted.advance();
    expect(view(restarted, 'ben').turn).toBe(5);
    expect(restarted.updateFor('ann')).toMatchObject({ away: [], waitingFor: [0, 1, 2] });
    expect(view(restarted, 'ann').players[1]!.name).toBe('ben');
    expect(restarted.nextWake()).toBe(clock.now + TURN_LIMIT_MS);
  });

  it('waits, rather than playing itself out, when everyone has left', () => {
    const { room, clock } = setup(['ann', 'ben']);
    room.leave('ann');
    room.leave('ben');
    clock.now += TURN_LIMIT_MS * 5;
    room.advance();
    expect(room.nextWake()).toBeNull();
    expect(room.summaryFor('ben')).toMatchObject({ turn: 1, away: true, yourMove: false });
    // A second device that still has the match open must not start the clock again.
    expect(confirm(room, 'ben')).toEqual({ ok: false, error: 'away' });
    expect(room.nextWake()).toBeNull();
    // Whoever returns first must not be stuck waiting for the others.
    expect(room.join({ uid: 'ann', name: 'ann', civ: null }).ok).toBe(true);
    room.advance();
    expect(view(room, 'ann').turn).toBe(2);
    expect(view(room, 'ann').you.confirmed).toBe(false);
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

  it('loads a match saved before players could leave', () => {
    const { store, open } = setup(['ann', 'ben']);
    const meta = JSON.parse(store.data.get('meta')!);
    const seats = meta.seats.map(({ uid, name, civ }: Record<string, unknown>) => ({ uid, name, civ }));
    store.data.set('meta', JSON.stringify({ ...meta, version: 1, seats }));
    const room = open();
    expect(room.updateFor('ann')).toMatchObject({ away: [] });
    confirm(room, 'ann');
    confirm(room, 'ben');
    room.advance();
    expect(view(room, 'ann').turn).toBe(2);
    store.data.set('meta', JSON.stringify({ ...meta, version: 99 }));
    expect(open).toThrow(/newer version/);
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

describe('a player whose country has fallen', () => {
  /** Ann's country falls as the first turn ends. */
  function fall(players: string[]) {
    const all = setup(players);
    const state = JSON.parse(all.store.read('state')!);
    for (const [id, u] of Object.entries<{ owner: number }>(state.units))
      if (u.owner === 0) delete state.units[id];
    all.store.write('state', JSON.stringify(state));
    const room = all.open();
    for (const p of players) confirm(room, p);
    room.advance();
    return { ...all, room };
  }

  it('is waited for once, with the usual time limit, and can then lead a town', () => {
    const { room, clock } = fall(['ann', 'ben']);
    const update = () => room.updateFor('ann') as MatchUpdate;
    expect(update()).toMatchObject({ waitingFor: [0, 1], here: [0, 1], deadline: T0 + TURN_LIMIT_MS });
    expect(room.summaryFor('ann')!.yourMove).toBe(true);
    confirm(room, 'ben');
    room.advance();
    expect(view(room, 'ann').turn).toBe(2);
    clock.now += TURN_LIMIT_MS;
    room.advance();
    // Time ran out without a choice, so from now on nobody waits.
    expect(view(room, 'ann').turn).toBe(3);
    expect(update()).toMatchObject({ waitingFor: [1], here: [1] });
    expect(room.summaryFor('ann')!.yourMove).toBe(false);

    const { towns, any } = view(room, 'ann').you.lead!;
    expect(send(room, 'ann', { type: 'lead-town', town: any ? 'any' : towns[0] })).toEqual({ ok: true });
    expect(send(room, 'ann', { type: 'lead-town', town: null }, 2)).toEqual({
      ok: false,
      error: 'wrong-turn',
    });
    confirm(room, 'ben');
    room.advance();
    expect(view(room, 'ann').players[0]!.alive).toBe(true);
    expect(update().waitingFor).toEqual([0, 1]);
  });

  it('keeps a match alone against bots waiting for the choice, instead of playing it to its end', () => {
    const { room } = fall(['ann']);
    expect(view(room, 'ann')).toMatchObject({ turn: 2, ending: null });
    const { towns, any } = view(room, 'ann').you.lead!;
    send(room, 'ann', { type: 'lead-town', town: any ? 'any' : towns[0] });
    confirm(room, 'ann');
    room.advance();
    expect(view(room, 'ann')).toMatchObject({ turn: 3, ending: null });
    expect(view(room, 'ann').cities.filter((c) => c.own)).toHaveLength(1);
  });

  it('is not kept waiting for a town by friends who are away', () => {
    const { room } = fall(['ann', 'ben']);
    room.leave('ben');
    confirm(room, 'ann');
    room.advance();
    expect(view(room, 'ann')).toMatchObject({ turn: 3, ending: null });
    expect(room.updateFor('ann')).toMatchObject({ here: [], deadline: null });
    const { towns, any } = view(room, 'ann').you.lead!;
    send(room, 'ann', { type: 'lead-town', town: any ? 'any' : towns[0] });
    room.advance();
    expect(view(room, 'ann')).toMatchObject({ turn: 4, ending: null });
    expect(view(room, 'ann').players[0]!.alive).toBe(true);
  });

  it('does not hold up friends while away, and can still choose after coming back', () => {
    const { room } = fall(['ann', 'ben']);
    room.leave('ann');
    confirm(room, 'ben');
    room.advance();
    expect(view(room, 'ben').turn).toBe(3);
    expect(send(room, 'ann', { type: 'lead-town', town: 'any' })).toEqual({ ok: false, error: 'away' });
    room.join({ uid: 'ann', name: 'Ann', civ: null });
    expect(view(room, 'ann').you.lead!.open).toBe(true);
  });
});
