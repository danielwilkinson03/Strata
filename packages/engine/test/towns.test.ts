import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  type Action,
  ASK_THANKS,
  BUILDINGS,
  type BuildingId,
  type GameState,
  guardTurns,
  type Item,
  loanTurns,
  noTerms,
  parseAction,
  seededRng,
  TECH_IDS,
  TOWNS,
  tradePartners,
  viewFor,
  type Wish,
} from '../src/index.ts';
import { sourcesOf } from '../src/supply.ts';
import { syncVision } from '../src/vision.ts';
import { type Ask, resolveAsk } from '../src/world/asks.ts';
import { act, arena, city, endTurn, newMatch, playTo, town, war } from './helpers.ts';

const TOWN = 1000;
const asks = (wish: Wish, until = 99): Ask => ({ ...wish, until, done: [], watch: [0, 0, 0, 0, 0] });

/** Ann (seat 0) and Ben (seat 1) both know Samarkand, which asks for something. Cat (seat 2) does not. */
function scene(wish: Wish, units: Parameters<typeof arena>[0] = []) {
  const { state } = arena(units);
  const land = (id: string, owner: number, at: number) => {
    state.cities[id] = { ...city(id, owner, at), size: 3 };
    Object.assign(state.tiles[at]!, { o: owner, c: id });
  };
  land('town', 101, TOWN);
  land('home', 0, 1010);
  land('port', 1, 990);
  state.towns = [town('town', { met: [0, 1], ask: asks(wish) })];
  for (const p of state.players) p.gold = 500;
  syncVision(state);
  return { state, t: state.towns[0]! };
}
/** Gives a country a source of silk beside its city. */
const silk = (state: GameState, seat: number, at: number) =>
  Object.assign(state.tiles[at]!, { r: 'silk', i: 'plantation', o: seat, c: seat ? 'port' : 'home' });
const aid = (on = true): Action => ({ type: 'aid', town: 101, on });
const thanked = (state: GameState, seat: number) =>
  state.players[seat]!.events.filter((e) => e.type === 'town-thanks').length;

describe('what towns ask for', () => {
  it('is a soldier near the town, for a few turns in a row', () => {
    const { state, t } = scene({ kind: 'guard' }, [
      { type: 'warrior', owner: 0, at: TOWN + 2, order: { do: 'fortify' } },
      { type: 'scout', owner: 1, at: TOWN - 4, order: { do: 'fortify' } },
    ]);
    const need = guardTurns(state.speed);
    for (let i = 1; i < need; i++) {
      endTurn(state);
      expect(viewFor(state, 0).towns[0]!.ask).toMatchObject({ kept: i, need, done: false });
    }
    endTurn(state);
    expect(t.standing[0]).toBe(ASK_THANKS);
    expect(t.standing[1]).toBe(0);
    expect(thanked(state, 0)).toBe(1);
    expect(viewFor(state, 0).towns[0]).toMatchObject({ ask: { done: true }, grateful: expect.any(Number) });
    // Nobody is thanked twice for the same request.
    endTurn(state);
    expect(thanked(state, 0)).toBe(1);
  });

  it('starts counting again when the soldier leaves', () => {
    const { state, t } = scene({ kind: 'guard' }, [
      { type: 'warrior', owner: 0, at: TOWN + 2, order: { do: 'fortify' } },
    ]);
    endTurn(state);
    expect(t.ask!.watch[0]).toBe(1);
    state.units.u0!.at = 1300;
    endTurn(state);
    expect(t.ask!.watch[0]).toBe(0);
  });

  it('is a trade route, which can now run to a town', () => {
    const { state, t } = scene({ kind: 'trade' }, [{ type: 'scout', owner: 0, at: TOWN + 3 }]);
    state.players[0]!.techs.push('currency', 'roads');
    const view = viewFor(state, 0);
    const home = view.cities.find((c) => c.id === 'home')!;
    expect(tradePartners(view, home).find((p) => p.city.id === 'town')).toMatchObject({ foreign: true });
    expect(act(state, 0, { type: 'trade', city: 'home', to: 'town' }).ok).toBe(true);
    endTurn(state);
    expect(state.cities.home!.route).toBe('town');
    expect(t.standing[0]).toBe(ASK_THANKS);
    // War ends it, as with any other partner, and with it the town's gratitude.
    act(state, 0, { type: 'declare-war', seat: 101, on: true });
    endTurn(state);
    expect(state.cities.home!.route).toBeNull();
    expect(t).toMatchObject({ standing: [0, 0, 0, 0, 0], helped: [0, 0, 0, 0, 0] });
    expect(viewFor(state, 0).towns[0]!.ask).toBeUndefined();
    expect(act(state, 0, { type: 'trade', city: 'home', to: 'town' }).ok).toBe(false);
  });

  it('is a luxury on loan, which the lender does without until it comes back', () => {
    const { state, t } = scene({ kind: 'goods', resource: 'silk' });
    expect(act(state, 0, aid()).ok).toBe(false);
    silk(state, 0, 1011);
    expect(sourcesOf(state, 0).silk).toBe(1);
    expect(act(state, 0, aid()).ok).toBe(true);
    expect(state.flows).toEqual([]);
    endTurn(state);
    expect(t.standing[0]).toBe(ASK_THANKS);
    expect(sourcesOf(state, 0).silk).toBe(0);
    expect(viewFor(state, 0).towns[0]!.loan).toMatchObject({ resource: 'silk' });
    expect(act(state, 0, aid())).toEqual({ ok: false, error: 'not-allowed' });
    for (let i = 0; i <= loanTurns(state.speed); i++) endTurn(state);
    expect(state.flows).toEqual([]);
    expect(sourcesOf(state, 0).silk).toBe(1);
    // A favour is not a deal, so nobody's reputation changes.
    expect(state.deeds).toEqual([]);
  });

  it('never takes a source twice, and ends quietly when the source or the town is lost', () => {
    const { state } = scene({ kind: 'goods', resource: 'silk' });
    state.cities.other = city('other', 102, 1300);
    state.towns.push(
      town('other', { id: 'petra', owner: 102, met: [0], ask: asks({ kind: 'goods', resource: 'silk' }) }),
    );
    silk(state, 0, 1011);
    expect(act(state, 0, aid()).ok).toBe(true);
    expect(act(state, 0, { type: 'aid', town: 102, on: true }).ok).toBe(false);
    act(state, 0, aid(false));
    expect(act(state, 0, { type: 'aid', town: 102, on: true }).ok).toBe(true);
    endTurn(state);
    expect(state.flows).toMatchObject([{ from: 0, to: 102, resource: 'silk' }]);
    delete state.tiles[1011]!.i;
    endTurn(state);
    expect(state.flows).toEqual([]);
    expect(state.deeds).toEqual([]);
    expect(state.players[0]!.events.some((e) => e.type === 'deal-broken')).toBe(false);
    state.tiles[1011]!.i = 'plantation';
    act(state, 0, aid());
    endTurn(state);
    expect(state.flows).toHaveLength(1);
    state.cities.town!.owner = 1;
    endTurn(state);
    endTurn(state);
    expect(state.flows).toEqual([]);
  });

  it('comes after deals, so a favour never spoils a peace or breaks a promise', () => {
    const { state, t } = scene({ kind: 'goods', resource: 'silk' });
    silk(state, 0, 1011);
    war(state, 0, 1);
    state.players[0]!.proposals = {
      1: { give: noTerms(), take: { ...noTerms(), resources: ['silk'] }, pacts: ['peace'] },
    };
    expect(act(state, 0, aid()).ok).toBe(true);
    expect(act(state, 0, { type: 'accept', seat: 1, on: true }).ok).toBe(true);
    endTurn(state);
    expect(viewFor(state, 0).players[1]!.atWar).toBe(false);
    expect(state.flows).toMatchObject([{ from: 0, to: 1, resource: 'silk' }]);
    expect(t.ask!.done).toEqual([]);
    expect(state.players[0]!.events.some((e) => e.type === 'aid-failed')).toBe(true);

    // With one source left for an older loan and a newer deal, the loan is what ends.
    state.flows.unshift({ from: 0, to: 101, resource: 'silk', since: 1, until: 99 });
    expect(sourcesOf(state, 1).silk).toBe(1);
    endTurn(state);
    expect(state.flows).toMatchObject([{ from: 0, to: 1 }]);
    expect(state.deeds.some((d) => d.what === 'broke-deal')).toBe(false);
  });

  it('is a building, a great person or the end of a camp', () => {
    const built = scene({ kind: 'building', building: 'monument' });
    Object.assign(built.state.cities.home!, {
      making: 'building:monument',
      stock: { 'building:monument': 999 },
    });
    endTurn(built.state);
    expect(built.t.standing[0]).toBe(ASK_THANKS);

    const person = scene({ kind: 'person' });
    person.state.players[1]!.society.points.artist = 999;
    endTurn(person.state);
    expect(person.t.standing).toEqual([0, ASK_THANKS, 0, 0, 0]);

    const camp = scene({ kind: 'camp', at: 1004 }, [
      { type: 'swordsman', owner: 0, at: 1005, order: { do: 'move', to: 1004 } },
    ]);
    camp.state.camps = [{ at: 1004, ready: 0 }];
    endTurn(camp.state);
    expect(camp.t.standing[0]).toBeGreaterThan(ASK_THANKS);
    // There is nothing left to clear, so the request is over for everyone.
    expect(camp.t).toMatchObject({ ask: null, asked: 'camp' });
    expect(viewFor(camp.state, 1).towns[0]!.ask).toBeUndefined();
  });

  it('is also met by a building that only this country has', () => {
    const [own, def] = Object.entries(BUILDINGS).find(([, d]) => d.replaces && !d.coastal)!;
    const { state, t } = scene({ kind: 'building', building: def.replaces! });
    const p = state.players[0]!;
    p.civ = def.civ!;
    p.techs = [...TECH_IDS];
    const making: Item = `building:${own as BuildingId}`;
    Object.assign(state.cities.home!, { making, stock: { [making]: 9999 } });
    state.cities.home!.buildings = state.cities.home!.buildings.filter((b) => b !== def.replaces);
    if (def.needs) state.cities.home!.buildings.push(def.needs);
    endTurn(state);
    expect(state.cities.home!.buildings).toContain(own);
    expect(t.standing[0]).toBe(ASK_THANKS);
  });

  it('ends in time, and something else follows after a rest', () => {
    const { state, t } = scene({ kind: 'guard' });
    t.ask!.until = state.turn;
    endTurn(state);
    expect(t.ask).toBeNull();
    expect(t.asksFrom).toBeGreaterThan(state.turn);
    t.asksFrom = state.turn;
    endTurn(state);
    expect(t.ask).not.toBeNull();
    expect(t.ask!.kind).not.toBe('guard');
    for (const seat of [0, 1])
      expect(state.players[seat]!.events.some((e) => e.type === 'town-asks')).toBe(true);
    expect(state.players[2]!.events.some((e) => e.type === 'town-asks')).toBe(false);
  });
});

describe('fairness towards towns', () => {
  it('thanks everyone who did it in the same turn alike', () => {
    const { state, t } = scene({ kind: 'guard' }, [
      { type: 'warrior', owner: 0, at: TOWN + 2, order: { do: 'fortify' } },
      { type: 'warrior', owner: 1, at: TOWN - 2, order: { do: 'fortify' } },
    ]);
    for (let i = 0; i < guardTurns(state.speed); i++) endTurn(state);
    expect(t.standing.slice(0, 2)).toEqual([ASK_THANKS, ASK_THANKS]);
  });

  it('tells nobody what others do about a request, before the turn ends or after', () => {
    const { state, t } = scene({ kind: 'goods', resource: 'silk' });
    silk(state, 1, 989);
    const before = JSON.stringify(viewFor(state, 0));
    expect(act(state, 1, aid()).ok).toBe(true);
    expect(JSON.stringify(viewFor(state, 0))).toBe(before);
    endTurn(state);
    expect(t.ask!.done).toEqual([1]);
    const mine = viewFor(state, 0).towns[0]!;
    expect(mine.ask).toMatchObject({ done: false });
    expect(Object.keys(mine).sort()).toEqual(['allyAt', 'ask', 'at', 'atWar', 'id', 'owner', 'standing']);
    expect(Object.keys(mine.ask!).sort()).toEqual(['done', 'kind', 'resource', 'until']);
    expect(viewFor(state, 0).you.events.some((e) => e.type === 'town-thanks')).toBe(false);
    expect(viewFor(state, 2).towns).toEqual([]);
  });

  it('chooses a request without looking at what countries own or plan', () => {
    const chosen = (change: (s: GameState) => void) => {
      const { state, t } = scene({ kind: 'guard' });
      state.turn = 150;
      Object.assign(state.tiles[1100]!, { r: 'silk' });
      Object.assign(t, { ask: null, asksFrom: 0 });
      change(state);
      resolveAsk(state, t, seededRng(4));
      return t.ask;
    };
    const plain = chosen(() => {});
    expect(plain).not.toBeNull();
    expect(
      chosen((s) => {
        silk(s, 0, 1011);
        s.players[0]!.gold = 9999;
        s.players[1]!.techs.push('banking');
        s.players[0]!.plan.gifts = { 101: 50 };
        s.cities.home!.buildings = ['monument', 'library'];
      }),
    ).toEqual(plain);
  });

  it('follows the same turn rules as every other action', () => {
    const { state } = scene({ kind: 'goods', resource: 'silk' });
    for (const [seat, at] of [
      [0, 1011],
      [1, 989],
    ] as const)
      silk(state, seat, at);
    // Cat has never met the town, and is told no more than for a town that does not exist.
    expect(act(state, 2, aid())).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(state, 2, { type: 'aid', town: 105, on: true })).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(state, 0, { type: 'aid', town: 1, on: true }).ok).toBe(false);
    act(state, 0, { type: 'declare-war', seat: 101, on: true });
    expect(act(state, 0, aid()).ok).toBe(false);
    act(state, 0, { type: 'declare-war', seat: 101, on: false });
    expect(act(state, 0, aid()).ok).toBe(true);
    act(state, 0, { type: 'declare-war', seat: 101, on: true });
    expect(state.players[0]!.plan.aid).toEqual([]);
    act(state, 0, { type: 'confirm' });
    expect(act(state, 0, aid())).toEqual({ ok: false, error: 'already-confirmed' });
    for (const bad of [
      { type: 'aid', town: '101', on: true },
      { type: 'aid', town: 101 },
      { type: 'aid', town: -1, on: true },
    ])
      expect(parseAction(bad)).toBeNull();
  });
});

describe('allied towns', () => {
  it('each give their ally something no other town gives', () => {
    const gifts = Object.values(TOWNS).map((t) => JSON.stringify(t.ally.effects));
    expect(new Set(gifts).size).toBe(gifts.length);
    expect(new Set(Object.values(TOWNS).map((t) => t.ally.name)).size).toBe(gifts.length);
  });

  it('give it only to the ally, and only while they rule themselves', () => {
    const { state, t } = scene({ kind: 'guard' });
    t.id = 'novgorod';
    const happy = (seat: number) =>
      viewFor(state, seat).cities.find((c) => c.own)!.own!.happiness.parts.society;
    expect([happy(0), happy(1)]).toEqual([0, 0]);
    t.ally = 0;
    expect([happy(0), happy(1)]).toEqual([1, 0]);
    state.cities.town!.owner = 1;
    expect([happy(0), happy(1)]).toEqual([0, 0]);
  });

  it('strengthen walls and trade as well', () => {
    const { state, t } = scene({ kind: 'guard' });
    const limit = viewFor(state, 0).you.routes.limit;
    Object.assign(t, { id: 'ragusa', ally: 0 });
    expect(viewFor(state, 0).you.routes.limit).toBe(limit + 1);
    t.id = 'great-zimbabwe';
    syncVision(state);
    expect(viewFor(state, 0).cities.find((c) => c.id === 'home')!.maxHp).toBeGreaterThan(100);
  });

  it('remember help for a while, so that goodwill fades more slowly', () => {
    const { state, t } = scene({ kind: 'guard' });
    t.standing = [80, 80, 0, 0, 0];
    t.helped[0] = state.turn;
    endTurn(state);
    expect(80 - t.standing[0]!).toBeCloseTo((80 - t.standing[1]!) / 2, 0);
  });

  it('take more gold for the same goodwill as the eras pass', () => {
    const gain = (turn: number) => {
      const { state, t } = scene({ kind: 'guard' });
      state.turn = turn;
      act(state, 0, { type: 'gift', town: 101, gold: 100 });
      endTurn(state);
      return t.standing[0]!;
    };
    expect(gain(1)).toBeGreaterThan(gain(200) * 2);
  });
});

describe('bots and towns', () => {
  it('ask for something in every match, and bots do some of it', () => {
    let done = 0;
    const kinds = new Set<string>();
    const s = newMatch(0, 3, 'blitz');
    while (s.turn < 95 && !s.ending) {
      playTo(s, s.turn + 1, s.turn);
      for (const p of s.players)
        for (const e of p.events)
          if (e.turn === s.turn - 1) {
            if (e.type === 'town-thanks') done++;
            if (e.type === 'town-asks') kinds.add(e.wish.kind);
          }
    }
    expect(kinds.size).toBeGreaterThan(3);
    expect(done).toBeGreaterThan(3);
  });

  it('lend what they can spare, and leave the choice to a player they stand in for', () => {
    const { state } = scene({ kind: 'goods', resource: 'silk' });
    silk(state, 0, 1011);
    silk(state, 0, 1009);
    const plans = (mode: 'play' | 'cover') =>
      Array.from({ length: 12 }, (_, i) => planTurn(viewFor(state, 0), seededRng(i), mode)).flat();
    expect(plans('play').some((a) => a.type === 'aid')).toBe(true);
    expect(plans('cover').some((a) => a.type === 'aid')).toBe(false);
  });
});
