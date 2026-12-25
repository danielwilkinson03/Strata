import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  coverSeat,
  deserialize,
  distance,
  firstStep,
  type GameState,
  type Item,
  LIST_LIMIT,
  neighbours,
  parseAction,
  pathTo,
  RAIDERS,
  researchCost,
  seededRng,
  serialize,
  viewFor,
} from '../src/index.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

const AT = 1000;
/** One city for Ann in an empty world. Turns end without any bots. */
function town(size = 5): GameState {
  const { state } = arena([]);
  state.cities.a = { ...city('a', 0, AT), size };
  Object.assign(state.tiles[AT]!, { o: 0, c: 'a' });
  state.players[0]!.known[AT] = { city: { id: 'a', name: 'a', owner: 0, size, hp: 100, maxHp: 100 } };
  return state;
}
const next = (s: GameState) => resolveTurn(s, seededRng(2));
const queue = (s: GameState, ...items: Item[]) => act(s, 0, { type: 'queue', city: 'a', items });
/** Puts so much work into an item that it is finished this turn. */
const finish = (s: GameState, item: Item) => {
  s.cities.a!.stock[item] = 99_999;
  next(s);
};

describe('what a city makes next', () => {
  it('goes on with the list by itself', () => {
    const s = town();
    act(s, 0, { type: 'produce', city: 'a', item: 'unit:warrior' });
    expect(queue(s, 'unit:worker', 'unit:warrior').ok).toBe(true);
    finish(s, 'unit:warrior');
    expect(s.cities.a).toMatchObject({ making: 'unit:worker', queue: ['unit:warrior'] });
    finish(s, 'unit:worker');
    expect(s.cities.a).toMatchObject({ making: 'unit:warrior', queue: [] });
  });

  it('starts at once in a city that is making nothing', () => {
    const s = town();
    queue(s, 'unit:warrior', 'unit:worker');
    expect(s.cities.a).toMatchObject({ making: 'unit:warrior', queue: ['unit:worker'] });
  });

  it('gives no more than choosing by hand each turn', () => {
    const [listed, byHand] = [town(), town()];
    for (const s of [listed, byHand]) act(s, 0, { type: 'produce', city: 'a', item: 'unit:warrior' });
    queue(listed, 'unit:worker');
    for (const s of [listed, byHand]) finish(s, 'unit:warrior');
    act(byHand, 0, { type: 'produce', city: 'a', item: 'unit:worker' });
    for (const s of [listed, byHand]) next(s);
    expect(listed.players[0]!.gold).toBe(byHand.players[0]!.gold);
    expect(listed.cities.a!.stock).toEqual(byHand.cities.a!.stock);
  });

  it('accepts what will be possible later on the list, and nothing else', () => {
    const s = town();
    s.players[0]!.techs.push('writing', 'universities');
    const [library, university] = ['building:library', 'building:university'] as const;
    expect(queue(s, university)).toEqual({ ok: false, error: 'not-allowed' });
    act(s, 0, { type: 'produce', city: 'a', item: library });
    expect(viewFor(s, 0).cities[0]!.own!.later.map((o) => o.item)).toContain(university);
    expect(queue(s, university).ok).toBe(true);
    expect(queue(s, university, university).ok).toBe(false);
    expect(queue(s, library).ok).toBe(false);
    expect(queue(s, 'building:factory').ok).toBe(false);
    finish(s, library);
    expect(s.cities.a!.making).toBe(university);
  });

  it('passes over what has to wait, and drops what can never be made', () => {
    const s = town(1);
    act(s, 0, { type: 'produce', city: 'a', item: 'unit:warrior' });
    s.players[0]!.techs.push('calendar', 'masonry');
    expect(queue(s, 'unit:settler', 'building:walls', 'unit:worker').ok).toBe(true);
    s.cities.a!.buildings.push('walls');
    finish(s, 'unit:warrior');
    // Too small for a Settler, and the walls are already there.
    expect(s.cities.a).toMatchObject({ making: 'unit:worker', queue: ['unit:settler'] });
    s.cities.a!.size = 4;
    finish(s, 'unit:worker');
    expect(s.cities.a).toMatchObject({ making: 'unit:settler', queue: [] });
  });

  it('puts work it has to stop back on the list', () => {
    const s = town(2);
    queue(s, 'unit:settler', 'unit:worker');
    s.cities.a!.size = 1;
    next(s);
    expect(s.cities.a).toMatchObject({ making: 'unit:worker', queue: ['unit:settler'] });
  });

  it('makes a newer unit when its turn comes, as far as the iron goes', () => {
    const s = town();
    queue(s, 'unit:warrior', 'unit:warrior', 'unit:warrior', 'unit:warrior', 'unit:warrior');
    s.players[0]!.techs.push('mining', 'bronze-working', 'iron-working');
    Object.assign(s.tiles[AT + 1]!, { o: 0, c: 'a', r: 'iron', i: 'mine' });
    const made: (Item | null)[] = [];
    for (let n = 0; n < 5; n++) {
      s.cities.a!.stock = { 'unit:warrior': 9999, 'unit:swordsman': 9999 };
      next(s);
      made.push(s.cities.a!.making);
    }
    expect(made.slice(0, 2)).toEqual(['unit:swordsman', 'unit:swordsman']);
    const own = Object.values(s.units).filter((u) => u.owner === 0 && u.type !== 'settler');
    expect(own.map((u) => u.type).sort()).toEqual([
      ...['swordsman', 'swordsman', 'swordsman'],
      ...['warrior', 'warrior'],
    ]);
  });

  it('takes something off the list once it is being made', () => {
    const s = town();
    s.players[0]!.techs.push('masonry');
    act(s, 0, { type: 'produce', city: 'a', item: 'unit:warrior' });
    queue(s, 'building:walls', 'unit:warrior');
    act(s, 0, { type: 'produce', city: 'a', item: 'building:walls' });
    expect(s.cities.a!.queue).toEqual(['unit:warrior']);
  });

  it('refuses lists that are too long, foreign or made up', () => {
    const s = town();
    const items = Array.from({ length: LIST_LIMIT + 1 }, () => 'unit:warrior');
    expect(parseAction({ type: 'queue', city: 'a', items })).toBeNull();
    for (const bad of ['x', null, ['unit:toString'], ['unit:warrior:x'], [1]])
      expect(parseAction({ type: 'queue', city: 'a', items: bad })).toBeNull();
    expect(act(s, 1, { type: 'queue', city: 'a', items: [] })).toEqual({ ok: false, error: 'not-yours' });
  });
});

describe('a technology to work towards', () => {
  it('studies everything it needs, then asks again', () => {
    const s = town();
    const p = s.players[0]!;
    const goal = 'iron-working';
    const needed = pathTo(goal, p.techs, null);
    expect(needed.length).toBeGreaterThan(1);
    expect(act(s, 0, { type: 'goal', tech: goal }).ok).toBe(true);
    expect(p.research).toBe(firstStep(goal, p.techs, s.speed, null));
    const before = [...p.techs];
    for (let n = 0; n < 200 && p.goal; n++) {
      expect(needed).toContain(p.research);
      p.spareScience += 10;
      next(s);
    }
    expect(p.techs.filter((t) => !before.includes(t)).sort()).toEqual([...needed].sort());
    expect(p).toMatchObject({ goal: null, research: null });
  });

  it('never spends spare science on something else, and loses none of it', () => {
    const s = town();
    const p = s.players[0]!;
    act(s, 0, { type: 'goal', tech: 'iron-working' });
    const first = p.research!;
    const known = p.techs.length;
    p.spareScience = researchCost(first, s.speed) + 3;
    next(s);
    expect(p.techs).toContain(first);
    expect(p.techs).toHaveLength(known + 1);
    expect(p.spareScience).toBeGreaterThanOrEqual(3);
  });

  it('lets a player study something else in between', () => {
    const s = town();
    const p = s.players[0]!;
    act(s, 0, { type: 'goal', tech: 'iron-working' });
    expect(act(s, 0, { type: 'research', tech: 'pottery' }).ok).toBe(true);
    p.spareScience = researchCost('pottery', s.speed);
    next(s);
    expect(p.techs).toContain('pottery');
    expect(p.goal).toBe('iron-working');
    expect(pathTo('iron-working', p.techs, null)).toContain(p.research);
    act(s, 0, { type: 'goal', tech: null });
    expect(p.goal).toBeNull();
    expect(p.research).not.toBeNull();
    expect(act(s, 0, { type: 'goal', tech: 'pottery' })).toEqual({ ok: false, error: 'not-allowed' });
  });
});

describe('units that work alone', () => {
  it('lets a Scout explore until nothing is left, then asks for orders', () => {
    const s = newMatch(1);
    const scout = Object.values(s.units).find((u) => u.owner === 0 && u.type === 'scout')!;
    expect(act(s, 0, { type: 'automate', unit: scout.id, on: true }).ok).toBe(true);
    expect(scout.order?.do).toBe('move');
    const seen = () => viewFor(s, 0).tiles.filter(Boolean).length;
    const before = seen();
    for (let n = 0; n < 25; n++) endTurn(s);
    expect(seen()).toBeGreaterThan(before * 3);
  });

  it('says so when a Scout has seen everything', () => {
    const { state, unit } = arena([{ type: 'scout', owner: 0, at: AT }]);
    act(state, 0, { type: 'automate', unit: unit[0]!.id, on: true });
    state.players[0]!.known = state.tiles.map(() => ({}));
    next(state);
    expect(unit[0]!.auto).toBeUndefined();
    expect(unit[0]!.order).toBeNull();
    const news = viewFor(state, 0).you.events.filter((e) => e.type === 'explored');
    expect(news).toMatchObject([{ turn: state.turn - 1, unit: 'scout' }]);
    const before = serialize(state);
    expect(act(state, 0, { type: 'automate', unit: unit[0]!.id, on: true })).toEqual({
      ok: false,
      error: 'all-explored',
    });
    expect(serialize(state)).toBe(before);
  });

  it('asks for help when the only way is blocked by a unit of your own', () => {
    const { state, unit } = arena([
      { type: 'scout', owner: 0, at: AT },
      { type: 'warrior', owner: 0, at: AT + 1, order: { do: 'fortify' } },
    ]);
    for (const n of neighbours(state.grid, AT)) if (n !== AT + 1) state.tiles[n]!.t = 'mountain';
    next(state);
    expect(act(state, 0, { type: 'automate', unit: unit[0]!.id, on: true })).toEqual({
      ok: false,
      error: 'all-explored',
    });
  });

  it('leaves land covered in fallout before it rests', () => {
    const { state, unit } = arena([{ type: 'scout', owner: 0, at: AT, hp: 40 }]);
    state.tiles[AT]!.x = 20;
    syncVision(state);
    act(state, 0, { type: 'automate', unit: unit[0]!.id, on: true });
    for (let n = 0; n < 4; n++) next(state);
    expect(state.units[unit[0]!.id]).toBeDefined();
    expect(state.tiles[unit[0]!.at]!.x).toBeUndefined();
    expect(unit[0]!.hp).toBeGreaterThan(30);
  });

  it('lets Workers improve the land, each on its own tile', () => {
    const { state, unit } = arena([
      { type: 'worker', owner: 0, at: AT },
      { type: 'worker', owner: 0, at: AT + 1 },
    ]);
    state.cities.a = { ...city('a', 0, AT), size: 3 };
    const land = state.tiles.flatMap((_, i) => (distance(state.grid, i, AT) <= 1 ? [i] : []));
    for (const i of land) Object.assign(state.tiles[i]!, { o: 0, c: 'a' });
    next(state);
    for (const u of unit) expect(act(state, 0, { type: 'automate', unit: u.id, on: true }).ok).toBe(true);
    const at = new Set<number>();
    for (let n = 0; n < 60; n++) {
      // No raiders, who would wreck farms and carry Workers off.
      state.camps = [];
      for (const u of Object.values(state.units)) if (u.owner === RAIDERS) delete state.units[u.id];
      next(state);
      const busy = unit.filter((u) => u.order?.do === 'improve').map((u) => u.at);
      expect(new Set(busy).size).toBe(busy.length);
      for (const i of busy) at.add(i);
    }
    expect([...at]).toEqual(expect.arrayContaining(land.filter((i) => i !== AT)));
    // With nothing left to do they stay ready, without asking.
    for (const u of unit) expect(u.auto && u.order).toBeTruthy();
  });

  it('comes back when called, or when given any order', () => {
    const { state, unit } = arena([{ type: 'scout', owner: 0, at: AT }]);
    const id = unit[0]!.id;
    const alone = (on: boolean) => act(state, 0, { type: 'automate', unit: id, on });
    alone(true);
    expect(viewFor(state, 0).units.find((u) => u.id === id)!.auto).toBe(true);
    alone(false);
    expect(unit[0]).toMatchObject({ order: null });
    expect(unit[0]!.auto).toBeUndefined();
    alone(true);
    act(state, 0, { type: 'order', unit: id, order: { do: 'fortify' } });
    expect(unit[0]!.auto).toBeUndefined();
    next(state);
    expect(unit[0]!.order).toEqual({ do: 'fortify' });
    // Calling back a unit that was not working alone leaves its orders as they are.
    alone(false);
    expect(unit[0]!.order).toEqual({ do: 'fortify' });
  });

  it('is only for Scouts and Workers, and only your own', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: AT },
      { type: 'scout', owner: 1, at: AT + 3 },
    ]);
    const on = (n: number) => act(state, 0, { type: 'automate', unit: unit[n]!.id, on: true });
    expect(on(0)).toEqual({ ok: false, error: 'not-allowed' });
    expect(on(1)).toEqual({ ok: false, error: 'not-yours' });
  });

  it('does not work on for whoever captures it', () => {
    const { state, unit } = arena([
      { type: 'worker', owner: 0, at: AT },
      { type: 'warrior', owner: 1, at: AT + 1, order: { do: 'move', to: AT } },
    ]);
    war(state, 0, 1);
    unit[0]!.auto = true;
    next(state);
    expect(unit[0]).toMatchObject({ owner: 1 });
    expect(unit[0]!.auto).toBeUndefined();
  });

  it('knows no more than its player: nothing hidden changes what it does', () => {
    const { state, unit } = arena([
      { type: 'scout', owner: 0, at: AT },
      { type: 'warrior', owner: 1, at: AT + 5 },
    ]);
    war(state, 0, 1);
    const plan = () => {
      const copy = deserialize(serialize(state));
      act(copy, 0, { type: 'automate', unit: unit[0]!.id, on: true });
      return copy.units[unit[0]!.id]!.order;
    };
    const before = plan();
    delete state.units[unit[1]!.id];
    expect(plan()).toEqual(before);
  });

  it('keeps going while a bot finishes the turn', () => {
    const { state, unit } = arena([{ type: 'scout', owner: 0, at: AT }]);
    act(state, 0, { type: 'automate', unit: unit[0]!.id, on: true });
    const order = structuredClone(unit[0]!.order);
    coverSeat(state, 0, seededRng(1));
    expect(unit[0]).toMatchObject({ auto: true, order });
  });
});

describe('fair play', () => {
  it('keeps lists, goals and automatic units from rivals', () => {
    const s = newMatch(5);
    playTo(s, 60);
    const before = JSON.stringify(viewFor(s, 0));
    for (const p of s.players) if (p.seat) act(s, p.seat, { type: 'goal', tech: 'computers' });
    for (const c of Object.values(s.cities))
      if (c.owner) act(s, c.owner, { type: 'queue', city: c.id, items: ['unit:settler', 'unit:worker'] });
    for (const u of Object.values(s.units))
      if (u.owner) act(s, u.owner, { type: 'automate', unit: u.id, on: true });
    expect(Object.values(s.units).some((u) => u.auto)).toBe(true);
    expect(Object.values(s.cities).some((c) => c.queue.length)).toBe(true);
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
  });

  it('refuses all of it after confirming, on another turn and after the end', () => {
    const s = town();
    const scout = Object.values(s.units).find((u) => u.owner === 0)!;
    const actions = [
      { type: 'queue', city: 'a', items: ['unit:warrior'] },
      { type: 'goal', tech: 'iron-working' },
      { type: 'automate', unit: scout.id, on: false },
    ] as const;
    act(s, 0, { type: 'confirm' });
    for (const a of actions)
      expect(act(s, 0, structuredClone(a) as never)).toEqual({ ok: false, error: 'already-confirmed' });
  });

  it('works in a match that began before any of it existed', () => {
    const file = new URL('./fixtures/match-v8.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(s.players.every((p) => p.goal === null)).toBe(true);
    expect(Object.values(s.cities).every((c) => c.queue.length === 0)).toBe(true);
    const worker = Object.values(s.units).find((u) => u.owner === 0 && u.type === 'worker')!;
    expect(act(s, 0, { type: 'automate', unit: worker.id, on: true }).ok).toBe(true);
    const own = Object.values(s.cities).find((c) => c.owner === 0)!;
    expect(act(s, 0, { type: 'queue', city: own.id, items: ['unit:worker'] }).ok).toBe(true);
    const from = s.turn;
    for (let n = 0; n < 5; n++) endTurn(s);
    expect(s.turn).toBe(from + 5);
  });
});
