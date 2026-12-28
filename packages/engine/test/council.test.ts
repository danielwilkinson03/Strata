import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  type Action,
  CALLS,
  coalitionPrize,
  coalitionTurns,
  councilTurn,
  type Deal,
  deserialize,
  type GameEvent,
  type GameState,
  joinTurns,
  LAW_IDS,
  LAW_NUMBERS,
  LAWS,
  type LawId,
  lawDues,
  lawTurn,
  noTerms,
  pactBetween,
  parseAction,
  SPEEDS,
  seededRng,
  serialize,
  VOWS,
  type VowKey,
  viewFor,
} from '../src/index.ts';
import { startPact } from '../src/turn/diplomacy.ts';
import { makeVow } from '../src/turn/standing.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

const events = <T extends GameEvent['type']>(s: GameState, seat: number, type: T) =>
  s.players[seat]!.events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const vote = (law: LawId, yes: boolean | null): Action => ({ type: 'law-vote', law, yes });
const join = (against: number, on = true): Action => ({ type: 'coalition', against, on });

/** Five countries with a city each, all of them people, with the council about to vote on two rules. */
function council(laws: LawId[] = ['free-trade', 'work-hours'], wait = 0) {
  const { state: s } = arena([]);
  for (const p of s.players) {
    s.cities[`c${p.seat}`] = { ...city(`c${p.seat}`, p.seat, 1000 + p.seat * 20), size: 3, capital: true };
    p.gold = 500;
  }
  syncVision(s);
  s.turn = lawTurn(s.turnLimit, 0) - wait;
  s.laws.agenda = { turn: s.turn + wait, laws };
  return s;
}
const promise = (vow: VowKey, gold = 20): Deal => ({
  give: { ...noTerms(), gold },
  take: { ...noTerms(), vows: [vow] },
  pacts: [],
});

describe('rules of the World Council', () => {
  it('says ahead at every speed what comes up, and never the same twice running', () => {
    for (const { turns } of Object.values(SPEEDS)) {
      const all = Array.from({ length: 12 }, (_, n) => lawTurn(turns, n));
      expect(new Set(all).size).toBe(all.length);
      // They go on in a match that takes longer than expected.
      expect(all.at(-1)).toBeGreaterThan(turns);
    }
    const s = newMatch(0, 3, 'blitz');
    let last: LawId[] = [];
    const seen = new Set<string>();
    const rng = seededRng(6);
    while (!s.ending && s.turn < s.turnLimit) {
      const { agenda } = s.laws;
      if (agenda && !seen.has(`${agenda.turn}`)) {
        seen.add(`${agenda.turn}`);
        expect(agenda.turn - s.turn).toBeGreaterThanOrEqual(2);
        expect(agenda.laws).toHaveLength(2);
        for (const law of agenda.laws) expect(last).not.toContain(law);
        last = agenda.laws;
      }
      playTo(s, s.turn + 1, rng() * 1000);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('accepts a rule with more votes for than against, and changes nothing on a tie', () => {
    const s = council();
    // An allied town makes one vote count double.
    s.towns = s.towns.slice(0, 1);
    s.towns[0]!.ally = 2;
    s.towns[0]!.standing[2] = 500;
    act(s, 0, vote('free-trade', true));
    act(s, 1, vote('free-trade', true));
    act(s, 2, vote('free-trade', false));
    act(s, 2, vote('work-hours', true));
    act(s, 3, vote('work-hours', false));
    endTurn(s);
    const [trade, hours] = viewFor(s, 4).laws.last!.results;
    expect(trade).toMatchObject({ law: 'free-trade', passed: false, repeal: false });
    expect(trade!.votes[2]).toEqual({ seat: 2, yes: false, count: 4 });
    expect(trade!.votes[4]).toEqual({ seat: 4, yes: null, count: 2 });
    expect(hours!.passed).toBe(true);
    expect(s.laws.active.map((l) => l.law)).toEqual(['work-hours']);
    expect(events(s, 4, 'law')).toHaveLength(2);
  });

  it('ends a rule in force when it comes up again and is accepted', () => {
    const s = council(['heritage']);
    s.laws.active = [{ law: 'heritage', since: 10 }];
    act(s, 0, vote('heritage', true));
    endTurn(s);
    expect(s.laws.active).toEqual([]);
    expect(events(s, 1, 'law')[0]).toMatchObject({ repeal: true, passed: true });
  });

  it('only takes votes on the turn of the vote, on what is proposed, and before confirming', () => {
    const early = council(['free-trade'], 4);
    expect(act(early, 0, vote('free-trade', true)).ok).toBe(false);
    const s = council(['free-trade']);
    expect(act(s, 0, vote('no-nukes', true)).ok).toBe(false);
    expect(act(s, 0, vote('free-trade', true))).toEqual({ ok: true });
    expect(act(s, 0, vote('free-trade', null))).toEqual({ ok: true });
    expect(s.players[0]!.plan.laws).toEqual({});
    act(s, 0, { type: 'confirm' });
    expect(act(s, 0, vote('free-trade', true))).toEqual({ ok: false, error: 'already-confirmed' });
    for (const bad of [
      { type: 'law-vote', law: 'constructor', yes: true },
      { type: 'law-vote', law: 'free-trade', yes: 1 },
      { type: 'coalition', against: '1', on: true },
      { type: 'coalition', against: 1 },
    ])
      expect(parseAction(bad)).toBeNull();
  });

  it('keeps votes secret until the turn ends', () => {
    const s = council();
    const before = JSON.stringify(viewFor(s, 1));
    act(s, 0, vote('free-trade', true));
    act(s, 0, vote('work-hours', false));
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
  });

  it('does what each rule says', () => {
    const s = council();
    const on = (...laws: LawId[]) => {
      s.laws.active = laws.map((law) => ({ law, since: 1 }));
    };
    const happy = () => viewFor(s, 0).cities.find((c) => c.own)!.own!.happiness;
    const income = () => viewFor(s, 0).you.income;
    const calm = happy().total;
    on('work-hours');
    expect(happy().total).toBe(calm + LAW_NUMBERS.happiness);
    expect(happy().parts.laws).toBe(LAW_NUMBERS.happiness);
    on();
    const plain = income();
    expect(lawDues(s, 0)).toBe(0);
    on('open-science');
    expect(income().science).toBeGreaterThan(plain.science);
    expect(income().gold).toBeCloseTo(plain.gold - lawDues(s, 0), 1);
    on('relief');
    expect(income().gold).toBeCloseTo(plain.gold - lawDues(s, 0), 1);
    expect(lawDues(s, 0)).toBeGreaterThan(0);
    on('luxury-tax');
    expect(income().culture).toBeGreaterThan(plain.culture);
    // Wars already begun go on, but nobody can start one with a town.
    const town = s.towns[0]!;
    if (!town.met.includes(0)) town.met.push(0);
    const attack: Action = { type: 'declare-war', seat: town.owner, on: true };
    on('free-towns');
    expect(act(s, 0, attack)).toEqual({ ok: false, error: 'law' });
    on();
    expect(act(s, 0, attack).ok).toBe(true);
  });

  it('stops nuclear weapons from being made and used, and keeps the work done', () => {
    const { state: s, unit } = arena([{ type: 'atomic-bomb', owner: 0, at: 1000 }]);
    s.cities.a = {
      ...city('a', 0, 1000),
      size: 5,
      making: 'unit:atomic-bomb',
      queue: ['building:library'],
      stock: { 'unit:atomic-bomb': 9 },
    };
    syncVision(s);
    war(s, 0, 1);
    s.players[0]!.techs.push('writing', 'nuclear-fission');
    for (const at of [1001, 1002, 999])
      Object.assign(s.tiles[at]!, { o: 0, c: 'a', r: 'uranium', i: 'mine' });
    s.players[0]!.known[1004] = { o: 1 };
    const launch: Action = { type: 'order', unit: unit[0]!.id, order: { do: 'nuke', to: 1004 } };
    expect(act(s, 0, launch)).toEqual({ ok: true });
    s.turn = lawTurn(s.turnLimit, 2);
    s.laws.agenda = { turn: s.turn, laws: ['no-nukes'] };
    act(s, 1, vote('no-nukes', true));
    unit[0]!.order = null;
    endTurn(s);
    expect(s.laws.active[0]!.law).toBe('no-nukes');
    expect(act(s, 0, launch)).toEqual({ ok: false, error: 'law' });
    expect(s.cities.a.making).toBe('building:library');
    expect(s.cities.a.stock['unit:atomic-bomb']).toBeGreaterThanOrEqual(9);
    expect(act(s, 0, { type: 'produce', city: 'a', item: 'unit:atomic-bomb' }).ok).toBe(false);
  });

  it('has a sourced story for every rule, call and promise', () => {
    for (const d of [...Object.values(LAWS), ...Object.values(CALLS), ...Object.values(VOWS)]) {
      expect(d.story.length, d.name).toBeLessThanOrEqual(230);
      expect(d.sources.length, d.name).toBeGreaterThan(0);
    }
    expect(LAW_IDS.length).toBeGreaterThan(6);
  });
});

describe('bargaining for votes', () => {
  const agree = (s: GameState, from: number, to: number, d: Deal) => {
    expect(act(s, from, { type: 'propose', seat: to, deal: d })).toEqual({ ok: true });
    endTurn(s);
    expect(act(s, to, { type: 'accept', seat: from, on: true })).toEqual({ ok: true });
    endTurn(s);
  };

  it('votes for whoever does not vote, and counts as keeping the promise', () => {
    const s = council(['free-trade'], 3);
    agree(s, 0, 1, promise('yes:free-trade'));
    expect(viewFor(s, 0).players[1]!.vows).toEqual([
      { mine: false, what: 'yes:free-trade', until: s.laws.agenda!.turn },
    ]);
    while (s.laws.agenda?.laws[0] === 'free-trade') endTurn(s);
    expect(s.laws.last!.results[0]!.votes[1]!.yes).toBe(true);
    expect(s.laws.active[0]!.law).toBe('free-trade');
    expect(s.deeds.map((d) => d.what)).toContain('kept-promise');
    expect(s.vows).toEqual([]);
  });

  it('lets a promise be broken, and everyone remembers', () => {
    const s = council(['free-trade'], 2);
    agree(s, 0, 1, promise('yes:free-trade'));
    expect(act(s, 1, vote('free-trade', false))).toEqual({ ok: true });
    endTurn(s);
    expect(s.deeds.some((d) => d.by === 1 && d.what === 'broke-promise')).toBe(true);
    expect(events(s, 0, 'promise')[0]).toMatchObject({ kept: false });
  });

  it('still counts when it is agreed on the turn of the vote itself', () => {
    const s = council(['free-trade'], 1);
    act(s, 0, { type: 'propose', seat: 1, deal: promise('yes:free-trade') });
    endTurn(s);
    // The vote chosen before accepting makes way for the promise.
    act(s, 1, vote('free-trade', false));
    act(s, 1, { type: 'accept', seat: 0, on: true });
    endTurn(s);
    expect(s.laws.last!.results[0]!.votes[1]!.yes).toBe(true);
    expect(s.deeds.some((d) => d.what === 'broke-promise')).toBe(false);
  });

  it('cannot be promised to both sides, and the refusal gives nothing away to the one who asks', () => {
    const s = council(['free-trade'], 5);
    const ask: Action = { type: 'propose', seat: 1, deal: promise('no:free-trade') };
    expect(act(s, 0, ask)).toEqual({ ok: true });
    act(s, 0, { type: 'propose', seat: 1, deal: null });
    makeVow(s, 1, 2, 'yes:free-trade');
    expect(act(s, 0, ask)).toEqual({ ok: true });
    endTurn(s);
    expect(act(s, 1, { type: 'accept', seat: 0, on: true }).ok).toBe(false);
  });

  it('is only possible for something that is really coming up', () => {
    const s = council(['free-trade'], 5);
    const offer = (vow: VowKey): Action => ({
      type: 'propose',
      seat: 1,
      deal: { give: { ...noTerms(), vows: [vow] }, take: noTerms(), pacts: [] },
    });
    expect(act(s, 0, offer('yes:free-trade')).ok).toBe(true);
    expect(act(s, 0, offer('yes:heritage')).ok).toBe(false);
    s.laws.agenda = null;
    expect(act(s, 0, offer('yes:free-trade')).ok).toBe(false);
  });

  it('has bots stand by a vote they have just sold', () => {
    const s = council(['free-trade'], 1);
    s.players[1]!.kind = 'bot';
    act(s, 0, { type: 'propose', seat: 1, deal: promise('yes:free-trade', 450) });
    endTurn(s);
    const plan = planTurn(viewFor(s, 1), seededRng(2), 'play');
    expect(plan).toContainEqual({ type: 'accept', seat: 0, on: true });
    expect(plan.some((a) => a.type === 'law-vote' && a.law === 'free-trade')).toBe(false);
  });

  it('ends quietly with either country', () => {
    for (const gone of [0, 1]) {
      const s = council(['free-trade']);
      makeVow(s, 1, 0, 'yes:free-trade');
      if (gone === 0) act(s, 1, vote('free-trade', false));
      delete s.cities[`c${gone}`];
      for (const u of Object.values(s.units)) if (u.owner === gone) delete s.units[u.id];
      endTurn(s);
      expect(s.players[gone]!.alive).toBe(false);
      expect(s.deeds).toEqual([]);
      expect(events(s, 2, 'promise')).toEqual([]);
      expect(s.vows).toEqual([]);
    }
  });

  it('works for the election of a leader too', () => {
    const { state: s } = arena([]);
    s.turn = councilTurn(s.turnLimit, 0);
    makeVow(s, 1, 0, 'elect:0');
    makeVow(s, 2, 0, 'elect:0');
    makeVow(s, 3, 0, 'elect:0');
    act(s, 0, { type: 'vote', seat: 0 });
    act(s, 3, { type: 'vote', seat: 4 });
    endTurn(s);
    expect(s.council.last!.votes.map((v) => v.to)).toEqual([0, 0, 0, 4, null]);
    expect(s.deeds.filter((d) => d.what === 'kept-promise').map((d) => d.by)).toEqual([1, 2]);
    expect(s.deeds.filter((d) => d.what === 'broke-promise').map((d) => d.by)).toEqual([3]);
  });
});

describe('coalitions', () => {
  /** Seat 1 is about to take the capital of seat 0, next to a city of seat 2. */
  function fall() {
    const { state: s, unit } = arena([
      { type: 'tank', owner: 1, at: 1001, order: { do: 'move', to: 1000 } },
      { type: 'tank', owner: 2, at: 1005 },
    ]);
    for (const [id, owner, at] of [
      ['cap', 0, 1000],
      ['two', 0, 1100],
      ['one', 1, 1300],
      ['far', 2, 1500],
      ['off', 3, 1700],
    ] as const)
      s.cities[id] = { ...city(id, owner, at), size: 5, ...(id === 'two' ? {} : { capital: true as const }) };
    s.cities.cap!.hp = 1;
    war(s, 0, 1);
    syncVision(s);
    endTurn(s);
    expect(s.cities.cap!.owner).toBe(1);
    return { s, unit };
  }
  const pass = (s: GameState, turns: number) => {
    for (let i = 0; i < turns; i++) endTurn(s);
  };

  it('calls everyone who knows both sides when a capital falls', () => {
    const { s } = fall();
    expect(viewFor(s, 2).coalitions[0]).toMatchObject({
      against: 1,
      why: 'capital',
      victim: 0,
      cityName: 'cap',
      open: true,
      formed: false,
    });
    expect(viewFor(s, 1).coalitions[0]!.open).toBe(false);
    s.players[4]!.met = [1];
    expect(viewFor(s, 4).coalitions).toEqual([]);
    // Not having heard of it looks the same as there being nothing to join.
    expect(act(s, 4, join(1))).toEqual(act(s, 4, join(3)));
  });

  it('goes to war together, frees the capital and shares the reward', () => {
    const { s, unit } = fall();
    startPact(s, 1, 4, 'alliance');
    makeVow(s, 2, 1, 'no-war');
    const secret = JSON.stringify(viewFor(s, 1));
    expect(act(s, 2, join(1))).toEqual({ ok: true });
    expect(act(s, 3, join(1))).toEqual({ ok: true });
    expect(act(s, 4, join(1))).toEqual({ ok: false, error: 'treaty' });
    expect(JSON.stringify(viewFor(s, 1))).toBe(secret);
    endTurn(s);
    expect(viewFor(s, 1).coalitions[0]!.members).toEqual([2, 3]);
    expect(viewFor(s, 2).players[1]!.atWar).toBe(false);
    pass(s, joinTurns(s.speed));
    expect(s.coalitions[0]).toMatchObject({ formed: true, members: [2, 3] });
    for (const m of [2, 3]) expect(viewFor(s, m).players[1]!.atWar).toBe(true);
    expect(pactBetween(s, 2, 3, 'borders')).toBeDefined();
    // Allies of the other side stay out, and nobody pays for this war with their good name.
    expect(viewFor(s, 4).players[2]!.atWar).toBe(false);
    expect(s.deeds.filter((d) => d.by === 2 || d.by === 3)).toEqual([]);
    const { gold } = s.players[3]!;
    s.units[unit[1]!.id]!.at = 1001;
    s.units[unit[1]!.id]!.hp = 100;
    s.cities.cap!.hp = 1;
    delete s.units[unit[0]!.id];
    syncVision(s);
    const prize = coalitionPrize(s);
    expect(act(s, 2, { type: 'order', unit: unit[1]!.id, order: { do: 'move', to: 1000 } }).ok).toBe(true);
    endTurn(s);
    expect(s.cities.cap).toMatchObject({ owner: 0, capital: true });
    expect(s.coalitions).toEqual([]);
    expect(s.players[3]!.gold).toBeGreaterThanOrEqual(gold + prize - 30);
    expect(events(s, 2, 'coalition').at(-1)).toMatchObject({ end: 'won', gold: prize });
    expect(s.deeds.filter((d) => d.what === 'stood-up').map((d) => d.by)).toEqual([2, 3]);
    expect(Object.values(s.cities).filter((c) => c.owner === 0 && c.capital)).toHaveLength(1);
  });

  it('is no way to take payment and attack in the same breath', () => {
    const { s } = fall();
    act(s, 2, join(1));
    act(s, 3, join(1));
    while (s.turn < s.coalitions[0]!.until - 1) endTurn(s);
    s.players[1]!.gold = 300;
    const buy: Deal = {
      give: { ...noTerms(), gold: 200 },
      take: { ...noTerms(), vows: ['no-war'] },
      pacts: [],
    };
    expect(act(s, 1, { type: 'propose', seat: 2, deal: buy })).toEqual({ ok: true });
    endTurn(s);
    expect(act(s, 2, { type: 'accept', seat: 1, on: true })).toEqual({ ok: true });
    endTurn(s);
    expect(s.coalitions[0]!.formed).toBe(true);
    expect(events(s, 2, 'deal-failed')).toHaveLength(1);
    expect(s.players[1]!.gold).toBeGreaterThan(200);
  });

  it('does not count a capital as freed when someone else ends up with it', () => {
    const { s } = fall();
    act(s, 2, join(1));
    act(s, 3, join(1));
    pass(s, joinTurns(s.speed) + 1);
    // Handed to a member in a peace of their own.
    s.cities.cap!.owner = 2;
    delete s.wars['1-2'];
    endTurn(s);
    expect(s.coalitions).toEqual([]);
    expect(events(s, 3, 'coalition').at(-1)).toMatchObject({ end: 'failed' });
    expect(s.deeds.some((d) => d.what === 'stood-up')).toBe(false);
  });

  it('keeps borders open between members for as long as it lasts, and no longer', () => {
    const { s } = fall();
    startPact(s, 2, 3, 'borders', s.turn + 6);
    startPact(s, 0, 3, 'borders');
    for (const m of [0, 2, 3]) act(s, m, join(1));
    pass(s, joinTurns(s.speed) + 1);
    expect(pactBetween(s, 2, 3, 'borders')!.until).toBe(s.coalitions[0]!.until);
    expect(pactBetween(s, 0, 2, 'borders')).toBeDefined();
    delete s.wars['0-1'];
    endTurn(s);
    expect(pactBetween(s, 0, 2, 'borders')).toBeUndefined();
    expect(pactBetween(s, 2, 3, 'borders')).toBeDefined();
    s.cities.cap!.owner = 0;
    endTurn(s);
    expect(s.coalitions).toEqual([]);
    expect(pactBetween(s, 2, 3, 'borders')).toBeUndefined();
    // A treaty of their own is not touched.
    expect(pactBetween(s, 0, 3, 'borders')).toBeDefined();
  });

  it('comes to nothing with a single member, or with those who changed their mind', () => {
    const { s } = fall();
    act(s, 2, join(1));
    act(s, 3, join(1));
    endTurn(s);
    act(s, 3, join(1, false));
    pass(s, joinTurns(s.speed));
    expect(s.coalitions).toEqual([]);
    expect(viewFor(s, 2).players[1]!.atWar).toBe(false);
    expect(events(s, 2, 'coalition')[0]).toMatchObject({ end: 'lapsed' });
  });

  it('ends without a reward when time runs out, and a member that makes peace alone leaves', () => {
    const { s } = fall();
    act(s, 2, join(1));
    act(s, 3, join(1));
    pass(s, joinTurns(s.speed) + 1);
    expect(s.coalitions[0]!.formed).toBe(true);
    act(s, 2, { type: 'offer-peace', seat: 1, on: true });
    act(s, 1, { type: 'offer-peace', seat: 2, on: true });
    endTurn(s);
    expect(s.coalitions[0]!.members).toEqual([3]);
    pass(s, coalitionTurns(s.speed));
    expect(s.coalitions).toEqual([]);
    expect(s.deeds.some((d) => d.what === 'stood-up')).toBe(false);
    expect(events(s, 3, 'coalition').at(-1)).toMatchObject({ end: 'failed' });
  });

  it('answers a nuclear attack, and is content with any city', () => {
    const { state: s, unit } = arena([
      { type: 'atomic-bomb', owner: 1, at: 1000 },
      { type: 'tank', owner: 2, at: 1302 },
    ]);
    s.cities.one = { ...city('one', 1, 1000), size: 5, capital: true };
    s.cities.two = { ...city('two', 1, 1300), size: 5, hp: 1 };
    s.cities.hit = { ...city('hit', 0, 1006), size: 5, capital: true };
    war(s, 0, 1);
    syncVision(s);
    s.players[1]!.known[1006] = { o: 0 };
    expect(act(s, 1, { type: 'order', unit: unit[0]!.id, order: { do: 'nuke', to: 1006 } }).ok).toBe(true);
    endTurn(s);
    expect(viewFor(s, 3).coalitions[0]).toMatchObject({ against: 1, why: 'nuke' });
    // The victim is at war already, and can still be part of it.
    act(s, 0, join(1));
    act(s, 2, join(1));
    pass(s, joinTurns(s.speed) + 1);
    expect(s.coalitions[0]).toMatchObject({ formed: true, members: [0, 2] });
    s.cities.two!.hp = 1;
    s.units[unit[1]!.id]!.at = 1301;
    syncVision(s);
    expect(act(s, 2, { type: 'order', unit: unit[1]!.id, order: { do: 'move', to: 1300 } }).ok).toBe(true);
    endTurn(s);
    expect(s.cities.two).toMatchObject({ owner: 2 });
    expect(events(s, 0, 'coalition').at(-1)).toMatchObject({ end: 'won' });
  });

  it('counts members a country has not met without naming them', () => {
    const { s } = fall();
    act(s, 2, join(1));
    act(s, 3, join(1));
    endTurn(s);
    s.players[4]!.met = [0, 1, 2];
    expect(viewFor(s, 4).coalitions[0]).toMatchObject({ members: [2], others: 1 });
    expect(events(s, 4, 'joined').map((e) => e.seat)).toEqual([2, 3]);
  });

  it('is refused after confirming, and does not depend on who asks first', () => {
    const { s } = fall();
    const saved = serialize(s);
    const outcome = (seats: number[]) => {
      const t = deserialize(saved);
      for (const seat of seats) act(t, seat, join(1));
      endTurn(t);
      return serialize(t);
    };
    expect(outcome([3, 2])).toBe(outcome([2, 3]));
    act(s, 2, { type: 'confirm' });
    expect(act(s, 2, join(1))).toEqual({ ok: false, error: 'already-confirmed' });
  });
});

describe('bots and older matches', () => {
  it('has bots vote and keep their word', () => {
    const s = council(['arms-limits', 'heritage']);
    makeVow(s, 1, 0, 'no:heritage');
    const plan = planTurn(viewFor(s, 1), seededRng(2), 'play');
    const votes = plan.filter((a) => a.type === 'law-vote');
    expect(votes.some((a) => a.law === 'heritage')).toBe(false);
    expect(votes.length).toBeGreaterThan(0);
  });

  it('does not let the other side buy off members one by one', () => {
    const { state: s } = arena([]);
    for (const seat of [1, 2])
      s.cities[`c${seat}`] = { ...city(`c${seat}`, seat, 800 + seat * 400), size: 3 };
    war(s, 1, 2);
    s.players[2]!.kind = 'bot';
    syncVision(s);
    const peace: Deal = { give: { ...noTerms(), gold: 50 }, take: noTerms(), pacts: ['peace'] };
    s.players[2]!.proposals = { 1: peace };
    const accepts = () =>
      planTurn(viewFor(s, 2), seededRng(3), 'play').some((a) => a.type === 'accept' && a.seat === 1);
    expect(accepts()).toBe(true);
    const c = { against: 1, why: 'nuke' as const, since: 1, until: 40, formed: true, members: [2, 3] };
    s.coalitions = [c];
    expect(accepts()).toBe(false);
  });

  it('never votes or joins a war for a player who is only late', () => {
    const s = council(['arms-limits', 'heritage']);
    s.coalitions = [
      { against: 1, why: 'nuke', since: s.turn, until: s.turn + 2, formed: false, members: [] },
    ];
    const plan = planTurn(viewFor(s, 0), seededRng(2), 'cover');
    expect(plan.filter((a) => a.type === 'law-vote' || a.type === 'coalition')).toEqual([]);
  });

  it('brings the council to a match that began before it', () => {
    const file = new URL('./fixtures/match-v12.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(viewFor(s, 0)).toMatchObject({ laws: { agenda: null, active: [] }, coalitions: [] });
    playTo(s, lawTurn(s.turnLimit, 0) + 1);
    expect(s.laws.last?.results).toHaveLength(2);
  });
});
