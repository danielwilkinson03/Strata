import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  type Action,
  type Deal,
  type DeedId,
  dealTurns,
  deserialize,
  type GameState,
  noTerms,
  promisesAtRisk,
  START_TRUST,
  seededRng,
  truceTurns,
  trustOf,
  viewFor,
  warningTurns,
} from '../src/index.ts';
import { startPact } from '../src/turn/diplomacy.ts';
import { cityReport } from '../src/turn/economy.ts';
import { recordDeed } from '../src/turn/standing.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

const deal = (d: { give?: object; take?: object; pacts?: Deal['pacts'] }): Deal => ({
  give: { ...noTerms(), ...d.give },
  take: { ...noTerms(), ...d.take },
  pacts: d.pacts ?? [],
});
const news = (s: GameState, seat: number) => s.players[seat]!.events.map((e) => e.type);
const did = (s: GameState, by: number): DeedId[] => s.deeds.filter((d) => d.by === by).map((d) => d.what);
/** Two countries with three cities each, who know each other's. */
function world(units: Parameters<typeof arena>[0] = []) {
  const { state: s, unit } = arena(units);
  [
    ['a', 0, 1000],
    ['b', 0, 1006],
    ['c', 0, 1012],
    ['d', 1, 1500],
    ['e', 1, 1506],
    ['f', 1, 1512],
  ].forEach(([id, owner, at]) => {
    s.cities[id as string] = { ...city(id as string, owner as number, at as number), size: 3, food: 20 };
    Object.assign(s.tiles[at as number]!, { o: owner, c: id });
  });
  s.cities.a!.capital = true;
  s.cities.d!.capital = true;
  syncVision(s);
  for (const c of Object.values(s.cities))
    for (const p of [s.players[0]!, s.players[1]!])
      p.known[c.at] = {
        o: c.owner,
        city: {
          id: c.id,
          name: c.name,
          owner: c.owner,
          size: 3,
          hp: 100,
          maxHp: 100,
          ...(c.capital ? { capital: true as const } : {}),
        },
      };
  for (const p of s.players) p.gold = 200;
  return { s, unit };
}
const propose = (seat: number, d: Deal): Action => ({ type: 'propose', seat, deal: d });
function agree(s: GameState, from: number, to: number, d: Deal): void {
  expect(act(s, from, propose(to, d))).toEqual({ ok: true });
  endTurn(s);
  expect(act(s, to, { type: 'accept', seat: from, on: true })).toEqual({ ok: true });
  endTurn(s);
}

describe('cities in peace deals', () => {
  it('hands over a city whole, with its land, and sends the old garrison out', () => {
    const { s, unit } = world([
      { type: 'warrior', owner: 0, at: 1006 },
      { type: 'worker', owner: 0, at: 1006 },
    ]);
    s.cities.b!.buildings = ['library', 'art-gallery' as never].filter((b) => b === 'library');
    // One field close by, and one out of sight.
    for (const at of [1007, 1009]) Object.assign(s.tiles[at]!, { o: 0, c: 'b' });
    s.players[0]!.known[1009] = { o: 0 };
    s.treasures['narmer-palette'] = { owner: 0, city: 'b' };
    war(s, 0, 1);
    agree(s, 0, 1, deal({ give: { cities: ['b'] }, take: { gold: 50 }, pacts: ['peace'] }));
    expect(s.cities.b).toMatchObject({ owner: 1, size: 3, buildings: ['library'], making: null });
    expect(s.tiles[1007]!.o).toBe(1);
    expect(viewFor(s, 0).tiles[1009]!.o).toBe(1);
    expect(s.treasures['narmer-palette']!.owner).toBe(0);
    expect(s.treasures['narmer-palette']!.city).not.toBe('b');
    expect(s.wars['0-1']).toBeUndefined();
    for (const u of unit) {
      expect(s.units[u.id]).toBeDefined();
      expect(u.at).not.toBe(1006);
    }
    expect(viewFor(s, 0).cities.find((c) => c.id === 'b')).toMatchObject({ owner: 1 });
    expect(viewFor(s, 1).cities.find((c) => c.id === 'b')!.own).toBeDefined();
    expect(news(s, 0)).toContain('ceded');
    expect(did(s, 1)).not.toContain('took-city');
  });

  it('finds aircraft a new base', () => {
    const { s, unit } = world([{ type: 'fighter', owner: 0, at: 1006 }]);
    war(s, 0, 1);
    agree(s, 0, 1, deal({ give: { cities: ['b'] }, pacts: ['peace'] }));
    expect([1000, 1012]).toContain(unit[0]!.at);
  });

  it('refuses capitals, the last city, gifts in peacetime and cities the player never saw', () => {
    const { s } = world();
    const ask = (d: Parameters<typeof deal>[0]) => act(s, 0, propose(1, deal(d))).ok;
    expect(ask({ give: { cities: ['b'] } })).toBe(false);
    war(s, 0, 1);
    expect(ask({ give: { cities: ['b'] }, pacts: ['peace'] })).toBe(true);
    expect(ask({ give: { cities: ['a'] }, pacts: ['peace'] })).toBe(false);
    expect(ask({ give: { cities: ['e'] }, pacts: ['peace'] })).toBe(false);
    expect(ask({ take: { cities: ['d'] }, pacts: ['peace'] })).toBe(false);
    expect(ask({ take: { cities: ['e'] }, pacts: ['peace'] })).toBe(true);
    s.players[0]!.known[1506] = 0;
    const hidden = act(s, 0, propose(1, deal({ take: { cities: ['e'] }, pacts: ['peace'] })));
    expect(act(s, 0, propose(1, deal({ take: { cities: ['nowhere'] }, pacts: ['peace'] })))).toEqual(hidden);
    delete s.cities.a;
    delete s.cities.c;
    expect(ask({ give: { cities: ['b'] }, pacts: ['peace'] })).toBe(false);
  });

  it('gives the gold back and goes on with the war if the city fell first', () => {
    const { s } = world([{ type: 'tank', owner: 2, at: 1007, order: { do: 'move', to: 1006 } }]);
    war(s, 0, 1);
    war(s, 0, 2);
    s.cities.b!.hp = 1;
    s.units.u0!.order = null;
    act(s, 0, propose(1, deal({ give: { cities: ['b'] }, take: { gold: 80 }, pacts: ['peace'] })));
    endTurn(s);
    act(s, 1, { type: 'accept', seat: 0, on: true });
    s.cities.b!.hp = 1;
    s.units.u0!.order = { do: 'move', to: 1006 };
    const gold = s.players[1]!.gold;
    endTurn(s);
    expect(s.cities.b!.owner).toBe(2);
    expect(s.wars['0-1']).toBeDefined();
    expect(s.players[1]!.gold).toBeGreaterThanOrEqual(gold);
    expect(news(s, 1)).toContain('deal-failed');
  });

  it('costs nobody a soldier over gold that was only held back', () => {
    // Far more soldiers than these cities can pay for.
    const army = Array.from({ length: 30 }, (_, i) => ({ type: 'tank' as const, owner: 0, at: 1020 + i }));
    for (const falls of [true, false]) {
      const { s } = world(army);
      war(s, 0, 1);
      s.players[1]!.gold = 5000;
      s.players[0]!.gold = 1000;
      const terms = falls
        ? { give: { cities: ['b'], gold: 900 } }
        : { give: { cities: ['b'] }, take: { gold: 900 } };
      act(s, 0, propose(1, deal({ ...terms, pacts: ['peace'] })));
      endTurn(s);
      act(s, 1, { type: 'accept', seat: 0, on: true });
      s.players[0]!.gold = falls ? 900 : 0;
      const units = Object.keys(s.units);
      // Another country's city now, so it cannot be handed over any more.
      if (falls) s.cities.b!.owner = 2;
      endTurn(s);
      expect(s.wars['0-1'] === undefined).toBe(!falls);
      expect(Object.keys(s.units)).toEqual(expect.arrayContaining(units));
      expect(s.players[0]!.gold).toBeGreaterThan(500);
    }
  });

  it('tells the other side what an offered city is called, and nobody else', () => {
    const { s } = world();
    war(s, 0, 1);
    s.players[1]!.known[1006] = 0;
    const before = JSON.stringify(viewFor(s, 1));
    act(s, 0, propose(1, deal({ give: { cities: ['b'] }, pacts: ['peace'] })));
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    endTurn(s);
    expect(viewFor(s, 1).players[0]!.offered).toEqual([{ id: 'b', name: 'b', size: 3 }]);
    expect(JSON.stringify(viewFor(s, 2))).not.toContain('"offered"');
  });
});

describe('promises', () => {
  it('can be broken, which costs trust and gives the other side a reason for war', () => {
    const { s } = world();
    agree(s, 0, 1, deal({ give: { gold: 10 }, take: { vows: ['no-war'] } }));
    expect(viewFor(s, 0).players[1]!.vows).toMatchObject([{ mine: false, what: 'no-war' }]);
    expect(viewFor(s, 1).players[0]!.vows).toMatchObject([{ mine: true, what: 'no-war' }]);
    expect(viewFor(s, 2).players[1]!.vows).toEqual([]);
    expect(act(s, 1, { type: 'declare-war', seat: 0, on: true }).ok).toBe(true);
    endTurn(s);
    expect(s.wars['0-1']).toBeDefined();
    expect(did(s, 1)).toEqual(['broke-promise', 'surprise-war']);
    expect(trustOf(s, 1)).toBeLessThan(5);
    expect(news(s, 2)).toEqual(expect.arrayContaining(['promise', 'attacked']));
    expect(s.vows).toEqual([]);
  });

  it('earns trust when kept, once for each country', () => {
    const { s } = world();
    agree(s, 0, 1, deal({ give: { vows: ['no-war', 'no-spies'] } }));
    for (let i = 0; i <= dealTurns('standard'); i++) endTurn(s);
    expect(s.vows).toEqual([]);
    expect(did(s, 0)).toEqual(['kept-promise']);
    expect(trustOf(s, 0)).toBeGreaterThan(START_TRUST + 8);
  });

  it('cannot be got around by attacking a friend', () => {
    const { s } = world();
    agree(s, 0, 1, deal({ give: { vows: ['no-war'] } }));
    startPact(s, 1, 2, 'alliance');
    act(s, 0, { type: 'declare-war', seat: 2, on: true });
    endTurn(s);
    expect(s.wars['0-1']).toBeDefined();
    expect(did(s, 0)).toContain('broke-promise');
  });

  it('brings spies home, and is broken when one is caught', () => {
    const { s } = world();
    const spy = { id: 'x', skill: 0, city: 'e', mission: 'watch', due: null, next: null, report: null };
    s.players[0]!.spies = [{ ...spy } as GameState['players'][0]['spies'][0]];
    agree(s, 0, 1, deal({ give: { vows: ['no-spies'] } }));
    expect(s.players[0]!.spies[0]!.city).toBeNull();
    s.vows[0]!.until = 999;
    for (let seed = 0; seed < 40 && !did(s, 0).length; seed++) {
      s.players[0]!.spies = [{ ...spy, mission: 'gold', due: s.turn } as (typeof s.players)[0]['spies'][0]];
      endTurn(s, seededRng(seed));
    }
    expect(did(s, 0)).toEqual(['broke-promise']);
    expect(s.vows).toEqual([]);
  });

  it('is safe from a mission that was due the turn it was made', () => {
    for (let seed = 0; seed < 40; seed++) {
      const { s } = world();
      const due = { id: 'x', skill: 0, city: 'e', mission: 'gold', due: 1, next: null, report: null };
      s.players[0]!.spies = [due as GameState['players'][0]['spies'][0]];
      act(s, 0, propose(1, deal({ give: { vows: ['no-spies'] } })));
      due.due = s.turn + 1;
      endTurn(s);
      act(s, 1, { type: 'accept', seat: 0, on: true });
      endTurn(s, seededRng(seed));
      expect(did(s, 0)).toEqual([]);
      expect(due.city).toBeNull();
    }
  });

  it('warns of an ally the player promised to leave alone', () => {
    const { s } = world();
    agree(s, 0, 1, deal({ give: { vows: ['no-war'] } }));
    startPact(s, 1, 2, 'alliance');
    expect(promisesAtRisk(viewFor(s, 0), 2)).toEqual([1]);
    expect(promisesAtRisk(viewFor(s, 0), 1)).toEqual([1]);
    startPact(s, 0, 1, 'alliance');
    expect(promisesAtRisk(viewFor(s, 0), 2)).toEqual([]);
  });

  it('about a third country is no news to those who never met it', () => {
    for (const lift of [true, false]) {
      const { s } = world();
      s.players[2]!.met = [0, 1];
      agree(s, 0, 1, deal({ give: { vows: ['embargo:3'] } }));
      if (lift) act(s, 0, { type: 'embargo', seat: 3, on: false });
      else s.vows[0]!.until = s.turn;
      endTurn(s);
      expect(did(s, 0)).toEqual([lift ? 'broke-promise' : 'kept-promise']);
      expect(news(s, 4)).toContain('promise');
      expect(news(s, 1)).toContain('promise');
      expect(news(s, 2)).not.toContain('promise');
    }
  });

  it('to join an embargo starts one, and lifting it early breaks the promise', () => {
    const { s } = world();
    agree(s, 0, 1, deal({ give: { gold: 20 }, take: { vows: ['embargo:2'] } }));
    expect(s.embargoes).toMatchObject([{ by: 1, on: 2 }]);
    act(s, 1, { type: 'embargo', seat: 2, on: false });
    endTurn(s);
    expect(s.embargoes).toEqual([]);
    expect(did(s, 1)).toEqual(['broke-promise']);
  });

  it('does not reveal whom the other side has met', () => {
    const { s } = world();
    const ask = propose(1, deal({ take: { vows: ['embargo:3'] } }));
    const known = act(s, 0, ask);
    s.players[1]!.met = [0];
    expect(act(s, 0, ask)).toEqual(known);
    endTurn(s);
    expect(act(s, 1, { type: 'accept', seat: 0, on: true }).ok).toBe(false);
  });
});

describe('reasons for war', () => {
  it('make a war cost less trust, and each serves once', () => {
    const { s } = world();
    recordDeed(s, 1, 0, 'broke-deal');
    expect(viewFor(s, 0).players[1]).toMatchObject({ reasons: [{ why: 'broke-deal' }], warAs: 'just-war' });
    act(s, 0, { type: 'declare-war', seat: 1, on: true });
    act(s, 2, { type: 'declare-war', seat: 3, on: true });
    endTurn(s);
    expect(did(s, 0)).toEqual(['just-war']);
    expect(did(s, 2)).toEqual(['surprise-war']);
    expect(trustOf(s, 0)).toBeGreaterThan(trustOf(s, 2) + 20);
    // Helping whoever was attacked is a good reason, for those who know of it.
    expect(viewFor(s, 4).players[2]!.reasons).toEqual([{ why: 'defence', whom: 3 }]);
    s.wars = {};
    expect(viewFor(s, 0).players[1]).toMatchObject({ reasons: [], warAs: 'surprise-war' });
  });

  it('from a nuclear weapon serve each country once', () => {
    const { s } = world();
    recordDeed(s, 1, null, 'nuke');
    act(s, 0, { type: 'declare-war', seat: 1, on: true });
    endTurn(s);
    expect(did(s, 0)).toEqual(['just-war']);
    s.wars = {};
    expect(viewFor(s, 0).players[1]!.reasons).toEqual([]);
    expect(viewFor(s, 2).players[1]!.reasons).toEqual([{ why: 'nuke' }]);
  });

  it('are not needed after a fair warning', () => {
    const { s } = world();
    act(s, 0, { type: 'statement', seat: 1, say: 'condemn' });
    endTurn(s);
    expect(viewFor(s, 0).players[1]!.warAs).toBe('surprise-war');
    for (let i = 0; i < warningTurns('standard'); i++) endTurn(s);
    expect(viewFor(s, 0).players[1]!.warAs).toBe('warned-war');
  });

  it('do not let two attackers excuse each other', () => {
    const { s } = world();
    act(s, 0, { type: 'declare-war', seat: 1, on: true });
    act(s, 1, { type: 'declare-war', seat: 0, on: true });
    endTurn(s);
    expect([...did(s, 0), ...did(s, 1)]).toEqual(['surprise-war', 'surprise-war']);
  });

  it('are settled by a peace deal, but not by a plain peace', () => {
    for (const plain of [true, false]) {
      const { s } = world();
      war(s, 0, 1);
      recordDeed(s, 1, 0, 'took-city');
      if (plain) {
        for (const [a, b] of [
          [0, 1],
          [1, 0],
        ] as const)
          act(s, a, { type: 'offer-peace', seat: b, on: true });
        endTurn(s);
      } else agree(s, 1, 0, deal({ give: { gold: 10 }, pacts: ['peace'] }));
      for (let i = 0; i < truceTurns('standard'); i++) endTurn(s);
      expect(viewFor(s, 0).players[1]!.warAs).toBe(plain ? 'just-war' : 'surprise-war');
    }
  });
});

describe('embargoes', () => {
  it('stop routes and goods both ways, and break a running deal', () => {
    const { s } = world();
    for (const p of s.players) p.techs.push('writing', 'currency', 'law-codes');
    s.cities.a!.trade = 'e';
    s.cities.a!.route = 'e';
    s.flows = [
      { from: 0, to: 1, resource: 'wine', since: 1, until: 99 },
      { from: 1, to: 0, gold: 3, since: 1, until: 99 },
    ];
    Object.assign(s.tiles[1001]!, { o: 0, c: 'a', r: 'wine', i: 'plantation' });
    const before = [1, 2].map((seat) => JSON.stringify(viewFor(s, seat)));
    expect(act(s, 0, { type: 'embargo', seat: 1, on: true }).ok).toBe(true);
    expect([1, 2].map((seat) => JSON.stringify(viewFor(s, seat)))).toEqual(before);
    endTurn(s);
    expect(s.flows).toEqual([]);
    expect(s.cities.a!.route).toBeNull();
    expect(did(s, 0)).toEqual(['broke-deal']);
    expect(news(s, 2)).toContain('embargo');
    expect(viewFor(s, 2).players[0]!.embargoes).toEqual([1]);
    expect(act(s, 1, { type: 'trade', city: 'd', to: 'a' })).toEqual({ ok: false, error: 'embargo' });
    expect(act(s, 1, propose(0, deal({ pacts: ['alliance'] }))).ok).toBe(false);
    act(s, 0, { type: 'embargo', seat: 1, on: false });
    endTurn(s);
    expect(s.embargoes).toEqual([]);
  });

  it('begun by both in the same turn are held against both', () => {
    const { s } = world();
    s.flows = [{ from: 0, to: 1, resource: 'wine', since: 1, until: 99 }];
    Object.assign(s.tiles[1001]!, { o: 0, c: 'a', r: 'wine', i: 'plantation' });
    for (const p of s.players) p.techs.push('writing', 'currency', 'law-codes');
    act(s, 0, { type: 'embargo', seat: 1, on: true });
    act(s, 1, { type: 'embargo', seat: 0, on: true });
    endTurn(s);
    expect(s.flows).toEqual([]);
    expect([did(s, 0), did(s, 1)]).toEqual([['broke-deal'], ['broke-deal']]);
  });

  it('cannot be laid on an ally', () => {
    const { s } = world();
    startPact(s, 0, 1, 'alliance');
    expect(act(s, 0, { type: 'embargo', seat: 1, on: true })).toEqual({ ok: false, error: 'treaty' });
  });
});

describe('trust', () => {
  it('changes with public statements, which stay secret until the turn ends and then run out', () => {
    const { s } = world();
    const before = [1, 2].map((seat) => JSON.stringify(viewFor(s, seat)));
    act(s, 0, { type: 'statement', seat: 1, say: 'praise' });
    expect([1, 2].map((seat) => JSON.stringify(viewFor(s, seat)))).toEqual(before);
    endTurn(s);
    expect(viewFor(s, 2).players[1]!.trust).toBe(START_TRUST + 5);
    expect(news(s, 1)).toContain('statement');
    for (let i = 0; i < 20; i++) endTurn(s);
    expect(viewFor(s, 2).players[1]!.trust).toBe(START_TRUST);
  });

  it('makes foreign trade pay more or less', () => {
    const { s } = world();
    s.cities.a!.route = 'e';
    const gold = () => cityReport(s, s.cities.a!).yields.gold;
    const fair = gold();
    recordDeed(s, 0, 2, 'surprise-war');
    expect(gold()).toBeLessThan(fair);
  });

  it('tells nobody about a country they have not met', () => {
    const { s } = world();
    s.players[0]!.met = [1];
    recordDeed(s, 1, 3, 'surprise-war');
    recordDeed(s, 3, 1, 'broke-promise');
    s.statements = [{ by: 1, on: 3, say: 'condemn', since: 1, until: 99 }];
    s.embargoes = [{ by: 1, on: 3, since: 1 }];
    s.vows = [{ by: 1, to: 3, what: 'no-war', since: 1, until: 99 }];
    expect(viewFor(s, 0).players[1]).toMatchObject({
      trust: START_TRUST,
      deeds: [],
      statements: [],
      embargoes: [],
      vows: [],
      reasons: [],
    });
    expect(viewFor(s, 0).players[3]!.trust).toBeUndefined();
    // Even then a country knows its own past.
    expect(viewFor(s, 1).players[1]!.trust).toBeLessThan(START_TRUST);
  });

  it('keeps a captured city between the two it concerns', () => {
    const { s } = world();
    recordDeed(s, 1, 0, 'took-city');
    expect(viewFor(s, 0).players[1]!.deeds).toHaveLength(1);
    expect(viewFor(s, 2).players[1]!.deeds).toEqual([]);
  });

  it('fades until everything is forgotten', () => {
    const { s } = world();
    recordDeed(s, 0, null, 'nuke');
    const first = trustOf(s, 0);
    for (let i = 0; i < 40; i++) endTurn(s);
    expect(trustOf(s, 0)).toBeGreaterThan(first + 10);
    for (let i = 0; i < 45; i++) endTurn(s);
    expect(s.deeds).toEqual([]);
  });
});

it('gives offers made before cities and promises existed their new parts', () => {
  const file = new URL('./fixtures/match-v8.json.gz', import.meta.url);
  const old = JSON.parse(gunzipSync(readFileSync(file)).toString());
  const terms = { gold: 5, income: 0, resources: [], treasures: [] };
  const offer = { give: terms, take: terms, pacts: [] };
  old.players[1].proposals = { 0: offer };
  old.players[0].plan.deals = { 2: offer };
  const s = deserialize(JSON.stringify(old));
  const now = { ...terms, cities: [], vows: [] };
  expect(s.players[1]!.proposals[0]).toEqual({ give: now, take: now, pacts: [] });
  expect(s.players[0]!.plan.deals[2]).toEqual({ give: now, take: now, pacts: [] });
  for (let i = 0; i < 3; i++) endTurn(s);
});
