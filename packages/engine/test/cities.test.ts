import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  deserialize,
  empireOf,
  type GameState,
  happinessOf,
  IMPROVEMENTS,
  type Item,
  itemCost,
  parseAction,
  placeCitizens,
  RESOURCES,
  SAVE_VERSION,
  seededRng,
  serialize,
  TECHS,
  UNITS,
  type Unit,
  viewFor,
  WONDERS,
} from '../src/index.ts';
import { captureCity } from '../src/turn/capture.ts';
import { cityReport } from '../src/turn/economy.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

/** Two countries with a city each, ten tiles apart. City `a` belongs to seat 0 and `b` to seat 1. */
function world(): GameState {
  const { state } = arena([]);
  state.cities.a = { ...city('a', 0, 1000), size: 4 };
  state.cities.b = { ...city('b', 1, 1010), size: 6 };
  for (const p of state.players) p.gold = 500;
  return state;
}
/** Lets a seat know every city on the map. */
const explore = (s: GameState, seat: number) => {
  for (const c of Object.values(s.cities)) s.players[seat]!.known[c.at] = 0;
  const spy = {
    type: 'scout' as const,
    owner: seat,
    hp: 100,
    order: null,
    xp: 0,
    perks: [],
    pick: null,
  } satisfies Partial<Unit>;
  for (const c of Object.values(s.cities)) s.units[`spy${c.id}`] = { ...spy, id: `spy${c.id}`, at: c.at + 1 };
  syncVision(s);
  for (const c of Object.values(s.cities)) delete s.units[`spy${c.id}`];
};
const own = (s: GameState, id = 'a', seat = 0) => viewFor(s, seat).cities.find((c) => c.id === id)!.own!;

describe('buying with gold', () => {
  it('takes the gold at once and finishes the item when the turn ends', () => {
    const s = world();
    syncVision(s);
    act(s, 0, { type: 'produce', city: 'a', item: 'building:monument' });
    const { price } = own(s);
    expect(price).toBeGreaterThan(0);
    expect(act(s, 0, { type: 'buy', city: 'a', on: true }).ok).toBe(true);
    expect(s.players[0]!.gold).toBe(500 - price!);
    expect(own(s)).toMatchObject({ price: null, paid: price });
    expect(act(s, 0, { type: 'buy', city: 'a', on: true }).ok).toBe(false);
    expect(s.cities.a!.buildings).toEqual([]);
    endTurn(s);
    expect(s.cities.a!.buildings).toEqual(['monument']);
    expect(s.cities.a!.paid).toBeUndefined();
  });

  it('offers no price for something the city can no longer make', () => {
    const s = world();
    syncVision(s);
    act(s, 0, { type: 'produce', city: 'a', item: 'unit:scout' });
    expect(own(s).price).toBeGreaterThan(0);
    s.players[0]!.techs.push('flight');
    expect(own(s).price).toBeNull();
  });

  it('gives the gold back when the player changes their mind', () => {
    const s = world();
    for (const undo of [
      { type: 'buy', city: 'a', on: false },
      { type: 'produce', city: 'a', item: 'unit:warrior' },
      { type: 'produce', city: 'a', item: null },
    ] as const) {
      act(s, 0, { type: 'produce', city: 'a', item: 'building:monument' });
      act(s, 0, { type: 'buy', city: 'a', on: true });
      expect(s.players[0]!.gold).toBeLessThan(500);
      act(s, 0, undo);
      expect(s.players[0]!.gold).toBe(500);
      expect(s.cities.a!.paid).toBeUndefined();
    }
  });

  it('does not spend gold that is promised to a town', () => {
    const s = world();
    act(s, 0, { type: 'produce', city: 'a', item: 'building:monument' });
    s.players[0]!.plan.gifts = { 101: 490 };
    expect(act(s, 0, { type: 'buy', city: 'a', on: true })).toEqual({ ok: false, error: 'too-poor' });
    s.players[0]!.plan.gifts = { 101: 50 };
    expect(act(s, 0, { type: 'buy', city: 'a', on: true }).ok).toBe(true);
  });

  it('gives the gold back when a city shrinks and can no longer make what it paid for', () => {
    const s = world();
    // Nothing to eat and nothing in store, so the city loses a citizen before it builds.
    Object.assign(s.cities.a!, { size: 2, food: 0 });
    for (const t of s.tiles) if (t.c === 'a') Object.assign(t, { t: 'desert', r: undefined, f: undefined });
    expect(act(s, 0, { type: 'produce', city: 'a', item: 'unit:settler' }).ok).toBe(true);
    const before = s.players[0]!.gold;
    expect(act(s, 0, { type: 'buy', city: 'a', on: true }).ok).toBe(true);
    expect(s.players[0]!.gold).toBeLessThan(before);
    endTurn(s);
    expect(s.cities.a!.size).toBe(1);
    expect(s.players[0]!.gold).toBeGreaterThanOrEqual(before);
    expect(s.cities.a!.making).toBeNull();
  });

  it('never sells a wonder or gives credit', () => {
    const s = world();
    s.players[0]!.techs.push('calendar');
    act(s, 0, { type: 'produce', city: 'a', item: 'wonder:stonehenge' });
    expect(act(s, 0, { type: 'buy', city: 'a', on: true })).toEqual({ ok: false, error: 'not-allowed' });
    act(s, 0, { type: 'produce', city: 'a', item: 'building:monument' });
    s.players[0]!.gold = 5;
    expect(act(s, 0, { type: 'buy', city: 'a', on: true })).toEqual({ ok: false, error: 'too-poor' });
    expect(s.players[0]!.gold).toBe(5);
  });
});

describe('wonders', () => {
  const item: Item = 'wonder:stonehenge';
  const race = () => {
    const s = world();
    const cost = itemCost(item, s.speed);
    for (const [id, seat] of [
      ['a', 0],
      ['b', 1],
    ] as const) {
      s.players[seat]!.techs.push('calendar');
      expect(act(s, seat, { type: 'produce', city: id, item }).ok).toBe(true);
      s.cities[id]!.stock = { [item]: cost };
    }
    return { s, cost };
  };

  it('settles a tie by chance, evenly, and pays the loser back in part', () => {
    const wins = [0, 0];
    for (let seed = 0; seed < 200; seed++) {
      const { s, cost } = race();
      endTurn(s, seededRng(seed));
      const winner = s.wonders.stonehenge!.seat;
      wins[winner]!++;
      const [won, lost] = winner === 0 ? [s.cities.a!, s.cities.b!] : [s.cities.b!, s.cities.a!];
      expect(won.wonders).toEqual(['stonehenge']);
      expect(lost).toMatchObject({ wonders: [], making: null, stock: {} });
      const refund = s.players[lost.owner]!.events.find((e) => e.type === 'wonder-missed');
      expect(refund).toMatchObject({ wonder: 'stonehenge' });
      expect((refund as { gold: number }).gold).toBeGreaterThanOrEqual(cost / 2);
    }
    expect(Math.min(...wins)).toBeGreaterThan(70);
  });

  it('can only be built once, and stays standing when the city falls', () => {
    const { s } = race();
    delete s.cities.b!.stock[item];
    endTurn(s);
    expect(s.cities.a!.wonders).toEqual(['stonehenge']);
    expect(act(s, 1, { type: 'produce', city: 'b', item }).ok).toBe(false);
    const raider = {
      id: 'r',
      type: 'warrior' as const,
      owner: 1,
      at: 1000,
      hp: 100,
      order: null,
      xp: 0,
      perks: [],
      pick: null,
    } satisfies Partial<Unit>;
    captureCity(s, s.cities.a!, raider, seededRng(1));
    expect(s.cities.a).toMatchObject({ owner: 1, wonders: ['stonehenge'], trade: null, specialists: {} });
    expect(s.wonders.stonehenge!.seat).toBe(0);
  });

  it('is announced to everyone, without naming a country they have not met', () => {
    const { s } = race();
    delete s.cities.b!.stock[item];
    s.players[2]!.met = [];
    s.players[0]!.met = s.players[0]!.met.filter((x) => x !== 2);
    endTurn(s);
    const heard = (seat: number) => viewFor(s, seat).you.events.find((e) => e.type === 'wonder-built');
    expect(heard(1)).toMatchObject({ seat: 0 });
    expect(heard(2)).toEqual({ turn: 1, type: 'wonder-built', wonder: 'stonehenge', seat: null });
    expect(viewFor(s, 2).wonders).toEqual([{ id: 'stonehenge', turn: 1 }]);
    expect(viewFor(s, 1).wonders).toEqual([{ id: 'stonehenge', turn: 1, seat: 0 }]);
  });

  it('needs the right place', () => {
    const s = world();
    s.players[0]!.techs.push('masonry');
    const pyramid = { type: 'produce', city: 'a', item: 'wonder:great-pyramid' } as const;
    expect(act(s, 0, pyramid).ok).toBe(false);
    s.tiles[1001]!.t = 'desert';
    expect(act(s, 0, pyramid).ok).toBe(true);
  });
});

describe('trade routes', () => {
  const traders = () => {
    const s = world();
    s.players[0]!.techs.push('currency');
    explore(s, 0);
    explore(s, 1);
    return s;
  };

  it('starts when the turn ends, pays both sides and stays secret until then', () => {
    const s = traders();
    const before = JSON.stringify(viewFor(s, 1));
    expect(act(s, 0, { type: 'trade', city: 'a', to: 'b' }).ok).toBe(true);
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    expect(own(s)).toMatchObject({ trade: 'b', route: null });
    const gold = own(s).yields.gold;
    endTurn(s);
    expect(own(s).route).toBe('b');
    expect(own(s).yields.gold).toBeGreaterThan(gold + 2);
    expect(own(s, 'b', 1).incoming).toBe(1);
    // Calling it off is also a plan, so the partner notices nothing until the turn ends.
    const running = JSON.stringify(viewFor(s, 1));
    act(s, 0, { type: 'trade', city: 'a', to: null });
    expect(JSON.stringify(viewFor(s, 1))).toBe(running);
  });

  it('ends when war breaks out', () => {
    const s = traders();
    act(s, 0, { type: 'trade', city: 'a', to: 'b' });
    endTurn(s);
    expect(act(s, 1, { type: 'declare-war', seat: 0, on: true }).ok).toBe(true);
    endTurn(s);
    // Gone before the first turn of the war, along with the traders' reports from the city.
    expect(viewFor(s, 0).tiles[1010]!.v).toBeUndefined();
    expect(s.cities.a).toMatchObject({ trade: null, route: null });
    expect(s.players[0]!.events.some((e) => e.type === 'trade-ended')).toBe(true);
  });

  it('ends when a ruler who brought it is gone, and says why', () => {
    const s = traders();
    const [p] = s.players;
    p!.society.reigns = [{ ruler: 'hatshepsut', stage: 0, from: 1 }];
    s.cities.c = city('c', 0, 1005);
    const limit = viewFor(s, 0).you.routes.limit;
    expect(limit).toBe(2);
    act(s, 0, { type: 'trade', city: 'a', to: 'b' });
    act(s, 0, { type: 'trade', city: 'c', to: 'b' });
    endTurn(s);
    expect([s.cities.a!.route, s.cities.c!.route]).toEqual(['b', 'b']);
    p!.society.reigns = [];
    endTurn(s);
    expect([s.cities.a!.route, s.cities.c!.route].filter(Boolean)).toHaveLength(1);
    expect(p!.events.find((e) => e.type === 'trade-ended')).toMatchObject({ full: true });
  });

  it('is limited in number and reach, and never hints at undiscovered cities', () => {
    const s = traders();
    s.cities.c = city('c', 0, 1003);
    s.cities.far = city('far', 2, 60);
    explore(s, 0);
    s.cities.secret = city('secret', 2, 1200);
    const trade = (from: string, to: string) => act(s, 0, { type: 'trade', city: from, to });
    expect(trade('a', 'secret')).toEqual(trade('a', 'nowhere'));
    expect(trade('a', 'far')).toEqual({ ok: false, error: 'cannot-reach' });
    expect(trade('a', 'a').ok).toBe(false);
    expect(trade('a', 'c').ok).toBe(true);
    expect(trade('c', 'b')).toEqual({ ok: false, error: 'no-routes' });
    expect(trade('a', 'b').ok).toBe(true);
  });
});

describe('citizens and happiness', () => {
  it('puts citizens in the jobs the player picks, as far as the buildings allow', () => {
    const s = world();
    s.cities.a!.buildings = ['library'];
    const set = (scholar: number) => act(s, 0, { type: 'specialists', city: 'a', jobs: { scholar } });
    expect(set(2).ok).toBe(false);
    expect(act(s, 0, { type: 'specialists', city: 'a', jobs: { artist: 1 } }).ok).toBe(false);
    const before = cityReport(s, s.cities.a!).yields.science;
    s.tiles[1001]!.c = 'a';
    for (const i of [999, 1001, 1002, 998]) Object.assign(s.tiles[i]!, { o: 0, c: 'a' });
    const farming = cityReport(s, s.cities.a!);
    expect(set(1).ok).toBe(true);
    const studying = cityReport(s, s.cities.a!);
    expect(studying.jobs).toEqual({ scholar: 1 });
    expect(studying.yields.food).toBeLessThan(farming.yields.food);
    expect(studying.yields.science).toBeGreaterThan(farming.yields.science);
    // With no land at all, someone had already taken the job on their own.
    expect(before).toBe(studying.yields.science);
  });

  it('lets a shrinking city send people back to the land', () => {
    const s = world();
    Object.assign(s.cities.a!, {
      size: 2,
      buildings: ['library', 'market'],
      specialists: { scholar: 1, merchant: 1 },
    });
    s.cities.a!.size = 1;
    syncVision(s);
    const { chosen } = own(s);
    expect(chosen).toEqual({ scholar: 1 });
    expect(act(s, 0, { type: 'specialists', city: 'a', jobs: { ...chosen, scholar: 0 } }).ok).toBe(true);
  });

  it('fills open jobs before sending anyone to bare rock', () => {
    const s = world();
    s.cities.a!.buildings = ['library'];
    s.cities.a!.size = 1;
    Object.assign(s.tiles[1001]!, { t: 'mountain', o: 0, c: 'a' });
    expect(cityReport(s, s.cities.a!).jobs).toEqual({ scholar: 1 });
  });

  it('never places more citizens than the city has', () => {
    for (let size = 1; size < 12; size++)
      for (let land = 0; land < 8; land++) {
        const c = { ...city('x', 0, 1), size, specialists: { scholar: 2, merchant: 1 } };
        c.buildings = ['library', 'university', 'market', 'theatre'];
        const { jobs, farmers, idle } = placeCitizens(c, land);
        const working = Object.values(jobs).reduce((a, b) => a + b, 0);
        expect(working + farmers + idle).toBe(size);
        expect(farmers).toBeLessThanOrEqual(land);
        expect(jobs.scholar ?? 0).toBeLessThanOrEqual(2);
      }
  });

  it('makes crowded cities unhappy and lets buildings and luxuries fix it', () => {
    const s = world();
    const c = s.cities.a!;
    c.size = 14;
    const mood = () => happinessOf(c, empireOf(s, 0));
    expect(mood()).toMatchObject({ total: -4, mood: 'unhappy' });
    const sad = cityReport(s, c).yields.science;
    c.buildings = ['amphitheatre', 'baths'];
    Object.assign(s.tiles[1001]!, { o: 0, c: 'a', r: 'marble', i: 'quarry' });
    expect(mood()).toMatchObject({ total: 0, mood: 'content' });
    expect(cityReport(s, c).yields.science).toBeGreaterThan(sad);
    // Pearls lie in the water, where nothing can be built, so owning them is enough.
    Object.assign(s.tiles[1002]!, { o: 0, c: 'a', t: 'coast', r: 'pearls' });
    expect(mood().total).toBe(1);
    war(s, 0, 1);
    expect(mood().total).toBe(0);
  });

  it('stops growth during unrest but never starves a city for being unhappy', () => {
    const s = world();
    const c = s.cities.a!;
    c.size = 20;
    c.buildings = ['granary', 'aqueduct'];
    for (let i = 985; i < 1016; i++) Object.assign(s.tiles[i]!, { o: 0, c: 'a', i: 'farm', r: 'wheat' });
    for (const i of [960, 961, 1040, 1041]) Object.assign(s.tiles[i]!, { o: 0, c: 'a' });
    const r = cityReport(s, c);
    expect(r.happiness.mood).toBe('unrest');
    if (r.yields.food > 40) expect(r.surplus).toBe(0);
    else expect(r.surplus).toBeCloseTo(r.yields.food - 40);
  });
});

describe('new requests are checked like any other', () => {
  const requests = [
    { type: 'buy', city: 'a', on: true },
    { type: 'specialists', city: 'a', jobs: {} },
    { type: 'trade', city: 'a', to: null },
  ] as const;

  it('refuses them for another player, another turn and after confirming', () => {
    const s = world();
    act(s, 0, { type: 'produce', city: 'a', item: 'building:monument' });
    const saved = serialize(s);
    for (const r of requests) {
      expect(act(s, 1, r)).toEqual({ ok: false, error: 'not-yours' });
      s.turn = 2;
      expect(act({ ...s, turn: 2 }, 1, r).ok).toBe(false);
      s.turn = 1;
    }
    expect(serialize(s)).toBe(saved);
    act(s, 0, { type: 'confirm' });
    for (const r of requests) expect(act(s, 0, r)).toEqual({ ok: false, error: 'already-confirmed' });
  });

  it('rejects malformed ones', () => {
    for (const bad of [
      { type: 'buy', city: 'a' },
      { type: 'buy', city: 'a', on: 1 },
      { type: 'produce', city: 'a', item: 'wonder:toString' },
      { type: 'specialists', city: 'a', jobs: { scholar: -1 } },
      { type: 'specialists', city: 'a', jobs: { scholar: 0.5 } },
      { type: 'specialists', city: 'a', jobs: [] },
      { type: 'trade', city: 'a', to: '__proto__' },
      { type: 'trade', city: 'a' },
    ])
      expect(parseAction(bad)).toBeNull();
    expect(parseAction({ type: 'specialists', city: 'a', jobs: { scholar: 1, spy: 4 } })).toEqual({
      type: 'specialists',
      city: 'a',
      jobs: { scholar: 1 },
    });
  });

  it("keeps rivals' city details out of the view", () => {
    const s = world();
    Object.assign(s.cities.b!, { wonders: ['petra'], specialists: { scholar: 1 }, paid: 9, trade: 'a' });
    explore(s, 0);
    const seen = viewFor(s, 0).cities.find((c) => c.id === 'b')!;
    expect(Object.keys(seen).sort()).toEqual(
      ['at', 'hp', 'id', 'maxHp', 'name', 'owner', 'size', 'wonders'].sort(),
    );
  });
});

describe('saved matches and content', () => {
  it('adds the new fields to a match saved before they existed', () => {
    const s = JSON.parse(serialize(world()));
    s.version = 3;
    s.cities.a.making = 'building:castle';
    delete s.wonders;
    for (const c of Object.values<Record<string, unknown>>(s.cities))
      for (const k of ['wonders', 'specialists', 'trade', 'route']) delete c[k];
    const loaded = deserialize(JSON.stringify(s));
    expect(loaded.version).toBe(SAVE_VERSION);
    expect(loaded.wonders).toEqual({});
    // Choices the current rules do not allow are cleared, so the player is asked again.
    expect(loaded.cities.a!.making).toBeNull();
    expect(loaded.cities.a).toMatchObject({ wonders: [], specialists: {}, trade: null, route: null });
  });

  it('gives every technology something to unlock, and refers only to things that exist', () => {
    const used = new Set<string>();
    for (const d of [
      ...Object.values(UNITS),
      ...Object.values(BUILDINGS),
      ...Object.values(WONDERS),
      ...Object.values(IMPROVEMENTS),
    ])
      if (d.tech) used.add(d.tech);
    for (const i of Object.values(IMPROVEMENTS)) if (i.later) used.add(i.later.tech);
    for (const r of Object.values(RESOURCES)) if ('revealedBy' in r) used.add(r.revealedBy);
    for (const t of used) expect(TECHS).toHaveProperty(t);
    expect(Object.keys(TECHS).filter((t) => !used.has(t))).toEqual(['agriculture']);
    for (const b of Object.values(BUILDINGS)) if (b.needs) expect(BUILDINGS).toHaveProperty(b.needs);
  });

  it('records a story and a source for every wonder', () => {
    expect(Object.keys(WONDERS).length).toBeGreaterThanOrEqual(40);
    for (const w of Object.values(WONDERS)) {
      expect(w.story.length).toBeGreaterThan(40);
      expect(w.sources.length).toBeGreaterThan(0);
      for (const url of w.sources) expect(url).toMatch(/^https:\/\//);
    }
  });
});
