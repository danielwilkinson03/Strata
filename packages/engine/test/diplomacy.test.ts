import { describe, expect, it } from 'vitest';
import {
  type Action,
  applyAction,
  type Deal,
  type GameState,
  noTerms,
  parseAction,
  seededRng,
  sourcesOf,
  truceTurns,
  viewFor,
} from '../src/index.ts';
import { startPact } from '../src/turn/diplomacy.ts';
import { resolveSpies } from '../src/turn/spies.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

const deal = (d: { give?: object; take?: object; pacts?: Deal['pacts'] }): Deal => ({
  give: { ...noTerms(), ...d.give },
  take: { ...noTerms(), ...d.take },
  pacts: d.pacts ?? [],
});
const news = (s: GameState, seat: number) => s.players[seat]!.events.map((e) => e.type);
/** Everyone knows everything, so only what a test is about can refuse. */
function world(units: Parameters<typeof arena>[0] = []) {
  const { state, unit } = arena(units);
  for (const p of state.players) {
    p.techs.push('writing', 'law-codes', 'universities');
    p.gold = 200;
  }
  return { state, unit };
}
/** Offers a deal, lets the other side take it up, and ends both turns. */
function agree(s: GameState, from: number, to: number, d: Deal): void {
  expect(act(s, from, { type: 'propose', seat: to, deal: d })).toEqual({ ok: true });
  endTurn(s);
  expect(act(s, to, { type: 'accept', seat: from, on: true })).toEqual({ ok: true });
  endTurn(s);
}

describe('deals', () => {
  it('shows an offer only once the turn has ended, and only to the one it is for', () => {
    const { state: s } = world();
    const before = [1, 2].map((seat) => JSON.stringify(viewFor(s, seat)));
    act(s, 0, { type: 'propose', seat: 1, deal: deal({ give: { gold: 50 } }) });
    expect([1, 2].map((seat) => JSON.stringify(viewFor(s, seat)))).toEqual(before);
    endTurn(s);
    expect(viewFor(s, 1).players[0]!.proposal).toEqual(deal({ give: { gold: 50 } }));
    expect(viewFor(s, 0).players[1]!.sent).toEqual(deal({ give: { gold: 50 } }));
    expect(JSON.stringify(viewFor(s, 2))).not.toContain('"proposal"');
    const seen = JSON.stringify(viewFor(s, 0));
    act(s, 1, { type: 'accept', seat: 0, on: true });
    expect(JSON.stringify(viewFor(s, 0))).toBe(seen);
  });

  it('moves gold, treasures and treaties together', () => {
    const { state: s } = world();
    s.treasures['narmer-palette'] = { owner: 0, city: null };
    agree(
      s,
      0,
      1,
      deal({ give: { treasures: ['narmer-palette'] }, take: { gold: 120 }, pacts: ['borders'] }),
    );
    expect(s.players[0]!.gold).toBe(320);
    expect(s.players[1]!.gold).toBe(80);
    expect(s.treasures['narmer-palette']).toMatchObject({ owner: 1 });
    expect(viewFor(s, 0).players[1]!.pacts).toEqual([{ kind: 'borders' }]);
  });

  it('expires when nobody answers, and cannot be taken up later', () => {
    const { state: s } = world();
    act(s, 0, { type: 'propose', seat: 1, deal: deal({ give: { gold: 50 } }) });
    endTurn(s);
    endTurn(s);
    expect(news(s, 0)).toContain('deal-refused');
    expect(act(s, 1, { type: 'accept', seat: 0, on: true }).ok).toBe(false);
    expect(s.players[0]!.gold).toBe(200);
  });

  it('does nothing at all when one side can no longer pay', () => {
    const { state: s } = world();
    act(s, 0, { type: 'propose', seat: 1, deal: deal({ give: { gold: 150 }, pacts: ['borders'] }) });
    endTurn(s);
    act(s, 1, { type: 'accept', seat: 0, on: true });
    s.players[0]!.gold = 10;
    endTurn(s);
    expect(s.players[1]!.gold).toBe(200);
    expect(s.pacts).toEqual([]);
    expect(news(s, 0)).toContain('deal-failed');
    expect(news(s, 1)).toContain('deal-failed');
  });

  it('keeps gold in an open offer from being spent twice', () => {
    const { state: s } = world();
    act(s, 0, { type: 'propose', seat: 1, deal: deal({ give: { gold: 150 } }) });
    endTurn(s);
    const more: Action = { type: 'propose', seat: 2, deal: deal({ give: { gold: 100 } }) };
    expect(act(s, 0, more)).toEqual({ ok: false, error: 'too-poor' });
    endTurn(s);
    expect(act(s, 0, more).ok).toBe(true);
  });

  it('lets chance decide when two deals need the same treasure', () => {
    const got = new Set<number>();
    for (let seed = 0; seed < 20; seed++) {
      const { state: s } = world();
      s.treasures['narmer-palette'] = { owner: 0, city: null };
      const offer = deal({ give: { treasures: ['narmer-palette'] }, take: { gold: 10 } });
      for (const seat of [1, 2]) act(s, 0, { type: 'propose', seat, deal: offer });
      endTurn(s);
      for (const seat of [1, 2]) act(s, seat, { type: 'accept', seat: 0, on: true });
      endTurn(s, seededRng(seed));
      expect(s.players[0]!.gold).toBe(210);
      got.add(s.treasures['narmer-palette']!.owner);
    }
    expect(got).toEqual(new Set([1, 2]));
  });

  it('is called off when either side declares war in the same turn', () => {
    const { state: s } = world();
    act(s, 0, { type: 'propose', seat: 1, deal: deal({ take: { gold: 100 } }) });
    endTurn(s);
    act(s, 1, { type: 'accept', seat: 0, on: true });
    act(s, 0, { type: 'declare-war', seat: 1, on: true });
    endTurn(s);
    expect(s.players[1]!.gold).toBe(200);
    expect(s.wars['0-1']).toBeDefined();
  });

  it('pays by the turn until it runs out, and stops when someone cannot pay', () => {
    const { state: s } = world();
    s.flows = [{ from: 0, to: 1, gold: 10, since: 1, until: 99 }];
    expect(viewFor(s, 0).you.income.gold).toBe(-10);
    endTurn(s);
    expect([s.players[0]!.gold, s.players[1]!.gold]).toEqual([190, 210]);
    s.players[0]!.gold = 5;
    endTurn(s);
    expect(s.flows).toEqual([]);
    expect(news(s, 0)).toContain('deal-broken');
    s.players[0]!.gold = 500;
    s.flows = [{ from: 0, to: 1, gold: 10, since: s.turn - 1, until: s.turn }];
    endTurn(s);
    endTurn(s);
    expect(s.players[0]!.gold).toBe(490);
    expect(s.flows).toEqual([]);
  });

  it('lends out resources, never more than there are', () => {
    const { state: s } = world();
    s.cities.a = city('a', 0, 1000);
    Object.assign(s.tiles[1001]!, { o: 0, c: 'a', r: 'wine', i: 'plantation' });
    s.players[1]!.techs.push('bronze-working', 'iron-working');
    syncVision(s);
    if (!sourcesOf(s, 0).wine) throw new Error('The test needs a working vineyard');
    agree(s, 0, 1, deal({ give: { resources: ['wine'] } }));
    expect(sourcesOf(s, 0).wine).toBe(0);
    expect(sourcesOf(s, 1).wine).toBe(1);
    expect(act(s, 0, { type: 'propose', seat: 2, deal: deal({ give: { resources: ['wine'] } }) }).ok).toBe(
      false,
    );
    delete s.tiles[1001]!.i;
    expect(sourcesOf(s, 1).wine ?? 0).toBe(0);
    expect(sourcesOf(s, 0).wine ?? 0).toBe(0);
  });

  it('refuses to say what a rival owns out of sight', () => {
    const { state: s } = world();
    s.cities.b = city('b', 1, 1500);
    Object.assign(s.tiles[1501]!, { o: 1, c: 'b', r: 'wine', i: 'plantation' });
    const ask: Action = { type: 'propose', seat: 1, deal: deal({ take: { resources: ['wine'] } }) };
    const hidden = act(s, 0, ask);
    delete s.tiles[1501]!.r;
    expect(act(s, 0, ask)).toEqual(hidden);
    expect(hidden.ok).toBe(false);
    const treasure = deal({ take: { treasures: ['narmer-palette'] } });
    const without = act(s, 0, { type: 'propose', seat: 1, deal: treasure });
    s.treasures['narmer-palette'] = { owner: 1, city: null };
    expect(act(s, 0, { type: 'propose', seat: 1, deal: treasure })).toEqual(without);
  });

  it('buys peace, once the fighting of that turn is over', () => {
    const { state: s } = world();
    war(s, 0, 1);
    expect(act(s, 0, { type: 'propose', seat: 1, deal: deal({ give: { gold: 50 } }) }).ok).toBe(false);
    agree(s, 0, 1, deal({ give: { gold: 50 }, pacts: ['peace'] }));
    expect(s.wars['0-1']).toBeUndefined();
    expect(s.players[1]!.gold).toBe(250);
    expect(act(s, 1, { type: 'declare-war', seat: 0, on: true })).toEqual({ ok: false, error: 'treaty' });
    for (let i = 0; i < truceTurns('standard'); i++) endTurn(s);
    expect(act(s, 1, { type: 'declare-war', seat: 0, on: true }).ok).toBe(true);
  });
});

describe('treaties', () => {
  it('opens borders to both sides, and closes them after notice', () => {
    const { state: s, unit } = world([{ type: 'warrior', owner: 0, at: 1000 }]);
    s.cities.b = city('b', 1, 1003);
    for (const i of [1001, 1002, 1003]) Object.assign(s.tiles[i]!, { o: 1, c: 'b' });
    syncVision(s);
    const enter: Action = { type: 'order', unit: unit[0]!.id, order: { do: 'move', to: 1001 } };
    act(s, 0, enter);
    endTurn(s);
    expect(unit[0]!.at).toBe(1000);
    startPact(s, 0, 1, 'borders');
    expect(act(s, 0, enter).ok).toBe(true);
    endTurn(s);
    expect(unit[0]!.at).toBe(1001);
    act(s, 1, { type: 'end-pact', seat: 0, pact: 'borders', on: true });
    expect(viewFor(s, 0).players[1]!.pacts).toEqual([{ kind: 'borders' }]);
    endTurn(s);
    expect(viewFor(s, 0).players[1]!.pacts![0]!.until).toBeGreaterThan(s.turn);
    for (let i = 0; i < 6; i++) endTurn(s);
    expect(s.pacts).toEqual([]);
  });

  it('brings allies into a war that someone else starts, and nobody else', () => {
    const { state: s } = world();
    startPact(s, 1, 2, 'alliance');
    startPact(s, 0, 3, 'alliance');
    expect(act(s, 1, { type: 'declare-war', seat: 2, on: true })).toEqual({ ok: false, error: 'treaty' });
    act(s, 0, { type: 'declare-war', seat: 1, on: true });
    endTurn(s);
    expect(Object.keys(s.wars).sort()).toEqual(['0-1', '0-2']);
    expect(news(s, 2)).toContain('ally-war');
  });

  it('shares sight between allies, but not their plans', () => {
    const { state: s, unit } = world([
      { type: 'warrior', owner: 1, at: 1000 },
      { type: 'warrior', owner: 2, at: 1001, order: { do: 'fortify' } },
    ]);
    expect(viewFor(s, 0).units.some((u) => u.id === unit[0]!.id)).toBe(false);
    startPact(s, 0, 1, 'alliance');
    const seen = viewFor(s, 0).units.filter((u) => u.at === 1000 || u.at === 1001);
    expect(seen).toHaveLength(2);
    for (const u of seen) expect(u.order).toBeUndefined();
  });

  it('adds science to both sides of shared research', () => {
    const { state: s } = world();
    s.cities.a = { ...city('a', 0, 1000), size: 10 };
    syncVision(s);
    const before = viewFor(s, 0).you.income.science;
    startPact(s, 0, 1, 'research');
    expect(viewFor(s, 0).you.income.science).toBeCloseTo(before * 1.08, 0);
  });

  it('allows no more than two alliances', () => {
    const { state: s } = world();
    startPact(s, 0, 1, 'alliance');
    startPact(s, 0, 2, 'alliance');
    const ask: Action = { type: 'propose', seat: 3, deal: deal({ pacts: ['alliance'] }) };
    expect(act(s, 0, ask).ok).toBe(false);
  });

  it('tells players only about countries they have met', () => {
    const { state: s } = world();
    s.players[0]!.met = [1];
    startPact(s, 1, 4, 'alliance');
    war(s, 1, 3);
    expect(viewFor(s, 0).players[1]).toMatchObject({ allies: [], wars: [] });
    expect(viewFor(s, 0).players[4]!.pacts).toBeUndefined();
    expect(viewFor(s, 0).players[4]!.race).toBeUndefined();
  });
});

describe('spies', () => {
  const spy = (id = 'spy1') =>
    ({
      id,
      skill: 0,
      city: null,
      mission: null,
      due: null,
      next: null,
    }) as GameState['players'][0]['spies'][0];
  function setUp() {
    const { state: s } = world();
    s.cities.b = { ...city('b', 1, 1000), making: 'building:monument', stock: { 'building:monument': 20 } };
    s.players[0]!.known[1000] = { city: { id: 'b', name: 'b', owner: 1, size: 1, hp: 100, maxHp: 100 } };
    s.players[0]!.techs.push('printing-press');
    s.players[0]!.spies = [spy()];
    return s;
  }

  it('sends a spy for each technology that allows one', () => {
    const s = setUp();
    s.players[0]!.spies = [];
    endTurn(s);
    expect(viewFor(s, 0).you.spies).toHaveLength(1);
    expect(viewFor(s, 1).you.spies).toHaveLength(0);
  });

  it('reports on a city without its owner noticing', () => {
    const s = setUp();
    const go: Action = { type: 'spy', spy: 'spy1', to: { city: 'b', mission: 'watch' } };
    expect(act(s, 0, go).ok).toBe(true);
    endTurn(s);
    expect(viewFor(s, 0).cities.find((c) => c.id === 'b')!.spied).toMatchObject({
      making: 'building:monument',
    });
    expect(JSON.stringify(viewFor(s, 1))).not.toContain('spy1');
    expect(news(s, 1).some((t) => t === 'spied')).toBe(false);
  });

  it('steals, fails and gets caught by chance, and names the culprit only when caught', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const s = setUp();
      s.players[1]!.gold = 500;
      Object.assign(s.players[0]!.spies[0]!, { city: 'b', mission: 'gold', due: s.turn });
      endTurn(s, seededRng(seed));
      const mine = s.players[0]!.events.find((e) => e.type === 'spy-done' || e.type === 'spy-failed')!;
      const theirs = s.players[1]!.events.find((e) => e.type === 'spied') as { seat?: number } | undefined;
      if (mine.type === 'spy-done') {
        seen.add('done');
        expect(s.players[0]!.gold).toBe(300);
        expect(theirs).toBeDefined();
        expect(theirs!.seat).toBeUndefined();
        expect(s.players[0]!.spies[0]).toMatchObject({ skill: 1, mission: 'watch' });
      } else if (mine.type === 'spy-failed' && mine.caught) {
        seen.add('caught');
        expect(theirs!.seat).toBe(0);
        expect(s.players[0]!.spies).toEqual([]);
        expect(s.players[0]!.recruits).toHaveLength(1);
      } else {
        seen.add('failed');
        expect(theirs).toBeUndefined();
      }
    }
    expect(seen).toEqual(new Set(['done', 'caught', 'failed']));
  });

  it('is harder where a spy stands guard', () => {
    const wins = (guarded: boolean) => {
      let n = 0;
      for (let seed = 0; seed < 60; seed++) {
        const s = setUp();
        if (guarded) s.players[1]!.spies = [{ ...spy('g'), city: 'b', mission: 'guard' }];
        Object.assign(s.players[0]!.spies[0]!, { city: 'b', mission: 'sabotage', due: s.turn });
        endTurn(s, seededRng(seed));
        if (news(s, 0).includes('spy-done')) n++;
      }
      return n;
    };
    expect(wins(false)).toBeGreaterThan(wins(true) + 10);
  });

  it('comes home when the city becomes an ally', () => {
    const s = setUp();
    Object.assign(s.players[0]!.spies[0]!, { city: 'b', mission: 'watch' });
    startPact(s, 0, 1, 'alliance');
    endTurn(s);
    expect(s.players[0]!.spies[0]!.city).toBeNull();
    expect(act(s, 0, { type: 'spy', spy: 'spy1', to: { city: 'b', mission: 'gold' } }).ok).toBe(false);
  });
});

describe('turn rules for talks', () => {
  const actions: Action[] = [
    { type: 'propose', seat: 1, deal: deal({ give: { gold: 1 } }) },
    { type: 'accept', seat: 1, on: false },
    { type: 'end-pact', seat: 1, pact: 'borders', on: false },
    { type: 'embargo', seat: 1, on: true },
    { type: 'statement', seat: 1, say: 'condemn' },
    { type: 'vote', seat: null },
    { type: 'spy', spy: 'spy1', to: null },
  ];
  it('refuses every new action after confirming and for another turn', () => {
    const { state: s } = world();
    for (const a of actions)
      expect(applyAction(s, 0, s.turn - 1, a)).toEqual({ ok: false, error: 'wrong-turn' });
    act(s, 0, { type: 'confirm' });
    for (const a of actions) expect(act(s, 0, a)).toEqual({ ok: false, error: 'already-confirmed' });
  });
  it("cannot direct another player's spy", () => {
    const { state: s } = world();
    s.players[1]!.spies = [
      { id: 'theirs', skill: 0, city: null, mission: null, due: null, next: null, report: null },
    ];
    expect(act(s, 0, { type: 'spy', spy: 'theirs', to: 'home' })).toEqual({ ok: false, error: 'not-yours' });
    expect(act(s, 0, { type: 'spy', spy: 'nobody', to: 'home' })).toEqual({ ok: false, error: 'not-yours' });
  });
  it('rejects malformed deals', () => {
    const good = deal({ give: { gold: 1 } });
    expect(parseAction({ type: 'propose', seat: 1, deal: { ...good, extra: 1 } })).toEqual({
      type: 'propose',
      seat: 1,
      deal: good,
    });
    for (const bad of [
      {},
      { ...good, pacts: ['truce'] },
      { ...good, give: { ...good.give, vows: ['embargo:9'] } },
      { ...good, give: { ...good.give, vows: ['no-war', 'no-war'] } },
      { ...good, give: { ...good.give, vows: ['embargo:1x'] } },
      { ...good, give: { ...good.give, cities: ['__proto__'] } },
      { ...good, give: { ...good.give, cities: ['a', 'b', 'c', 'd'] } },
      { ...good, give: { ...good.give, cities: undefined } },
      { ...good, pacts: ['borders', 'borders'] },
      { ...good, pacts: ['constructor'] },
      { ...good, give: { ...good.give, gold: -5 } },
      { ...good, give: { ...good.give, gold: 0.5 } },
      { ...good, give: { ...good.give, gold: 1e9 } },
      { ...good, take: { ...good.take, resources: ['iron', 'iron'] } },
      { ...good, take: { ...good.take, resources: ['toString'] } },
      { ...good, take: { ...good.take, treasures: [{}] } },
    ])
      expect(parseAction({ type: 'propose', seat: 1, deal: bad })).toBeNull();
    expect(parseAction({ type: 'end-pact', seat: 1, pact: 'peace', on: true })).toBeNull();
    expect(parseAction({ type: 'end-pact', seat: 1, pact: 'truce', on: true })).toBeNull();
    expect(parseAction({ type: 'spy', spy: 'a', to: { city: 'b', mission: 'valueOf' } })).toBeNull();
  });
});

describe('promises that cannot be kept', () => {
  /** Silk, improved, on land that belongs to `seat`. */
  const silk = (s: GameState, seat: number, at: number) => {
    s.tiles[at] = { t: 'grassland', o: seat, r: 'silk', i: 'plantation' };
  };

  it('does not let a country sell on what it only receives', () => {
    const { state: s } = world();
    silk(s, 1, 700);
    s.flows = [{ from: 1, to: 0, resource: 'silk', since: 1, until: 99 }];
    expect(sourcesOf(s, 0).silk).toBe(1);
    expect(viewFor(s, 0).you.goods.silk ?? 0).toBe(0);
    const d = deal({ give: { resources: ['silk'] }, take: { gold: 50 } });
    expect(act(s, 0, { type: 'propose', seat: 2, deal: d })).toEqual({ ok: false, error: 'not-allowed' });
  });

  it('refuses a promise of more gold a turn than the country earns, over all its offers', () => {
    const { state: s } = world();
    const d = deal({ give: { income: 10_000 }, take: { gold: 100 } });
    expect(act(s, 0, { type: 'propose', seat: 1, deal: d })).toEqual({ ok: false, error: 'too-poor' });
    s.flows = [{ from: 3, to: 0, gold: 10, since: 1, until: 99 }];
    const some = (income: number) => deal({ give: { income } });
    expect(act(s, 0, { type: 'propose', seat: 1, deal: some(6) }).ok).toBe(true);
    expect(act(s, 0, { type: 'propose', seat: 2, deal: some(6) })).toEqual({ ok: false, error: 'too-poor' });
    expect(act(s, 0, { type: 'propose', seat: 2, deal: some(4) }).ok).toBe(true);
    endTurn(s);
    expect(act(s, 0, { type: 'propose', seat: 4, deal: some(1) })).toEqual({ ok: false, error: 'too-poor' });
  });

  it('sets aside what running deals cost, so that nobody breaks one by accident', () => {
    const { state: s } = world();
    s.flows = [{ from: 0, to: 1, gold: 20, since: 1, until: 99 }];
    endTurn(s);
    const gold = Math.floor(s.players[0]!.gold);
    const all = deal({ give: { gold } });
    expect(act(s, 0, { type: 'propose', seat: 2, deal: all })).toEqual({ ok: false, error: 'too-poor' });
    expect(act(s, 0, { type: 'propose', seat: 2, deal: deal({ give: { gold: gold - 20 } }) }).ok).toBe(true);
  });

  it('never lets offers of one turn add up to more gold than there is', () => {
    const { state: s } = world();
    s.players[0]!.gold = 100;
    const d = deal({ give: { gold: 100 } });
    expect(act(s, 0, { type: 'propose', seat: 1, deal: d }).ok).toBe(true);
    // The same offer may be changed, but not made twice.
    expect(act(s, 0, { type: 'propose', seat: 1, deal: d }).ok).toBe(true);
    expect(act(s, 0, { type: 'propose', seat: 2, deal: d })).toEqual({ ok: false, error: 'too-poor' });
  });

  it('ends the whole deal once a resource can no longer be delivered', () => {
    const { state: s } = world();
    silk(s, 1, 700);
    s.flows = [
      { from: 1, to: 0, resource: 'silk', since: 1, until: 99 },
      { from: 0, to: 1, gold: 5, since: 1, until: 99 },
    ];
    endTurn(s);
    expect(s.flows).toHaveLength(2);
    delete s.tiles[700]!.i;
    endTurn(s);
    expect(s.flows).toEqual([]);
    expect(s.players[1]!.events).toContainEqual(expect.objectContaining({ type: 'deal-broken', byMe: true }));
    expect(s.players[0]!.events).toContainEqual(
      expect.objectContaining({ type: 'deal-broken', byMe: false }),
    );
  });

  it('keeps a truce even when an ally is attacked in the same turn', () => {
    const { state: s } = world();
    war(s, 0, 1);
    startPact(s, 1, 2, 'alliance');
    const d = deal({ give: { gold: 50 }, pacts: ['peace'] });
    expect(act(s, 1, { type: 'propose', seat: 0, deal: d }).ok).toBe(true);
    endTurn(s);
    expect(act(s, 0, { type: 'accept', seat: 1, on: true }).ok).toBe(true);
    expect(act(s, 0, { type: 'declare-war', seat: 2, on: true }).ok).toBe(true);
    endTurn(s);
    expect(viewFor(s, 0).players.map((p) => p.atWar)).toEqual([false, false, true, false, false]);
  });

  it('introduces an ally the attacker had not met, so that they can make peace', () => {
    const { state: s } = world();
    s.players[0]!.met = [1];
    s.players[2]!.met = [1];
    startPact(s, 1, 2, 'alliance');
    act(s, 0, { type: 'declare-war', seat: 1, on: true });
    endTurn(s);
    expect(viewFor(s, 0).players[2]).toMatchObject({ atWar: true, met: true });
    expect(act(s, 2, { type: 'offer-peace', seat: 0, on: true }).ok).toBe(true);
  });
});

describe('what a spy can tell', () => {
  it('never shows what the other player chose this turn', () => {
    const { state: s } = world();
    s.cities.b = { ...city('b', 1, 1000), size: 6, buildings: ['library'] };
    syncVision(s);
    s.players[0]!.known[1000] = s.players[1]!.known[1000]!;
    const spy = { id: 'x', skill: 0, mission: 'watch' as const, due: null, next: null, report: null };
    s.players[0]!.spies = [{ ...spy, city: 'b' }];
    endTurn(s);
    const before = JSON.stringify(viewFor(s, 0));
    expect(viewFor(s, 0).cities.find((c) => c.id === 'b')!.spied).toMatchObject({ making: null });
    expect(act(s, 1, { type: 'produce', city: 'b', item: 'unit:warrior' }).ok).toBe(true);
    expect(act(s, 1, { type: 'specialists', city: 'b', jobs: { scholar: 1 } }).ok).toBe(true);
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
    endTurn(s);
    expect(viewFor(s, 0).cities.find((c) => c.id === 'b')!.spied).toMatchObject({ making: 'unit:warrior' });
  });

  it('never sets research back by stealing plans', () => {
    for (let seed = 1; seed < 12; seed++) {
      const { state: s } = world();
      s.cities.b = city('b', 1, 1000);
      s.players[1]!.techs = [...s.players[0]!.techs, 'mining'];
      s.players[0]!.progress = { mining: 1e6 };
      const spy = { id: 'x', skill: 2, mission: 'plans' as const, due: s.turn, next: null, report: null };
      s.players[0]!.spies = [{ ...spy, city: 'b' }];
      resolveSpies(s, seededRng(seed));
      expect(s.players[0]!.progress.mining).toBe(1e6);
    }
  });
});
