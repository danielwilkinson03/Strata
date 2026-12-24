import { describe, expect, it } from 'vitest';
import { earthAt } from '../src/content/earth.ts';
import {
  type Action,
  CIVS,
  createMatch,
  deserialize,
  directionTo,
  distance,
  findPath,
  type GameState,
  isSeat,
  MAP_SIZES,
  MAP_TYPES,
  type MapSizeId,
  type MapTypeId,
  NATURAL_WONDERS,
  neighbourIn,
  nextStep,
  type Order,
  parseAction,
  parseWorld,
  RAIDERS,
  type ResourceId,
  runStep,
  seededRng,
  serialize,
  TOWNS,
  terrainDef,
  tileYields,
  UNITS,
  viewFor,
  wadeCost,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { planRaiders, resolveCamps } from '../src/world/raiders.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

const TYPES = Object.keys(MAP_TYPES) as MapTypeId[];
const SIZES = Object.keys(MAP_SIZES) as MapSizeId[];
const settlers = (s: GameState) => Object.values(s.units).filter((u) => u.type === 'settler');

describe.each(TYPES)('the %s map', (type) => {
  it('puts nobody much closer to a rival than the others are', () => {
    let even = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const s = createMatch(
        { speed: 'blitz', seats: [], world: { type, size: 'standard' } },
        seededRng(seed),
      );
      const starts = settlers(s).map((u) => u.at);
      const near = starts.map((a) =>
        Math.min(...starts.filter((b) => b !== a).map((b) => distance(s.grid, a, b))),
      );
      even += Math.min(...near) / Math.max(...near) / 4;
    }
    expect(even).toBeGreaterThan(0.8);
  });

  it.each(SIZES)('gives five fair, separate starts at %s size', (size) => {
    for (let seed = 1; seed <= 4; seed++) {
      const s = createMatch({ speed: 'standard', seats: [], world: { type, size } }, seededRng(seed));
      const starts = settlers(s).map((u) => u.at);
      expect(starts).toHaveLength(5);
      expect(s.towns.length).toBeGreaterThan(1);
      expect(s.tiles.some((t) => t.n)).toBe(true);
      expect(s.tiles.some((t) => t.rv)).toBe(true);
      for (const a of starts) {
        for (const b of starts) if (a !== b) expect(distance(s.grid, a, b)).toBeGreaterThanOrEqual(9);
        for (const t of s.towns) expect(distance(s.grid, a, s.cities[t.city]!.at)).toBeGreaterThanOrEqual(6);
        for (const c of s.camps) expect(distance(s.grid, a, c.at)).toBeGreaterThanOrEqual(5);
        const near = (r: ResourceId, within: number) =>
          s.tiles.some((t, i) => t.r === r && distance(s.grid, a, i) <= within);
        for (const r of ['horses', 'iron'] as const) expect(near(r, 4), `${r} near ${a}`).toBe(true);
        for (const r of ['saltpetre', 'coal'] as const) expect(near(r, 5), `${r} near ${a}`).toBe(true);
        for (const r of ['oil', 'uranium', 'aluminium'] as const)
          expect(near(r, 8), `${r} near ${a}`).toBe(true);
      }
    }
  });

  it('can be played to the end', () => {
    const rng = seededRng(31);
    const s = createMatch({ speed: 'blitz', seats: [], world: { type, size: 'small' } }, rng);
    for (let step = nextStep(s); step; step = nextStep(s)) runStep(s, step, rng);
    expect(s.ending).not.toBeNull();
    expect(Object.values(s.cities).filter((c) => isSeat(c.owner)).length).toBeGreaterThan(8);
  });
});

describe('rivers', () => {
  it('are marked on both sides and only on land', () => {
    const s = newMatch(1, 4);
    let sides = 0;
    s.tiles.forEach((t, i) => {
      for (let d = 0; d < 6; d++) {
        if (!((t.rv ?? 0) & (1 << d))) continue;
        sides++;
        const n = neighbourIn(s.grid, i, d)!;
        expect(directionTo(s.grid, n, i)).toBe((d + 3) % 6);
        expect((s.tiles[n]!.rv ?? 0) & (1 << ((d + 3) % 6))).toBeTruthy();
        expect(terrainDef(t.t).water).toBeUndefined();
      }
    });
    expect(sides).toBeGreaterThan(40);
  });

  it('slow units down until bridges are known, and weaken attacks across them', () => {
    const cross = (river: boolean) => {
      const { state, unit } = arena([
        { type: 'warrior', owner: 0, at: 1000, order: { do: 'move', to: 1001 } },
        { type: 'warrior', owner: 1, at: 1001 },
      ]);
      if (river) {
        state.tiles[1000]!.rv = 1;
        state.tiles[1001]!.rv = 1 << 3;
      }
      war(state, 0, 1);
      endTurn(state, seededRng(8));
      return unit[1]!.hp;
    };
    expect(cross(true)).toBeGreaterThan(cross(false));

    const { state } = arena([]);
    const [a, b] = [state.tiles[1000]!, state.tiles[1001]!];
    a.rv = 1;
    b.rv = 1 << 3;
    const cost = (techs: string[], from = 1000, to = 1001) =>
      wadeCost(state.grid, from, to, state.tiles[from], state.tiles[to], {
        def: UNITS.warrior,
        techs: techs as never,
      });
    expect([cost([]), cost([], 1001, 1000), cost(['engineering']), cost([], 1000, 999)]).toEqual([
      1, 1, 0, 0,
    ]);
  });

  it('make desert banks good for farming', () => {
    expect(tileYields({ t: 'desert' }, []).food).toBe(0);
    expect(tileYields({ t: 'desert', rv: 1 }, []).food).toBeGreaterThan(2);
  });
});

describe('natural wonders', () => {
  it('teach every finder the same, once, and are hidden until found', () => {
    const { state } = arena([{ type: 'scout', owner: 0, at: 1000 }]);
    state.tiles[1002] = { t: 'mountain', n: 'uluru' };
    state.tiles[300] = { t: 'mountain', n: 'fuji' };
    endTurn(state);
    const [ann, ben] = state.players;
    expect(ann!.wonders).toEqual(['uluru']);
    expect(ben!.wonders).toEqual([]);
    const found = (seat: number) => viewFor(state, seat).you.events.filter((e) => e.type === 'wonder');
    expect(found(0)).toHaveLength(1);
    endTurn(state);
    expect(found(0)).toHaveLength(1);
    expect(JSON.stringify(viewFor(state, 0))).not.toContain('fuji');
    expect(JSON.stringify(viewFor(state, 1))).not.toContain('uluru');
  });

  it('cannot be walked over', () => {
    const { state } = arena([]);
    state.tiles[1002] = { t: 'mountain', n: 'uluru' };
    const q = { grid: state.grid, tile: (i: number) => state.tiles[i]!, from: 1000 };
    expect(findPath({ ...q, to: 1002, mover: { def: UNITS.warrior, techs: [] } })).toBeNull();
  });
});

describe('raiders', () => {
  const camped = (units: Parameters<typeof arena>[0]) => {
    const made = arena(units);
    made.state.camps = [{ at: 1000, ready: 0 }];
    syncVision(made.state);
    return made;
  };

  it('are cleared by standing on their camp, for gold', () => {
    const { state } = camped([{ type: 'warrior', owner: 0, at: 1001, order: { do: 'move', to: 1000 } }]);
    const before = state.players[0]!.gold;
    expect(viewFor(state, 0).tiles[1000]!.camp).toBe(1);
    endTurn(state);
    expect(state.camps.some((c) => c.at === 1000)).toBe(false);
    expect(state.players[0]!.gold).toBeGreaterThan(before);
    expect(state.players[0]!.events.some((e) => e.type === 'camp-cleared')).toBe(true);
    expect(viewFor(state, 0).tiles[1000]!.camp).toBeUndefined();
  });

  it('are only shown to players who can see them', () => {
    const { state } = camped([{ type: 'warrior', owner: RAIDERS, at: 1000 }]);
    for (const seat of [0, 1, 2, 3, 4]) {
      const v = viewFor(state, seat);
      expect(v.units.some((u) => u.owner === RAIDERS)).toBe(false);
      expect(v.tiles[1000]).toBeNull();
    }
  });

  it('never take the settler of a country with no city', () => {
    for (let seed = 0; seed < 25; seed++) {
      const { state, unit } = arena([
        { type: 'settler', owner: 0, at: 1000, order: { do: 'move', to: 1006 } },
        { type: 'warrior', owner: RAIDERS, at: 1002 },
        { type: 'horseman', owner: RAIDERS, at: 1003 },
        { type: 'archer', owner: RAIDERS, at: 1004 },
      ]);
      state.turn = 60;
      for (let i = 0; i < 6; i++) endTurn(state, seededRng(seed * 10 + i));
      expect(state.units[unit[0]!.id]).toMatchObject({ owner: 0, hp: 100 });
    }
  });

  it('leave an escorted settler alone too, and lose their captives after a while', () => {
    for (let seed = 0; seed < 25; seed++) {
      const { state, unit } = arena([
        { type: 'warrior', owner: 0, at: 1000, hp: 5, order: { do: 'fortify' } },
        { type: 'settler', owner: 0, at: 1000, order: { do: 'wait' } },
        { type: 'horseman', owner: RAIDERS, at: 1001 },
        { type: 'worker', owner: RAIDERS, at: 1300 },
      ]);
      state.turn = 60;
      for (let i = 0; i < 4; i++) endTurn(state, seededRng(seed * 10 + i));
      expect(state.units[unit[1]!.id]?.owner).toBe(0);
      for (let i = 0; i < 80; i++) resolveCamps(state, seededRng(i));
      expect(state.units[unit[3]!.id]).toBeUndefined();
    }
  });

  it('sack a city they beat, but never keep it', () => {
    const { state, unit } = arena([{ type: 'horseman', owner: RAIDERS, at: 1001 }]);
    state.turn = 60;
    state.cities.a = { ...city('a', 0, 1000), size: 4, hp: 1, capital: true };
    state.players[0]!.gold = 100;
    endTurn(state);
    expect(state.cities.a).toMatchObject({ owner: 0, capital: true });
    expect(state.cities.a.size).toBeLessThan(4);
    expect(state.units[unit[0]!.id]).toBeUndefined();
    expect(state.players[0]!.events.some((e) => e.type === 'sacked')).toBe(true);
    expect(state.players[0]!.gold).toBeLessThan(100);
  });

  it('decide without looking at what players have ordered', () => {
    const s = newMatch(0, 6);
    let raiders = 0;
    for (let turn = 10; turn < 130; turn += 2) {
      playTo(s, turn, turn);
      const plans = (order: Order | null) => {
        const copy = deserialize(serialize(s));
        for (const u of Object.values(copy.units)) if (isSeat(u.owner)) u.order = order;
        planRaiders(copy, seededRng(turn));
        return Object.values(copy.units).filter((u) => u.owner === RAIDERS);
      };
      raiders += plans(null).length;
      expect(plans({ do: 'fortify' })).toEqual(plans(null));
    }
    expect(raiders).toBeGreaterThan(200);
  });
});

describe('independent towns', () => {
  /** Ann (seat 0) has met Samarkand, and Ben (seat 1) too if asked. */
  function withTown(met: number[] = [0]) {
    const { state, unit } = arena([{ type: 'scout', owner: 0, at: 1003 }]);
    state.cities = { town: { ...city('town', 101, 1000), size: 3 }, home: city('home', 0, 1020) };
    state.tiles[1000]!.o = 101;
    state.tiles[1000]!.c = 'town';
    state.towns = [
      { id: 'samarkand', owner: 101, city: 'town', met: [], standing: [0, 0, 0, 0, 0], ally: null },
    ];
    for (const seat of met) {
      const id = `eye${seat}`;
      state.units[id] = {
        id,
        type: 'scout',
        owner: seat,
        at: 1002 + seat,
        hp: 100,
        order: { do: 'fortify' },
        xp: 0,
        perks: [],
        pick: null,
      };
    }
    for (const p of state.players) p.gold = 500;
    syncVision(state);
    return { state, unit, town: state.towns[0]! };
  }
  const gift = (gold: number): Action => ({ type: 'gift', town: 101, gold });

  it('take gifts when the turn ends, and choose the better friend as ally', () => {
    const { state, town } = withTown([0, 1]);
    const science = viewFor(state, 0).you.income.science;
    expect(act(state, 0, gift(200)).ok).toBe(true);
    expect(act(state, 1, gift(160)).ok).toBe(true);
    expect(state.players[0]!.gold).toBe(500);
    expect(viewFor(state, 1).you.plan.gifts).toEqual({ 101: 160 });
    expect(JSON.stringify(viewFor(state, 1))).not.toContain('200');
    endTurn(state);
    expect(state.players[0]!.gold).toBeLessThan(320);
    expect(town.ally).toBe(0);
    expect(viewFor(state, 0).you.income.science).toBeGreaterThan(science + 4);
    expect(viewFor(state, 1).towns[0]).toMatchObject({ id: 'samarkand', ally: 0 });
    expect(town.standing[0]! - town.standing[1]!).toBeGreaterThan(15);
    act(state, 1, gift(150));
    endTurn(state);
    expect(town.ally).toBe(1);
    expect(state.players[0]!.events.some((e) => e.type === 'town-ally' && !e.on)).toBe(true);
  });

  it('pick nobody when two countries are exactly level', () => {
    const { state, town } = withTown([0, 1]);
    act(state, 0, gift(200));
    act(state, 1, gift(200));
    endTurn(state);
    expect(town.standing[0]).toBe(town.standing[1]);
    expect(town.standing[0]).toBeGreaterThan(90);
    expect(town.ally).toBeNull();
  });

  it('always receive a gift that was accepted, even if the giver is losing money', () => {
    const { state, town } = withTown([0]);
    state.players[0]!.gold = 50;
    for (let i = 0; i < 12; i++) {
      const id = `army${i}`;
      state.units[id] = {
        id,
        type: 'warrior',
        owner: 0,
        at: 1300 + i,
        hp: 100,
        order: { do: 'fortify' },
        xp: 0,
        perks: [],
        pick: null,
      };
    }
    expect(act(state, 0, gift(50)).ok).toBe(true);
    endTurn(state);
    expect(town.standing[0]).toBeGreaterThan(20);
  });

  it('follow the same turn rules as every other action', () => {
    const { state } = withTown([0]);
    expect(act(state, 1, gift(50))).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(state, 1, { type: 'declare-war', seat: 101, on: true })).toEqual({
      ok: false,
      error: 'not-allowed',
    });
    expect(act(state, 0, gift(5000))).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(state, 0, { type: 'gift', town: 102, gold: 5 })).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(state, 0, { type: 'declare-war', seat: RAIDERS, on: true }).ok).toBe(false);
    act(state, 0, { type: 'confirm' });
    expect(act(state, 0, gift(50))).toEqual({ ok: false, error: 'already-confirmed' });
    for (const bad of [
      { type: 'gift', town: '101', gold: 5 },
      { type: 'gift', town: 101, gold: -5 },
      { type: 'gift', town: 101, gold: 1.5 },
    ])
      expect(parseAction(bad)).toBeNull();
  });

  it('can be taken in war, make peace once they calm down, and are unknown until met', () => {
    const { state } = withTown([0]);
    expect(viewFor(state, 1).towns).toEqual([]);
    expect(viewFor(state, 0).towns).toHaveLength(1);
    act(state, 0, { type: 'declare-war', seat: 101, on: true });
    endTurn(state);
    expect(viewFor(state, 0).towns[0]!.atWar).toBe(true);
    const peace = { type: 'offer-peace', seat: 101, on: true } as const;
    expect(act(state, 0, peace).ok).toBe(false);
    for (let i = 0; i < 4; i++) endTurn(state);
    expect(act(state, 0, peace).ok).toBe(true);
    endTurn(state);
    expect(viewFor(state, 0).towns[0]!.atWar).toBe(false);

    act(state, 0, { type: 'declare-war', seat: 101, on: true });
    endTurn(state);
    for (const u of Object.values(state.units)) if (u.owner === 101) delete state.units[u.id];
    state.cities.town!.hp = 1;
    state.units.k = {
      id: 'k',
      type: 'tank',
      owner: 0,
      at: 1001,
      hp: 100,
      order: { do: 'move', to: 1000 },
      xp: 0,
      perks: [],
      pick: null,
    };
    endTurn(state);
    expect(state.cities.town!.owner).toBe(0);
    expect(viewFor(state, 0).towns).toEqual([]);
    expect(state.towns).toEqual([]);
    expect(state.players[0]!.events.some((e) => e.type === 'town-fell')).toBe(true);
    expect(state.players[1]!.events.some((e) => e.type === 'town-fell')).toBe(false);
    for (let i = 0; i < 3; i++) endTurn(state);
    expect(state.cities.town!.owner).toBe(0);
  });
});

describe('world content', () => {
  it('records a source for every town and natural wonder', () => {
    for (const d of [...Object.values(TOWNS), ...Object.values(NATURAL_WONDERS)]) {
      expect(d.source).toMatch(/^https:\/\//);
      expect(d.story.length).toBeGreaterThan(20);
    }
  });
  it('never gives a town the name of a city some country founds', () => {
    const cities = new Set<string>(Object.values(CIVS).flatMap((c) => c.cities));
    for (const t of Object.values(TOWNS)) expect(cities.has(t.name)).toBe(false);
  });
  it('keeps the islands and wonders of the real world at every size', () => {
    const seen = new Set<string>();
    for (const size of SIZES) {
      const g = MAP_SIZES[size].grid;
      const land = (s: number, n: number, w: number, e: number) => {
        let count = 0;
        for (let row = 0; row < g.height; row++)
          for (let col = 0; col < g.width; col++) {
            const p = earthAt((col + 0.5 + (row % 2) / 2) / g.width, (row + 0.5) / g.height);
            if (p.land && p.lat > s && p.lat < n && p.lon > w && p.lon < e) count++;
          }
        return count;
      };
      expect(land(30, 46, 129, 146), `Japan, ${size}`).toBeGreaterThan(1);
      expect(land(-48, -34, 165, 179), `New Zealand, ${size}`).toBeGreaterThan(0);
      expect(land(50, 60, -11, 2), `Britain and Ireland, ${size}`).toBeGreaterThan(1);
      for (let seed = 0; seed < 10; seed++) {
        const s = createMatch({ speed: 'blitz', seats: [], world: { type: 'earth', size } }, seededRng(seed));
        for (const t of s.tiles) if (t.n) seen.add(t.n);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(NATURAL_WONDERS).sort());
  });
  it('only accepts worlds that exist', () => {
    expect(parseWorld({ type: 'earth', size: 'large', x: 1 })).toEqual({ type: 'earth', size: 'large' });
    for (const bad of [null, 'earth', {}, { type: 'earth' }, { type: 'constructor', size: 'small' }])
      expect(parseWorld(bad)).toBeNull();
  });
});
