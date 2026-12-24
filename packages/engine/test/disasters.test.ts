import { describe, expect, it } from 'vitest';
import { takeShelter } from '../src/bots/disasters.ts';
import { planTurn } from '../src/bots/index.ts';
import { createMind } from '../src/bots/mind.ts';
import {
  type Coming,
  createMatch,
  DISASTER_KINDS,
  DISASTERS,
  type DisasterKind,
  disc,
  distance,
  FIERY_WONDERS,
  type GameState,
  isVolcano,
  MAP_TYPES,
  type MapTypeId,
  neighbours,
  RICHEST_SOIL,
  seededRng,
  serialize,
  tileYields,
  VOLCANOES,
  viewFor,
} from '../src/index.ts';
import { brewDisasters, easeDroughts, strikeDisasters } from '../src/turn/disasters.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

/** The middle of the map, far from everyone's settlers. */
const HERE = 56 * 18 + 28;

function threaten(s: GameState, kind: DisasterKind, tiles: number[], strikes = s.turn): void {
  s.disasters!.coming = [{ kind, at: tiles[0]!, tiles, strikes }];
}
function settle(s: GameState, at: number, buildings: string[] = []) {
  s.cities.home = { ...city('home', 0, at), size: 5, food: 10, buildings: buildings as never };
  for (const i of disc(s.grid, at, 1)) Object.assign(s.tiles[i]!, { o: 0, c: 'home' });
  syncVision(s);
  return s.cities.home;
}

describe('disasters', () => {
  it('wound units in the open but never destroy them, and spare those in a city', () => {
    for (const kind of DISASTER_KINDS) {
      const { state, unit } = arena([
        { type: 'warrior', owner: 0, at: HERE },
        { type: 'warrior', owner: 1, at: HERE + 3, hp: 12 },
        { type: 'warrior', owner: 0, at: HERE + 6 },
        { type: 'worker', owner: 0, at: HERE + 9, hp: 4 },
      ]);
      settle(state, HERE + 6);
      threaten(state, kind, [HERE, HERE + 3, HERE + 6, HERE + 9]);
      strikeDisasters(state, seededRng(3));
      const [least, most] = DISASTERS[kind].harm;
      expect(unit[0]!.hp).toBeGreaterThanOrEqual(100 - most);
      expect(unit[0]!.hp).toBeLessThanOrEqual(100 - least);
      expect(unit[1]!.hp).toBe(most ? 10 : 12);
      expect(unit[2]!.hp).toBe(100);
      expect(unit[3]!.hp).toBe(4);
      expect(state.disasters!.coming).toEqual([]);
    }
  });

  it('let whoever leaves in time go unhurt', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: HERE },
      { type: 'warrior', owner: 0, at: HERE + 4 },
    ]);
    threaten(state, 'hurricane', [HERE, HERE + 4]);
    expect(act(state, 0, { type: 'order', unit: 'u0', order: { do: 'move', to: HERE - 1 } }).ok).toBe(true);
    endTurn(state);
    expect(unit[0]!.hp).toBe(100);
    expect(state.units.u1!.hp).toBeLessThan(100);
  });

  it('wreck improvements, which take half the work to repair, and leave richer soil', () => {
    const { state } = arena([]);
    settle(state, HERE);
    const land = neighbours(state.grid, HERE);
    for (const i of land) state.tiles[i]!.i = 'farm';
    const before = tileYields(state.tiles[land[0]!]!, []).food;
    // Every roll succeeds.
    for (let n = 0; n < 5; n++) {
      threaten(state, 'eruption', [...land]);
      strikeDisasters(state, () => 0);
    }
    for (const i of land) {
      const t = state.tiles[i]!;
      expect(t.i).toBeUndefined();
      expect(t.w).toEqual({ i: 'farm', left: 2 });
      expect(t.rs).toBe(RICHEST_SOIL);
      expect(tileYields({ ...t, i: 'farm' }, []).food).toBe(before + RICHEST_SOIL);
    }
    const [first] = state.players[0]!.events.filter((e) => e.type === 'disaster');
    expect(first).toMatchObject({ kind: 'eruption', land: 6, soil: 6, hurt: 0 });
  });

  it('dry out fields for a while', () => {
    const { state } = arena([]);
    settle(state, HERE);
    const i = neighbours(state.grid, HERE)[0]!;
    threaten(state, 'drought', [i]);
    strikeDisasters(state, seededRng(1));
    const turns = state.tiles[i]!.dr!;
    expect(turns).toBeGreaterThan(2);
    expect(tileYields(state.tiles[i]!, []).food).toBe(1);
    syncVision(state);
    expect(viewFor(state, 0).tiles[i]!.dr).toBe(turns);
    for (let n = 0; n < turns; n++) easeDroughts(state);
    expect(state.tiles[i]!.dr).toBeUndefined();
    expect(tileYields(state.tiles[i]!, []).food).toBe(2);
  });

  it('spoil every harvest that the drought was said to last for', () => {
    const [dry, wet] = [1, 0].map((dr) => {
      const { state } = arena([]);
      const home = settle(state, HERE);
      if (dr) for (const i of neighbours(state.grid, HERE)) state.tiles[i]!.dr = dr;
      endTurn(state);
      expect(state.tiles[neighbours(state.grid, HERE)[0]!]!.dr).toBeUndefined();
      return home.food;
    });
    expect(dry).toBeLessThan(wet!);
  });

  it('do not undo the work on something else', () => {
    const { state } = arena([]);
    settle(state, HERE);
    const i = neighbours(state.grid, HERE)[0]!;
    Object.assign(state.tiles[i]!, { i: 'farm', w: { i: 'mine', left: 1 } });
    threaten(state, 'eruption', [i]);
    strikeDisasters(state, () => 0);
    expect(state.tiles[i]!.i).toBeUndefined();
    expect(state.tiles[i]!.w).toEqual({ i: 'mine', left: 1 });
    // A road being laid is finished first, and the repair comes after it.
    Object.assign(state.tiles[i]!, { i: 'farm', w: { i: 'road', left: 1 } });
    threaten(state, 'eruption', [i]);
    strikeDisasters(state, () => 0);
    expect(state.tiles[i]!.w).toEqual({ i: 'road', left: 1, after: { i: 'farm', left: 2 } });
  });

  it('are held off by Levees and Aqueducts', () => {
    for (const [kind, building] of [
      ['flood', 'levees'],
      ['drought', 'aqueduct'],
    ] as const) {
      const { state } = arena([]);
      const home = settle(state, HERE, [building]);
      const land = [...disc(state.grid, HERE, 1)];
      const before = JSON.stringify(state.tiles);
      threaten(state, kind, land);
      strikeDisasters(state, () => 0);
      expect(JSON.stringify(state.tiles)).toBe(before);
      expect(home).toMatchObject({ food: 10, size: 5, hp: 100 });
    }
  });

  it('cost a city something, but never the city', () => {
    const { state } = arena([]);
    const home = settle(state, HERE);
    threaten(state, 'flood', [HERE]);
    strikeDisasters(state, seededRng(1));
    expect(home.food).toBe(5);
    for (let n = 0; n < 9; n++) {
      threaten(state, 'eruption', [HERE]);
      strikeDisasters(state, seededRng(1));
    }
    expect(home).toMatchObject({ hp: 20, size: 3 });
  });

  it('always come after a warning, at fitting places, and leave a hit area alone for a while', () => {
    const s = newMatch(5, 4);
    const rng = seededRng(8);
    const seen = new Set<DisasterKind>();
    for (s.turn = 1; s.turn <= s.turnLimit; s.turn++) {
      strikeDisasters(s, rng);
      const known = new Set(s.disasters!.coming);
      const past = [...s.disasters!.past];
      brewDisasters(s, rng);
      for (const c of s.disasters!.coming) {
        if (known.has(c)) continue;
        seen.add(c.kind);
        expect(s.turn).toBeGreaterThanOrEqual(15);
        expect(c.strikes).toBe(s.turn + DISASTERS[c.kind].warning);
        expect(c.strikes).toBeLessThanOrEqual(s.turnLimit);
        expect(c.tiles.length).toBeGreaterThan(0);
        for (const p of past)
          if (p.turn + 20 > s.turn) expect(distance(s.grid, p.at, c.at)).toBeGreaterThan(6);
        if (c.kind === 'eruption') expect(isVolcano(s.tiles[c.at]!)).toBe(true);
        if (c.kind === 'flood') for (const i of c.tiles) expect(s.tiles[i]!.rv).toBeTruthy();
      }
    }
    expect(seen.size).toBeGreaterThan(4);
  });

  it('come equally often whoever owns the land', () => {
    const pick = (owner: number) => {
      const s = newMatch(5, 4);
      s.turn = 50;
      for (const t of s.tiles) t.o = owner;
      const rng = seededRng(2);
      for (let n = 0; n < 40; n++) brewDisasters(s, rng);
      return s.disasters!.coming;
    };
    expect(pick(0).length).toBeGreaterThan(3);
    expect(pick(3)).toEqual(pick(0));
  });

  it('can be switched off, and then the match has no volcanoes either', () => {
    const s = createMatch({ speed: 'blitz', seats: [], disasters: false }, seededRng(6));
    playTo(s, 40);
    expect(s.disasters).toBeNull();
    expect(viewFor(s, 0).disasters).toBeNull();
    expect(s.tiles.some((t) => t.vo || t.dr || t.rs)).toBe(false);
    expect(s.players.some((p) => p.events.some((e) => e.type.startsWith('disaster')))).toBe(false);
  });

  it('do not change the map or the starts', () => {
    const [on, off] = [true, false].map((disasters) =>
      createMatch({ speed: 'blitz', seats: [], disasters }, seededRng(6)),
    );
    expect(on!.tiles.map(({ vo: _, ...t }) => t)).toEqual(off!.tiles);
    expect(serialize({ ...on!, tiles: [], disasters: null })).toBe(serialize({ ...off!, tiles: [] }));
  });
});

describe('volcanoes', () => {
  it.each(Object.keys(MAP_TYPES) as MapTypeId[])('stand on mountains away from every start on %s', (type) => {
    let found = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const s = createMatch(
        { speed: 'blitz', seats: [], world: { type, size: 'standard' } },
        seededRng(seed),
      );
      const starts = Object.values(s.units).filter((u) => u.type === 'settler');
      const names = s.tiles.flatMap((t) => (t.vo ? [t.vo] : []));
      expect(new Set(names).size).toBe(names.length);
      s.tiles.forEach((t, i) => {
        if (!t.vo) return;
        found++;
        expect(t.t).toBe('mountain');
        for (const u of starts) expect(distance(s.grid, u.at, i)).toBeGreaterThanOrEqual(5);
      });
    }
    expect(found).toBeGreaterThan(3);
  });
  it('have a source for every story', () => {
    for (const d of [...Object.values(VOLCANOES), ...Object.values(DISASTERS)]) {
      expect(d.story.length).toBeGreaterThan(40);
      expect(d.source).toMatch(/^https:/);
    }
    expect(FIERY_WONDERS).not.toContain('kilimanjaro');
  });
});

describe('what players learn of disasters', () => {
  const far = HERE + 20;

  it('shows a warning only to those who see the place, and only the part they see', () => {
    const { state } = arena([{ type: 'warrior', owner: 0, at: HERE }]);
    const near = [...disc(state.grid, HERE, 1)];
    threaten(state, 'blizzard', [...near, far], state.turn + 1);
    expect(viewFor(state, 0).disasters).toEqual([{ kind: 'blizzard', tiles: near, strikes: state.turn + 1 }]);
    expect(viewFor(state, 1).disasters).toEqual([]);
  });

  it('does not change a view when a disaster out of sight is on its way', () => {
    const s = newMatch(5);
    playTo(s, 60);
    s.disasters!.coming = [];
    const before = JSON.stringify(viewFor(s, 0));
    const hidden = viewFor(s, 0).tiles.flatMap((t, i) => (t?.v ? [] : [i]));
    s.disasters!.coming = [
      { kind: 'flood', at: hidden[0]!, tiles: hidden, strikes: s.turn } satisfies Coming,
    ];
    s.disasters!.past = [{ at: hidden[0]!, turn: s.turn - 1 }];
    for (const i of hidden) Object.assign(s.tiles[i]!, { dr: 4, rs: 2 });
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
  });

  it("reports a country's own losses and nobody else's", () => {
    const { state } = arena([
      { type: 'warrior', owner: 0, at: HERE },
      { type: 'warrior', owner: 1, at: HERE + 1 },
      { type: 'warrior', owner: 1, at: far },
    ]);
    threaten(state, 'hurricane', [HERE, HERE + 1, far]);
    strikeDisasters(state, seededRng(1));
    const news = (seat: number) => state.players[seat]!.events.filter((e) => e.type === 'disaster');
    expect(news(0)).toEqual([
      {
        type: 'disaster',
        turn: state.turn,
        kind: 'hurricane',
        at: HERE,
        tiles: [HERE, HERE + 1],
        hurt: 1,
        land: 0,
        soil: 0,
        cities: [],
      },
    ]);
    expect(news(1)[0]).toMatchObject({ hurt: 2, tiles: [HERE, HERE + 1, far] });
    expect(news(2)).toEqual([]);
  });

  it('makes bots step aside, and only from what they were warned of', () => {
    const { state } = arena([{ type: 'swordsman', owner: 0, at: HERE }]);
    const eye = [...disc(state.grid, HERE, 1)].slice(0, 3);
    threaten(state, 'eruption', eye);
    const order = planTurn(viewFor(state, 0), seededRng(1), 'cover').find(
      (a) => a.type === 'order' && a.unit === 'u0',
    );
    expect(order).toMatchObject({ order: { do: 'move' } });
    const to = (order as { order: { to: number } }).order.to;
    expect(eye).not.toContain(to);
  });

  it('does not make bots give up a siege', () => {
    const { state } = arena([{ type: 'swordsman', owner: 0, at: HERE }]);
    war(state, 0, 1);
    threaten(state, 'eruption', [...disc(state.grid, HERE, 1)].slice(0, 3));
    const stays = () => {
      syncVision(state);
      const m = createMind(viewFor(state, 0), seededRng(1), 'cover');
      takeShelter(m);
      return m.free(m.army[0]!);
    };
    expect(stays()).toBe(false);
    state.cities.foe = { ...city('foe', 1, HERE + 2), size: 3 };
    expect(stays()).toBe(true);
  });
});
