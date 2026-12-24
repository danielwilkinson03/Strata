import { describe, expect, it } from 'vitest';
import {
  type GameState,
  type Order,
  PERK_IDS,
  PERKS,
  previewFight,
  RAIDERS,
  seededRng,
  supplyOf,
  TECHS,
  type TechId,
  UNIT_IDS,
  UNITS,
  type UnitTypeId,
  upgradeOffer,
  upgradesOf,
  viewFor,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { landSoldiers } from '../src/world/raiders.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

const order = (unit: string, o: Order | null) => ({ type: 'order', unit, order: o }) as const;
const own = (s: GameState, seat: number, at: number, more: object = {}) =>
  Object.assign(s.tiles[at]!, { o: seat, ...more });
const eventsOf = (s: GameState, seat: number, type: string) =>
  s.players[seat]!.events.filter((e) => e.type === type);

describe('unit list', () => {
  it('always upgrades to something stronger that comes no earlier', () => {
    for (const id of UNIT_IDS) {
      const best = (u: UnitTypeId) =>
        Math.max(UNITS[u].strength, UNITS[u].ranged?.strength ?? 0, UNITS[u].nuke?.blast ?? 0);
      for (const next of upgradesOf(id).slice(0, 1)) {
        expect(best(next), `${id} to ${next}`).toBeGreaterThan(best(id));
        expect(UNITS[next].domain).toBe(UNITS[id].domain);
        expect(UNITS[next].cost).toBeGreaterThan(UNITS[id].cost);
      }
    }
  });
  it('gives every fighting role promotions to choose from', () => {
    for (const id of UNIT_IDS) {
      const { kind, nuke, role } = UNITS[id];
      if (kind === 'civilian' || nuke) continue;
      expect(PERK_IDS.filter((p) => PERKS[p].roles.includes(role)).length, id).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('strategic resources', () => {
  const horses = () => {
    const { state } = arena([]);
    state.players[0]!.techs.push('animal-husbandry', 'pottery', 'wheel');
    state.cities.a = city('a', 0, 1000);
    own(state, 0, 1001, { r: 'horses' });
    return state;
  };
  it('offers units only while there is enough of what they run on', () => {
    const s = horses();
    const make = () => act(s, 0, { type: 'produce', city: 'a', item: 'unit:chariot' }).ok;
    expect(make()).toBe(false);
    s.tiles[1001]!.i = 'pasture';
    expect(make()).toBe(true);
    for (let i = 0; i < 3; i++) {
      const { state } = arena([{ type: 'chariot', owner: 0, at: 1100 + i }]);
      s.units[`c${i}`] = { ...state.units.u0!, id: `c${i}` };
    }
    expect(supplyOf(s, 0).horses).toEqual({ have: 3, used: 3 });
    expect(make()).toBe(false);
  });
  it('stops work and says why when the source is lost, but keeps what was made', () => {
    const s = horses();
    s.tiles[1001]!.i = 'pasture';
    act(s, 0, { type: 'produce', city: 'a', item: 'unit:chariot' });
    s.cities.a!.stock = { 'unit:chariot': 20 };
    delete s.tiles[1001]!.i;
    endTurn(s);
    expect(s.cities.a!.making).toBeNull();
    expect(s.cities.a!.stock['unit:chariot']).toBe(20);
    expect(eventsOf(s, 0, 'no-supply')).toHaveLength(1);
  });
  it('weakens units whose country has run short', () => {
    const fight = (r?: 'horses') => {
      const { state, unit } = arena([
        { type: 'knight', owner: 0, at: 1000, order: { do: 'move', to: 1001 } },
        { type: 'pikeman', owner: 1, at: 1001 },
      ]);
      war(state, 0, 1);
      state.players[0]!.techs.push('animal-husbandry');
      if (r) own(state, 0, 1500, { r, i: 'pasture' });
      endTurn(state);
      return unit[1]!.hp;
    };
    expect(fight('horses')).toBeLessThan(fight());
  });
});

describe('experience', () => {
  it('trains units that fight, and applies a promotion only when the turn ends', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'scout', owner: 1, at: 1001 },
    ]);
    const [mine] = unit;
    const pick = (perk: 'shock' | 'assault' | 'accuracy') =>
      act(state, 0, { type: 'promote', unit: 'u0', perk });
    expect(pick('assault').ok).toBe(false);
    mine!.xp = 10;
    expect(pick('shock').ok).toBe(false);
    expect(pick('accuracy').ok).toBe(false);
    expect(act(state, 1, { type: 'promote', unit: 'u0', perk: 'assault' })).toEqual({
      ok: false,
      error: 'not-yours',
    });
    const before = JSON.stringify(viewFor(state, 1));
    expect(pick('assault').ok).toBe(true);
    expect(JSON.stringify(viewFor(state, 1))).toBe(before);
    expect(mine!.perks).toEqual([]);
    act(state, 0, { type: 'confirm' });
    expect(pick('assault')).toEqual({ ok: false, error: 'already-confirmed' });
    endTurn(state);
    expect(mine).toMatchObject({ perks: ['assault'], pick: null });
    expect(pick('shock').ok).toBe(false);
    expect(viewFor(state, 1).units.find((u) => u.id === 'u0')).not.toHaveProperty('xp');
  });
  it('earns experience on both sides of a fight', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: 1000, order: { do: 'move', to: 1001 } },
      { type: 'warrior', owner: 1, at: 1001 },
    ]);
    war(state, 0, 1);
    endTurn(state);
    for (const u of unit) expect(u.xp).toBeGreaterThan(0);
  });
});

describe('upgrades', () => {
  const ready = (gold: number) => {
    const made = arena([
      { type: 'archer', owner: 0, at: 1000 },
      { type: 'archer', owner: 0, at: 1002 },
    ]);
    const { state } = made;
    state.players[0]!.techs.push('guilds');
    state.players[0]!.gold = gold;
    own(state, 0, 1000);
    own(state, 0, 1002);
    return made;
  };
  it('costs gold, keeps experience and happens when the turn ends', () => {
    const { state, unit } = ready(100);
    unit[0]!.xp = 12;
    unit[0]!.perks = ['cover'];
    expect(act(state, 0, order('u0', { do: 'upgrade', into: 'crossbowman' })).ok).toBe(true);
    expect(unit[0]!.type).toBe('archer');
    endTurn(state);
    expect(unit[0]).toMatchObject({ type: 'crossbowman', xp: 12, perks: ['cover'], order: null });
    expect(state.players[0]!.gold).toBeLessThan(50);
  });
  it('never promises the same gold twice, and needs your own land', () => {
    const { state } = ready(100);
    expect(act(state, 0, order('u0', { do: 'upgrade', into: 'crossbowman' })).ok).toBe(true);
    expect(act(state, 0, order('u1', { do: 'upgrade', into: 'crossbowman' }))).toEqual({
      ok: false,
      error: 'too-poor',
    });
    delete state.tiles[1000]!.o;
    expect(act(state, 0, order('u0', { do: 'upgrade', into: 'crossbowman' }))).toEqual({
      ok: false,
      error: 'not-allowed',
    });
    endTurn(state);
    expect(eventsOf(state, 0, 'upgrade-failed')).toHaveLength(1);
    expect(state.players[0]!.gold).toBeGreaterThanOrEqual(80);
  });
});

describe('upgrades that need a resource', () => {
  it('are refused once the resource is promised to another', () => {
    const { state } = arena([
      { type: 'cavalry', owner: 0, at: 1000 },
      { type: 'cavalry', owner: 0, at: 1002 },
      { type: 'tank', owner: 0, at: 1004 },
      { type: 'tank', owner: 0, at: 1006 },
    ]);
    Object.assign(state.players[0]!, { gold: 9999 }).techs.push('combustion');
    own(state, 0, 1100, { r: 'oil', i: 'mine' });
    for (const t of [1000, 1002]) own(state, 0, t);
    expect(act(state, 0, order('u0', { do: 'upgrade', into: 'tank' })).ok).toBe(true);
    expect(act(state, 0, order('u1', { do: 'upgrade', into: 'tank' }))).toEqual({
      ok: false,
      error: 'not-allowed',
    });
  });
  it('give each unit exactly what it was offered, whoever was asked first', () => {
    const { state, unit } = arena([
      { type: 'galleon', owner: 0, at: 1000 },
      { type: 'galleon', owner: 0, at: 1002 },
      { type: 'tank', owner: 0, at: 1004 },
      { type: 'tank', owner: 0, at: 1006 },
    ]);
    Object.assign(state.players[0]!, { gold: 9999 }).techs.push('combustion', 'bulk-steel', 'steam-power');
    own(state, 0, 1100, { r: 'oil', i: 'mine' });
    own(state, 0, 1101, { r: 'coal', i: 'mine' });
    for (const t of [1000, 1002]) own(state, 0, t);
    syncVision(state);
    for (const [id, into] of [
      ['u1', 'destroyer'],
      ['u0', 'ironclad'],
    ] as const) {
      const v = viewFor(state, 0);
      expect(upgradeOffer(v, v.units.find((u) => u.id === id)!)!.to).toBe(into);
      expect(act(state, 0, order(id, { do: 'upgrade', into })).ok).toBe(true);
    }
    endTurn(state);
    expect(unit.slice(0, 2).map((u) => u.type)).toEqual(['ironclad', 'destroyer']);
  });
  it('cannot use gold already promised to a town, or the other way round', () => {
    const { state } = arena([{ type: 'archer', owner: 0, at: 1000 }]);
    state.players[0]!.techs.push('guilds');
    state.players[0]!.gold = 100;
    own(state, 0, 1000);
    state.towns = [
      { id: 'samarkand', owner: 101, city: 't', met: [0], standing: [0, 0, 0, 0, 0], ally: null },
    ];
    state.cities.t = city('t', 101, 1200);
    const upgrade = order('u0', { do: 'upgrade', into: 'crossbowman' });
    const gift = (gold: number) => ({ type: 'gift', town: 101, gold }) as const;
    expect(act(state, 0, gift(100)).ok).toBe(true);
    expect(act(state, 0, upgrade)).toEqual({ ok: false, error: 'too-poor' });
    act(state, 0, gift(0));
    expect(act(state, 0, upgrade).ok).toBe(true);
    expect(act(state, 0, gift(100)).ok).toBe(false);
    expect(act(state, 0, gift(20)).ok).toBe(true);
  });
});

describe('sieges', () => {
  const siege = (attackers: number, buildings: 'walls'[] = []) => {
    const around = [999, 1001, 944, 1056];
    const { state, unit } = arena(
      around.slice(0, attackers).map((at) => ({ type: 'warrior' as const, owner: 0, at })),
    );
    war(state, 0, 1);
    state.cities.a = { ...city('a', 1, 1000), hp: 50, buildings };
    for (const t of [1000, 1001, 999]) own(state, 1, t, { c: 'a' });
    syncVision(state);
    return { state, unit };
  };
  it('stops a surrounded city from repairing itself', () => {
    const calm = siege(1).state;
    endTurn(calm);
    expect(calm.cities.a!.hp).toBeGreaterThan(50);
    const held = siege(3).state;
    endTurn(held);
    expect(held.cities.a!.hp).toBe(50);
  });
  it('lets a city with walls shoot back, but not one without', () => {
    for (const [buildings, hurt] of [
      [[], false],
      [['walls'], true],
    ] as const) {
      const { state, unit } = siege(1, [...buildings]);
      endTurn(state);
      expect(unit[0]!.hp < 100).toBe(hurt);
    }
  });
  it('keeps citizens off land an enemy stands on', () => {
    const { state } = siege(2);
    const food = () => viewFor(state, 1).cities.find((c) => c.id === 'a')!.own!.yields.food;
    state.cities.a!.size = 3;
    const during = food();
    state.wars = {};
    expect(food()).toBeGreaterThan(during);
  });
  it('lets soldiers wreck enemy land for gold, only during war', () => {
    const { state, unit } = siege(2);
    state.tiles[1001]!.i = 'farm';
    const id = unit.find((u) => u.at === 1001)!.id;
    const gold = state.players[0]!.gold;
    expect(act(state, 0, order(id, { do: 'pillage' })).ok).toBe(true);
    endTurn(state);
    expect(state.tiles[1001]!.i).toBeUndefined();
    expect(state.players[0]!.gold).toBeGreaterThan(gold);
    expect(eventsOf(state, 1, 'lost-land')).toHaveLength(1);
    state.tiles[1001]!.i = 'farm';
    state.wars = {};
    expect(act(state, 0, order(id, { do: 'pillage' }))).toEqual({ ok: false, error: 'not-allowed' });
  });
  it('makes siege weapons much better than archers of the same strength against a city', () => {
    const { state, unit } = arena([{ type: 'catapult', owner: 0, at: 1002 }]);
    war(state, 0, 1);
    state.cities.a = city('a', 1, 1000);
    syncVision(state);
    const hit = () =>
      previewFight(viewFor(state, 0), viewFor(state, 0).units.find((u) => u.id === 'u0')!, 1000)!;
    const siegeHit = hit().dealt[0];
    unit[0]!.type = 'archer';
    expect(siegeHit).toBeGreaterThan(hit().dealt[0] * 1.5);
  });
});

describe('ships', () => {
  const sea = (units: Parameters<typeof arena>[0]) => {
    const made = arena(units);
    for (const t of made.state.tiles) t.t = 'coast';
    for (const id of ['home0', 'home1', 'home2', 'home3', 'home4']) made.state.units[id]!.hp = 100;
    for (const p of made.state.players) p.techs.push('sailing');
    syncVision(made.state);
    return made;
  };
  it('hides submarines until something is close, without giving them away', () => {
    const { state, unit } = sea([
      { type: 'submarine', owner: 1, at: 1002 },
      { type: 'battleship', owner: 0, at: 1000 },
    ]);
    war(state, 0, 1);
    const sees = () => viewFor(state, 0).units.some((u) => u.id === 'u0');
    expect(sees()).toBe(false);
    const shoot = order('u1', { do: 'shoot', to: 1002 });
    expect(act(state, 0, shoot)).toEqual({ ok: false, error: 'no-target' });
    const move = act(state, 0, order('u1', { do: 'move', to: 1002 }));
    unit[0]!.at = 1500;
    expect(act(state, 0, shoot)).toEqual({ ok: false, error: 'no-target' });
    expect(act(state, 0, order('u1', { do: 'move', to: 1002 }))).toEqual(move);
    unit[0]!.at = 1002;
    unit[1]!.type = 'destroyer';
    expect(sees()).toBe(true);
    unit[1]!.type = 'battleship';
    unit[1]!.at = 1001;
    expect(sees()).toBe(true);
  });
  it('lets a ship escort soldiers on the same tile and take the blow for them', () => {
    const { state, unit } = sea([
      { type: 'galleon', owner: 0, at: 1000, order: { do: 'move', to: 1001 } },
      { type: 'warrior', owner: 0, at: 1002, order: { do: 'move', to: 1001 } },
      { type: 'trireme', owner: 1, at: 1003 },
    ]);
    war(state, 0, 1);
    endTurn(state);
    expect(unit.slice(0, 2).map((u) => u.at)).toEqual([1001, 1001]);
    expect(act(state, 1, order('u2', { do: 'move', to: 1001 })).ok).toBe(true);
    endTurn(state);
    expect(unit[1]!.hp).toBe(100);
    expect(unit[0]!.hp).toBeLessThan(100);
  });
  it('can wear a coastal city down but never take it', () => {
    const { state } = arena([{ type: 'destroyer', owner: 0, at: 1001 }]);
    war(state, 0, 1);
    state.tiles[1001]!.t = 'coast';
    state.cities.a = { ...city('a', 1, 1000), hp: 1 };
    syncVision(state);
    expect(act(state, 0, order('u0', { do: 'move', to: 1000 })).ok).toBe(true);
    endTurn(state);
    expect(state.cities.a).toMatchObject({ owner: 1 });
    expect(state.units.u0!.at).toBe(1001);
  });
});

describe('aircraft', () => {
  const sky = (more: Parameters<typeof arena>[0] = []) => {
    const made = arena([
      { type: 'bomber', owner: 0, at: 1000 },
      { type: 'infantry', owner: 1, at: 1004 },
      ...more,
    ]);
    made.state.cities.a = city('a', 0, 1000);
    made.state.cities.b = city('b', 0, 1010);
    war(made.state, 0, 1);
    syncVision(made.state);
    return made;
  };
  it('strike from afar and stay at their base', () => {
    const { state, unit } = sky();
    expect(act(state, 0, order('u0', { do: 'shoot', to: 1004 })).ok).toBe(true);
    endTurn(state);
    expect(unit[1]!.hp).toBeLessThan(100);
    expect(unit[0]).toMatchObject({ at: 1000, hp: 100 });
  });
  it('are met by fighters on patrol and anti-air guns, and not by fighters at rest', () => {
    for (const [guard, how, hurt] of [
      ['fighter', { do: 'patrol' }, true],
      ['fighter', null, false],
      ['anti-air-gun', null, true],
    ] as const) {
      const { state, unit } = sky([{ type: guard, owner: 1, at: 1005, ...(how ? { order: how } : {}) }]);
      state.cities.c = city('c', 1, 1005);
      syncVision(state);
      act(state, 0, order('u0', { do: 'shoot', to: 1004 }));
      endTurn(state);
      expect(unit[0]!.hp < 100, guard).toBe(hurt);
    }
  });
  it('never drop anything once shot down', () => {
    const { state, unit } = sky([{ type: 'missile-launcher', owner: 1, at: 1005 }]);
    unit[0]!.hp = 5;
    act(state, 0, order('u0', { do: 'shoot', to: 1004 }));
    endTurn(state);
    expect(state.units.u0).toBeUndefined();
    expect(unit[1]!.hp).toBe(100);
  });
  it('move only between their own cities and carriers with room', () => {
    const { state, unit } = sky([
      { type: 'carrier', owner: 0, at: 1003 },
      { type: 'atomic-bomb', owner: 0, at: 1000 },
    ]);
    state.tiles[1003]!.t = state.tiles[1002]!.t = 'coast';
    expect(act(state, 0, order('u0', { do: 'move', to: 1006 }))).toEqual({
      ok: false,
      error: 'cannot-reach',
    });
    expect(act(state, 0, order('u3', { do: 'move', to: 1003 }))).toEqual({
      ok: false,
      error: 'cannot-reach',
    });
    expect(act(state, 0, order('u3', { do: 'move', to: 1010 })).ok).toBe(true);
    expect(act(state, 0, order('u0', { do: 'move', to: 1003 })).ok).toBe(true);
    endTurn(state);
    expect(unit[0]!.at).toBe(1003);
    expect(unit[3]!.at).toBe(1010);
    // They travel with the carrier, and go down with it.
    act(state, 0, order('u2', { do: 'move', to: 1002 }));
    endTurn(state);
    expect([unit[0]!.at, unit[2]!.at]).toEqual([1002, 1002]);
    unit[2]!.hp = 1;
    unit[1]!.at = 1001;
    unit[1]!.order = { do: 'move', to: 1002 };
    state.players[1]!.techs.push('sailing');
    syncVision(state);
    endTurn(state);
    expect(state.units.u2).toBeUndefined();
    expect(state.units.u0).toBeUndefined();
  });
  it('stay aboard when the carrier sails through a port, and are lost if it is dismissed', () => {
    const { state, unit } = sky([{ type: 'carrier', owner: 0, at: 1009 }]);
    for (const t of [1009, 1011]) state.tiles[t]!.t = 'coast';
    for (const t of [953, 954, 955, 1065, 1066, 1067]) state.tiles[t]!.t = 'mountain';
    unit[0]!.at = 1009;
    syncVision(state);
    expect(act(state, 0, order('u2', { do: 'move', to: 1011 })).ok).toBe(true);
    endTurn(state);
    expect([unit[0]!.at, unit[2]!.at]).toEqual([1011, 1011]);
    act(state, 0, order('u2', { do: 'disband' }));
    endTurn(state);
    expect(state.units.u0).toBeUndefined();
  });
  it('follow a carrier that sails while they are on their way to it', () => {
    const { state, unit } = sky([{ type: 'carrier', owner: 0, at: 1003 }]);
    for (const t of [1003, 1004]) state.tiles[t]!.t = 'coast';
    syncVision(state);
    expect(act(state, 0, order('u0', { do: 'move', to: 1003 })).ok).toBe(true);
    expect(act(state, 0, order('u2', { do: 'move', to: 1004 })).ok).toBe(true);
    endTurn(state);
    expect([unit[0]!.at, unit[2]!.at]).toEqual([1004, 1004]);
  });
  it('are lost when their city falls', () => {
    const { state, unit } = sky();
    state.cities.a!.hp = 0;
    unit[1]!.at = 1001;
    unit[1]!.order = { do: 'move', to: 1000 };
    syncVision(state);
    endTurn(state);
    expect(state.cities.a!.owner).toBe(1);
    expect(state.units.u0).toBeUndefined();
  });
});

describe('nuclear weapons', () => {
  const silo = (more: Parameters<typeof arena>[0] = []) => {
    const made = arena([
      { type: 'atomic-bomb', owner: 0, at: 1000 },
      { type: 'infantry', owner: 1, at: 1006 },
      { type: 'worker', owner: 1, at: 1007 },
      { type: 'scout', owner: 0, at: 1004 },
      ...more,
    ]);
    const { state } = made;
    state.cities.a = city('a', 0, 1000);
    state.cities.b = { ...city('b', 1, 1006), size: 12, buildings: ['walls', 'library', 'market'] };
    for (const t of [1005, 1006, 1007]) own(state, 1, t);
    own(state, 1, 1007, { i: 'farm' });
    war(state, 0, 1);
    syncVision(state);
    return made;
  };
  const launch = order('u0', { do: 'nuke', to: 1006 });
  it('devastates a city and its land once, and poisons the ground', () => {
    const { state, unit } = silo();
    expect(act(state, 0, launch).ok).toBe(true);
    endTurn(state);
    expect(state.units.u0).toBeUndefined();
    expect(state.units.u1).toBeUndefined();
    expect(state.units.u2).toBeUndefined();
    expect(state.cities.b!.size).toBeLessThan(8);
    expect(state.tiles[1007]!.x).toBeGreaterThan(0);
    expect(state.tiles[1007]!.i).toBeUndefined();
    expect(unit[3]!.hp).toBe(100);
    for (let i = 0; i < 10; i++) endTurn(state);
    expect(state.tiles[1007]!.x).toBeUndefined();
  });
  it('tells the world who used it, but only those it touched learn where', () => {
    const { state } = silo();
    act(state, 0, launch);
    endTurn(state);
    expect(eventsOf(state, 1, 'nuke')).toMatchObject([{ by: 0, at: 1006 }]);
    expect(eventsOf(state, 2, 'nuke')).toHaveLength(1);
    expect(eventsOf(state, 2, 'nuke')[0]).not.toHaveProperty('at');
  });
  it('tells everyone it hurt what they lost, even if nobody died', () => {
    const { state, unit } = silo([{ type: 'exosuit-infantry', owner: 2, at: 1008 }]);
    war(state, 0, 2);
    own(state, 2, 1007, { i: 'farm' });
    unit[4]!.at = 1007;
    delete state.units.u2;
    state.players[2]!.met = [];
    syncVision(state);
    act(state, 0, launch);
    endTurn(state);
    expect(unit[4]!.hp).toBeLessThan(100);
    expect(eventsOf(state, 2, 'nuke')).toMatchObject([{ at: 1006 }]);
    expect(eventsOf(state, 2, 'nuke-loss')).toMatchObject([{ units: 0, hurt: 1, land: 1 }]);
  });
  it('cannot touch a country at peace, and never says so about one that is out of sight', () => {
    const near = silo([{ type: 'worker', owner: 2, at: 1005 }]);
    expect(act(near.state, 0, launch)).toEqual({ ok: false, error: 'at-peace' });
    const { state, unit } = silo([{ type: 'worker', owner: 2, at: 1005 }]);
    unit[3]!.at = 1100;
    expect(act(state, 0, launch).ok).toBe(true);
    endTurn(state);
    expect(unit[4]!.hp).toBe(100);
  });
  it('still launches when its base is hit the same turn, so both sides lose', () => {
    const { state } = silo([{ type: 'atomic-bomb', owner: 1, at: 1006 }]);
    act(state, 0, launch);
    state.units.u4!.order = { do: 'nuke', to: 1000 };
    endTurn(state);
    expect(
      eventsOf(state, 0, 'nuke-loss').length + eventsOf(state, 1, 'nuke-loss').length,
    ).toBeGreaterThanOrEqual(2);
  });
  it('can be stopped by missile defences, sometimes', () => {
    let stopped = 0;
    for (let seed = 0; seed < 60; seed++) {
      const { state } = silo([{ type: 'missile-launcher', owner: 1, at: 1008 }]);
      act(state, 0, launch);
      endTurn(state, seededRng(seed));
      if (eventsOf(state, 0, 'nuke').some((e) => e.type === 'nuke' && e.stopped)) stopped++;
    }
    expect(stopped).toBeGreaterThan(8);
    expect(stopped).toBeLessThan(40);
  });
});

describe('fight preview', () => {
  it('says a lone worker will be captured, and it is', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'worker', owner: 1, at: 1001 },
    ]);
    war(state, 0, 1);
    act(state, 0, order('u0', { do: 'move', to: 1001 }));
    const v = viewFor(state, 0);
    expect(previewFight(v, v.units.find((u) => u.id === 'u0')!, 1001)).toMatchObject({ captures: true });
    endTurn(state);
    expect(unit[1]).toMatchObject({ owner: 0, hp: 100 });
  });
  it('matches what then happens, for every kind of attack', () => {
    const cases: [UnitTypeId, UnitTypeId, 'move' | 'shoot', object][] = [
      ['swordsman', 'spearman', 'move', {}],
      ['horseman', 'pikeman', 'move', { h: 1 }],
      ['archer', 'warrior', 'shoot', { f: 'forest' }],
      ['tank', 'infantry', 'move', {}],
      ['artillery', 'rifleman', 'shoot', {}],
      ['swordsman', 'warrior', 'move', { rv: 1 << 3 }],
    ];
    for (const [mine, theirs, how, land] of cases)
      for (let seed = 0; seed < 12; seed++) {
        const { state, unit } = arena([
          { type: mine, owner: 0, at: 1000, hp: 80 },
          { type: theirs, owner: 1, at: 1001, ...(seed % 2 ? { order: { do: 'fortify' } as const } : {}) },
        ]);
        war(state, 0, 1);
        Object.assign(state.tiles[1001]!, land);
        syncVision(state);
        expect(act(state, 0, order('u0', { do: how, to: 1001 })).ok).toBe(true);
        const v = viewFor(state, 0);
        const p = previewFight(v, v.units.find((u) => u.id === 'u0')!, 1001)!;
        endTurn(state, seededRng(seed));
        const e = eventsOf(state, 0, 'fight')[0] as unknown as { dealt: number; taken: number };
        expect(e.dealt).toBeGreaterThanOrEqual(p.dealt[0]);
        expect(e.dealt).toBeLessThanOrEqual(p.dealt[1]);
        expect(e.taken).toBeGreaterThanOrEqual(p.taken[0]);
        expect(e.taken).toBeLessThanOrEqual(p.taken[1]);
        expect(unit[0]!.owner).toBe(0);
      }
  });
  it('covers raiders, who are always fair game', () => {
    const { state } = arena([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'warrior', owner: RAIDERS, at: 1001 },
    ]);
    const v = viewFor(state, 0);
    const mine = v.units.find((u) => u.id === 'u0')!;
    expect(previewFight(v, mine, 1001)!.dealt[1]).toBeGreaterThan(20);
  });
  it('counts a river, except for marines', () => {
    const { state } = arena([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'warrior', owner: RAIDERS, at: 1001 },
    ]);
    const most = (): number => {
      syncVision(state);
      const v = viewFor(state, 0);
      return previewFight(v, v.units.find((u) => u.id === 'u0')!, 1001)!.dealt[1];
    };
    const dry = most();
    Object.assign(state.tiles[1000]!, { rv: 1 });
    Object.assign(state.tiles[1001]!, { rv: 1 << 3 });
    expect(most()).toBeLessThan(dry);
    state.units.u0!.perks = ['marines'];
    expect(most()).toBe(dry);
  });
});

describe('what rivals learn', () => {
  it('never includes the era behind a city, or a submarine in its port', () => {
    const { state } = arena([{ type: 'scout', owner: 0, at: 1001 }]);
    state.cities.b = { ...city('b', 1, 1003), size: 5 };
    war(state, 0, 1);
    syncVision(state);
    const seen = () => JSON.stringify(viewFor(state, 0).cities);
    const before = seen();
    state.players[1]!.techs.push('mass-production');
    state.units.sub = { ...state.units.u0!, id: 'sub', type: 'submarine', owner: 1, at: 1003 };
    syncVision(state);
    expect(seen()).toBe(before);
    expect(viewFor(state, 0).units.some((u) => u.id === 'sub')).toBe(false);
  });
});

describe('training', () => {
  it('gives new soldiers a head start from the buildings of their city', () => {
    const { state } = arena([]);
    state.cities.a = {
      ...city('a', 0, 1000),
      buildings: ['barracks'],
      making: 'unit:warrior',
      stock: { 'unit:warrior': 999 },
    };
    endTurn(state);
    expect(Object.values(state.units).find((u) => u.type === 'warrior')).toMatchObject({ xp: 10 });
  });
  it('does not let pillaging hide a wound and heal it twice', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: 1000, hp: 60 },
      { type: 'archer', owner: 1, at: 1002, order: { do: 'shoot', to: 1000 } },
    ]);
    war(state, 0, 1);
    own(state, 1, 1000, { i: 'farm' });
    syncVision(state);
    expect(act(state, 0, order('u0', { do: 'pillage' })).ok).toBe(true);
    endTurn(state);
    const [hit] = eventsOf(state, 0, 'fight') as unknown as { taken: number }[];
    expect(unit[0]!.hp).toBe(60 - hit!.taken + 20);
  });
});

describe('raiders and towns', () => {
  it('field soldiers of their time, and nothing they have better versions of', () => {
    const all = Object.keys(TECHS) as TechId[];
    expect(landSoldiers([], false)).toEqual(['warrior']);
    for (const ranged of [true, false])
      for (const id of [...landSoldiers(all, ranged), ...landSoldiers(all.slice(0, 40), ranged)]) {
        expect(UNITS[id].domain).toBe('land');
        expect(id).not.toBe('scout');
      }
    expect(landSoldiers(all, false)).not.toContain('warrior');
  });
});
