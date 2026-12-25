import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  type Action,
  bargainTurns,
  deserialize,
  distance,
  type GameEvent,
  type GameState,
  hireTurns,
  MOST_HIRED,
  RAIDERS,
  raiderPrice,
  reasonsFor,
  START_TRUST,
  seededRng,
  serialize,
  TRADE_REACH,
  trustOf,
  UNITS,
  type Unit,
  type UnitTypeId,
  viewFor,
} from '../src/index.ts';
import { resolveInterception } from '../src/turn/air.ts';
import { upkeep } from '../src/turn/economy.ts';
import { syncVision } from '../src/vision.ts';
import { planRaiders, reinforce } from '../src/world/raiders.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

type Placed = Parameters<typeof arena>[0];
const CAMP = 1000;
const news = <T extends GameEvent['type']>(s: GameState, seat: number, type: T) =>
  s.players[seat]!.events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const pay = (against: number | null = null, on = true): Action => ({
  type: 'pay-raiders',
  camp: CAMP,
  against,
  on,
});

/** A camp that Ann (0) and Ben (1) can both see, with a city of each not far away. */
function camped(units: Placed = []) {
  const made = arena([
    { type: 'scout', owner: 0, at: CAMP + 2, order: { do: 'fortify' } },
    { type: 'scout', owner: 1, at: CAMP - 2, order: { do: 'fortify' } },
    ...units,
  ]);
  const { state } = made;
  state.turn = 60;
  state.towns = [];
  state.camps = [{ at: CAMP, ready: -999 }];
  state.cities = { ann: city('ann', 0, CAMP + 7), ben: city('ben', 1, CAMP - 7) };
  for (const c of Object.values(state.cities)) state.tiles[c.at]!.o = c.owner;
  for (const u of made.unit) if (u.owner === RAIDERS) u.camp = CAMP;
  for (const p of state.players) {
    p.gold = 2000;
    p.techs.push('currency');
  }
  syncVision(state);
  // Each has seen the other's city, as they would have by now.
  for (const [seat, c] of [
    [0, state.cities.ben!],
    [1, state.cities.ann!],
  ] as const)
    state.players[seat]!.known[c.at] = structuredClone(state.players[c.owner]!.known[c.at]!);
  return made;
}

describe('paying raiders to go away', () => {
  it('stops both sides from attacking at once, and only for as long as was paid for', () => {
    const { state, unit } = camped([
      { type: 'horseman', owner: RAIDERS, at: CAMP + 3 },
      { type: 'worker', owner: 0, at: CAMP + 4, order: { do: 'wait' } },
      { type: 'warrior', owner: 0, at: CAMP + 6 },
    ]);
    const [raider, worker, warrior] = unit.slice(2) as [Unit, Unit, Unit];
    const price = raiderPrice(state, false);
    expect(act(state, 0, pay()).ok).toBe(true);
    const gold = state.players[0]!.gold;
    endTurn(state);
    const [deal] = news(state, 0, 'raid-deal');
    expect(deal).toMatchObject({ at: CAMP, gold: price, until: 60 + bargainTurns('standard') });
    expect(state.players[0]!.gold).toBeLessThan(gold - price + 20);
    for (let i = 0; i < 8; i++) endTurn(state, seededRng(i));
    expect(state.units[worker.id]).toMatchObject({ owner: 0, hp: 100 });
    expect(raider.hp).toBe(100);

    // Neither may the one who paid attack them, or take their camp.
    Object.assign(raider, { at: CAMP + 5 });
    expect(viewFor(state, 0).units.find((u) => u.id === raider.id)!.truce).toBe(true);
    const to = (at: number): Action => ({ type: 'order', unit: warrior.id, order: { do: 'move', to: at } });
    expect(act(state, 0, to(CAMP + 5))).toEqual({ ok: false, error: 'paid-off' });
    expect(act(state, 0, to(CAMP))).toEqual({ ok: false, error: 'paid-off' });

    while (state.turn <= deal!.until) endTurn(state);
    expect(news(state, 0, 'raid-over')).toMatchObject([{ why: 'time' }]);
    expect(viewFor(state, 0).camps[0]!.truce).toBeUndefined();
    expect(act(state, 0, to(CAMP)).ok).toBe(true);
  });

  it('keeps an attack from landing that was ordered by either side as the deal was made', () => {
    for (let seed = 0; seed < 10; seed++) {
      const { state, unit } = camped([
        { type: 'archer', owner: 0, at: CAMP + 4 },
        { type: 'swordsman', owner: RAIDERS, at: CAMP + 5 },
        { type: 'warrior', owner: 0, at: CAMP + 6 },
      ]);
      const [archer, raider, warrior] = unit.slice(2) as [Unit, Unit, Unit];
      for (const [u, o] of [
        [archer, { do: 'shoot', to: raider.at }],
        [warrior, { do: 'move', to: raider.at }],
      ] as const)
        expect(act(state, 0, { type: 'order', unit: u.id, order: o }).ok).toBe(true);
      expect(act(state, 0, pay()).ok).toBe(true);
      endTurn(state, seededRng(seed));
      expect([archer.hp, raider.hp, warrior.hp]).toEqual([100, 100, 100]);
    }
  });

  it('does not protect anyone else, and walls hold their fire', () => {
    const { state, unit } = camped([
      { type: 'swordsman', owner: RAIDERS, at: CAMP + 6 },
      { type: 'worker', owner: 1, at: CAMP + 5, order: { do: 'wait' } },
    ]);
    state.cities.ann!.buildings = ['walls'];
    act(state, 0, pay());
    endTurn(state);
    expect(unit[2]!.hp).toBe(100);
    expect(state.units[unit[3]!.id]?.owner).toBe(RAIDERS);
  });

  it('costs nothing when nobody is there any more, which only then becomes known', () => {
    const { state, unit } = camped();
    delete state.units[unit[0]!.id];
    const before = JSON.stringify(viewFor(state, 0).camps);
    state.camps = [];
    expect(JSON.stringify(viewFor(state, 0).camps)).toBe(before);
    expect(act(state, 0, pay()).ok).toBe(true);
    const { gold } = state.players[0]!;
    endTurn(state);
    expect(news(state, 0, 'raid-refused')).toMatchObject([{ gone: true }]);
    expect(state.players[0]!.gold).toBeGreaterThanOrEqual(gold);
    expect(viewFor(state, 0).camps).toEqual([]);
  });
});

describe('paying raiders to bother a rival', () => {
  it('raises more of them, who attack that rival and nobody else', () => {
    const { state } = camped([
      { type: 'worker', owner: 0, at: CAMP + 1, order: { do: 'wait' } },
      { type: 'worker', owner: 2, at: CAMP + 3, order: { do: 'wait' } },
    ]);
    for (const at of [CAMP - 5, CAMP - 6]) Object.assign(state.tiles[at]!, { i: 'farm', o: 1, c: 'ben' });
    for (const at of [CAMP + 5, CAMP + 6]) Object.assign(state.tiles[at]!, { i: 'farm', o: 0, c: 'ann' });
    expect(viewFor(state, 0).camps[0]!.targets).toEqual([1]);
    expect(act(state, 0, pay(1)).ok).toBe(true);
    endTurn(state);
    expect(Object.values(state.units).filter((u) => u.owner === RAIDERS)).toHaveLength(2);
    for (let i = 0; i < 12; i++) endTurn(state, seededRng(i));
    const hurt = (seat: number) =>
      state.players[seat]!.events.filter((e) => ['pillaged', 'sacked', 'fight', 'lost-unit'].includes(e.type))
        .length;
    expect(hurt(1)).toBeGreaterThan(0);
    expect(hurt(0)).toBe(0);
    expect(state.units.u2?.owner).toBe(0);
    expect(state.units.u3?.owner).toBe(2);
    // The victim sees raiders, and nothing of who sent them.
    const v = JSON.stringify(viewFor(state, 1));
    expect(v).not.toContain('raid-deal');
    expect(viewFor(state, 1).camps[0]!.job).toBeUndefined();
    expect(viewFor(state, 0).camps[0]!.job).toMatchObject({ against: 1 });
  });

  it('comes to light when the victim takes the camp, and only then', () => {
    for (const [taker, by] of [
      [1, 0],
      [2, undefined],
    ] as const) {
      const { state } = camped([
        { type: 'knight', owner: taker, at: CAMP + 1, order: { do: 'move', to: CAMP } },
      ]);
      state.camps[0]!.job = { by: 0, against: 1, until: 90 };
      endTurn(state);
      expect(news(state, taker, 'camp-cleared')[0]!.by).toBe(by);
      // Being found out costs trust, and gives the victim a reason for war.
      const reasons = reasonsFor(state, 1, 0).map((x) => x.why);
      expect(reasons).toEqual(taker === 1 ? ['sent-raiders'] : []);
      expect(trustOf(state, 0)).toBe(taker === 1 ? START_TRUST - 15 : START_TRUST);
      expect(news(state, 0, 'raid-over')).toMatchObject([{ seat: 1, why: 'gone' }]);
      expect(viewFor(state, 0).camps).toEqual([]);
    }
  });

  it('goes to one of two countries by chance, and the other keeps its gold', () => {
    const winners = new Set<number>();
    for (let seed = 0; seed < 20; seed++) {
      const { state } = camped();
      state.players[2]!.known = structuredClone(state.players[0]!.known);
      expect(act(state, 0, pay(1)).ok).toBe(true);
      expect(act(state, 2, pay(1)).ok).toBe(true);
      const gold = state.players.map((p) => p.gold);
      endTurn(state, seededRng(seed));
      const by = state.camps[0]!.job!.by;
      const loser = 2 - by;
      winners.add(by);
      expect(news(state, loser, 'raid-refused')).toMatchObject([{ gone: false }]);
      expect(state.players[loser]!.gold).toBeGreaterThanOrEqual(gold[loser]!);
      expect(state.players[by]!.gold).toBeLessThan(gold[by]!);
    }
    expect([...winners].sort()).toEqual([0, 2]);
  });

  it('is no use against someone who paid to be left alone, whoever paid first', () => {
    const { state } = camped();
    act(state, 0, pay(1));
    endTurn(state);
    expect(state.camps[0]!.job).toBeDefined();
    act(state, 1, pay());
    endTurn(state);
    expect(state.camps[0]!.job).toBeUndefined();
    expect(news(state, 0, 'raid-over')).toMatchObject([{ why: 'early' }]);
    // The refusal is the same as for a camp that is busy, so it does not say who paid.
    expect(act(state, 0, pay(1)).ok).toBe(true);
    endTurn(state);
    expect(news(state, 0, 'raid-refused')).toMatchObject([{ gone: false }]);
  });

  it('holds from the first turn for raiders of an older match, but not for people they caught', () => {
    const { state, unit } = camped([
      { type: 'horseman', owner: RAIDERS, at: CAMP + 3 },
      { type: 'worker', owner: 0, at: CAMP + 4, order: { do: 'wait' } },
      { type: 'worker', owner: RAIDERS, at: CAMP + 9 },
      { type: 'warrior', owner: 0, at: CAMP + 10 },
    ]);
    const [raider, worker, captive, warrior] = unit.slice(2) as [Unit, Unit, Unit, Unit];
    delete raider.camp;
    delete captive.camp;
    act(state, 0, pay());
    const rescue: Action = { type: 'order', unit: warrior.id, order: { do: 'move', to: captive.at } };
    expect(act(state, 0, rescue).ok).toBe(true);
    endTurn(state);
    expect(worker.owner).toBe(0);
    expect(raider.camp).toBe(CAMP);
    expect(captive.owner).toBe(0);
  });

  it('is not possible early on, against friends, strangers or anyone too far away', () => {
    const { state } = camped();
    expect(act(state, 0, pay(0)).ok).toBe(false);
    expect(act(state, 0, pay(2)).ok).toBe(false);
    expect(act(state, 0, pay(7)).ok).toBe(false);
    state.turn = 5;
    expect(act(state, 0, pay(1)).ok).toBe(false);
    expect(act(state, 0, pay()).ok).toBe(true);
    state.turn = 60;
    state.pacts = [{ kind: 'alliance', pair: [0, 1], since: 1 }];
    expect(act(state, 0, pay(1)).ok).toBe(false);
    state.pacts = [];
    state.vows = [{ by: 0, to: 1, what: 'no-war', since: 50, until: 80 }];
    expect(act(state, 0, pay(1)).ok).toBe(false);
    state.vows = [];
    expect(act(state, 0, pay(1)).ok).toBe(true);
    state.players[0]!.met = [2, 3, 4];
    expect(act(state, 0, pay(1)).ok).toBe(false);
  });
});

describe('soldiers for rent', () => {
  const hire = (unit: UnitTypeId, on = true): Action => ({ type: 'hire', city: 'ann', unit, on });
  const offer = (s: GameState) => viewFor(s, 0).you.hire.options.at(-1)!;

  it('arrive as the turn ends, cost no upkeep or resources, and leave when their time is up', () => {
    const { state } = camped();
    const { unit, cost } = viewFor(state, 0).you.hire.options.find((o) => UNITS[o.unit].tech)!;
    expect(act(state, 0, hire(unit)).ok).toBe(true);
    expect(viewFor(state, 0).you.gold).toBe(2000);
    endTurn(state);
    const [event] = news(state, 0, 'hired');
    expect(event).toMatchObject({ unit, city: 'ann', until: 60 + hireTurns('standard') });
    expect(state.players[0]!.gold).toBeLessThan(2000 - cost + 20);
    const soldier = Object.values(state.units).find((u) => u.until !== undefined)!;
    expect(soldier).toMatchObject({ owner: 0, type: unit, at: event!.at });
    for (let n = 0; n < 9; n++) state.units[`h${n}`] = { ...soldier, id: `h${n}` };
    expect(upkeep(state, 0)).toBe(0);
    for (const o of Object.values(viewFor(state, 0).you.supply)) expect(o!.used).toBe(0);
    for (let n = 0; n < 9; n++) delete state.units[`h${n}`];
    // Only their employer knows that they are for hire.
    state.units.eye = { ...soldier, id: 'eye', owner: 1, at: soldier.at + 1, until: undefined! };
    delete state.units.eye.until;
    expect(viewFor(state, 0).units.find((u) => u.id === soldier.id)!.until).toBe(event!.until);
    expect(viewFor(state, 1).units.find((u) => u.id === soldier.id)).not.toHaveProperty('until');
    while (state.turn <= event!.until) endTurn(state);
    expect(state.units[soldier.id]).toBeUndefined();
    expect(news(state, 0, 'hire-over')).toHaveLength(1);
  });

  it('stay for longer when paid again', () => {
    const { state, unit } = camped([{ type: 'warrior', owner: 0, at: CAMP + 6, order: { do: 'fortify' } }]);
    const u = unit[2]!;
    const keep = (on = true): Action => ({ type: 'keep-hired', unit: u.id, on });
    expect(act(state, 0, keep()).ok).toBe(false);
    u.until = state.turn;
    expect(act(state, 1, keep())).toEqual({ ok: false, error: 'not-yours' });
    expect(act(state, 0, keep()).ok).toBe(true);
    expect(act(state, 0, keep()).ok).toBe(false);
    endTurn(state);
    expect(state.units[u.id]!.until).toBe(60 + hireTurns('standard'));
    expect(act(state, 0, { type: 'order', unit: u.id, order: { do: 'upgrade', into: 'swordsman' } })).toEqual(
      { ok: false, error: 'not-allowed' },
    );
  });

  it('are limited in number, need money to exist, and never spend gold twice', () => {
    const { state } = camped();
    const { unit, cost } = offer(state);
    state.players[0]!.gold = cost * 2 - 1;
    expect(act(state, 0, hire(unit)).ok).toBe(true);
    expect(act(state, 0, hire(unit))).toEqual({ ok: false, error: 'too-poor' });
    state.players[0]!.gold = raiderPrice(state, false) + cost;
    expect(act(state, 0, pay()).ok).toBe(true);
    expect(act(state, 0, { ...hire(unit), on: false } as Action).ok).toBe(true);
    expect(act(state, 0, hire(unit)).ok).toBe(true);
    expect(act(state, 0, hire(unit))).toEqual({ ok: false, error: 'too-poor' });
    state.players[0]!.gold = 99_999;
    for (let n = 1; n < MOST_HIRED; n++) expect(act(state, 0, hire(unit)).ok).toBe(true);
    expect(act(state, 0, hire(unit))).toEqual({ ok: false, error: 'no-room' });
    expect(act(state, 1, hire(unit))).toEqual({ ok: false, error: 'not-yours' });
    expect(act(state, 0, hire('modern-armour' as never)).ok).toBe(false);
    endTurn(state);
    const hired = Object.values(state.units).filter((u) => u.until !== undefined);
    expect(hired).toHaveLength(MOST_HIRED);
    expect(new Set(hired.map((u) => u.at)).size).toBe(MOST_HIRED);
    state.players[0]!.techs = state.players[0]!.techs.filter((t) => t !== 'currency');
    expect(viewFor(state, 0).you.hire.options).toEqual([]);
  });

  it('are not paid for with gold that went to a running deal, and that is said', () => {
    const { state, unit } = camped([{ type: 'warrior', owner: 0, at: CAMP + 6, order: { do: 'fortify' } }]);
    const gold = offer(state).cost + raiderPrice(state, false);
    state.players[0]!.gold = gold;
    expect(act(state, 0, hire(offer(state).unit)).ok).toBe(true);
    expect(act(state, 0, pay()).ok).toBe(true);
    unit[2]!.until = 70;
    state.players[0]!.plan.stay = { [unit[2]!.id]: 5 };
    state.flows = [{ from: 0, to: 1, gold: gold - 1, since: 59, until: 70 }];
    endTurn(state);
    expect(news(state, 0, 'unpaid').map((e) => e.what)).toEqual(['raiders', 'stay', 'hire']);
    expect(news(state, 0, 'raid-refused')).toEqual([]);
    expect(unit[2]!.until).toBe(70);
  });

  it('give the gold back when the city they were meant for has fallen', () => {
    const { state } = camped([
      { type: 'knight', owner: 1, at: CAMP + 8, order: { do: 'move', to: CAMP + 7 } },
    ]);
    war(state, 0, 1);
    state.cities.ann!.hp = 1;
    const { unit } = offer(state);
    act(state, 0, hire(unit));
    endTurn(state);
    expect(state.cities.ann!.owner).toBe(1);
    expect(news(state, 0, 'hire-failed')).toHaveLength(1);
    expect(state.players[0]!.gold).toBeGreaterThanOrEqual(2000);
  });
});

describe('pirates', () => {
  /** Sea to the east of a coast that runs down the middle of the map, with a camp on the shore. */
  function coast(units: Placed = []) {
    const made = camped(units);
    const { state } = made;
    const { width } = state.grid;
    state.tiles.forEach((t, i) => {
      if (i % width > CAMP % width) t.t = 'coast';
    });
    const row = Math.floor(CAMP / width);
    const shore = (n: number) => (row + n) * width + (CAMP % width);
    state.cities = {
      ann: { ...city('ann', 0, shore(6)), buildings: ['walls'] },
      ben: city('ben', 1, shore(-6)),
    };
    state.units = Object.fromEntries(
      Object.entries(state.units).filter(([id]) => id.startsWith('home') || Number(id.slice(1)) > 1),
    );
    for (const c of Object.values(state.cities)) state.tiles[c.at]!.o = c.owner;
    syncVision(state);
    return { ...made, shore };
  }
  const pirates = (s: GameState) =>
    Object.values(s.units).filter((u) => u.owner === RAIDERS && UNITS[u.type].domain === 'sea');

  it('set out from camps beside the sea once ships are known, one from each', () => {
    const { state } = coast();
    state.turn = 5;
    for (let n = 0; n < 3; n++) reinforce(state, state.camps[0]!, seededRng(n));
    expect(pirates(state)).toHaveLength(0);
    state.turn = 60;
    for (let n = 0; n < 3; n++) reinforce(state, state.camps[0]!, seededRng(n));
    expect(pirates(state)).toHaveLength(1);
    const inland = camped().state;
    reinforce(inland, inland.camps[0]!, seededRng(1));
    expect(pirates(inland)).toHaveLength(0);
  });

  it('rob trade between ports, from out of reach of the walls, after a turn of warning', () => {
    const { state } = coast([{ type: 'galley', owner: RAIDERS, at: CAMP + 1 }]);
    const { ann } = state.cities;
    Object.assign(ann!, { trade: 'ben', route: 'ben' });
    state.players[0]!.techs.push('roads');
    let robbed = 0;
    for (let i = 0; i < 12 && !robbed; i++) {
      Object.assign(ann!, { trade: 'ben', route: 'ben' });
      const ship = pirates(state)[0]!;
      const waiting = Object.values(state.cities).some(
        (c) => distance(state.grid, ship.at, c.at) <= TRADE_REACH,
      );
      endTurn(state, seededRng(i));
      robbed = news(state, 0, 'plundered').length;
      if (robbed) expect(waiting).toBe(true);
    }
    expect(news(state, 0, 'plundered')[0]).toMatchObject({ city: 'ann', to: 'ben' });
    expect(news(state, 1, 'plundered')).toEqual([]);
    for (const e of news(state, 0, 'fight')) expect(e.mine).not.toBeNull();
  });

  it('wreck farms by the water that nobody guards, and spare whoever paid', () => {
    for (const paid of [false, true]) {
      const { state, shore } = coast([{ type: 'galley', owner: RAIDERS, at: CAMP + 1 }]);
      const farm = shore(2);
      Object.assign(state.tiles[farm]!, { i: 'farm', o: 1, c: 'ben' });
      if (paid) state.camps[0]!.truces = { 1: 99 };
      for (let i = 0; i < 8; i++) endTurn(state, seededRng(i));
      expect(state.tiles[farm]!.i).toBe(paid ? 'farm' : undefined);
      expect(news(state, 1, 'pillaged').some((e) => e.sea)).toBe(!paid);
    }
  });

  it('never fire at a city, and keep away from walls of countries they were not sent against', () => {
    const { state, shore } = coast([{ type: 'frigate', owner: RAIDERS, at: CAMP + 1 }]);
    const ship = pirates(state)[0]!;
    const cat = { ...city('cat', 2, shore(-4)), buildings: ['walls' as const] };
    state.cities.cat = cat;
    Object.assign(state.cities.ben!, { route: 'cat', trade: 'cat' });
    state.camps[0]!.job = { by: 0, against: 1, until: 90 };
    state.players[1]!.techs.push('roads');
    for (let i = 0; i < 10; i++) {
      if (!state.units[ship.id]) break;
      planRaiders(state, seededRng(i));
      expect(ship.order?.do).not.toBe('shoot');
      endTurn(state, seededRng(i));
      if (state.units[ship.id]) expect(distance(state.grid, ship.at, cat.at)).toBeGreaterThan(2);
    }
    expect(ship.hp).toBe(100);
  });

  it('take transports at sea, but never the settlers of a country with no city', () => {
    const attack = (home: boolean) => {
      const { state, unit } = coast([
        { type: 'trireme', owner: RAIDERS, at: CAMP + 1 },
        { type: 'settler', owner: 2, at: CAMP + 4, order: { do: 'wait' } },
      ]);
      if (home) state.cities.cat = city('cat', 2, 300);
      for (let i = 0; i < 4; i++) endTurn(state, seededRng(i));
      return state.units[unit[3]!.id]?.owner;
    };
    expect(attack(true)).not.toBe(2);
    expect(attack(false)).toBe(2);
  });
});

describe('bargains and the rules of a turn', () => {
  it('follow them like every other action, and stay secret until the turn ends', () => {
    const { state } = camped([{ type: 'warrior', owner: 0, at: CAMP + 6 }]);
    const { unit } = viewFor(state, 0).you.hire.options[0]!;
    Object.assign(state.units.u2!, { until: 70 });
    const others = [1, 2, 3, 4].map((seat) => JSON.stringify(viewFor(state, seat)));
    const all: Action[] = [
      pay(1),
      { type: 'hire', city: 'ann', unit, on: true },
      { type: 'keep-hired', unit: 'u2', on: true },
    ];
    for (const a of all) expect(act(state, 0, a).ok, a.type).toBe(true);
    expect([1, 2, 3, 4].map((seat) => JSON.stringify(viewFor(state, seat)))).toEqual(others);
    act(state, 0, { type: 'confirm' });
    for (const a of all) expect(act(state, 0, a)).toEqual({ ok: false, error: 'already-confirmed' });
  });

  it('hold in the air too', () => {
    const { state, unit } = camped([
      { type: 'destroyer', owner: RAIDERS, at: CAMP + 3 },
      { type: 'bomber', owner: 0, at: CAMP + 6 },
    ]);
    const strikes = [{ u: unit[3]!, at: CAMP + 4 }];
    state.camps[0]!.truces = { 0: 99 };
    resolveInterception(state, strikes, seededRng(1));
    expect(unit[3]!.hp).toBe(100);
    state.camps[0]!.truces = {};
    resolveInterception(state, strikes, seededRng(1));
    expect(unit[3]!.hp).toBeLessThan(100);
  });

  it('leave bots free to clear a guarded camp, unless they paid it', () => {
    const { state } = camped([
      { type: 'warrior', owner: RAIDERS, at: CAMP },
      { type: 'swordsman', owner: 0, at: CAMP + 3 },
      { type: 'swordsman', owner: 0, at: CAMP + 7 },
    ]);
    state.bots = 'hard';
    const goes = () =>
      [1, 2, 3, 4, 5, 6].some((seed) =>
        planTurn(viewFor(state, 0), seededRng(seed), 'play').some(
          (a) => a.type === 'order' && a.order?.do === 'move' && a.order.to === CAMP,
        ),
      );
    expect(goes()).toBe(true);
    state.camps[0]!.truces = { 0: 99 };
    expect(goes()).toBe(false);
  });

  it('do not let raiders or pirates know what anyone has ordered', () => {
    const { state } = camped([
      { type: 'horseman', owner: RAIDERS, at: CAMP + 1 },
      { type: 'worker', owner: 0, at: CAMP + 3 },
    ]);
    delete state.units.u0;
    const goal = (order: Unit['order']) => {
      const s = deserialize(serialize(state));
      s.units.u3!.order = order;
      planRaiders(s, seededRng(4));
      return s.units.u2!.order;
    };
    // Whichever way the worker was told to go, the raider heads for where it stood.
    expect(goal({ do: 'wait' })).toEqual({ do: 'move', to: CAMP + 3 });
    expect(goal({ do: 'move', to: CAMP + 6 })).toEqual({ do: 'move', to: CAMP + 3 });
  });

  it('are used by bots: raiders bought off, soldiers hired in danger, and never by a stand-in', () => {
    const { state } = camped([
      { type: 'swordsman', owner: 1, at: CAMP + 8 },
      { type: 'swordsman', owner: 1, at: CAMP + 6 },
    ]);
    war(state, 0, 1);
    state.players[0]!.events.push({ turn: 59, type: 'pillaged', what: 'farm', at: CAMP + 6 });
    state.bots = 'hard';
    syncVision(state);
    const seen = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const v = viewFor(state, 0);
      for (const a of planTurn(v, seededRng(seed), 'play')) {
        if (a.type !== 'hire' && a.type !== 'pay-raiders') continue;
        seen.add(a.type);
        const s = deserialize(serialize(state));
        expect(act(s, 0, a).ok).toBe(true);
      }
      for (const a of planTurn(v, seededRng(seed), 'cover'))
        expect(['hire', 'pay-raiders', 'keep-hired']).not.toContain(a.type);
    }
    expect([...seen].sort()).toEqual(['hire', 'pay-raiders']);
  });
});
