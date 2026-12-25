import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  type Action,
  BUYER_GOLD,
  COMPANIES,
  COMPANY_GROWTH,
  COMPANY_TECHS,
  companyCost,
  companySize,
  companyYields,
  deserialize,
  disc,
  FIRST_TOWN,
  type GameState,
  GOOD_IDS,
  type GoodId,
  LARGEST_COMPANY,
  noTerms,
  parseAction,
  RESOURCE_IDS,
  resourceDef,
  seededRng,
  serialize,
  viewFor,
} from '../src/index.ts';
import { captureCity } from '../src/turn/capture.ts';
import { cityReport } from '../src/turn/economy.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

const AT = 1000;
const SECOND = 1010;
/** Two cities of Ann's, and as many sources of tea on her land as asked, out of `world` in all. */
function traders(sources = 2, world = 6): GameState {
  const { state } = arena([]);
  state.cities.a = { ...city('a', 0, AT), size: 6, capital: true };
  state.cities.b = { ...city('b', 0, SECOND), size: 4 };
  for (const id of ['a', 'b'])
    for (const i of disc(state.grid, state.cities[id]!.at, 2))
      Object.assign(state.tiles[i]!, { o: 0, c: id });
  const land = disc(state.grid, AT, 2).filter((i) => i !== AT);
  for (let n = 0; n < sources; n++)
    Object.assign(state.tiles[land[n]!]!, { r: 'tea', h: 1, i: 'plantation' });
  for (let n = sources; n < world; n++) Object.assign(state.tiles[100 + n * 7]!, { r: 'tea', h: 1 });
  const ann = state.players[0]!;
  ann.techs = [...COMPANY_TECHS];
  ann.gold = 1000;
  // Nothing else may change what she has.
  for (const u of Object.values(state.units)) if (u.owner === 0) delete state.units[u.id];
  syncVision(state);
  return state;
}
const next = (s: GameState) => resolveTurn(s, seededRng(2));
const found = (at = 'a', good: GoodId = 'tea'): Action => ({
  type: 'company',
  good,
  want: { do: 'found', city: at },
});
const close: Action = { type: 'company', good: 'tea', want: { do: 'close' } };
const move: Action = { type: 'company', good: 'tea', want: { do: 'move', city: 'b' } };
const undo: Action = { type: 'company', good: 'tea', want: null };
const news = (s: GameState, seat: number) =>
  s.players[seat]!.events.filter((e) => /^(company|monopoly|unpaid)/.test(e.type));
const own = (s: GameState) => viewFor(s, 0).you.companies.own;
const running = (sources = 2, world = 6): GameState => {
  const s = traders(sources, world);
  expect(act(s, 0, found()).ok).toBe(true);
  next(s);
  return s;
};

describe('what companies are', () => {
  it('has one for every luxury, with a true story', () => {
    expect(GOOD_IDS).toEqual(RESOURCE_IDS.filter((r) => resourceDef(r).kind === 'luxury'));
    expect(Object.keys(COMPANIES).sort()).toEqual([...GOOD_IDS].sort());
    for (const id of GOOD_IDS) expect(COMPANIES[id].sources.length, id).toBeGreaterThan(0);
  });

  it('earns more with size, sources, buyers, a market and a monopoly', () => {
    const base = { good: 'tea' as const, size: 2, sources: 3, buyers: 0, market: false };
    expect(companyYields(base)).toMatchObject({ gold: 9, science: 2, food: 0 });
    expect(companyYields({ ...base, size: 3 })).toMatchObject({ gold: 12, science: 3 });
    expect(companyYields({ ...base, buyers: 2 }).gold).toBe(9 + 2 * BUYER_GOLD);
    expect(companyYields({ ...base, market: true }).gold).toBe(11);
    expect(companyYields({ ...base, sole: true })).toMatchObject({ gold: 18, science: 4 });
    expect(Object.values(companyYields({ ...base, sources: 1 })).every((n) => n === 0)).toBe(true);
  });

  it('grows at the pace of the match', () => {
    expect(companySize(0, 'standard')).toBe(1);
    expect(companySize(COMPANY_GROWTH[1] - 1, 'standard')).toBe(1);
    expect(companySize(COMPANY_GROWTH[1], 'standard')).toBe(2);
    expect(companySize(COMPANY_GROWTH[1], 'epic')).toBe(1);
    expect(companySize(9999, 'epic')).toBe(LARGEST_COMPANY);
  });
});

describe('founding a company', () => {
  it('takes effect as the turn ends, and brings its city exactly what the player is told', () => {
    const s = traders();
    const before = cityReport(s, s.cities.a!).yields;
    expect(act(s, 0, found()).ok).toBe(true);
    expect(s.companies).toEqual([]);
    expect(cityReport(s, s.cities.a!).yields).toEqual(before);
    next(s);
    expect(s.companies).toMatchObject([{ by: 0, good: 'tea', city: 'a', grown: 0 }]);
    expect(news(s, 0)).toMatchObject([{ type: 'company', good: 'tea', seat: 0, city: 'a' }]);
    const [mine] = own(s);
    expect(mine).toMatchObject({ size: 1, sources: 2, world: 6, yields: { gold: 4, science: 1 } });
    const { companies } = s;
    const after = cityReport(s, s.cities.a!);
    s.companies = [];
    const without = cityReport(s, s.cities.a!);
    s.companies = companies;
    const rate = Math.max(0, 1 + after.percent.gold / 100);
    expect(after.yields.gold - without.yields.gold).toBeCloseTo(4 * rate, 0);
  });

  it('needs the technology, two sources in use on her own land, and a city of her own', () => {
    const s = traders(1);
    expect(act(s, 0, found())).toEqual({ ok: false, error: 'not-allowed' });
    const t = traders();
    expect(act(t, 0, found('a', 'silk'))).toEqual({ ok: false, error: 'not-allowed' });
    t.cities.x = city('x', 1, 1500);
    expect(act(t, 0, found('x'))).toEqual({ ok: false, error: 'not-yours' });
    expect(act(t, 0, found('nowhere'))).toEqual({ ok: false, error: 'not-yours' });
    t.players[0]!.techs = [];
    expect(act(t, 0, found())).toEqual({ ok: false, error: 'not-allowed' });
    // What others send her does not count: she cannot found a company on borrowed goods.
    const u = traders(1);
    u.flows = [{ from: 1, to: 0, resource: 'tea', until: 99 } as never];
    expect(act(u, 0, found())).toEqual({ ok: false, error: 'not-allowed' });
  });

  it('costs more each time, and has room for as many as the technologies allow', () => {
    const s = traders();
    const land = disc(s.grid, SECOND, 2).filter((i) => i !== SECOND);
    (['silk', 'gems', 'furs'] as const).forEach((r, n) => {
      const i = resourceDef(r).improvement!;
      for (const at of land.slice(n * 2, n * 2 + 2)) Object.assign(s.tiles[at]!, { r, i });
    });
    const cost = (n: number) => companyCost(n, s.speed);
    s.players[0]!.gold = cost(0) + cost(1) + cost(2);
    for (const g of ['tea', 'silk', 'gems'] as const) expect(act(s, 0, found('a', g)).ok, g).toBe(true);
    expect(act(s, 0, found('a', 'furs'))).toEqual({ ok: false, error: 'no-room' });
    const gold = () =>
      Object.values(s.players[0]!.plan.companies).map((c) => (c.do === 'found' ? c.gold : 0));
    expect(gold()).toEqual([cost(0), cost(1), cost(2)]);
    // Taking back the first makes the rest cheaper, and it costs the same to change one's mind again.
    expect(act(s, 0, undo).ok).toBe(true);
    expect(gold()).toEqual([cost(0), cost(1)]);
    expect(act(s, 0, found()).ok).toBe(true);
    expect(gold()).toEqual([cost(0), cost(1), cost(2)]);
    // The gold is promised, so it cannot be spent twice.
    s.players[0]!.gold -= 1;
    expect(act(s, 0, undo).ok).toBe(true);
    expect(act(s, 0, found())).toEqual({ ok: false, error: 'too-poor' });
    expect(gold()).toEqual([cost(0), cost(1)]);
  });

  it('gives the gold back when the sources or the city are lost first', () => {
    for (const spoil of [
      (s: GameState) => {
        for (const t of s.tiles) if (t.r && t.o === 0) delete t.i;
      },
      (s: GameState) => {
        s.cities.a!.owner = 1;
      },
    ]) {
      const s = traders();
      act(s, 0, found());
      const twin = deserialize(serialize(s));
      twin.players[0]!.plan.companies = {};
      spoil(s);
      spoil(twin);
      next(s);
      next(twin);
      expect(s.companies).toEqual([]);
      expect(news(s, 0)).toMatchObject([{ type: 'company-failed' }]);
      expect(s.players[0]!.gold).toBeCloseTo(twin.players[0]!.gold, 5);
    }
  });

  it('does not happen when the gold is gone', () => {
    const s = traders();
    act(s, 0, found());
    s.players[0]!.gold = 10;
    next(s);
    expect(s.companies).toEqual([]);
    expect(s.players[0]!.gold).toBeGreaterThanOrEqual(10);
    expect(news(s, 0)).toMatchObject([{ type: 'unpaid', what: 'company' }]);
  });
});

describe('running a company', () => {
  it('grows every turn it does business, and stands still without enough sources', () => {
    const s = running();
    for (let n = 0; n < COMPANY_GROWTH[1]; n++) next(s);
    expect(own(s)[0]).toMatchObject({ size: 2, grown: COMPANY_GROWTH[1] });
    expect(news(s, 0).at(-1)).toMatchObject({ type: 'company-grew', size: 2 });
    const [lost] = s.tiles.filter((t) => t.r === 'tea' && t.o === 0);
    delete lost!.i;
    next(s);
    next(s);
    expect(own(s)[0]).toMatchObject({ size: 2, grown: COMPANY_GROWTH[1], idle: true, yields: { gold: 0 } });
    expect(news(s, 0).filter((e) => e.type === 'company-idle')).toHaveLength(1);
    lost!.i = 'plantation';
    next(s);
    expect(own(s)[0]!.idle).toBeUndefined();
    expect(own(s)[0]!.grown).toBe(COMPANY_GROWTH[1] + 1);
  });

  it('moves or closes when its owner says so, once the turn ends', () => {
    const s = running();
    expect(act(s, 0, found())).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(s, 0, move).ok).toBe(true);
    expect(own(s)[0]!.city).toBe('a');
    next(s);
    expect(own(s)[0]!.city).toBe('b');
    expect(act(s, 0, close).ok).toBe(true);
    expect(act(s, 0, undo).ok).toBe(true);
    next(s);
    expect(s.companies).toHaveLength(1);
    act(s, 0, close);
    next(s);
    expect(s.companies).toEqual([]);
    expect(act(s, 0, close)).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(s, 0, move)).toEqual({ ok: false, error: 'not-allowed' });
  });

  it('cannot be kept open once its place was given to another', () => {
    const s = running();
    s.players[0]!.techs = [COMPANY_TECHS[0]!];
    for (const at of disc(s.grid, SECOND, 1).slice(1, 3))
      Object.assign(s.tiles[at]!, { r: 'gems', i: resourceDef('gems').improvement });
    expect(act(s, 0, found('b', 'gems'))).toEqual({ ok: false, error: 'no-room' });
    act(s, 0, close);
    expect(act(s, 0, found('b', 'gems')).ok).toBe(true);
    expect(act(s, 0, undo)).toEqual({ ok: false, error: 'no-room' });
    expect(act(s, 0, move)).toEqual({ ok: false, error: 'no-room' });
    next(s);
    expect(s.companies.map((c) => c.good)).toEqual(['gems']);
  });

  it('flees from a fallen city and loses a size, and ends with its country', () => {
    const { unit } = arena([{ type: 'warrior', owner: 1, at: AT + 1 }]);
    const s = running();
    s.companies[0]!.grown = COMPANY_GROWTH[3];
    captureCity(s, s.cities.a!, unit[0]!, seededRng(1));
    // Until the turn ends it earns nothing, neither for her nor for whoever took the city.
    expect(cityReport(s, s.cities.a!).yields).toEqual(
      cityReport({ ...s, companies: [] }, s.cities.a!).yields,
    );
    next(s);
    expect(s.companies[0]).toMatchObject({ city: 'b' });
    expect(companySize(s.companies[0]!.grown, s.speed)).toBe(3);
    expect(news(s, 0)).toContainEqual(expect.objectContaining({ type: 'company-fled', city: 'b' }));
    captureCity(s, s.cities.b!, unit[0]!, seededRng(1));
    next(s);
    expect(s.companies).toEqual([]);
  });

  it('moves at once when its city is handed over in a peace deal', () => {
    const s = running();
    delete s.cities.a!.capital;
    s.cities.b!.capital = true;
    s.cities.x = city('x', 1, 1500);
    syncVision(s);
    war(s, 0, 1);
    s.players[1]!.proposals[0] = {
      give: { ...noTerms(), cities: ['a'] },
      take: noTerms(),
      pacts: ['peace'],
    };
    s.players[1]!.plan.accept = { 0: 0 };
    next(s);
    expect(s.cities.a!.owner).toBe(1);
    expect(s.companies).toMatchObject([{ by: 0, city: 'b' }]);
  });

  it('earns more from countries that take its goods', () => {
    const s = running();
    const { gold } = own(s)[0]!.yields;
    s.flows = [{ from: 0, to: 1, resource: 'tea', until: 99 } as never];
    expect(own(s)[0]).toMatchObject({ buyers: 1, sources: 2, yields: { gold: gold + BUYER_GOLD } });
    // A town that borrows pays nothing.
    s.flows = [{ from: 0, to: FIRST_TOWN, resource: 'tea', until: 99 } as never];
    expect(own(s)[0]).toMatchObject({ buyers: 0, yields: { gold } });
  });

  it('gains from a Market Quarter in its city, unless an enemy stands there', () => {
    const s = running();
    const { gold } = own(s)[0]!.yields;
    const at = disc(s.grid, AT, 1).find((i) => i !== AT && !s.tiles[i]!.r)!;
    delete s.tiles[at]!.i;
    s.tiles[at]!.q = 'market';
    expect(own(s)[0]).toMatchObject({ market: true, yields: { gold: gold + 1 } });
    const { unit } = arena([{ type: 'warrior', owner: 1, at }]);
    s.units[unit[0]!.id] = unit[0]!;
    expect(own(s)[0]).toMatchObject({ market: true });
    war(s, 0, 1);
    expect(own(s)[0]).toMatchObject({ market: false, yields: { gold } });
  });
});

describe('a monopoly', () => {
  it('takes more than half of all sources, used or not, and everyone who met her hears of it', () => {
    const half = running(3, 6);
    expect(half.companies[0]!.sole).toBeUndefined();
    const s = running(4, 6);
    expect(s.companies[0]!.sole).toBe(true);
    expect(own(s)[0]!.yields).toMatchObject({ gold: 4 * 2 * 2, science: 2 });
    for (const seat of [0, 1])
      expect(news(s, seat)).toContainEqual(expect.objectContaining({ type: 'monopoly', seat: 0, on: true }));
    const lost = s.tiles.find((t) => t.r === 'tea' && t.o === 0)!;
    delete lost.i;
    next(s);
    expect(s.companies[0]!.sole).toBeUndefined();
    expect(news(s, 1).at(-1)).toMatchObject({ type: 'monopoly', on: false });
  });
});

describe('fairness', () => {
  it('keeps plans secret, and shows others only what is public', () => {
    const s = traders(4, 6);
    s.players[2]!.met = [];
    s.players[0]!.met = [1, 3, 4];
    const before = JSON.stringify([1, 2].map((seat) => viewFor(s, seat)));
    expect(act(s, 0, found()).ok).toBe(true);
    expect(JSON.stringify([1, 2].map((seat) => viewFor(s, seat)))).toBe(before);
    next(s);
    expect(viewFor(s, 1).players[0]!.companies).toEqual([{ good: 'tea', size: 1, sole: true }]);
    expect(viewFor(s, 1).you.companies.own).toEqual([]);
    const heard = s.players[1]!.events.find((e) => e.type === 'company')!;
    expect(Object.keys(heard).sort()).toEqual(['good', 'seat', 'turn', 'type']);
    // Someone who has not met her learns nothing at all.
    expect(viewFor(s, 2).players[0]!.companies).toBeUndefined();
    expect(news(s, 2)).toEqual([]);
  });

  it('tells how much there is only of luxuries the player uses, whoever holds the rest', () => {
    const s = traders(2, 6);
    const seen = viewFor(s, 0).you.companies;
    expect(seen.open).toEqual([{ good: 'tea', sources: 2, world: 6 }]);
    expect(viewFor(s, 1).you.companies.open).toEqual([]);
    for (const t of s.tiles) if (t.r === 'tea' && t.o !== 0) Object.assign(t, { o: 1, i: 'plantation' });
    expect(viewFor(s, 0).you.companies).toEqual(seen);
  });

  it('allows nothing after confirming, for another turn, for someone else or in a broken request', () => {
    const s = running();
    const before = serialize(s);
    for (const a of [close, move, found()]) {
      expect(act(s, 1, a).ok).toBe(false);
    }
    expect(serialize(s)).toBe(before);
    act(s, 0, { type: 'confirm' });
    expect(act(s, 0, close)).toEqual({ ok: false, error: 'already-confirmed' });
    for (const bad of [
      { good: 'wheat', want: null },
      { good: '__proto__', want: null },
      { good: 'tea' },
      { good: 'tea', want: 'close' },
      { good: 'tea', want: { do: 'found' } },
      { good: 'tea', want: { do: 'found', city: '../x' } },
      { good: 'tea', want: { do: 'steal', city: 'a' } },
    ])
      expect(parseAction({ type: 'company', ...bad }), JSON.stringify(bad)).toBeNull();
    // A price sent along is ignored.
    const cheap = { type: 'company', good: 'tea', want: { do: 'found', city: 'a', gold: 0 } };
    expect(parseAction(cheap)).toEqual(found());
  });
});

describe('a match that began without companies', () => {
  it('gets them once it is loaded', () => {
    const file = new URL('./fixtures/match-v31.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(s.companies).toEqual([]);
    for (const p of s.players) {
      expect(p.plan.companies).toEqual({});
      p.kind = 'bot';
    }
    for (let i = 0; i < 25; i++) endTurn(s);
    expect(s.companies.length).toBeGreaterThan(1);
    expect(serialize(deserialize(serialize(s)))).toBe(serialize(s));
  }, 60_000);
});

describe('bots', () => {
  it('found companies, and win a monopoly now and then', () => {
    let founded = 0;
    let monopolies = 0;
    for (const seed of [3, 4]) {
      const s = newMatch(5, seed, 'blitz');
      playTo(s, 75);
      founded += s.companies.length;
      monopolies += s.companies.filter((c) => c.sole).length;
      for (const c of s.companies) expect(s.cities[c.city]!.owner).toBe(c.by);
    }
    expect(founded).toBeGreaterThan(8);
    expect(monopolies).toBeGreaterThan(0);
  }, 90_000);
});
