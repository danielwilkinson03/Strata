import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  answerDef,
  answerPrice,
  answersOf,
  applyAction,
  boonEffects,
  coverSeat,
  DILEMMA_IDS,
  DILEMMAS,
  DILEMMAS_EACH,
  type DilemmaId,
  defaultAnswer,
  deserialize,
  ERAS,
  echoTurns,
  effectsOf,
  fittingDilemmas,
  type GameState,
  gainOf,
  parseAction,
  partOf,
  SPEEDS,
  type SpeedId,
  seededRng,
  serialize,
  twiceFor,
  viewFor,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

/** A country with one city, asked about something, with gold to answer. */
function asked(id: DilemmaId, era = 0): GameState {
  const { state: s } = arena([]);
  s.turn = 30;
  s.cities.a = city('a', 0, 1000);
  s.players[0]!.gold = 500;
  s.players[0]!.fate = {
    part: 0,
    open: { id, era, city: 'a', until: 33, answer: null, paid: 0 },
    coming: [],
    past: [],
  };
  syncVision(s);
  return s;
}
const fate = (s: GameState, seat = 0) => s.players[seat]!.fate;
const choose = (s: GameState, dilemma: DilemmaId, answer: string | null) =>
  act(s, 0, { type: 'answer', dilemma, answer });
const heard = (s: GameState, type: string, seat = 0) =>
  s.players[seat]!.events.filter((e) => e.type === type);

describe('the moments there are', () => {
  it.each(DILEMMA_IDS)('%s is complete, with an answer that is free', (id) => {
    const d = DILEMMAS[id];
    expect(d.sources.length).toBeGreaterThan(0);
    for (const s of d.sources) expect(s).toMatch(/^https:\/\//);
    expect(d.eras[0]).toBeLessThanOrEqual(d.eras[1]);
    expect(d.eras[1]).toBeLessThan(ERAS.length);
    const names = answersOf(id);
    expect(names.length).toBeGreaterThanOrEqual(2);
    expect(names.length).toBeLessThanOrEqual(3);
    for (let era = d.eras[0]; era <= d.eras[1]; era++) {
      expect(answerPrice(id, defaultAnswer(id), era, 'standard')).toBe(0);
      for (const a of names) {
        const { now, later } = answerDef(id, a);
        const gains = [gainOf(now, era, 'standard'), gainOf(later?.gives, era, 'standard')];
        for (const { gold, effects, turns, ...rest } of gains) {
          expect(Object.values(rest).every((n) => (n as number) > 0)).toBe(true);
          expect(!!effects).toBe(!!turns);
          // The free answer has no drawbacks either.
          if (a === defaultAnswer(id)) expect(JSON.stringify(effects ?? {}), a).not.toContain('-');
          expect(Number.isNaN(gold)).toBe(false);
        }
        expect(
          gains.some((g) => Object.values(g).some((n) => typeof n !== 'number' || n > 0)),
          a,
        ).toBe(true);
      }
    }
    // Only one about another country can name it.
    const all = JSON.stringify(d);
    if (all.includes('{rival}')) expect(d.needs.some((n) => n === 'war' || n === 'peace')).toBe(true);
    expect(all.replaceAll('{rival}', '').replaceAll('{city}', '')).not.toMatch(/\{\w+\}/);
  });

  it('leave enough to choose from in every era', () => {
    for (let era = 0; era < ERAS.length; era++)
      expect(
        DILEMMA_IDS.filter((id) => DILEMMAS[id].eras[0] <= era && era <= DILEMMAS[id].eras[1]).length,
      ).toBeGreaterThan(5);
  });
});

describe('when they come', () => {
  it('is spread over the match in the same way at every speed', () => {
    for (const speed of Object.keys(SPEEDS) as SpeedId[]) {
      const limit = SPEEDS[speed].turns;
      const parts = new Set<number>();
      for (let t = 1; t <= limit; t++) {
        const now = partOf(t, limit);
        if (!now) continue;
        parts.add(now.part);
        // Whoever has not had one by then gets it before the part is over.
        expect(partOf(now.by, limit)?.part).toBe(now.part);
      }
      expect(parts.size).toBe(DILEMMAS_EACH);
      expect(partOf(1, limit)).toBeNull();
      expect(partOf(limit, limit)).toBeNull();
    }
  });

  it('gives every country about as many, none of them twice', () => {
    const s = newMatch(0, 3, 'blitz');
    playTo(s, 500);
    const alive = s.players.filter((p) => p.alive);
    const had = alive.map((p) => p.fate.past.length + Number(!!p.fate.open));
    expect(Math.max(...had) - Math.min(...had)).toBeLessThanOrEqual(1);
    expect(Math.min(...had)).toBeGreaterThanOrEqual(6);
    for (const p of alive) expect(new Set(p.fate.past.map((x) => x.id)).size).toBe(p.fate.past.length);
    // Everything announced has come by the end, or is too close to it to matter.
    for (const p of alive) for (const e of p.fate.coming) expect(e.due).toBeLessThanOrEqual(s.turnLimit);
  });

  it('only fits what is going on', () => {
    const { state: s } = arena([]);
    s.cities.a = city('a', 0, 1000);
    const ids = () => fittingDilemmas(s, 0).map((f) => f.id);
    s.turn = 20;
    expect(ids()).toContain('comet');
    expect(ids()).not.toContain('unpaid-builders');
    s.cities.a.making = 'wonder:great-pyramid';
    const builders = fittingDilemmas(s, 0).find((f) => f.id === 'unpaid-builders')!;
    expect(builders.cities.map((c) => c.id)).toEqual(['a']);
    // What is happening now is likelier than what is always true.
    expect(builders.weight).toBeGreaterThan(fittingDilemmas(s, 0).find((f) => f.id === 'comet')!.weight);
    fate(s).past = [{ id: 'comet', answer: 'wait', city: 'a', turn: 5 }];
    expect(ids()).not.toContain('comet');
    // Too late for what it would bring later.
    s.turn = s.turnLimit - 5;
    expect(ids()).not.toContain('unpaid-builders');
  });

  it('calls nothing "several" that is only one, however fast the match', () => {
    for (const speed of Object.keys(SPEEDS) as SpeedId[]) {
      const { state: s } = arena([]);
      s.speed = speed;
      s.turn = 10;
      s.cities.a = city('a', 0, 1000);
      const ids = () => fittingDilemmas(s, 0).map((f) => f.id);
      expect(ids(), speed).not.toContain('laws-in-stone');
      s.cities.b = city('b', 0, 1010);
      expect(ids(), speed).toContain('laws-in-stone');
    }
  });

  it('speaks of a war only with a country that is met and still there', () => {
    const { state: s } = arena([]);
    s.cities.a = city('a', 0, 1000);
    s.turn = 20;
    const about = () =>
      fittingDilemmas(s, 0)
        .filter((f) => DILEMMAS[f.id].needs.includes('war'))
        .flatMap((f) => f.seats);
    war(s, 0, 2);
    expect(new Set(about()).size === 0 || about().every((x) => x === 2)).toBe(true);
    s.players[0]!.met = [1];
    expect(about()).toEqual([]);
  });
});

describe('answering', () => {
  it('takes the gold at once, and gives it back for a change of mind', () => {
    const s = asked('comet');
    const [watch, calm] = ['watch', 'calm'].map((a) => answerPrice('comet', a, 0, s.speed)) as [
      number,
      number,
    ];
    expect(watch).toBeGreaterThan(calm);
    expect(choose(s, 'comet', 'watch').ok).toBe(true);
    expect(s.players[0]!.gold).toBe(500 - watch);
    expect(choose(s, 'comet', 'calm').ok).toBe(true);
    expect(s.players[0]!.gold).toBe(500 - calm);
    expect(choose(s, 'comet', null).ok).toBe(true);
    expect(s.players[0]!.gold).toBe(500);
    // Changing over works with only the gold that was set aside.
    choose(s, 'comet', 'watch');
    s.players[0]!.gold = 0;
    expect(choose(s, 'comet', 'calm').ok).toBe(true);
    expect(s.players[0]!.gold).toBe(watch - calm);
  });

  it('refuses what cannot be paid, and changes nothing', () => {
    const s = asked('comet');
    s.players[0]!.gold = 3;
    const before = serialize(s);
    expect(choose(s, 'comet', 'watch')).toEqual({ ok: false, error: 'too-poor' });
    expect(serialize(s)).toBe(before);
    expect(choose(s, 'comet', 'wait').ok).toBe(true);
  });

  it('is only for the one that is open, on the current turn, and before confirming', () => {
    const s = asked('comet');
    const answer = { type: 'answer', dilemma: 'comet', answer: 'watch' } as const;
    expect(choose(s, 'eclipse', defaultAnswer('eclipse'))).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(s, 1, answer)).toEqual({ ok: false, error: 'not-allowed' });
    expect(applyAction(s, 0, s.turn - 1, answer)).toEqual({ ok: false, error: 'wrong-turn' });
    expect(applyAction(s, 0, s.turn + 1, answer)).toEqual({ ok: false, error: 'wrong-turn' });
    act(s, 0, { type: 'confirm' });
    expect(act(s, 0, answer)).toEqual({ ok: false, error: 'already-confirmed' });
    expect(fate(s).open!.answer).toBeNull();
    for (const bad of [
      { type: 'answer', dilemma: 'comet' },
      { type: 'answer', dilemma: 'comet', answer: 'constructor' },
      { type: 'answer', dilemma: 'comet', answer: 'pay' },
      { type: 'answer', dilemma: '__proto__', answer: null },
      { type: 'answer', dilemma: 'toString', answer: null },
    ])
      expect(parseAction(bad)).toBeNull();
  });

  it('is final once the turn ends, and brings what was promised', () => {
    const s = asked('comet');
    choose(s, 'comet', 'calm');
    const { faith } = s.players[0]!.society;
    endTurn(s);
    const gain = gainOf(answerDef('comet', 'calm').now, 0, s.speed);
    expect(s.players[0]!.society.faith).toBeCloseTo(faith + gain.faith!, 0);
    expect(fate(s).past).toMatchObject([{ id: 'comet', answer: 'calm', turn: 30 }]);
    expect(choose(s, 'comet', 'watch').ok).toBe(false);
    // It works like a policy, for exactly as many turns as it said.
    const happy = () => {
      const p = s.players[0]!;
      const without = { ...p, society: { ...p.society, boons: [] } };
      return effectsOf(p, s.turn, []).happiness > effectsOf(without, s.turn, []).happiness;
    };
    let turns = 0;
    while (happy() && turns < 99) {
      turns++;
      endTurn(s);
    }
    expect(turns).toBe(gain.turns);
  });

  it('counts culture as made by the country, which helps it hold out against that of others', () => {
    const after = (answer: string) => {
      const s = asked('comet');
      choose(s, 'comet', answer);
      endTurn(s);
      return s.players[0]!.society;
    };
    const [some, none] = [after('wait'), after('watch')];
    const { culture } = gainOf(answerDef('comet', 'wait').now, 0, 'standard');
    expect(some.total - none.total).toBeCloseTo(culture!, 5);
    expect(some.culture - none.culture).toBeCloseTo(culture!, 5);
  });

  it('happens by itself when the time is up, for free', () => {
    const s = asked('comet');
    for (let i = 0; i < 3; i++) endTurn(s);
    expect(fate(s).open).not.toBeNull();
    endTurn(s);
    expect(fate(s).past).toMatchObject([{ id: 'comet', answer: defaultAnswer('comet'), turn: 33 }]);
    expect(heard(s, 'dilemma-settled')).toMatchObject([{ alone: true }]);
  });
});

describe('what comes later', () => {
  it('comes on the turn it was announced for, and once', () => {
    const s = asked('comet');
    choose(s, 'comet', 'watch');
    endTurn(s);
    const due = 30 + echoTurns(answerDef('comet', 'watch').later!.after, s.speed);
    expect(viewFor(s, 0).you.fate.coming).toMatchObject([{ id: 'comet', due, have: 0 }]);
    s.turn = due - 1;
    endTurn(s);
    expect(heard(s, 'dilemma-back')).toHaveLength(0);
    endTurn(s);
    expect(heard(s, 'dilemma-back')).toMatchObject([{ turn: due, dilemma: 'comet', answer: 'watch' }]);
    expect(heard(s, 'dilemma-back')[0]).not.toHaveProperty('twice');
    endTurn(s);
    expect(heard(s, 'dilemma-back')).toHaveLength(1);
    expect(fate(s).coming).toEqual([]);
  });

  it('is doubled by the feat it names', () => {
    const twice = twiceFor(answerDef('comet', 'watch'), 'standard')!;
    const science = (libraries: number) => {
      const s = asked('comet');
      for (let i = 0; i < libraries; i++)
        s.cities[`l${i}`] = { ...city(`l${i}`, 0, 1000 + i * 5), buildings: ['library'] };
      fate(s).open = null;
      fate(s).coming = [{ id: 'comet', answer: 'watch', era: 0, city: 'a', due: 30 }];
      endTurn(s);
      const [back] = heard(s, 'dilemma-back');
      return back && 'twice' in back && back.twice ? 2 : 1;
    };
    expect(twice.feat).toBe('building:library');
    expect(science(twice.n - 1)).toBe(1);
    expect(science(twice.n)).toBe(2);
    const once = gainOf(answerDef('comet', 'watch').later!.gives, 0, 'standard').science!;
    expect(gainOf(answerDef('comet', 'watch').later!.gives, 0, 'standard', true).science).toBeGreaterThan(
      once * 1.9,
    );
  });
});

describe('fairness', () => {
  it('shows nobody else what is asked, answered or still to come', () => {
    const s = asked('comet');
    const before = JSON.stringify(viewFor(s, 1));
    choose(s, 'comet', 'calm');
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    fate(s).past = [{ id: 'eclipse', answer: 'wait', city: 'a', turn: 3 }];
    fate(s).coming = [{ id: 'comet', answer: 'watch', era: 0, city: 'a', due: 60 }];
    s.players[0]!.society.boons = [{ id: 'comet', answer: 'calm', later: false, until: 50 }];
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    expect(viewFor(s, 0).pasts).toBeUndefined();
  });

  it('shows what everyone decided once the match is over', () => {
    const s = asked('comet');
    s.turn = s.turnLimit;
    fate(s).past = [{ id: 'comet', answer: 'calm', city: 'a', turn: 30 }];
    fate(s).open = null;
    endTurn(s);
    expect(viewFor(s, 1).pasts![0]).toEqual([{ id: 'comet', answer: 'calm', city: 'a', turn: 30 }]);
  });

  it('gives nobody anything for a match that is loaded again', () => {
    const s = asked('comet');
    choose(s, 'comet', 'watch');
    const copy = deserialize(serialize(s));
    endTurn(s);
    endTurn(copy);
    expect(serialize(copy)).toBe(serialize(s));
  });
});

describe('bots', () => {
  const answers = (s: GameState, seat: number, mode: 'play' | 'cover') =>
    planTurn(viewFor(s, seat), seededRng(1), mode).filter((a) => a.type === 'answer');
  it('answer at once with something they can pay for', () => {
    for (const id of DILEMMA_IDS) {
      const s = asked(id, DILEMMAS[id].eras[0]);
      s.players[0]!.fate.open!.seat = 1;
      const [a] = answers(s, 0, 'play');
      expect(a, id).toBeDefined();
      expect(act(s, 0, a!).ok, id).toBe(true);
    }
  });
  it('leave the choice to a player they stand in for', () => {
    const s = asked('comet');
    expect(answers(s, 0, 'cover')).toHaveLength(0);
    coverSeat(s, 0, seededRng(1));
    expect(fate(s).open!.answer).toBeNull();
  });
});

describe('a match that began before them', () => {
  it('joins in at its next part, and does not make up for the ones it missed', () => {
    const file = new URL('./fixtures/match-v28.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(s.players.every((p) => p.fate.past.length === 0 && !p.fate.open)).toBe(true);
    const from = s.turn;
    playTo(s, from + 35);
    const had = s.players.filter((p) => p.alive).map((p) => p.fate.past.length + Number(!!p.fate.open));
    expect(Math.min(...had)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...had)).toBeLessThanOrEqual(3);
  });
});

it('counts what lasts together with policies', () => {
  const boon = { id: 'comet', answer: 'calm', later: false, until: 50 } as const;
  expect(boonEffects(boon)).toEqual({ happiness: 1 });
});
