import { describe, expect, it } from 'vitest';
import {
  canPave,
  distance,
  type GameState,
  linkBetween,
  MOVE_PARTS,
  missingLinks,
  neighbours,
  networkOf,
  ROADS,
  routeYields,
  scaled,
  stepCost,
  TRADERS_PAVE,
  UNITS,
  viewFor,
} from '../src/index.ts';
import { layRoad } from '../src/roads.ts';
import { reveal, syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

const row = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => from + k);
const pave = (s: GameState, tiles: readonly number[], rd: 1 | 2) => {
  for (const i of tiles) s.tiles[i]!.rd = rd;
};
const learn = (s: GameState, seat: number, ...techs: ('roads' | 'railways' | 'sailing')[]) =>
  s.players[seat]!.techs.push(...techs);
/** Two cities of the first player, six tiles apart. */
const twoCities = (units: Parameters<typeof arena>[0] = []) => {
  const made = arena(units);
  made.state.cities.a = { ...city('a', 0, 1000), capital: true };
  made.state.cities.b = city('b', 0, 1006);
  learn(made.state, 0, 'roads');
  syncVision(made.state);
  return made;
};

describe('moving along roads', () => {
  const reached = (rd: 0 | 1 | 2, change?: (s: GameState) => void) => {
    const { state, unit } = arena([{ type: 'warrior', owner: 0, at: 1000, order: { do: 'move', to: 1012 } }]);
    if (rd) pave(state, row(1000, 1012), rd);
    change?.(state);
    // They know the whole way.
    const { known } = state.players[0]!;
    state.tiles.forEach(({ o, rd }, i) => {
      known[i] = { ...(o === undefined ? {} : { o }), ...(rd ? { rd } : {}) };
    });
    endTurn(state);
    return distance(state.grid, 1000, unit[0]!.at);
  };
  it('is twice as fast by road, and five times by rail', () => {
    const { moves } = UNITS.warrior;
    expect([reached(0), reached(1), reached(2)]).toEqual([moves, moves * 2, moves * 5]);
  });

  it('makes hills and rivers no slower', () => {
    const rough = (s: GameState) => {
      for (const t of s.tiles) Object.assign(t, { h: 1, rv: 0b111111 });
    };
    expect(reached(0, rough)).toBe(1);
    expect(reached(1, rough)).toBe(UNITS.warrior.moves * 2);
  });

  it('is no help on the land of an enemy, but is with everyone else', () => {
    const land = (enemy: boolean) => (s: GameState) => {
      for (const i of row(1000, 1012)) s.tiles[i]!.o = 1;
      s.pacts.push({ pair: [0, 1], kind: 'borders', since: 1 });
      if (enemy) war(s, 0, 1);
    };
    expect(reached(1, land(true))).toBe(UNITS.warrior.moves);
    expect(reached(1, land(false))).toBe(UNITS.warrior.moves * 2);
  });

  it('takes the road as good as its worse end, and only by land', () => {
    const { state } = arena([]);
    const cost = (a: 0 | 1 | 2, b: 0 | 1 | 2, type: 'warrior' | 'galley' = 'warrior') =>
      stepCost(
        state.grid,
        1000,
        1001,
        { t: type === 'galley' ? 'coast' : 'grassland', ...(a ? { rd: a } : {}) },
        { t: type === 'galley' ? 'coast' : 'grassland', ...(b ? { rd: b } : {}) },
        { def: UNITS[type], techs: [] },
      );
    expect([cost(0, 1), cost(1, 1), cost(1, 2), cost(2, 2)]).toEqual([
      MOVE_PARTS,
      ROADS.road.parts,
      ROADS.road.parts,
      ROADS.railway.parts,
    ]);
    expect(cost(2, 2, 'galley')).toBe(MOVE_PARTS);
  });
});

describe('workers', () => {
  const road = (to: number) => ({ type: 'order', unit: 'u0', order: { do: 'road', to } }) as const;

  it('build a road all the way, one tile after another, and then say so', () => {
    const { state, unit } = twoCities([{ type: 'worker', owner: 0, at: 1000 }]);
    expect(act(state, 0, road(1006))).toEqual({ ok: true });
    const each = scaled(ROADS.road.turns, state.speed);
    for (let turn = 0; turn < 5 * each; turn++) endTurn(state);
    expect(row(1000, 1006).map((i) => state.tiles[i]!.rd)).toEqual(new Array(7).fill(1));
    endTurn(state);
    expect(unit[0]).toMatchObject({ at: 1006, order: null });
    const told = state.players[0]!.events.filter((e) => e.type === 'road');
    expect(told).toEqual([expect.objectContaining({ what: 'road', to: 'b', at: 1006 })]);
    expect(missingLinks(viewFor(state, 0))).toEqual([]);
  });

  it('lay a railway over the road once their people know how', () => {
    const { state } = twoCities([{ type: 'worker', owner: 0, at: 1000 }]);
    pave(state, row(1000, 1006), 1);
    learn(state, 0, 'railways');
    syncVision(state);
    expect(missingLinks(viewFor(state, 0))).toHaveLength(1);
    act(state, 0, road(1006));
    for (let turn = 0; turn < 5 * scaled(ROADS.railway.turns, state.speed); turn++) endTurn(state);
    expect(row(1000, 1006).map((i) => state.tiles[i]!.rd)).toEqual(new Array(7).fill(2));
  });

  it('build only with the right knowledge, on land, and never on the land of others', () => {
    const { state } = arena([
      { type: 'worker', owner: 0, at: 1000 },
      { type: 'warrior', owner: 0, at: 1003 },
    ]);
    expect(act(state, 0, road(1001))).toEqual({ ok: false, error: 'not-allowed' });
    learn(state, 0, 'roads', 'sailing');
    expect(act(state, 0, road(1001)).ok).toBe(true);
    expect(act(state, 0, road(1000)).ok).toBe(true);
    expect(act(state, 0, { ...road(1001), unit: 'u1' }).ok).toBe(false);
    expect(act(state, 1, road(1001))).toEqual({ ok: false, error: 'not-yours' });
    expect(act(state, 0, road(1e5)).ok).toBe(false);
    for (const n of neighbours(state.grid, 1000)) state.tiles[n]!.t = 'coast';
    syncVision(state);
    expect(act(state, 0, road(1002))).toEqual({ ok: false, error: 'cannot-reach' });
    expect(canPave({ t: 'grassland', o: 1 }, 0, 1)).toBe(false);
    expect(canPave({ t: 'mountain' }, 0, 1)).toBe(false);
  });

  it('cannot be ordered about after confirming or on another turn', () => {
    const { state } = twoCities([{ type: 'worker', owner: 0, at: 1000 }]);
    state.players[0]!.confirmed = true;
    expect(act(state, 0, road(1006))).toEqual({ ok: false, error: 'already-confirmed' });
  });

  it('pass over the land of a friend without building there', () => {
    const { state, unit } = twoCities([{ type: 'worker', owner: 0, at: 1000 }]);
    state.pacts.push({ pair: [0, 1], kind: 'borders', since: 1 });
    for (const i of [1003, 1003 - state.grid.width, 1003 + state.grid.width]) state.tiles[i]!.o = 1;
    syncVision(state);
    act(state, 0, road(1006));
    for (let turn = 0; turn < 20 && unit[0]!.order; turn++) endTurn(state);
    expect(unit[0]!.at).toBe(1006);
    expect(state.tiles.every((t) => t.o !== 1 || !t.rd)).toBe(true);
    // They do not claim to have finished it.
    expect(state.players[0]!.events.filter((e) => e.type === 'road')).toEqual([
      expect.objectContaining({ to: 'b', gap: true }),
    ]);
  });

  it('join cities by themselves when told to work alone, and finish each tile they begin', () => {
    const { state, unit } = twoCities([{ type: 'worker', owner: 0, at: 1000 }]);
    reveal(state, 0, 1003, 5);
    act(state, 0, { type: 'automate', unit: 'u0', on: true });
    for (let turn = 0; turn < 7 * scaled(ROADS.road.turns, state.speed); turn++) {
      expect(unit[0]!.auto).toBe(true);
      endTurn(state);
    }
    expect(linkBetween(networkOf(state.grid, state.tiles), 1000, 1006)).toBe(1);
  });

  it('leave a half-built farm as it was, to be finished later', () => {
    const { state } = twoCities([{ type: 'worker', owner: 0, at: 1000 }]);
    Object.assign(state.tiles[1002]!, { o: 0, w: { i: 'farm', left: 1 } });
    act(state, 0, road(1006));
    for (let turn = 0; turn < 5 * scaled(ROADS.road.turns, state.speed); turn++) endTurn(state);
    expect(state.tiles[1002]).toMatchObject({ rd: 1, w: { i: 'farm', left: 1 } });
  });

  it('leave no building site where someone else finished the road', () => {
    const { state } = arena([]);
    const tile = state.tiles[1000]!;
    tile.w = { i: 'road', left: 1 };
    layRoad(state, 1000, 1, new Map());
    expect(tile).toMatchObject({ rd: 1 });
    expect(tile.w).toBeUndefined();
    tile.w = { i: 'railway', left: 2 };
    layRoad(state, 1000, 1, new Map());
    expect(tile.w).toEqual({ i: 'railway', left: 2 });
  });
});

describe('traders', () => {
  const trading = (owner: number) => {
    const made = twoCities();
    const { state } = made;
    state.players[0]!.techs.push('currency');
    state.cities.b!.owner = owner;
    Object.assign(state.cities.a!, { trade: 'b', route: 'b' });
    syncVision(state);
    return state;
  };
  const turns = (s: GameState) => 7 * scaled(TRADERS_PAVE, s.speed);

  it('leave a road between two cities, at home or abroad, that both can use', () => {
    for (const owner of [0, 1]) {
      const state = trading(owner);
      for (let n = 0; n < turns(state); n++) endTurn(state);
      const net = networkOf(state.grid, state.tiles);
      expect(linkBetween(net, 1000, 1006)).toBe(1);
      expect(state.players[0]!.events.filter((e) => e.type === 'road')).toHaveLength(1);
      expect(state.players[1]!.events.filter((e) => e.type === 'road')).toHaveLength(0);
      expect(state.tiles.filter((t) => t.rd)).toHaveLength(7);
    }
  });

  it('leave none across the sea, or before anyone knows how to build one', () => {
    const wet = trading(1);
    flood(wet);
    const early = trading(1);
    early.players[0]!.techs = early.players[0]!.techs.filter((t) => t !== 'roads');
    for (const s of [wet, early]) {
      for (let n = 0; n < turns(s); n++) endTurn(s);
      expect(s.tiles.some((t) => t.rd)).toBe(false);
    }
  });
  function flood(s: GameState) {
    for (let r = 0; r < s.grid.height; r++)
      for (const c of [3, 40]) s.tiles[r * s.grid.width + ((1000 + c) % s.grid.width)]!.t = 'coast';
    syncVision(s);
  }

  it('tell their country of the stretches that others built', () => {
    const state = trading(1);
    pave(state, row(1000, 1006), 1);
    state.players[0]!.known[1004] = 0;
    const gold = () => viewFor(state, 0).cities.find((c) => c.id === 'a')!.own!.yields.gold;
    const plain = gold();
    for (let n = 0; n < scaled(TRADERS_PAVE, state.speed); n++) endTurn(state);
    expect(linkBetween(networkOf(state.grid, state.players[0]!.known), 1000, 1006)).toBe(1);
    expect(gold()).toBeGreaterThan(plain);
    expect(state.players[0]!.events.filter((e) => e.type === 'road')).toHaveLength(1);
  });

  it('earn more along a road, as far as their country knows it goes', () => {
    const state = trading(1);
    const gold = () => viewFor(state, 0).cities.find((c) => c.id === 'a')!.own!.yields.gold;
    const plain = gold();
    pave(state, row(1000, 1006), 1);
    const secret = gold();
    for (const i of row(1000, 1006))
      state.players[0]!.known[i] = { rd: 1, ...(state.players[0]!.known[i] || {}) };
    expect(secret).toBe(plain);
    expect(gold()).toBeGreaterThan(plain);
    expect(routeYields(true, 5, 2, 1, 2).gold).toBeGreaterThan(routeYields(true, 5, 2, 1, 1).gold!);
  });
});

describe('roads on the map', () => {
  it('are shown as each player last saw them', () => {
    const { state } = arena([{ type: 'scout', owner: 0, at: 1000 }]);
    pave(state, [1001, 1020], 1);
    syncVision(state);
    expect(viewFor(state, 0).tiles[1001]!.rd).toBe(1);
    expect(viewFor(state, 0).tiles[1020]).toBeNull();
    expect(JSON.stringify(viewFor(state, 1))).not.toContain('"rd"');
  });

  it('can be wrecked by an enemy, but give no loot', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: 1000, hp: 50, order: { do: 'pillage' } },
      { type: 'warrior', owner: 1, at: 1030 },
    ]);
    Object.assign(state.tiles[1000]!, { o: 1, rd: 2, i: 'farm' });
    war(state, 0, 1);
    endTurn(state);
    expect(state.tiles[1000]).toMatchObject({ rd: 2 });
    expect(state.tiles[1000]!.i).toBeUndefined();
    const gold = state.players[0]!.gold;
    expect(act(state, 0, { type: 'order', unit: unit[0]!.id, order: { do: 'pillage' } }).ok).toBe(true);
    endTurn(state);
    expect(state.tiles[1000]!.rd).toBeUndefined();
    expect(state.players[0]!.gold).toBeLessThanOrEqual(gold);
    expect(state.players[0]!.events.at(-1)).toMatchObject({ type: 'wrecked', what: 'railway', gold: 0 });
  });

  it('join a city founded beside them', () => {
    const { state } = arena([{ type: 'settler', owner: 0, at: 1000, order: { do: 'found' } }]);
    pave(state, [1001], 1);
    endTurn(state);
    expect(state.tiles[1000]!.rd).toBe(1);
  });
});
