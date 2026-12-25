import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import { unitStrength } from '../src/combat.ts';
import {
  type Camp,
  disc,
  FLANK,
  findPath,
  flankBonus,
  type GameState,
  IN_FORT,
  IN_TRENCH,
  inTrench,
  isHeld,
  MOVE_PARTS,
  neighbours,
  type Order,
  parseAction,
  previewFight,
  RAIDERS,
  seededRng,
  serialize,
  type TechId,
  TRENCH_TURNS,
  UNITS,
  type UnitTypeId,
  viewFor,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

const to = (at: number): Order => ({ do: 'move', to: at });
/** Average damage a target takes over many rolls of the dice. */
const hurt = (scene: () => { state: GameState; id: string }): number => {
  let sum = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { state, id } = scene();
    endTurn(state, seededRng(seed));
    sum += 100 - (state.units[id]?.hp ?? 0);
  }
  return sum / 20;
};
/** The six tiles around a place in the middle of the map, in order. */
const ring = (at: number) => neighbours(arena([]).state.grid, at);
const MID = 1000;

describe('flanking', () => {
  const attack = (helpers: number[], change?: (s: GameState) => void) => () => {
    const around = ring(MID);
    const { state } = arena([
      { type: 'warrior', owner: 1, at: MID },
      { type: 'warrior', owner: 0, at: around[0]!, order: to(MID) },
      ...helpers.map((n) => ({ type: 'warrior' as const, owner: 0, at: around[n]! })),
    ]);
    war(state, 0, 1);
    change?.(state);
    return { state, id: 'u0' };
  };
  it('makes an attack stronger when a friend stands on another side', () => {
    const alone = hurt(attack([]));
    const flanked = hurt(attack([3]));
    expect(flanked).toBeGreaterThan(alone * 1.1);
    expect(hurt(attack([2, 4]))).toBeGreaterThan(flanked * 1.1);
  });
  it('needs another side: a friend right beside the attacker adds nothing', () => {
    const near = neighbours(arena([]).state.grid, ring(MID)[0]!);
    const beside = ring(MID).findIndex((i, n) => n && near.includes(i));
    expect(hurt(attack([beside]))).toBe(hurt(attack([])));
  });
  it('does not work against a fort', () => {
    const fort = (s: GameState) => Object.assign(s.tiles[MID]!, { i: 'fort' });
    expect(hurt(attack([3], fort))).toBe(hurt(attack([], fort)));
  });
  it('counts an ally only if it is their war too', () => {
    const ally = (joined: boolean) => (s: GameState) => {
      s.units.u2!.owner = 2;
      s.pacts.push({ pair: [0, 2], kind: 'alliance', since: 1 });
      if (joined) war(s, 1, 2);
    };
    const alone = hurt(attack([]));
    expect(hurt(attack([3], ally(false)))).toBe(alone);
    expect(hurt(attack([3], ally(true)))).toBeGreaterThan(alone * 1.1);
    for (const joined of [true, false]) {
      const { state } = attack([3], ally(joined))();
      const view = viewFor(state, 0);
      expect(previewFight(view, view.units.find((u) => u.id === 'u1')!, MID)!.flank).toBe(joined ? 1 : 0);
    }
  });
  it('is in the preview, unless the friend is leaving', () => {
    const { state } = attack([3])();
    const look = () => {
      const view = viewFor(state, 0);
      return previewFight(view, view.units.find((u) => u.id === 'u1')!, MID)!;
    };
    expect(look().flank).toBe(1);
    const { dealt } = look();
    act(state, 0, { type: 'order', unit: 'u2', order: to(1100) });
    expect(look().flank).toBe(0);
    expect(look().dealt[0]).toBeLessThan(dealt[0]);
    expect(flankBonus(1)).toBe(1 + FLANK / 100);
  });
  it('is told to both sides afterwards', () => {
    const { state } = attack([3])();
    endTurn(state);
    for (const seat of [0, 1])
      expect(state.players[seat]!.events.find((e) => e.type === 'fight')).toMatchObject({ flank: true });
  });
});

describe('holding the line', () => {
  /** Sends a unit along a row past an enemy that stands beside the way. */
  const pass = (type: UnitTypeId, guard: UnitTypeId | null, enemies = true) => {
    const { state, unit } = arena([
      { type, owner: 0, at: MID, order: to(MID + 4) },
      ...(guard ? [{ type: guard, owner: 1, at: ring(MID + 2)[1]! }] : []),
    ]);
    if (enemies) war(state, 0, 1);
    // A corridor, so that nobody can go around. Mountains on both sides leave the way and the guard free.
    const way = [0, 1, 2, 3, 4].map((n) => MID + n);
    for (const at of way)
      for (const n of neighbours(state.grid, at))
        if (!way.includes(n) && !(guard && n === unit[1]!.at)) state.tiles[n]!.t = 'mountain';
    syncVision(state);
    return { state, u: unit[0]! };
  };
  it('stops whoever comes beside an enemy soldier, who goes on next turn', () => {
    const free = pass('horseman', null);
    endTurn(free.state);
    expect(free.u.at).toBe(MID + UNITS.horseman.moves);
    const held = pass('horseman', 'warrior');
    endTurn(held.state);
    const first = held.u.at;
    expect(first).toBeLessThan(free.u.at);
    expect(held.u.order).toEqual(to(MID + 4));
    endTurn(held.state);
    expect(held.u.at).toBe(first + 1);
  });
  it('lets Scouts through, and anyone at peace', () => {
    const scout = pass('scout', 'warrior');
    endTurn(scout.state);
    expect(scout.u.at).toBe(MID + UNITS.scout.moves);
    const calm = pass('horseman', 'warrior', false);
    endTurn(calm.state);
    expect(calm.u.at).toBe(MID + UNITS.horseman.moves);
  });
  it('is not held by raiders it has paid, while others still are', () => {
    const past = (paid: boolean) => {
      const { state, u } = pass('horseman', 'warrior', false);
      const guard = Object.values(state.units).find((x) => x.id === 'u1')!;
      const camp: Camp = { at: 5, ready: 99, ...(paid ? { truces: { 0: state.turn + 9 } } : {}) };
      state.camps = [camp];
      Object.assign(guard, { owner: RAIDERS, camp: camp.at });
      syncVision(state);
      expect(isHeld(state, { ...u, at: MID + 2 })).toBe(!paid);
      endTurn(state);
      return u.at;
    };
    expect(past(true)).toBe(MID + UNITS.horseman.moves);
    expect(past(false)).toBeLessThan(MID + UNITS.horseman.moves);
  });
  it('is not held by Scouts or Workers', () => {
    for (const guard of ['scout', 'worker'] as const) {
      const { state, u } = pass('horseman', guard);
      endTurn(state);
      expect(u.at, guard).toBe(MID + UNITS.horseman.moves);
    }
  });
  it('never keeps anyone from attacking', () => {
    const { state } = arena([
      { type: 'horseman', owner: 0, at: MID, order: to(MID + 2) },
      { type: 'warrior', owner: 1, at: MID + 2 },
    ]);
    war(state, 0, 1);
    endTurn(state);
    expect(state.players[0]!.events.some((e) => e.type === 'fight')).toBe(true);
  });
  it('leads units around a line they can see, if that is quicker', () => {
    const { state, unit } = arena([
      { type: 'horseman', owner: 0, at: MID, order: to(MID + 3) },
      { type: 'warrior', owner: 1, at: ring(MID + 1)[1]! },
    ]);
    war(state, 0, 1);
    endTurn(state);
    // Straight ahead it would stop after one step.
    expect(unit[0]!.at).not.toBe(MID + 1);
  });
  it('does not go around where a unit would end its turn anyway', () => {
    const { state } = arena([]);
    const mover = { def: UNITS.warrior, techs: [] as TechId[] };
    const way = (held: number, moves: number) =>
      findPath({
        grid: state.grid,
        tile: (i) => state.tiles[i]!,
        mover,
        from: MID,
        to: MID + 4,
        line: { held: new Set([held]), cost: moves * MOVE_PARTS, attack: false },
      })!;
    expect(way(MID + 2, 2)).toHaveLength(4);
    // Stopping after the first of three moves wastes two, so going around is quicker.
    expect(way(MID + 1, 3)).not.toContain(MID + 1);
  });
});

describe('trenches', () => {
  const dugIn = (type: UnitTypeId = 'warrior', owner = 1) => {
    const made = arena([
      { type, owner, at: MID, order: { do: 'fortify' } },
      { type: 'warrior', owner: 0, at: MID + 2 },
    ]);
    if (owner === 1) war(made.state, 0, 1);
    return made;
  };
  it('are ready after two turns of digging in, and gone after a move', () => {
    const { state, unit } = dugIn();
    const [u] = unit;
    for (let n = 1; n <= TRENCH_TURNS + 1; n++) {
      endTurn(state);
      expect(u!.dug).toBe(Math.min(n, TRENCH_TURNS));
    }
    expect(inTrench(u!)).toBe(true);
    act(state, 1, { type: 'order', unit: 'u0', order: to(MID - 1) });
    expect(u!.dug).toBe(TRENCH_TURNS);
    endTurn(state);
    expect(u!.dug).toBeUndefined();
  });
  it('are no use to riders, raiders and units in a city or fort', () => {
    for (const [type, owner] of [
      ['horseman', 1],
      ['warrior', RAIDERS],
    ] as const) {
      const { state, unit } = dugIn(type, owner);
      endTurn(state);
      expect(unit[0]!.dug).toBeUndefined();
    }
    const town = dugIn();
    town.state.cities.a = city('a', 1, MID);
    endTurn(town.state);
    expect(town.unit[0]!.dug).toBeUndefined();
    const fort = dugIn();
    fort.state.tiles[MID]!.i = 'fort';
    endTurn(fort.state);
    expect(fort.unit[0]!.dug).toBeUndefined();
  });
  it('shelter better than digging in, and a fort better still, but they never add up', () => {
    const power = (more: { dug?: number; fort?: true; order?: Order }) => {
      const { state, unit } = dugIn();
      Object.assign(unit[0]!, { order: more.order ?? null, ...(more.dug ? { dug: more.dug } : {}) });
      if (more.fort) state.tiles[MID]!.i = 'fort';
      return unitStrength(state, unit[0]!, 'defend');
    };
    const plain = power({});
    expect(power({ dug: 1 })).toBe(plain);
    expect(power({ order: { do: 'fortify' } })).toBeCloseTo(plain * 1.25);
    expect(power({ dug: 2 })).toBeCloseTo(plain * IN_TRENCH);
    expect(power({ dug: 2, order: { do: 'fortify' }, fort: true })).toBeCloseTo(plain * IN_FORT);
  });
  it('are seen by rivals only once they are finished, and never change during a turn', () => {
    const { state } = dugIn();
    const seen = () => viewFor(state, 0).units.find((u) => u.id === 'u0')!;
    endTurn(state);
    expect(seen()).not.toHaveProperty('dug');
    expect(viewFor(state, 1).units.find((u) => u.id === 'u0')).toMatchObject({ dug: 1 });
    endTurn(state);
    expect(seen()).toMatchObject({ dug: TRENCH_TURNS });
    const before = JSON.stringify(viewFor(state, 0));
    expect(act(state, 1, { type: 'order', unit: 'u0', order: to(MID - 1) }).ok).toBe(true);
    expect(JSON.stringify(viewFor(state, 0))).toBe(before);
  });
});

describe('forts', () => {
  const site = (tile: object = { o: 0 }) => {
    const { state, unit } = arena([{ type: 'worker', owner: 0, at: MID }]);
    Object.assign(state.tiles[MID]!, tile);
    state.players[0]!.techs.push('mining', 'masonry');
    syncVision(state);
    return { state, u: unit[0]! };
  };
  const build = { type: 'order', unit: 'u0', order: { do: 'improve', what: 'fort' } } as const;
  it('can be built on own land and on nobody’s, with Masonry, but not on a resource', () => {
    expect(parseAction(build)).toEqual(build);
    expect(act(site().state, 0, build).ok).toBe(true);
    expect(act(site({ f: 'forest', h: 1 }).state, 0, build).ok).toBe(true);
    expect(act(site({ o: 1 }).state, 0, build).ok).toBe(false);
    expect(act(site({ o: 0, r: 'marble' }).state, 0, build).ok).toBe(false);
    const { state } = site();
    state.players[0]!.techs = ['mining'];
    expect(act(state, 0, build).ok).toBe(false);
    // Nothing else may be built outside the country.
    const farm = { type: 'order', unit: 'u0', order: { do: 'improve', what: 'farm' } } as const;
    expect(act(site({}).state, 0, farm).ok).toBe(false);
  });
  it('follows the rules of a turn', () => {
    const { state } = site();
    const before = serialize(state);
    expect(act(state, 1, build)).toEqual({ ok: false, error: 'not-yours' });
    expect(serialize(state)).toBe(before);
    act(state, 0, { type: 'confirm' });
    expect(act(state, 0, build)).toEqual({ ok: false, error: 'already-confirmed' });
  });
  it('is finished on nobody’s land too, and seen by others only when they are near', () => {
    const { state } = site({});
    act(state, 0, build);
    const hidden = JSON.stringify(viewFor(state, 1));
    expect(viewFor(state, 1).tiles[MID]).toBeNull();
    for (let n = 0; n < 5; n++) endTurn(state);
    expect(state.tiles[MID]!.i).toBe('fort');
    expect(hidden).not.toContain('"fort"');
    expect(viewFor(state, 1).tiles[MID]).toBeNull();
    expect(viewFor(state, 0).tiles[MID]).toMatchObject({ i: 'fort' });
  });
  it('can be wrecked, with loot only on an enemy’s land', () => {
    const wreck = (o?: number) => {
      const { state } = arena([{ type: 'warrior', owner: 0, at: MID, order: { do: 'pillage' } }]);
      Object.assign(state.tiles[MID]!, { i: 'fort', ...(o === undefined ? {} : { o }) });
      war(state, 0, 1);
      const { gold } = state.players[0]!;
      endTurn(state);
      return { gone: !state.tiles[MID]!.i, loot: state.players[0]!.gold > gold };
    };
    expect(wreck(1)).toEqual({ gone: true, loot: true });
    expect(wreck()).toEqual({ gone: true, loot: false });
    expect(wreck(0).gone).toBe(false);
  });
});

describe('bots at a border', () => {
  /** A city of the bot with a rival's nearby, and a fort between them. */
  const border = (units: Parameters<typeof arena>[0], tile: object) => {
    const { state } = arena(units);
    for (const c of [city('c0', 0, MID), city('c1', 1, MID + 7)]) state.cities[c.id] = c;
    // The bot has to know of the other city.
    state.units.eye = { ...state.units.home0!, id: 'eye', type: 'scout', at: MID + 6 };
    for (const i of disc(state.grid, MID, 3)) state.tiles[i]!.o = 0;
    Object.assign(state.tiles[MID + 2]!, tile);
    state.players[0]!.techs = ['masonry'];
    state.bots = 'hard';
    war(state, 0, 1);
    syncVision(state);
    return planTurn(viewFor(state, 0), seededRng(1), 'play');
  };
  it('finish a fort that a Worker had to leave', () => {
    const plan = border(
      [
        { type: 'worker', owner: 0, at: MID + 2 },
        { type: 'worker', owner: 0, at: MID - 1 },
      ],
      { w: { i: 'fort', left: 3 } },
    );
    expect(plan).toContainEqual({ type: 'order', unit: 'u0', order: { do: 'improve', what: 'fort' } });
  });
  it('send a healthy soldier to an empty fort, even if a hurt one is closer', () => {
    const plan = border(
      [
        { type: 'warrior', owner: 0, at: MID },
        { type: 'warrior', owner: 0, at: MID + 1, hp: 20 },
        { type: 'warrior', owner: 0, at: MID - 1 },
        { type: 'warrior', owner: 0, at: MID - 1 },
        { type: 'warrior', owner: 0, at: MID - 2 },
        { type: 'warrior', owner: 0, at: MID - 3 },
      ],
      { i: 'fort' },
    );
    const sent = plan.filter((a) => a.type === 'order' && a.order?.do === 'move' && a.order.to === MID + 2);
    expect(sent).toHaveLength(1);
    expect(sent[0]).not.toMatchObject({ unit: 'u1' });
  });
});
