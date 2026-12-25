import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  cityDefence,
  cityMaxHp,
  cityPrice,
  deserialize,
  disc,
  type GameState,
  MOST_LAND,
  parseAction,
  ROLE_IDS,
  ROLES,
  type RoleId,
  roleDef,
  roleGains,
  roleTurns,
  seededRng,
  serialize,
  tradePartners,
  viewFor,
} from '../src/index.ts';
import { captureCity } from '../src/turn/capture.ts';
import { cityReport, upkeep } from '../src/turn/economy.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, newMatch, playTo, war } from './helpers.ts';

const [HOME, AT] = [1000, 1008];
/** A capital and a young settlement, each with all the land around it, in an empty world of grass. */
function country(units: Parameters<typeof arena>[0] = []): GameState {
  const { state } = arena(units);
  state.cities.home = { ...city('home', 0, HOME), size: 6, capital: true };
  state.cities.a = { ...city('a', 0, AT), size: 3 };
  for (const [id, at] of [['home', HOME] as const, ['a', AT] as const])
    for (const i of disc(state.grid, at, 3))
      if (!state.tiles[i]!.c) Object.assign(state.tiles[i]!, { o: 0, c: id });
  state.players[0]!.gold = 500;
  syncVision(state);
  return state;
}
const next = (s: GameState) => resolveTurn(s, seededRng(2));
const role = (s: GameState, to: RoleId | 'city' | null, seat = 0, id = 'a') =>
  act(s, seat, { type: 'role', city: id, to });
/** Makes it a small town that has already settled into its job. */
const settled = (s: GameState, to: RoleId, id = 'a') => {
  s.cities[id]!.small = { role: to, from: s.turn };
};
const news = (s: GameState, type: string, seat = 0) => s.players[seat]!.events.filter((e) => e.type === type);

describe('becoming a small town', () => {
  it('happens as the turn ends, and the job pays once its people have learned it', () => {
    const s = country();
    const before = cityReport(s, s.cities.a!).yields.science;
    expect(role(s, 'college').ok).toBe(true);
    expect(s.cities.a!.small).toBeNull();
    next(s);
    expect(s.cities.a!.small?.role).toBe('college');
    expect(news(s, 'role')).toHaveLength(1);
    for (let i = 0; i < roleTurns(s.speed); i++) {
      expect(cityReport(s, s.cities.a!).yields.science).toBeLessThan(before + 1);
      next(s);
    }
    expect(cityReport(s, s.cities.a!).yields.science).toBeGreaterThanOrEqual(before + 3);
  });

  it('stops its work, keeps what was done and gives back gold paid for it', () => {
    const s = country();
    act(s, 0, { type: 'produce', city: 'a', item: 'unit:warrior' });
    s.cities.a!.stock['unit:warrior'] = 3;
    expect(act(s, 0, { type: 'buy', city: 'a', on: true }).ok).toBe(true);
    const paid = s.cities.a!.paid!;
    const { gold } = s.players[0]!;
    role(s, 'farming');
    const units = Object.keys(s.units).length;
    next(s);
    expect(Object.keys(s.units)).toHaveLength(units);
    expect(s.cities.a).toMatchObject({ making: null, queue: [], stock: { 'unit:warrior': 3 }, trade: null });
    expect(s.cities.a!.paid).toBeUndefined();
    expect(s.players[0]!.gold).toBeGreaterThanOrEqual(gold + paid);
  });

  it('is not for a capital, or for a place with wonders, districts, many people or many buildings', () => {
    const s = country();
    const a = s.cities.a!;
    expect(role(s, 'fort', 0, 'home').ok).toBe(false);
    const spoil: [() => void, () => void][] = [
      [() => a.wonders.push('ziggurat-of-ur'), () => a.wonders.pop()],
      [() => (a.size = 7), () => (a.size = 3)],
      [() => (a.buildings = ['granary', 'library', 'market', 'walls']), () => (a.buildings = [])],
      [() => (s.tiles[AT + 1]!.q = 'campus'), () => delete s.tiles[AT + 1]!.q],
    ];
    for (const [on, off] of spoil) {
      on();
      expect(viewFor(s, 0).cities.find((c) => c.id === 'a')!.own!.obstacles).toHaveLength(1);
      expect(role(s, 'fort')).toEqual({ ok: false, error: 'not-allowed' });
      off();
      expect(role(s, 'fort').ok).toBe(true);
      expect(role(s, null).ok).toBe(true);
    }
  });

  it('is not for the last full city of a country, whether or not that is a capital', () => {
    const s = country();
    delete s.cities.home!.capital;
    s.cities.b = { ...city('b', 0, 2000), size: 3 };
    settled(s, 'farming', 'b');
    expect(role(s, 'fort', 0, 'home').ok).toBe(true);
    // The other one has to stay a city now, also if the first is lost before the turn ends.
    expect(role(s, 'fort')).toEqual({ ok: false, error: 'not-allowed' });
    expect(viewFor(s, 0).cities.find((c) => c.id === 'a')!.own!.obstacles).toEqual(['last']);
    s.cities.a!.owner = 1;
    next(s);
    expect(s.cities.home!.small).toBeNull();
    expect(s.cities.b!.small?.role).toBe('farming');
    expect(news(s, 'role')).toEqual([]);
  });

  it('makes nothing, has no specialists and sends out no traders', () => {
    const s = country();
    settled(s, 'trade');
    s.cities.a!.buildings = ['library'];
    const own = viewFor(s, 0).cities.find((c) => c.id === 'a')!.own!;
    expect(own).toMatchObject({ options: [], later: [], slots: {} });
    expect(act(s, 0, { type: 'produce', city: 'a', item: 'unit:warrior' }).ok).toBe(false);
    expect(act(s, 0, { type: 'queue', city: 'a', items: ['unit:warrior'] }).ok).toBe(false);
    expect(act(s, 0, { type: 'trade', city: 'a', to: 'home' }).ok).toBe(false);
    syncVision(s);
    const v = viewFor(s, 0);
    expect(tradePartners(v, v.cities.find((c) => c.id === 'a')!)).toEqual([]);
    expect(act(s, 0, { type: 'specialists', city: 'a', jobs: { scholar: 1 } }).ok).toBe(false);
    expect(act(s, 0, { type: 'plot', city: 'a', district: 'campus', at: AT + 2 }).ok).toBe(false);
  });

  it('weighs less on a large country than a full city does', () => {
    const s = country();
    for (let n = 0; n < 6; n++) s.cities[`b${n}`] = city(`b${n}`, 0, 2000 + n * 8);
    const mood = () => cityReport(s, s.cities.home!).happiness.total;
    const before = mood();
    for (let n = 0; n < 6; n++) settled(s, 'farming', `b${n}`);
    expect(mood()).toBeGreaterThan(before);
  });
});

it('a rival sees the strength of a fort town from its first turn', () => {
  const s = country([{ type: 'scout', owner: 1, at: AT + 2 }]);
  s.cities.a!.small = { role: 'fort', from: s.turn + 1 };
  next(s);
  const seen = viewFor(s, 1).cities.find((c) => c.id === 'a')!;
  expect(seen.maxHp).toBe(cityMaxHp(s, s.cities.a!));
});

describe('what the jobs bring', () => {
  it('every job is based on a real place, and helped by its own kind of land', () => {
    for (const id of ROLE_IDS) {
      expect(roleDef(id).sources.length).toBeGreaterThan(0);
      const s = country();
      const plain = roleGains(s, s.cities.a!, id, []);
      expect(Object.values(plain).some((n) => n > 0)).toBe(true);
      const later = roleGains(s, s.cities.a!, id, ['currency', 'iron-working']);
      expect(Object.values(later).reduce((a, b) => a + b)).toBeGreaterThanOrEqual(
        Object.values(plain).reduce((a, b) => a + b),
      );
    }
    const s = country();
    const food = () => roleGains(s, s.cities.a!, 'farming', []).food;
    const before = food();
    const land = disc(s.grid, AT, 3).filter((i) => i !== AT && s.tiles[i]!.c === 'a');
    s.tiles[land[0]!]!.i = 'farm';
    expect(food()).toBe(before + 1);
    s.tiles[land[0]!]!.x = 5;
    expect(food()).toBe(before);
    for (const i of land) s.tiles[i] = { ...s.tiles[i]!, i: 'farm', x: undefined };
    expect(food()).toBe(before + MOST_LAND);
  });

  it('a mining town sends its production to the nearest full city, and nothing is lost or doubled', () => {
    const s = country();
    const total = () =>
      Object.values(s.cities)
        .filter((c) => c.owner === 0)
        .reduce((sum, c) => sum + cityReport(s, c).yields.production, 0);
    const [before, home] = [total(), cityReport(s, s.cities.home!).yields.production];
    settled(s, 'mining');
    const { yields, sends } = cityReport(s, s.cities.a!);
    expect(yields.production).toBe(0);
    const there = cityReport(s, s.cities.home!);
    expect(there.received).toEqual(sends);
    expect(there.yields.production).toBeCloseTo(home + sends!.production, 5);
    // A small town is less crowded, so its people may also work a little better.
    const more = total() - before;
    expect(more).toBeGreaterThanOrEqual(ROLES.mining.gains.production - 0.1);
    expect(more).toBeLessThan(ROLES.mining.gains.production + 1);
    const view = viewFor(s, 0).cities.find((c) => c.id === 'a')!.own!;
    expect(view.small).toMatchObject({ role: 'mining', to: 'home', sends });
    s.cities.near = city('near', 0, AT + 4);
    expect(cityReport(s, s.cities.home!).received.production).toBe(0);
    expect(cityReport(s, s.cities.near).received.production).toBe(sends!.production);
  });

  it('a farming town feeds the nearest city and still grows', () => {
    const s = country();
    settled(s, 'farming');
    const { sends, surplus } = cityReport(s, s.cities.a!);
    expect(sends!.food).toBeGreaterThan(0);
    expect(surplus).toBeGreaterThan(0);
    expect(cityReport(s, s.cities.home!).received.food).toBe(sends!.food);
  });

  it('a fort town is harder to take, shoots at enemies and feeds a soldier', () => {
    const s = country([
      { type: 'swordsman', owner: 1, at: AT + 2 },
      ...[1, 2, 3, 4, 5].map((n) => ({ type: 'warrior' as const, owner: 0, at: HOME + n })),
    ]);
    war(s, 0, 1);
    const [defence, cost] = [cityDefence(s, s.cities.a!), upkeep(s, 0)];
    settled(s, 'fort');
    expect(cityDefence(s, s.cities.a!)).toBe(defence + 15);
    expect(upkeep(s, 0)).toBeLessThan(cost);
    next(s);
    expect(s.units.u0!.hp).toBeLessThan(100);
  });

  it('shows the owner exactly what the server will pay out', () => {
    for (const id of ROLE_IDS) {
      const s = country();
      settled(s, id);
      const { gold, income } = viewFor(s, 0).you;
      next(s);
      expect(s.players[0]!.gold, id).toBeCloseTo(gold + income.gold, 1);
    }
  });
});

describe('growing into a city', () => {
  it('costs gold when the turn ends, and that gold is set aside until then', () => {
    const s = country();
    settled(s, 'trade');
    const price = cityPrice(0, s.speed);
    s.players[0]!.gold = price - 1;
    expect(role(s, 'city')).toEqual({ ok: false, error: 'too-poor' });
    s.players[0]!.gold = price + 5;
    expect(role(s, 'city').ok).toBe(true);
    expect(role(s, 'city').ok).toBe(true);
    act(s, 0, { type: 'produce', city: 'home', item: 'unit:warrior' });
    expect(act(s, 0, { type: 'buy', city: 'home', on: true })).toEqual({ ok: false, error: 'too-poor' });
    const { income } = viewFor(s, 0).you;
    next(s);
    expect(s.cities.a!.small).toBeNull();
    expect(s.players[0]!.gold).toBeLessThan(10 + income.gold);
  });

  it('waits if the gold is gone by then', () => {
    const s = country();
    settled(s, 'trade');
    role(s, 'city');
    s.players[0]!.gold = 1;
    next(s);
    expect(s.cities.a!.small?.role).toBe('trade');
    expect(news(s, 'unpaid')).toHaveLength(1);
  });

  it('changing jobs is free, but takes time, and a choice can be taken back', () => {
    const s = country();
    settled(s, 'trade');
    role(s, 'holy');
    role(s, 'trade');
    expect(s.players[0]!.plan.roles).toEqual({});
    role(s, 'holy');
    next(s);
    expect(s.cities.a!.small).toEqual({ role: 'holy', from: s.turn + roleTurns(s.speed) });
  });

  it('happens for nothing when a country has no full city left', () => {
    const s = country();
    settled(s, 'trade');
    s.cities.home!.owner = 1;
    next(s);
    expect(s.cities.a!.small).toBeNull();
    expect(news(s, 'role')).toMatchObject([{ role: null, free: true }]);
  });

  it('a captured town keeps its job, after a while', () => {
    const s = country([{ type: 'swordsman', owner: 1, at: AT + 1 }]);
    settled(s, 'college');
    captureCity(s, s.cities.a!, s.units.u0!, seededRng(1));
    expect(s.cities.a).toMatchObject({ owner: 1, small: { role: 'college' } });
    expect(s.cities.a!.small!.from).toBeGreaterThan(s.turn);
  });
});

describe('fair play', () => {
  it('only the owner chooses, and not after confirming or for another turn', () => {
    const s = country();
    expect(role(s, 'fort', 1)).toEqual({ ok: false, error: 'not-yours' });
    act(s, 0, { type: 'confirm' });
    expect(role(s, 'fort')).toEqual({ ok: false, error: 'already-confirmed' });
    expect(s.players[0]!.plan.roles).toEqual({});
  });

  it('refuses requests that make no sense', () => {
    for (const to of ['casino', 'toString', 3, undefined])
      expect(parseAction({ type: 'role', city: 'a', to })).toBeNull();
    expect(parseAction({ type: 'role', city: 'a', to: 'city', gold: 0 })).toEqual({
      type: 'role',
      city: 'a',
      to: 'city',
    });
  });

  it('rivals can see what a town lives from, but not what is planned or what it sends', () => {
    const s = country([{ type: 'scout', owner: 1, at: AT + 2 }]);
    const seen = () => viewFor(s, 1).cities.find((c) => c.id === 'a')!;
    const before = JSON.stringify(viewFor(s, 1));
    role(s, 'mining');
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    next(s);
    expect(seen().small).toBe('mining');
    expect(seen().own).toBeUndefined();
  });
});

describe('matches that began without small towns', () => {
  it('get them once they are loaded', () => {
    const file = new URL('./fixtures/match-v20.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    const p = s.players.find(
      (o) => o.alive && Object.values(s.cities).filter((c) => c.owner === o.seat).length > 1,
    )!;
    for (const c of Object.values(s.cities)) expect(c.small).toBeNull();
    const own = Object.values(s.cities).find((c) => c.owner === p.seat && !c.capital)!;
    Object.assign(own, { size: 2, buildings: [], wonders: [] });
    for (const t of s.tiles) if (t.c === own.id) delete t.q;
    p.confirmed = false;
    expect(act(s, p.seat, { type: 'role', city: own.id, to: 'farming' }).ok).toBe(true);
    next(s);
    expect(deserialize(serialize(s)).cities[own.id]!.small?.role).toBe('farming');
  });
});

describe('bots', () => {
  it('keep some late settlements small, and never their last cities', () => {
    const s = newMatch(0, 7, 'blitz');
    playTo(s, 85);
    const cities = Object.values(s.cities).filter((c) => s.players[c.owner]);
    expect(cities.filter((c) => c.small).length).toBeGreaterThan(0);
    for (const p of s.players)
      if (cities.some((c) => c.owner === p.seat))
        expect(cities.some((c) => c.owner === p.seat && !c.small)).toBe(true);
  });
});
