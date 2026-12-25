import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  type AgeKind,
  ageAfter,
  ageDef,
  allyEffects,
  applyAction,
  calendarEra,
  coverSeat,
  DARK_FAME,
  defenceOf,
  deserialize,
  ERAS,
  effectsOf,
  eraEnds,
  FOCUS_IDS,
  FOCUSES,
  fameIn,
  fameNeeded,
  fameOf,
  type GameState,
  GLORIES,
  type GloryId,
  parseAction,
  SPEEDS,
  scoreOf,
  seededRng,
  serialize,
  stepAt,
  viewFor,
} from '../src/index.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo } from './helpers.ts';

const AT = 1000;
function town(): GameState {
  const { state } = arena([]);
  state.cities.a = city('a', 0, AT);
  Object.assign(state.tiles[AT]!, { o: 0, c: 'a' });
  // Everyone has met everyone, and that would count as a great deed.
  for (const p of state.players) p.ages.glories.push({ id: 'everyone', of: '', turn: 1, fame: 0 });
  syncVision(state);
  return state;
}
const next = (s: GameState) => resolveTurn(s, seededRng(2));
const news = (s: GameState, type: string, seat = 0) => s.players[seat]!.events.filter((e) => e.type === type);
/** Moves to the last turn of an era with this much fame, in this age, and ends it. */
function endEra(s: GameState, era: number, fame: number, kind: AgeKind = 'steady', seat = 0): void {
  const p = s.players[seat]!;
  s.turn = eraEnds(era, s.turnLimit);
  for (const o of s.players) o.ages.era = era;
  p.society.age = { kind, era, focus: [] };
  p.ages.glories.push({ id: 'camp', of: `test${era}`, turn: s.turn, fame });
  next(s);
}

describe('fame', () => {
  it('counts each great deed once in a match', () => {
    const s = town();
    const p = s.players[0]!;
    const camp = { type: 'camp-cleared', gold: 5, at: 77 };
    p.events.push({ ...camp, turn: s.turn } as never, { ...camp, turn: s.turn } as never);
    next(s);
    expect(viewFor(s, 0).you.ages.fame).toBe(GLORIES.camp.fame);
    expect(news(s, 'glory')).toHaveLength(1);
    p.events.push({ ...camp, turn: s.turn } as never);
    next(s);
    expect(viewFor(s, 0).you.ages.fame).toBe(GLORIES.camp.fame);
    p.events.push({ ...camp, at: 78, turn: s.turn } as never);
    next(s);
    expect(viewFor(s, 0).you.ages.fame).toBe(2 * GLORIES.camp.fame);
  });

  it('is not given for a city taken back, or a treasure from a deal', () => {
    const s = town();
    const { turn } = s;
    s.players[0]!.events.push(
      { turn, type: 'lost-city', city: 'Memphis', to: 1, at: 5 },
      { turn, type: 'treasure', treasure: 'rosetta-stone' as never, traded: true },
    );
    next(s);
    const taken = { type: 'took-city', from: 1, at: 5 } as const;
    s.players[0]!.events.push(
      { ...taken, turn: s.turn, city: 'Memphis' },
      { ...taken, turn: s.turn, city: 'Rome' },
    );
    next(s);
    expect(viewFor(s, 0).you.ages.fame).toBe(GLORIES.conquest.fame);
  });

  it('pays more for a first wonder, and for everything in a dark age', () => {
    const { fame, first } = GLORIES.wonder;
    const one = [{ id: 'wonder', of: 'pyramids', turn: 3, fame: 5 }] as const;
    expect(fameOf('wonder', [], 'steady')).toBe(fame + first!);
    expect(fameOf('wonder', one, 'golden')).toBe(fame);
    expect(fameOf('wonder', one, 'dark')).toBe(fame + DARK_FAME);
  });

  it('comes from others only when they are not the ones who did it', () => {
    const s = town();
    const turn = s.turn;
    for (const e of [
      { type: 'wonder-built', wonder: 'pyramids', seat: 1 },
      { type: 'project', project: 'mars', seat: null },
      { type: 'council', leader: 2, again: false },
      { type: 'favourite', by: 1, of: 0, on: true },
      { type: 'town-ally', town: 'x', on: false, at: 3 },
      { type: 'coalition', against: 0, end: 'won', mine: false },
    ])
      s.players[0]!.events.push({ ...e, turn } as never);
    next(s);
    expect(viewFor(s, 0).you.ages.fame).toBe(0);
  });

  it('counts every step of a growing country, at every speed', () => {
    for (const speed of Object.keys(SPEEDS) as (keyof typeof SPEEDS)[])
      for (const id of Object.keys(GLORIES) as GloryId[])
        GLORIES[id].steps?.at.forEach((_, i) => {
          if (i) expect(stepAt(id, i, speed)).toBeGreaterThanOrEqual(stepAt(id, i - 1, speed));
        });
    const s = town();
    for (let n = 1; n < 6; n++) {
      s.cities[`b${n}`] = city(`b${n}`, 0, AT + n * 5);
      Object.assign(s.tiles[AT + n * 5]!, { o: 0, c: `b${n}` });
    }
    next(s);
    const realm = s.players[0]!.ages.glories.filter((g) => g.id === 'realm');
    expect(realm.map((g) => g.of)).toEqual(['0', '1']);
  });

  it('is given for a voyage round the world, and only once there is no gap', () => {
    const s = town();
    const p = s.players[0]!;
    const row = 20 * s.grid.width;
    for (let x = 1; x < s.grid.width; x++) p.known[row + x] = {};
    for (let i = 0; i < p.known.length; i += s.grid.width) p.known[i] = 0;
    const missing = p.known.every((k, i) => i % s.grid.width || !k);
    expect(missing).toBe(true);
    // The home units and the city stand elsewhere, so nobody sees that column.
    next(s);
    const seesIt = p.known.some((k, i) => i % s.grid.width === 0 && k);
    expect(p.ages.glories.some((g) => g.id === 'voyage')).toBe(seesIt);
    p.known[row] = {};
    next(s);
    expect(p.ages.glories.filter((g) => g.id === 'voyage')).toHaveLength(1);
  });
});

describe('ages', () => {
  it('begin exactly when the calendar reaches an era, at every speed', () => {
    for (const { turns } of Object.values(SPEEDS))
      for (let turn = 1; turn < turns; turn++) {
        const era = calendarEra(turn, turns);
        expect(calendarEra(turn + 1, turns) > era).toBe(turn === eraEnds(era, turns));
      }
  });

  it('follow from the fame of the era before', () => {
    const line = { low: 10, high: 20 };
    const kinds: AgeKind[] = ['steady', 'golden', 'renewal', 'dark'];
    expect(kinds.map((k) => ageAfter(20, line, k))).toEqual(['golden', 'golden', 'golden', 'renewal']);
    expect(kinds.map((k) => ageAfter(10, line, k))).toEqual(Array(4).fill('steady'));
    expect(kinds.map((k) => ageAfter(9, line, k))).toEqual(Array(4).fill('dark'));
  });

  it('ask more of a large country and after a great era, and less after a dark one', () => {
    const need = (kind: AgeKind, fame: number, cities: number) => fameNeeded(3, { kind, fame, cities }).high;
    expect(need('steady', 20, 9)).toBeGreaterThan(need('steady', 20, 3));
    expect(need('golden', 34, 5)).toBeGreaterThan(need('steady', 20, 5));
    expect(need('dark', 8, 5)).toBeLessThan(need('steady', 20, 5));
    for (let era = 0; era < ERAS.length; era++) {
      const { low, high } = fameNeeded(era, { kind: 'dark', fame: 0, cities: 0 });
      expect(low).toBeGreaterThan(0);
      expect(high).toBeGreaterThan(low);
    }
  });

  it('start fame again from nothing, and last one era', () => {
    const s = town();
    endEra(s, 0, 99);
    expect(s.players[0]!.society.age).toEqual({ kind: 'golden', era: 1, focus: [] });
    expect(viewFor(s, 0).you.ages).toMatchObject({ fame: 0, glories: [], past: ['golden'] });
    expect(s.players[1]!.society.age.kind).toBe('dark');
    s.turn = eraEnds(1, s.turnLimit) - 1;
    next(s);
    expect(s.players[0]!.society.age.kind).toBe('golden');
    next(s);
    expect(s.players[0]!.society.age).toMatchObject({ kind: 'dark', era: 2 });
  });

  it('change what cities make, and never the score', () => {
    const s = town();
    s.cities.a!.size = 6;
    const age = s.players[0]!.society.age;
    const score = scoreOf(s, s.players[0]!);
    const income = (kind: AgeKind, focus: (typeof FOCUS_IDS)[number][] = []) => {
      s.players[0]!.society.age = { ...age, kind, era: 4, focus };
      expect(scoreOf(s, s.players[0]!)).toBe(score);
      return viewFor(s, 0).you.income;
    };
    const plain = income('steady');
    expect(income('dark').gold).toBeLessThan(plain.gold);
    expect(income('golden', ['learning']).science).toBeGreaterThan(plain.science);
    income('golden', ['might']);
    const me = s.players[0]!;
    expect(defenceOf(me, 1, allyEffects(s, 0))).toBe(effectsOf(me, 1, allyEffects(s, 0)).defence);
    expect(defenceOf(me, 1, allyEffects(s, 0))).toBeGreaterThan(0);
  });

  it('do not follow the last era', () => {
    const s = town();
    s.turn = eraEnds(ERAS.length - 2, s.turnLimit);
    for (const p of s.players) p.ages.era = ERAS.length - 2;
    next(s);
    expect(viewFor(s, 0).you.ages.ends).toBeNull();
    const { past } = s.players[0]!.ages;
    next(s);
    expect(s.players[0]!.ages.past).toEqual(past);
  });
});

describe('focuses of an age', () => {
  it('are one for a golden age, two for an age of renewal and one of its own kind for a dark age', () => {
    const s = town();
    endEra(s, 0, 99);
    expect(viewFor(s, 0).you.ages.open).toBe(1);
    expect(viewFor(s, 0).you.ages.options.every((id) => FOCUSES[id].for === 'bright')).toBe(true);
    expect(viewFor(s, 1).you.ages.options.every((id) => FOCUSES[id].for === 'dark')).toBe(true);
    endEra(s, 1, 99, 'dark');
    expect(s.players[0]!.society.age.kind).toBe('renewal');
    expect(viewFor(s, 0).you.ages.open).toBe(2);
    for (const focus of ['trade', 'arts'] as const)
      expect(act(s, 0, { type: 'focus', focus, on: true }).ok).toBe(true);
    expect(act(s, 0, { type: 'focus', focus: 'plenty', on: true })).toEqual({ ok: false, error: 'no-room' });
    next(s);
    expect(s.players[0]!.society.age.focus).toEqual(['trade', 'arts']);
  });

  it('can be swapped until the turn ends, and never after', () => {
    const s = town();
    endEra(s, 0, 99);
    const pick = (focus: (typeof FOCUS_IDS)[number], on = true) => act(s, 0, { type: 'focus', focus, on });
    expect(pick('books')).toEqual({ ok: false, error: 'not-allowed' });
    expect(pick('trade', false)).toEqual({ ok: false, error: 'not-allowed' });
    expect(pick('trade').ok).toBe(true);
    expect(pick('learning').ok).toBe(true);
    expect(s.players[0]!.ages.picks).toEqual(['learning']);
    expect(s.players[0]!.society.age.focus).toEqual([]);
    next(s);
    expect(s.players[0]!.society.age.focus).toEqual(['learning']);
    for (const on of [true, false])
      for (const focus of ['learning', 'trade'] as const)
        expect(pick(focus, on)).toEqual({ ok: false, error: 'not-allowed' });
  });

  it('are no longer offered on the last turn of an age, when they would come too late', () => {
    const s = town();
    endEra(s, 0, 99);
    s.turn = eraEnds(1, s.turnLimit) - 1;
    expect(viewFor(s, 0).you.ages.options).toContain('trade');
    s.turn += 1;
    expect(viewFor(s, 0).you.ages.options).toEqual([]);
    expect(act(s, 0, { type: 'focus', focus: 'trade', on: true })).toEqual({
      ok: false,
      error: 'not-allowed',
    });
  });

  it('are not the same in two golden ages in a row', () => {
    const s = town();
    endEra(s, 0, 99);
    act(s, 0, { type: 'focus', focus: 'trade', on: true });
    next(s);
    endEra(s, 1, 99, 'golden');
    expect(viewFor(s, 0).you.ages.options).not.toContain('trade');
    act(s, 0, { type: 'focus', focus: 'arts', on: true });
    next(s);
    endEra(s, 2, 99, 'golden');
    expect(viewFor(s, 0).you.ages.options).toContain('trade');
  });

  it('are not chosen for a player by the bot that finishes their turn', () => {
    const s = town();
    endEra(s, 0, 99);
    coverSeat(s, 0, seededRng(1));
    expect(s.players[0]!.ages.picks).toEqual([]);
    s.players[0]!.confirmed = false;
    s.players[0]!.kind = 'bot';
    coverSeat(s, 0, seededRng(1));
    expect(s.players[0]!.ages.picks).toHaveLength(1);
  });

  it('all have a source, and do something in every era', () => {
    for (const id of FOCUS_IDS) {
      expect(FOCUSES[id].sources.length).toBeGreaterThan(0);
      for (let era = 1; era < ERAS.length; era++)
        expect(Object.keys(FOCUSES[id].effects(era)).length).toBeGreaterThan(0);
    }
  });
});

describe('fairness of ages', () => {
  it('refuses a choice after confirming, on another turn, and for an age only someone else has', () => {
    const s = town();
    endEra(s, 0, 99);
    const trade = { type: 'focus', focus: 'trade', on: true } as const;
    expect(applyAction(s, 1, s.turn, trade)).toEqual({ ok: false, error: 'not-allowed' });
    expect(applyAction(s, 0, s.turn + 1, trade)).toEqual({ ok: false, error: 'wrong-turn' });
    expect(applyAction(s, 0, s.turn - 1, trade)).toEqual({ ok: false, error: 'wrong-turn' });
    act(s, 0, { type: 'confirm' });
    expect(act(s, 0, trade)).toEqual({ ok: false, error: 'already-confirmed' });
    expect(s.players[0]!.ages.picks).toEqual([]);
    for (const bad of ['constructor', '__proto__', 1, null, undefined])
      expect(parseAction({ type: 'focus', focus: bad, on: true })).toBeNull();
    expect(parseAction({ type: 'focus', focus: 'trade', on: 1 })).toBeNull();
  });

  it('shows rivals which age it is, once they have met, and nothing else', () => {
    const s = newMatch(5);
    playTo(s, 60);
    const [me, rival] = [s.players[0]!, s.players[1]!];
    me.met = [1];
    const before = JSON.stringify(viewFor(s, 0));
    rival.ages = {
      era: rival.ages.era,
      glories: [{ id: 'conquest', of: 'Secretville', turn: 50, fame: 9 }],
      low: 1,
      high: 2,
      picks: ['might'],
      last: ['arts'],
      past: ['dark'],
    };
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
    rival.society.age = { kind: 'renewal', era: 1, focus: ['might'] };
    const v = viewFor(s, 0);
    expect(v.players[1]!.age).toBe('renewal');
    expect(JSON.stringify(v)).not.toMatch(/"might"|Secretville/);
    me.met = [];
    expect(viewFor(s, 0).players[1]).not.toHaveProperty('age');
  });

  it('tells only those who have met a country about its new age', () => {
    const s = town();
    s.players[2]!.met = [];
    endEra(s, 0, 99);
    const heard = (seat: number) => news(s, 'age', seat).some((e) => e.type === 'age' && e.seat === 0);
    expect([0, 1, 2, 3].map(heard)).toEqual([true, true, false, true]);
    // Great deeds are nobody else's business.
    expect(news(s, 'glory', 1).length + news(s, 'glory', 3).length).toBe(0);
  });
});

describe('a match that began before there were ages', () => {
  it('starts to count from the next turn, without fame for the past or a dark age at once', () => {
    const file = new URL('./fixtures/match-v14.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    for (const p of s.players) {
      expect(p.ages.era).toBeNull();
      expect(p.society.age).toEqual({ kind: 'steady', era: 0, focus: [] });
      expect(viewFor(s, p.seat).you.ages).toMatchObject({ fame: 0, options: [] });
    }
    endTurn(s);
    const era = calendarEra(s.turn, s.turnLimit);
    for (const p of s.players.filter((o) => o.alive)) {
      expect(p.ages).toMatchObject({ era, low: 0, past: [] });
      expect(fameIn(p.ages, era, s.turnLimit)).toBe(0);
      expect(p.ages.glories.length).toBeGreaterThan(3);
    }
    expect(deserialize(serialize(s))).toEqual(s);
    playTo(s, eraEnds(era, s.turnLimit) + 1);
    for (const p of s.players.filter((o) => o.alive)) {
      expect(p.ages.past).toHaveLength(1);
      expect(p.society.age).toMatchObject({ era: era + 1 });
      expect(p.society.age.kind).not.toBe('dark');
    }
  });
});

describe('ages in a full match', () => {
  it('bring golden and dark ages to a fair share of countries', () => {
    const kinds: AgeKind[] = [];
    for (const seed of [1, 2]) {
      const s = newMatch(0, seed, 'blitz');
      playTo(s, 200, seed);
      for (const p of s.players) {
        kinds.push(...p.ages.past);
        // One entry for each great deed, and never the same one twice.
        const keys = p.ages.glories.map((g) => `${g.id}:${g.of}`);
        expect(new Set(keys).size).toBe(keys.length);
        // An age that began as the match was won has no turn left to choose a focus in.
        const begun = p.events.some((e) => e.type === 'age' && e.seat === p.seat && e.turn === s.turn);
        if (p.alive && !begun && ageDef(p.society.age.kind).picks)
          expect(p.society.age.focus.length).toBeGreaterThan(0);
      }
    }
    const share = (...of: AgeKind[]) => kinds.filter((k) => of.includes(k)).length / kinds.length;
    expect(share('golden', 'renewal')).toBeGreaterThan(0.15);
    expect(share('golden', 'renewal')).toBeLessThan(0.65);
    expect(share('dark')).toBeGreaterThan(0.03);
    expect(share('dark')).toBeLessThan(0.45);
  });
});
