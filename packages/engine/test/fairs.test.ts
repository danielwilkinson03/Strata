import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  type Action,
  deserialize,
  effectsOf,
  FAIR_IDS,
  FAIR_SCORE,
  FAIR_SHARES,
  type FairShare,
  fairTurns,
  type GameState,
  helpFor,
  medalMarks,
  nextFair,
  parseAction,
  partyTurns,
  SPEEDS,
  type SpeedId,
  scoreParts,
  seededRng,
  serialize,
  viewFor,
  votesOf,
} from '../src/index.ts';
import { cityReport } from '../src/turn/economy.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo } from './helpers.ts';

const UNTIL = 10;
const next = (s: GameState, seed = 2) => resolveTurn(s, seededRng(seed));
const give = (s: GameState, seat: number, share: FairShare) => act(s, seat, { type: 'give', share });
const news = (s: GameState, type: string, seat = 0) => s.players[seat]!.events.filter((e) => e.type === type);
/** Each seat has a city far from the others, and an event is open for the turns up to 10. */
function games(turn = 8): GameState {
  const { state } = arena([]);
  for (const p of state.players) {
    const at = 1000 + p.seat * 12;
    state.cities[`c${p.seat}`] = { ...city(`c${p.seat}`, p.seat, at), size: 4, capital: true };
    Object.assign(state.tiles[at]!, { o: p.seat, c: `c${p.seat}` });
  }
  syncVision(state);
  state.turn = turn;
  state.fairs.open = {
    fair: 'olympia',
    since: 5,
    until: UNTIL,
    base: [10, 10, 10, 10, 10],
    work: [0, 0, 0, 0, 0],
  };
  return state;
}
const made = (s: GameState, seat = 0) => cityReport(s, s.cities[`c${seat}`]!);

describe('the dates', () => {
  it('leave time at every speed, one event after another', () => {
    for (const speed of Object.keys(SPEEDS) as SpeedId[]) {
      let last = 0;
      for (const id of FAIR_IDS) {
        const { since, until } = fairTurns(id, SPEEDS[speed].turns);
        expect(since, `${speed} ${id}`).toBeGreaterThan(last + 2);
        expect(until - since, `${speed} ${id}`).toBeGreaterThanOrEqual(4);
        last = until;
      }
      expect(last).toBeLessThan(SPEEDS[speed].turns * 0.85);
    }
  });

  it('begin and end by themselves, and everyone hears of it', () => {
    const s = newMatch(5, 1, 'blitz');
    const { since, until } = fairTurns('olympia', s.turnLimit);
    expect(viewFor(s, 0).fairs).toEqual({ now: null, next: { fair: 'olympia', since }, past: [] });
    playTo(s, since);
    expect(s.fairs.open).toMatchObject({ fair: 'olympia', since, until });
    for (const p of s.players) expect(news(s, 'fair-open', p.seat)).toHaveLength(1);
    playTo(s, until + 1);
    expect(s.fairs.open).toBeNull();
    expect(s.fairs.held.map((h) => [h.fair, h.turn])).toEqual([['olympia', until]]);
    for (const p of s.players) expect(p.giving).toBe(0);
    expect(viewFor(s, 0).fairs.next!.fair).toBe('great-exhibition');
  });
});

describe('giving work', () => {
  it('takes a part of what every city makes, and nothing more', () => {
    const s = games();
    const before = made(s);
    expect(before.given).toBe(0);
    expect(give(s, 0, 25).ok).toBe(true);
    const after = made(s);
    expect(after.given).toBeCloseTo(before.yields.production / 4, 0);
    expect(after.given + after.yields.production).toBeCloseTo(before.yields.production, 5);
    expect({ ...after.yields, production: 0 }).toEqual({ ...before.yields, production: 0 });
    const v = viewFor(s, 0).fairs.now!;
    expect(v.production).toBe(before.yields.production);
    expect(v.share).toBe(25);
    const help = helpFor(s, 0, 'olympia');
    next(s);
    expect(s.fairs.open!.work[0]).toBeCloseTo(after.given * (1 + help / 100), 1);
    expect(s.players[0]!.giving).toBe(25);
  });

  it('counts for more with what the event values, up to a limit', () => {
    const s = games();
    s.players[0]!.met = [1];
    expect(helpFor(s, 0, 'olympia')).toBe(0);
    s.players[0]!.met = [1, 2, 3, 4];
    expect(helpFor(s, 0, 'olympia')).toBe(20);
    s.cities.c0!.buildings = ['stadium'];
    expect(helpFor(s, 0, 'world-olympics')).toBe(10);
    for (let n = 0; n < 9; n++) s.cities[`x${n}`] = { ...city(`x${n}`, 0, 2000 + n), buildings: ['stadium'] };
    expect(helpFor(s, 0, 'world-olympics')).toBe(50);
  });

  it('is refused without an event, after confirming, on another turn and for odd amounts', () => {
    const s = games();
    for (const share of [5, -10, 100, '25', null, undefined])
      expect(parseAction({ type: 'give', share })).toBeNull();
    for (const share of FAIR_SHARES)
      expect(parseAction({ type: 'give', share, seat: 3 })).toEqual({ type: 'give', share });
    act(s, 0, { type: 'confirm' });
    expect(give(s, 0, 25)).toEqual({ ok: false, error: 'already-confirmed' });
    expect(s.players[0]!.giving).toBe(0);
    s.fairs.open = null;
    expect(give(s, 1, 25)).toEqual({ ok: false, error: 'not-allowed' });
  });
});

describe('medals', () => {
  /** Ends the event with this much work from each seat, when silver takes 18 and bronze 8. */
  const finish = (...work: number[]) => {
    const s = games(UNTIL);
    s.fairs.open!.work = work;
    expect(medalMarks(s.fairs.open!, 0)).toEqual({ silver: 18, bronze: 8 });
    next(s);
    return s;
  };

  it('go by the work given, and only one is gold', () => {
    const s = finish(20, 30, 9, 3, 0);
    expect(s.fairs.held[0]!.places.map((p) => [p.seat, p.medal])).toEqual([
      [1, 'gold'],
      [0, 'silver'],
      [2, 'bronze'],
      [3, null],
    ]);
    expect(news(s, 'fair-over')).toMatchObject([{ medal: 'silver', winner: 1 }]);
    expect(news(s, 'fair-over', 4)).toMatchObject([{ medal: null, winner: 1 }]);
  });

  it('go by the size of each country, so a large one may give more and win less', () => {
    const s = games(UNTIL);
    s.fairs.open!.base = [10, 40, 10, 10, 10];
    s.fairs.open!.work = [20, 30, 0, 0, 0];
    next(s);
    expect(s.players[0]!.society.medals.map((m) => m.medal)).toEqual(['gold']);
    expect(s.players[1]!.society.medals.map((m) => m.medal)).toEqual(['bronze']);
  });

  it('do not get cheaper by taking people off the land just before', () => {
    const base = (jobs: object) => {
      const s = games(3);
      s.fairs.open = null;
      s.turn = fairTurns('olympia', s.turnLimit).since - 1;
      for (const n of [1, 2, 3]) Object.assign(s.tiles[1000 + n]!, { h: 1, i: 'mine', o: 0, c: 'c0' });
      Object.assign(s.cities.c0!, { buildings: ['library', 'university'], specialists: jobs });
      const now = made(s).yields.production;
      next(s);
      return { now, base: s.fairs.open!.base[0]! };
    };
    const [usual, idle] = [base({}), base({ scholar: 2 })];
    expect(idle.now).toBeLessThan(usual.now);
    expect(idle.base).toBe(usual.base);
  });

  it('are not won without enough work, and a tie goes to chance and not to a seat', () => {
    expect(finish(5, 0, 0, 0, 0).fairs.held[0]!.places).toEqual([{ seat: 0, work: 5, medal: null }]);
    const s = games(UNTIL);
    s.fairs.open!.work = [30, 30, 30, 30, 30];
    const saved = serialize(s);
    const winners = new Set<number>();
    for (let seed = 1; seed <= 25; seed++) {
      const copy = deserialize(saved);
      next(copy, seed);
      winners.add(copy.fairs.held[0]!.places[0]!.seat);
    }
    expect(winners.size).toBeGreaterThan(3);
  });

  it('help for a while, and count for good', () => {
    const s = finish(20, 30, 0, 0, 0);
    const [me, best] = [s.players[0]!, s.players[1]!];
    // Countries have strengths of their own, so only what the medal adds counts here.
    const added = (p: typeof me, turn: number) => {
      const [all, rest] = [p.society, { ...p.society, medals: [] }].map((society) =>
        effectsOf({ civ: p.civ, society }, turn, []),
      );
      return [all!.happiness - rest!.happiness, all!.growth - rest!.growth];
    };
    expect(added(best, s.turn)).toEqual([3, 30]);
    expect(added(me, s.turn)).toEqual([2, 20]);
    const end = UNTIL + partyTurns(s.speed);
    expect(added(me, end)).toEqual([2, 20]);
    expect(added(me, end + 1)).toEqual([0, 0]);
    expect(scoreParts(s, me).medals).toBe(FAIR_SCORE.silver);
    expect([votesOf(s, 0), votesOf(s, 1)]).toEqual([2, 3]);
  });

  it('are not given to a country that has fallen', () => {
    const s = games(UNTIL);
    s.fairs.open!.work = [20, 90, 0, 0, 0];
    s.players[1]!.alive = false;
    next(s);
    expect(s.fairs.held[0]!.places.map((p) => p.seat)).toEqual([0]);
  });
});

describe('what others can see', () => {
  it('is only the work of countries they met, and never what is planned', () => {
    const s = games();
    s.players[0]!.met = [1];
    s.fairs.open!.work = [1, 12, 13, 0, 0];
    const before = JSON.stringify(viewFor(s, 0));
    expect(viewFor(s, 0).fairs.now!.others).toEqual([{ seat: 1, work: 12 }]);
    expect(viewFor(s, 0).fairs.now).not.toHaveProperty('base');
    for (const seat of [1, 2, 3, 4]) expect(give(s, seat, 50).ok).toBe(true);
    s.fairs.open!.work[2] = 77;
    s.fairs.open!.base = [10, 99, 99, 99, 99];
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
  });

  it('is only that someone won, when they have not met', () => {
    const s = games(UNTIL);
    // Never met, and far too far apart to meet now.
    for (const p of s.players) p.met = p.met.filter((o) => o !== 2 && p.seat !== 2);
    s.fairs.open!.work = [20, 9, 66, 5, 0];
    next(s);
    expect(s.players[0]!.met).not.toContain(2);
    const { places } = viewFor(s, 0).fairs.past[0]!;
    expect(places[0]).toEqual({ medal: 'gold' });
    expect(places.slice(1).map((p) => p.seat)).toEqual([0, 1, 3]);
    expect(news(s, 'fair-over')).toMatchObject([{ medal: 'silver', winner: null }]);
    // Someone unknown who won nothing is not mentioned at all.
    expect(viewFor(s, 2).fairs.past[0]!.places).toHaveLength(3);
  });
});

describe('bots', () => {
  const plans = (s: GameState, mode: 'play' | 'cover'): Action[] =>
    planTurn(viewFor(s, 0), seededRng(3), mode).filter((a) => a.type === 'give');

  it('take part, and never choose for someone who is away', () => {
    const s = games(5);
    s.fairs.open!.base[0] = made(s).yields.production;
    expect(plans(s, 'play')).toMatchObject([{ share: expect.any(Number) }]);
    expect(plans(s, 'cover')).toEqual([]);
    act(s, 0, { type: 'give', share: 10 });
    expect(plans(s, 'cover')).toEqual([]);
  });

  it('stop giving once there is nothing more to win', () => {
    const s = games(UNTIL);
    s.players[0]!.giving = 25;
    s.fairs.open!.work = [500, 1, 0, 0, 0];
    expect(plans(s, 'play')).toEqual([{ type: 'give', share: 0 }]);
  });
});

describe('matches that began before there were any', () => {
  it('join in from the next event', () => {
    const file = new URL('./fixtures/match-v14.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(s.fairs).toEqual({ open: null, held: [] });
    for (const p of s.players) expect([p.giving, p.society.medals]).toEqual([0, []]);
    // Turn 140 of 300 is within the Great Exhibition, with more than half of it to go.
    expect(nextFair(s)).toMatchObject({ fair: 'great-exhibition', since: 141 });
    endTurn(s);
    expect(s.fairs.open!.since).toBe(141);
    expect(viewFor(s, 0).fairs.now!.marks.silver).toBeGreaterThan(0);
  });

  it('leave out an event that is nearly over', () => {
    const s = newMatch(1);
    s.turn = 50;
    expect(nextFair(s)!.fair).toBe('great-exhibition');
  });
});
