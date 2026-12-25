import { seededRng, TURN_LIMIT_MS } from '@strata/engine';
import { describe, expect, it } from 'vitest';
import {
  ACTIONS_PER_TURN,
  HOLIDAY_AHEAD_MS,
  type Holiday,
  IDLE_TURNS_BEFORE_PAUSE,
  type Lobby,
  type MatchUpdate,
  MemoryStore,
  MISSED_BEFORE_END,
  NIGHT_OFFER_MS,
  parseHoliday,
  Room,
} from '../src/index.ts';

const T0 = 1_000_000;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OK = { ok: true };

function setup(players: string[], lobby = false) {
  const store = new MemoryStore();
  const clock = { now: T0 };
  const open = () => new Room(store, seededRng(clock.now), () => clock.now);
  const room = open();
  const [host, ...rest] = players;
  room.create('match', { uid: host!, name: host!, civ: null }, 'blitz');
  for (const p of rest) room.join({ uid: p, name: p, civ: null });
  if (!lobby) expect(room.start(host!)).toEqual(OK);
  return { store, clock, room, open };
}
const update = (room: Room, uid: string) => room.updateFor(uid) as MatchUpdate;
const turn = (room: Room, uid: string) => update(room, uid).view.turn;
let n = 0;
const change = (room: Room, uid: string, what: unknown, id = `night-${n++}-id`) =>
  room.setNight(uid, { id, change: what });
/** Suggests a match night, or agrees if that is the length on offer. */
const night = (room: Room, uid: string, minutes: number) => change(room, uid, { do: 'propose', minutes });
const current = (room: Room, uid: string) => (room.updateFor(uid) as MatchUpdate | Lobby).night!.id;
const stop = (room: Room, uid: string) => change(room, uid, { do: 'stop', night: current(room, uid) });
const confirm = (room: Room, uid: string, at = turn(room, uid)) =>
  room.act(uid, { id: `request-${n++}`, turn: at, action: { type: 'confirm' } });
/** Everyone named ends the turn. */
function play(room: Room, ...uids: string[]) {
  for (const uid of uids) expect(confirm(room, uid)).toEqual(OK);
  room.advance();
}

describe('match nights', () => {
  it('starts once every real player agreed, and shortens the turn being played', () => {
    const { room, clock, open } = setup(['ann', 'ben', 'cat']);
    clock.now += MINUTE;
    expect(night(room, 'ann', 5)).toEqual(OK);
    expect(night(room, 'ann', 5)).toEqual(OK);
    expect(night(room, 'ben', 5)).toEqual(OK);
    expect(update(room, 'cat')).toMatchObject({
      deadline: T0 + TURN_LIMIT_MS,
      night: { minutes: 5, on: false, agreed: [0, 1], asked: [2] },
    });
    expect(night(room, 'cat', 5)).toEqual(OK);
    const started = clock.now;
    // It must survive a restart.
    const again = open();
    expect(update(again, 'ann')).toMatchObject({ deadline: started + 5 * MINUTE, night: { on: true } });
    expect(again.nextWake()).toBe(started + 5 * MINUTE);
    expect(again.summaryFor('ann')).toMatchObject({ night: 5 });

    // Time runs out as it always does: a bot finishes the turn, and the server turns down anything later.
    confirm(again, 'ann');
    confirm(again, 'ben');
    clock.now = started + 5 * MINUTE;
    expect(confirm(again, 'cat')).toEqual({ ok: false, error: 'already-confirmed' });
    again.advance();
    expect(update(again, 'cat')).toMatchObject({ view: { turn: 2 }, deadline: clock.now + 5 * MINUTE });
    expect(confirm(again, 'cat', 1)).toEqual({ ok: false, error: 'wrong-turn' });
  });

  it('never gives anyone more time than they had', () => {
    const { room, clock } = setup(['ann', 'ben']);
    clock.now = T0 + TURN_LIMIT_MS - MINUTE;
    night(room, 'ann', 5);
    night(room, 'ben', 5);
    expect(update(room, 'ann').deadline).toBe(T0 + TURN_LIMIT_MS);
    // Ending it keeps the time of this turn as well, and the next one has 12 hours.
    expect(stop(room, 'ben')).toEqual(OK);
    expect(update(room, 'ann')).toMatchObject({ night: null, deadline: T0 + TURN_LIMIT_MS });
    play(room, 'ann', 'ben');
    expect(update(room, 'ann').deadline).toBe(clock.now + TURN_LIMIT_MS);
  });

  it('holds nobody to a length they did not agree to', () => {
    const { room } = setup(['ann', 'ben']);
    night(room, 'ann', 5);
    night(room, 'ben', 3);
    expect(update(room, 'ann')).toMatchObject({ night: { minutes: 3, on: false, agreed: [1], asked: [0] } });
    night(room, 'ann', 3);
    expect(update(room, 'ann').night).toMatchObject({ on: true });
    expect(night(room, 'ann', 10)).toEqual({ ok: false, error: 'night-on' });
  });

  it('never takes a late or repeated answer for an answer to something else', () => {
    const { room } = setup(['ann', 'ben']);
    const first = { do: 'propose', minutes: 5 };
    change(room, 'ann', first, 'first-proposal');
    expect(change(room, 'ben', { do: 'agree', night: 'first-proposal' }, 'yes-from-ben')).toEqual(OK);
    expect(stop(room, 'ann')).toEqual(OK);
    // The phones never heard back, so they send the same again.
    expect(change(room, 'ben', { do: 'agree', night: 'first-proposal' }, 'yes-from-ben')).toEqual(OK);
    expect(change(room, 'ann', first, 'first-proposal')).toEqual(OK);
    expect(update(room, 'ann').night).toBeNull();

    night(room, 'ann', 5);
    const gone = { ok: false, error: 'night-gone' };
    expect(change(room, 'ben', { do: 'agree', night: 'first-proposal' })).toEqual(gone);
    expect(change(room, 'ben', { do: 'stop', night: 'first-proposal' })).toEqual(gone);
    expect(update(room, 'ann').night).toMatchObject({ on: false, agreed: [0] });
    for (const bad of [null, 5, {}, { do: 'agree' }, { do: 'end', night: 'x' }])
      expect(change(room, 'ben', bad)).toEqual({ ok: false, error: 'bad-request' });
    expect(change(room, 'ben', first, 'short')).toEqual({ ok: false, error: 'bad-request' });
  });

  it('forgets a proposal after an hour, so that an old yes cannot surprise anyone', () => {
    const { room, clock } = setup(['ann', 'ben']);
    night(room, 'ann', 5);
    expect(room.nextWake()).toBe(T0 + NIGHT_OFFER_MS);
    clock.now += NIGHT_OFFER_MS;
    expect(night(room, 'ben', 5)).toEqual(OK);
    expect(update(room, 'ann').night).toMatchObject({ on: false, agreed: [1] });
    clock.now += NIGHT_OFFER_MS;
    room.advance();
    expect(update(room, 'ann').night).toBeNull();
    expect(room.nextWake()).toBe(T0 + TURN_LIMIT_MS);
  });

  it('refuses strangers, nonsense, absent players and lone players, and limits changes', () => {
    const { room } = setup(['ann', 'ben', 'cat']);
    expect(night(room, 'eve', 5)).toEqual({ ok: false, error: 'not-a-member' });
    for (const bad of [0, 1, 4, 720, -5, 2.5, Number.NaN])
      expect(night(room, 'ann', bad)).toEqual({ ok: false, error: 'bad-request' });
    room.leave('cat');
    expect(night(room, 'cat', 5)).toEqual({ ok: false, error: 'away' });
    expect(change(room, 'cat', { do: 'stop', night: 'x' })).toEqual({ ok: false, error: 'away' });
    for (let i = 0; i < ACTIONS_PER_TURN; i++)
      expect(i % 2 ? stop(room, 'ann') : night(room, 'ann', 5)).toEqual(OK);
    expect(night(room, 'ann', 5)).toEqual({ ok: false, error: 'too-many' });
    play(room, 'ann', 'ben');
    expect(night(room, 'ann', 5)).toEqual(OK);
    room.leave('ben');
    expect(update(room, 'ann').night).toBeNull();
    expect(night(room, 'ann', 5)).toEqual({ ok: false, error: 'not-allowed' });

    const alone = new Room(new MemoryStore(), seededRng(1), () => T0, null);
    alone.create('practice', { uid: 'me', name: 'Me', civ: null }, 'blitz');
    alone.start('me');
    expect(night(alone, 'me', 5)).toEqual({ ok: false, error: 'not-allowed' });
  });

  it('ends when someone comes back who had not agreed', () => {
    const { room, clock } = setup(['ann', 'ben', 'cat']);
    room.leave('cat');
    night(room, 'ann', 3);
    night(room, 'ben', 3);
    expect(update(room, 'ann').night).toMatchObject({ on: true, asked: [] });
    room.join({ uid: 'cat', name: 'cat', civ: null });
    expect(update(room, 'ann').night).toBeNull();
    play(room, 'ann', 'ben');
    expect(update(room, 'cat').deadline).toBe(clock.now + TURN_LIMIT_MS);
  });

  it('ends for the sake of someone who misses three turns in a row', () => {
    const { room, clock } = setup(['ann', 'ben']);
    night(room, 'ann', 2);
    night(room, 'ben', 2);
    const miss = () => {
      confirm(room, 'ann');
      clock.now += 2 * MINUTE;
      room.advance();
    };
    for (let i = 1; i < MISSED_BEFORE_END; i++) miss();
    // Playing a turn starts the count again.
    play(room, 'ann', 'ben');
    for (let i = 1; i < MISSED_BEFORE_END; i++) miss();
    expect(update(room, 'ann').night).toMatchObject({ on: true });
    miss();
    expect(update(room, 'ann')).toMatchObject({ night: null, deadline: clock.now + TURN_LIMIT_MS });
  });

  it('ends when everyone has gone, and the match pauses', () => {
    const { room, clock } = setup(['ann', 'ben']);
    night(room, 'ann', 2);
    night(room, 'ben', 2);
    for (let i = 0; i < 10; i++) {
      clock.now += 2 * MINUTE;
      room.advance();
    }
    // The night ended after the third missed turn, so the match waits 12 hours before it pauses.
    expect(update(room, 'ann')).toMatchObject({ night: null, view: { turn: 1 + MISSED_BEFORE_END } });
    clock.now += TURN_LIMIT_MS;
    room.advance();
    expect(update(room, 'ann')).toMatchObject({
      night: null,
      deadline: null,
      // The turn in which they agreed to play does not count as idle.
      view: { turn: 2 + IDLE_TURNS_BEFORE_PAUSE },
    });
    confirm(room, 'ann');
    expect(update(room, 'ann').deadline).toBe(clock.now + TURN_LIMIT_MS);
  });

  it('can be agreed in the lobby, and then begins with the match', () => {
    const { room, clock } = setup(['ann', 'ben'], true);
    night(room, 'ann', 10);
    expect(room.updateFor('ben')).toMatchObject({ kind: 'lobby', night: { agreed: [0], asked: [1] } });
    // Choosing another country does not take a yes back, and leaving does.
    night(room, 'ben', 10);
    room.join({ uid: 'ben', name: 'ben', civ: 'mali' });
    expect(room.updateFor('ann')).toMatchObject({ night: { agreed: [0, 1], on: false } });
    room.leave('ben');
    room.join({ uid: 'ben', name: 'ben', civ: null });
    expect(room.updateFor('ann')).toMatchObject({ night: { agreed: [0], asked: [1] } });
    night(room, 'ben', 10);
    clock.now += MINUTE;
    room.start('ann');
    expect(update(room, 'ann')).toMatchObject({ night: { on: true }, deadline: clock.now + 10 * MINUTE });
  });

  it('can be agreed in the lobby by someone with days away, who then does not hold it up', () => {
    const { room, clock } = setup(['ann', 'ben', 'cat'], true);
    room.setHoliday('cat', { from: T0, to: T0 + DAY });
    for (const uid of ['ann', 'ben', 'cat']) expect(night(room, uid, 5)).toEqual(OK);
    room.start('ann');
    expect(update(room, 'ann')).toMatchObject({
      here: [0, 1],
      night: { on: true },
      deadline: clock.now + 5 * MINUTE,
    });
  });

  it('keeps everything or nothing when saving fails', () => {
    const { room, store } = setup(['ann', 'ben']);
    night(room, 'ann', 5);
    store.failNextWrite = true;
    expect(() => night(room, 'ben', 5)).toThrow('Simulated crash');
    expect(update(room, 'ann')).toMatchObject({
      night: { on: false, agreed: [0] },
      deadline: T0 + TURN_LIMIT_MS,
    });
    expect(night(room, 'ben', 5)).toEqual(OK);
    expect(update(room, 'ann').night).toMatchObject({ on: true });
  });

  it('is over after a restored backup, which gives everyone 12 hours', () => {
    const { room, clock } = setup(['ann', 'ben']);
    night(room, 'ann', 5);
    night(room, 'ben', 5);
    room.setHoliday('ben', { from: T0 + DAY, to: T0 + 9 * DAY });
    const saved = room.backup()!;
    clock.now += DAY;
    const put = new Room(new MemoryStore(), seededRng(1), () => clock.now);
    put.restore(saved);
    expect(update(put, 'ann')).toMatchObject({ night: null, deadline: clock.now + TURN_LIMIT_MS });
    // The days may have changed since, so the server asks each account and sets them again.
    expect(update(put, 'ann').away).toEqual([]);
  });
});

it('starts the clock of a restored match that was waiting because everyone was away', () => {
  const { room, clock } = setup(['ann', 'ben']);
  for (const uid of ['ann', 'ben']) room.setHoliday(uid, { from: T0, to: T0 + 9 * DAY });
  expect(update(room, 'ann').deadline).toBeNull();
  const put = new Room(new MemoryStore(), seededRng(1), () => clock.now);
  put.restore(room.backup()!);
  expect(put.nextWake()).toBe(clock.now + TURN_LIMIT_MS);
});

describe('days away', () => {
  const away = (from: number, to: number): Holiday => ({ from, to });

  it('lets a bot play from the first day until the last, and then hands back', () => {
    const { room, clock, open } = setup(['ann', 'ben']);
    const days = away(T0 + 60 * MINUTE, T0 + 600 * MINUTE);
    expect(room.setHoliday('ben', days)).toEqual(OK);
    // Later days are nobody else's business yet.
    expect(JSON.stringify(update(room, 'ann'))).not.toContain(String(days.to));
    expect(update(room, 'ann')).toMatchObject({ away: [], here: [0, 1], waitingFor: [0, 1] });
    expect(room.nextWake()).toBe(days.from);

    clock.now = days.from;
    const again = open();
    again.advance();
    expect(update(again, 'ann')).toMatchObject({
      away: [1],
      here: [0],
      waitingFor: [0],
      holidays: [{ seat: 1, until: days.to }],
    });
    expect(again.summaryFor('ben')).toMatchObject({ away: false, holidayUntil: days.to, yourMove: false });
    expect(confirm(again, 'ben')).toEqual({ ok: false, error: 'away' });
    play(again, 'ann');
    play(again, 'ann');
    expect(turn(again, 'ann')).toBe(3);

    // The turn the bot finished stays finished. The next one is Ben's.
    clock.now = days.to;
    expect(confirm(again, 'ben')).toEqual({ ok: false, error: 'already-confirmed' });
    expect(update(again, 'ann')).toMatchObject({ away: [], holidays: [], waitingFor: [0] });
    play(again, 'ann');
    expect(update(again, 'ben')).toMatchObject({ waitingFor: [0, 1], view: { you: { confirmed: false } } });
  });

  it('refuses a player from the very moment their days begin, even before the server woke up', () => {
    const { room, clock } = setup(['ann', 'ben']);
    room.setHoliday('ben', away(T0 + MINUTE, T0 + DAY));
    clock.now = T0 + MINUTE;
    expect(confirm(room, 'ben')).toEqual({ ok: false, error: 'away' });
  });

  it('can be ended early, without reopening a turn', () => {
    const { room } = setup(['ann', 'ben']);
    room.setHoliday('ben', away(T0, T0 + DAY));
    expect(update(room, 'ann').waitingFor).toEqual([0]);
    expect(room.setHoliday('ben', null)).toEqual(OK);
    expect(confirm(room, 'ben')).toEqual({ ok: false, error: 'already-confirmed' });
    play(room, 'ann');
    expect(update(room, 'ann').waitingFor).toEqual([0, 1]);
    expect(room.setHoliday('eve', null)).toEqual({ ok: false, error: 'not-a-member' });
  });

  it('makes the match wait when everyone is away, and starts the clock when the first returns', () => {
    const { room, clock } = setup(['ann', 'ben']);
    room.setHoliday('ann', away(T0 + MINUTE, T0 + 2 * DAY));
    room.setHoliday('ben', away(T0 + 2 * MINUTE, T0 + 4 * DAY));
    // Wake up only when asked to, as the server does.
    for (let i = 0; i < 2; i++) {
      clock.now = room.nextWake()!;
      room.advance();
    }
    expect(clock.now).toBe(T0 + 2 * MINUTE);
    // Ann was covered while Ben was still here. Nobody plays Ben's turn while nobody is.
    expect(update(room, 'ben')).toMatchObject({
      deadline: null,
      view: { turn: 1, you: { confirmed: false } },
    });
    expect(room.nextWake()).toBe(T0 + 2 * DAY);
    clock.now = T0 + 2 * DAY;
    room.advance();
    // Ben's turn is played for him now, which ends the turn, and Ann has the next one with a full 12 hours.
    expect(update(room, 'ann')).toMatchObject({
      waitingFor: [0],
      deadline: clock.now + TURN_LIMIT_MS,
      view: { turn: 2 },
    });
  });

  it('gets a paused match going again when someone returns', () => {
    const { room, clock } = setup(['ann', 'ben']);
    room.setHoliday('ann', away(T0 + 3 * DAY, T0 + 9 * DAY));
    clock.now = T0;
    for (let i = 0; i < 30 && clock.now < T0 + 9 * DAY; i++) {
      clock.now = room.nextWake()!;
      room.advance();
    }
    expect(clock.now).toBe(T0 + 9 * DAY);
    expect(room.nextWake()).toBe(clock.now + TURN_LIMIT_MS);
  });

  it('leaves a paused match alone when the one who returns has already lost', () => {
    const { room, clock, store, open } = setup(['ann', 'ben', 'cat']);
    room.setHoliday('cat', away(T0, T0 + 9 * DAY));
    const state = JSON.parse(store.data.get('state')!);
    state.players[2].alive = false;
    store.data.set('state', JSON.stringify(state));
    for (const back of ['early', 'on time']) {
      const again = open();
      for (let i = 0; i < 6 && update(again, 'ann').deadline !== null; i++) {
        clock.now += TURN_LIMIT_MS;
        again.advance();
      }
      expect(update(again, 'ann').deadline).toBeNull();
      if (back === 'early') {
        again.setHoliday('cat', null);
        again.setHoliday('cat', away(T0, T0 + 9 * DAY));
      } else {
        clock.now = T0 + 9 * DAY;
        again.advance();
      }
      expect(update(again, 'ann').deadline).toBeNull();
    }
  });

  it('counts someone who also left as gone after their days are over', () => {
    const { room, clock } = setup(['ann', 'ben']);
    room.leave('ben');
    room.setHoliday('ben', away(T0, T0 + DAY));
    clock.now = T0 + DAY;
    room.advance();
    expect(update(room, 'ann').away).toEqual([1]);
  });

  it('needs no agreement to a match night from someone away', () => {
    const { room } = setup(['ann', 'ben', 'cat']);
    room.setHoliday('cat', away(T0, T0 + DAY));
    night(room, 'ann', 5);
    night(room, 'ben', 5);
    expect(update(room, 'ann').night).toMatchObject({ on: true });
    room.setHoliday('cat', null);
    expect(update(room, 'ann').night).toBeNull();
  });

  it('only accepts days that make sense', () => {
    expect(parseHoliday(null, T0)).toBeNull();
    expect(parseHoliday({ from: 0, to: T0 + 1, extra: 1 }, T0)).toEqual({ from: 0, to: T0 + 1 });
    for (const bad of [
      undefined,
      'soon',
      {},
      { from: T0 },
      { from: T0 + 2, to: T0 + 1 },
      { from: 0, to: T0 },
      { from: -1, to: T0 + 1 },
      { from: 0.5, to: T0 + 1 },
      { from: T0, to: T0 + HOLIDAY_AHEAD_MS + 1 },
    ])
      expect(parseHoliday(bad, T0)).toBeUndefined();
  });
});

it('loads a match saved before there were match nights and days away', () => {
  const { store, open } = setup(['ann', 'ben']);
  const { night: _, ...meta } = JSON.parse(store.data.get('meta')!);
  const seats = meta.seats.map(({ holiday: __, ...seat }: Record<string, unknown>) => seat);
  store.data.set('meta', JSON.stringify({ ...meta, version: 5, seats }));
  const room = open();
  expect(update(room, 'ann')).toMatchObject({ night: null, holidays: [], away: [], here: [0, 1] });
  play(room, 'ann', 'ben');
  night(room, 'ann', 5);
  night(room, 'ben', 5);
  room.setHoliday('ben', { from: T0, to: T0 + DAY });
  expect(JSON.parse(store.data.get('meta')!)).toMatchObject({ version: 10, night: null });
});
