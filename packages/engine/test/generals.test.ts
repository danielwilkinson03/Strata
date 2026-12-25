import { describe, expect, it } from 'vitest';
import { commandGenerals } from '../src/bots/generals.ts';
import { planTurn } from '../src/bots/index.ts';
import { createMind } from '../src/bots/mind.ts';
import { assess } from '../src/bots/production.ts';
import { unitStrength } from '../src/combat.ts';
import {
  type Action,
  ARMY_ROOM,
  applyAction,
  CIV_IDS,
  canMake,
  canServe,
  distance,
  FIT_TO_LEAD,
  followsGeneral,
  type GameState,
  GENERALS,
  generalsAllowed,
  generalsFrom,
  LEADERSHIP,
  neighbours,
  type Order,
  PEOPLE,
  type PerkId,
  parseAction,
  previewFight,
  RULERS,
  reachOf,
  roomOf,
  type Unit,
  type UnitTypeId,
  viewFor,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

const MID = 1000;
const ring = (at: number) => neighbours(arena([]).state.grid, at);
type Put = { type: UnitTypeId; owner?: number; at: number; order?: Order; hp?: number };
/** A general of seat 0 in the middle, whose army is everyone else of that seat unless they are left out. */
function scene(others: Put[], join = true) {
  const { state, unit } = arena([
    { type: 'general', owner: 0, at: MID },
    ...others.map((u) => ({ owner: 0, ...u })),
  ]);
  const [g, ...rest] = unit as [Unit, ...Unit[]];
  g.who = 'scipio';
  if (join) for (const u of rest) if (u.owner === 0) u.army = g.id;
  return { state, g, rest };
}
const lead = (order: Extract<Action, { type: 'lead' }>['order']): Action => ({
  type: 'lead',
  general: 'u0',
  order,
});
const muster = (...units: string[]): Action => ({ type: 'army', general: 'u0', units });

describe('the generals themselves', () => {
  it('are real people from every country, with sources, and enough of them', () => {
    const taken = new Set([
      ...Object.values(PEOPLE).map((p) => p.name),
      ...Object.values(RULERS).map((r) => r.name),
    ]);
    for (const civ of CIV_IDS)
      expect(generalsFrom(civ).length, civ).toBeGreaterThanOrEqual(generalsAllowed(8));
    for (const g of Object.values(GENERALS)) {
      expect(taken.has(g.name), g.name).toBe(false);
      expect(g.story.length, g.name).toBeGreaterThan(40);
      for (const url of g.sources) expect(url).toMatch(/^https:\/\//);
    }
  });
  it('are limited by the era, counting those in training', () => {
    const { state } = arena([]);
    const [a, b] = [city('a', 0, MID), city('b', 0, MID + 6)];
    Object.assign(state.cities, { a, b });
    const p = state.players[0]!;
    p.techs = ['agriculture', 'mining'];
    expect(canMake(state, a, 'unit:general')).toBe(false);
    p.techs.push('bronze-working');
    expect(canMake(state, a, 'unit:general')).toBe(true);
    expect(act(state, 0, { type: 'produce', city: 'a', item: 'unit:general' }).ok).toBe(true);
    expect(act(state, 0, { type: 'produce', city: 'b', item: 'unit:general' }).ok).toBe(false);
    p.techs.push('steelmaking');
    expect(act(state, 0, { type: 'produce', city: 'b', item: 'unit:general' }).ok).toBe(true);
  });
  it('get different names from their own country', () => {
    const { state } = arena([]);
    const homes = [0, 1, 2].map((n) => city(`c${n}`, 0, MID + n * 5));
    for (const c of homes)
      Object.assign(state.cities, {
        [c.id]: { ...c, making: 'unit:general', stock: { 'unit:general': 9999 } },
      });
    state.players[0]!.techs = ['agriculture', 'mining', 'bronze-working', 'electricity' as never];
    state.players[0]!.techs = [
      ...new Set([...state.players[0]!.techs, 'gunpowder' as const, 'steam-power' as never]),
    ];
    endTurn(state);
    const made = Object.values(state.units).filter((u) => u.type === 'general');
    expect(made.length).toBeGreaterThan(0);
    expect(new Set(made.map((u) => u.who)).size).toBe(made.length);
    for (const u of made) expect(GENERALS[u.who!].civ).toBe(state.players[0]!.civ);
  });
});

describe('leading in battle', () => {
  const strength = (at: number, change?: (g: Unit, s: GameState) => void) => {
    const { state, g, rest } = scene([{ type: 'warrior', at }], false);
    change?.(g, state);
    return unitStrength(state, rest[0]!, 'attack');
  };
  const plain = strength(MID + 9);
  it('makes soldiers nearby stronger, in attack and defence', () => {
    expect(strength(MID + 2)).toBeCloseTo(plain * (1 + LEADERSHIP / 100));
    expect(strength(MID + 3)).toBe(plain);
    const { state, rest } = scene(
      [
        { type: 'warrior', at: MID },
        { type: 'warrior', at: MID + 9 },
      ],
      false,
    );
    const [near, far] = rest.map((u) => unitStrength(state, u, 'defend'));
    expect(near).toBeCloseTo(far! * (1 + LEADERSHIP / 100));
  });
  it('helps nobody while wounded, at sea, or of another country', () => {
    expect(strength(MID + 1, (g) => (g.hp = FIT_TO_LEAD - 1))).toBe(plain);
    expect(strength(MID + 1, (_, s) => (s.tiles[MID]!.t = 'coast'))).toBe(plain);
    expect(strength(MID + 1, (g) => (g.owner = 1))).toBe(plain);
  });
  it('grows with what the general has learned, and two do not add up', () => {
    const with_ =
      (...perks: PerkId[]) =>
      (g: Unit) =>
        (g.perks = perks);
    expect(strength(MID + 1, with_('vanguard'))).toBeCloseTo(plain * 1.2);
    expect(strength(MID + 3, with_('signals'))).toBeCloseTo(plain * 1.1);
    const twice = strength(MID + 1, (g, s) => {
      s.units.x = { ...g, id: 'x', who: 'agrippa', at: MID + 2 };
    });
    expect(twice).toBeCloseTo(plain * 1.1);
  });
  it('is in the preview, exactly as the rules have it, for both sides', () => {
    const { state } = scene([
      { type: 'warrior', at: MID },
      { type: 'warrior', owner: 1, at: MID + 1 },
    ]);
    war(state, 0, 1);
    const look = (seat: number, id: string, at: number) => {
      const v = viewFor(state, seat);
      return previewFight(v, v.units.find((u) => u.id === id)!, at)!;
    };
    expect(look(0, 'u1', MID + 1).led).toEqual({ mine: true, theirs: false });
    expect(look(1, 'u2', MID).led).toEqual({ mine: false, theirs: true });
    const { dealt } = look(0, 'u1', MID + 1);
    act(state, 0, { type: 'order', unit: 'u0', order: { do: 'move', to: MID + 40 } });
    expect(look(0, 'u1', MID + 1).led.mine).toBe(false);
    expect(look(0, 'u1', MID + 1).dealt[1]).toBeLessThan(dealt[1]);
  });
  it('teaches the general, who can then choose a skill', () => {
    const { state, g } = scene([
      { type: 'warrior', at: MID, order: { do: 'move', to: MID + 1 } },
      { type: 'warrior', owner: 1, at: MID + 1 },
    ]);
    war(state, 0, 1);
    endTurn(state);
    expect(g.xp).toBeGreaterThan(0);
    g.xp = 10;
    expect(act(state, 0, { type: 'promote', unit: g.id, perk: 'assault' }).ok).toBe(false);
    expect(act(state, 0, { type: 'promote', unit: g.id, perk: 'large-staff' }).ok).toBe(true);
    expect(roomOf(g)).toBe(ARMY_ROOM);
    endTurn(state);
    expect(roomOf(g)).toBe(ARMY_ROOM + 2);
  });
});

describe('an army', () => {
  it('takes only soldiers of the same country who are near, and no more than there is room for', () => {
    const { state } = scene(
      [
        { type: 'warrior', at: MID + 1 },
        { type: 'worker', at: MID + 1 },
        { type: 'warrior', at: MID + 8 },
        { type: 'warrior', owner: 1, at: MID + 2 },
        ...ring(MID)
          .slice(1)
          .map((at) => ({ type: 'archer' as const, at })),
      ],
      false,
    );
    const error = (...ids: string[]) => {
      const r = act(state, 0, muster(...ids));
      return r.ok ? null : r.error;
    };
    expect(error('u2')).toBe('not-allowed');
    expect(error('u3')).toBe('cannot-reach');
    expect(error('u4')).toBe('not-yours');
    expect(error('u1', 'u5', 'u6', 'u7', 'u8')).toBe('no-room');
    expect(Object.values(state.units).some((u) => u.army)).toBe(false);
    expect(error('u1', 'u5')).toBeNull();
    expect(error('u5', 'u6')).toBeNull();
    expect(
      Object.values(state.units)
        .flatMap((u) => (u.army ? [u.id] : []))
        .sort(),
    ).toEqual(['u5', 'u6']);
    // Only a general has an army.
    expect(act(state, 0, { type: 'army', general: 'u1', units: [] }).ok).toBe(false);
  });
  it('marches together at the speed of the slowest, and stands around its general', () => {
    const { state, g, rest } = scene([
      { type: 'warrior', at: MID },
      { type: 'horseman', at: MID + 1 },
      { type: 'archer', at: MID - 1 },
      { type: 'swordsman', at: ring(MID)[2]! },
    ]);
    const to = MID + 12;
    expect(act(state, 0, lead({ do: 'move', to })).ok).toBe(true);
    const all = [g, ...rest];
    for (const u of all) expect(u.order).toMatchObject({ do: 'move', march: true });
    for (let n = 0; n < 8; n++) {
      endTurn(state);
      const spread = Math.max(...all.map((u) => distance(state.grid, u.at, g.at)));
      expect(spread, `turn ${n}`).toBeLessThanOrEqual(3);
      if (!n) expect(distance(state.grid, g.at, MID)).toBe(2);
    }
    expect(g.at).toBe(to);
    // Somebody strong guards the general, and nobody needs orders of their own.
    expect(rest.some((u) => u.at === to)).toBe(true);
    for (const u of rest) expect(distance(state.grid, u.at, to)).toBeLessThanOrEqual(1);
    // The archer stands behind.
    const back = distance(state.grid, rest[2]!.at, MID);
    expect(back).toBeLessThanOrEqual(12);
    expect(state.players[0]!.events.some((e) => e.type === 'blocked')).toBe(false);
  });
  it('ends the turn even when two soldiers would wait for each other', () => {
    // Friends who stay are in the way of both, and hills make one of them arrive later than the other.
    const { state, rest } = scene([
      { type: 'warrior', at: MID + 1 },
      { type: 'warrior', at: MID - 1 },
      { type: 'warrior', at: MID + 2, order: { do: 'fortify' } },
      { type: 'warrior', at: MID - 2, order: { do: 'fortify' } },
    ]);
    state.tiles[MID + 2]!.h = 1;
    rest[0]!.order = { do: 'move', to: MID + 2, march: true };
    rest[1]!.order = { do: 'move', to: MID - 2, march: true };
    endTurn(state);
    expect(state.turn).toBe(2);
    expect(rest.map((u) => u.at - MID)).toEqual([1, -1, 2, -2]);
  });
  it('marches further once its general has learned how', () => {
    const { state, g } = scene([{ type: 'warrior', at: MID }]);
    g.perks = ['forced-march'];
    act(state, 0, lead({ do: 'move', to: MID + 9 }));
    endTurn(state);
    expect(distance(state.grid, g.at, MID)).toBe(3);
    // Someone sent alone gains nothing from it.
    act(state, 0, { type: 'order', unit: 'u1', order: { do: 'move', to: MID + 40 } });
    expect(state.units.u1!.order).toEqual({ do: 'move', to: MID + 40 });
  });
  it('does not let an app give its soldiers extra speed', () => {
    expect(parseAction({ type: 'order', unit: 'u1', order: { do: 'move', to: 5, march: true } })).toEqual({
      type: 'order',
      unit: 'u1',
      order: { do: 'move', to: 5 },
    });
  });
  it('attacks as one: archers shoot, soldiers strike, the general stays behind', () => {
    const { state, g, rest } = scene([
      { type: 'warrior', at: MID + 1 },
      { type: 'archer', at: MID },
      { type: 'warrior', owner: 1, at: MID + 2 },
    ]);
    war(state, 0, 1);
    expect(act(state, 0, lead({ do: 'move', to: MID + 2 })).ok).toBe(true);
    expect(rest[0]!.order).toEqual({ do: 'move', to: MID + 2, march: true });
    expect(rest[1]!.order).toEqual({ do: 'shoot', to: MID + 2 });
    // Staying where it is counts as its order, so nobody is asked about it.
    expect(g.order).toEqual({ do: 'wait' });
    endTurn(state);
    expect(rest[2]!.hp).toBeLessThan(60);
  });
  it('is refused where a soldier would be, and then changes nothing', () => {
    const { state, g, rest } = scene([
      { type: 'warrior', at: MID + 1 },
      { type: 'warrior', owner: 1, at: MID + 2 },
    ]);
    const r = act(state, 0, lead({ do: 'move', to: MID + 2 }));
    expect(r).toEqual({ ok: false, error: 'at-peace' });
    expect([g.order, rest[0]!.order]).toEqual([null, null]);
    expect(act(state, 0, lead({ do: 'move', to: 1e5 })).ok).toBe(false);
  });
  it('digs in together, and forgets its orders together', () => {
    const { state, g, rest } = scene([{ type: 'warrior', at: MID }]);
    act(state, 0, lead({ do: 'fortify' }));
    expect([g.order, rest[0]!.order]).toEqual([{ do: 'fortify' }, { do: 'fortify' }]);
    act(state, 0, lead(null));
    expect([g.order, rest[0]!.order]).toEqual([null, null]);
  });
  it('takes along whoever joins on the march', () => {
    const { state, g, rest } = scene(
      [
        { type: 'warrior', at: MID },
        { type: 'warrior', at: MID + 1 },
      ],
      false,
    );
    act(state, 0, muster('u1'));
    act(state, 0, lead({ do: 'move', to: MID + 12 }));
    const before = rest[0]!.order;
    expect(act(state, 0, muster('u1', 'u2')).ok).toBe(true);
    expect(rest[0]!.order).toEqual(before);
    for (let n = 0; n < 4; n++) endTurn(state);
    expect(distance(state.grid, rest[1]!.at, g.at)).toBeLessThanOrEqual(2);
  });
  it('asks for orders through its general, except for a soldier left far behind', () => {
    const { state, rest } = scene([{ type: 'warrior', at: MID }]);
    const asks = () => {
      const v = viewFor(state, 0);
      return !followsGeneral(v, v.units.find((u) => u.id === 'u1')!);
    };
    expect(asks()).toBe(false);
    act(state, 0, { type: 'order', unit: 'u0', order: { do: 'move', to: MID + 9 } });
    expect(asks()).toBe(false);
    rest[0]!.at = MID - 6;
    expect(asks()).toBe(true);
    rest[0]!.at = MID;
    act(state, 0, { type: 'order', unit: 'u0', order: { do: 'fortify' } });
    expect(asks()).toBe(true);
  });
  it('and working alone exclude each other', () => {
    const { state, rest } = scene([{ type: 'scout', at: MID }]);
    for (const p of state.players) p.known = p.known.map((k, i) => (i % 3 ? k : null)) as never;
    expect(act(state, 0, { type: 'automate', unit: 'u1', on: true }).ok).toBe(true);
    expect(rest[0]!.army).toBeUndefined();
    rest[0]!.army = 'u0';
    act(state, 0, lead({ do: 'fortify' }));
    expect(rest[0]!.auto).toBeUndefined();
  });
  it('keeps its general ashore', () => {
    const { state, g } = scene([
      { type: 'warrior', at: MID + 1 },
      { type: 'warrior', owner: 1, at: MID + 4 },
    ]);
    war(state, 0, 1);
    state.players[0]!.techs.push('sailing');
    for (const at of [MID + 2, ...neighbours(state.grid, MID + 1).filter((i) => i !== MID)])
      if (distance(state.grid, at, MID + 4) >= 2) state.tiles[at]!.t = 'coast';
    syncVision(state);
    act(state, 0, lead({ do: 'move', to: MID + 4 }));
    if (g.order?.do === 'move') expect(state.tiles[g.order.to]!.t).toBe('grassland');
  });
  it('clears a raider camp that nobody guards', () => {
    const { state, rest } = scene([
      { type: 'archer', at: MID - 1 },
      { type: 'warrior', at: MID },
    ]);
    state.camps = [{ at: MID + 2 } as never];
    Object.assign(state.players[0]!.known[MID + 2]!, { camp: true });
    expect(act(state, 0, lead({ do: 'move', to: MID + 2 })).ok).toBe(true);
    expect(rest.filter((u) => u.order?.do === 'move' && u.order.to === MID + 2)).toHaveLength(1);
  });
  it('is no more once its general is dismissed', () => {
    const { state, rest } = scene([{ type: 'warrior', at: MID }]);
    act(state, 0, { type: 'order', unit: 'u0', order: { do: 'disband' } });
    endTurn(state);
    expect(state.units.u0).toBeUndefined();
    expect(rest[0]!.army).toBeUndefined();
  });
});

describe('a general without guards', () => {
  const caught = (by: UnitTypeId, order: Order, home: boolean, foe = 1) => {
    const { state, g, rest } = scene([
      { type: 'warrior', at: MID + 9 },
      { type: by, owner: foe, at: MID + 1, order },
    ]);
    if (home) state.cities.a = city('a', 0, MID - 8);
    war(state, 0, 1);
    syncVision(state);
    endTurn(state);
    return { state, g, rest };
  };
  it('gets away to the nearest city, wounded, and the army has no leader', () => {
    const { state, g, rest } = caught('horseman', { do: 'move', to: MID }, true);
    expect(state.units[g.id]?.at).toBe(MID - 8);
    expect(g.owner).toBe(0);
    expect(g.hp).toBeLessThan(FIT_TO_LEAD);
    expect(rest[0]!.army).toBeUndefined();
    expect(rest[1]!.at).toBe(MID);
    const has = (seat: number, type: string) => state.players[seat]!.events.some((e) => e.type === type);
    expect(has(0, 'routed') && has(1, 'drove-off')).toBe(true);
    expect(has(0, 'lost-unit') || has(1, 'captured')).toBe(false);
  });
  it('also when shot at', () => {
    const { state, g } = caught('archer', { do: 'shoot', to: MID }, true);
    expect(state.units[g.id]?.at).toBe(MID - 8);
    expect(state.players[1]!.events.filter((e) => e.type === 'drove-off')).toHaveLength(1);
  });
  it('is lost without a city to go to', () => {
    const { state, g } = caught('horseman', { do: 'move', to: MID }, false);
    expect(state.units[g.id]).toBeUndefined();
  });
  it('stops marching on once driven off', () => {
    const { state, g } = scene([{ type: 'warrior', owner: 1, at: MID + 2, order: { do: 'move', to: MID } }]);
    g.order = { do: 'move', to: MID + 9 };
    state.cities.a = city('a', 0, MID - 8);
    war(state, 0, 1);
    endTurn(state);
    if (state.players[0]!.events.some((e) => e.type === 'routed')) expect(g.at).toBe(MID - 8);
  });
});

describe('fairness', () => {
  it('only lets a player lead their own, on the right turn, before confirming', () => {
    const { state } = scene([{ type: 'warrior', at: MID }]);
    for (const action of [muster('u1'), lead({ do: 'move', to: MID + 1 }), lead(null)]) {
      expect(act(state, 1, action)).toEqual({ ok: false, error: 'not-yours' });
      expect(applyAction(state, 0, state.turn - 1, action)).toEqual({ ok: false, error: 'wrong-turn' });
    }
    act(state, 0, { type: 'confirm' });
    expect(act(state, 0, lead({ do: 'move', to: MID + 1 }))).toEqual({
      ok: false,
      error: 'already-confirmed',
    });
    expect(act(state, 0, muster())).toEqual({ ok: false, error: 'already-confirmed' });
  });
  it('never shows a rival who belongs to an army or where it is going', () => {
    const { state } = scene(
      [
        { type: 'warrior', at: MID },
        { type: 'scout', owner: 1, at: MID + 2 },
      ],
      false,
    );
    const before = JSON.stringify(viewFor(state, 1));
    act(state, 0, muster('u1'));
    act(state, 0, lead({ do: 'move', to: MID + 5 }));
    expect(JSON.stringify(viewFor(state, 1))).toBe(before);
    const seen = viewFor(state, 1).units.filter((u) => u.owner === 0 && u.at === MID);
    expect(seen).toHaveLength(2);
    for (const u of seen) expect(u.army).toBeUndefined();
    expect(viewFor(state, 0).units.find((u) => u.id === 'u1')!.army).toBe('u0');
  });
  it('gives the same answer whatever hides out of sight', () => {
    const answer = (hidden: boolean) => {
      const { state, g, rest } = scene([
        { type: 'warrior', at: MID },
        ...(hidden ? [{ type: 'warrior' as const, owner: 1, at: MID + 8 }] : []),
      ]);
      const r = act(state, 0, lead({ do: 'move', to: MID + 8 }));
      return [r, g.order, rest[0]!.order];
    };
    expect(answer(true)).toEqual(answer(false));
  });
  it('takes no nonsense from an app', () => {
    for (const bad of [
      { type: 'army', general: 'u0' },
      { type: 'army', general: 'u0', units: ['u1', 'u1'] },
      { type: 'army', general: 'u0', units: Array.from({ length: 50 }, (_, n) => `u${n}`) },
      { type: 'army', general: 5, units: [] },
      { type: 'lead', general: 'u0' },
      { type: 'lead', general: 'u0', order: { do: 'move', to: -1 } },
      { type: 'lead', general: 'u0', order: { do: 'found' } },
    ])
      expect(parseAction(bad)).toBeNull();
    expect(parseAction(lead({ do: 'fortify' }))).toEqual(lead({ do: 'fortify' }));
  });
});

describe('bots', () => {
  it('keep a general beside their soldiers', () => {
    const { state, g } = scene(
      [
        { type: 'warrior', at: MID + 3 },
        { type: 'warrior', at: MID + 4 },
        { type: 'archer', at: MID + 5 },
        { type: 'warrior', owner: 1, at: MID + 6 },
      ],
      false,
    );
    state.cities.a = city('a', 0, MID - 4);
    war(state, 0, 1);
    syncVision(state);
    for (const a of planTurn(viewFor(state, 0), () => 0.4, 'play')) act(state, 0, a);
    const to = g.order?.do === 'move' ? g.order.to : g.at;
    const near = Object.values(state.units).filter(
      (u) => u.owner === 0 && u !== g && distance(state.grid, u.at, to) <= reachOf(g),
    );
    expect(near.length).toBeGreaterThanOrEqual(2);
  });
  it('go to the tile a soldier is heading for', () => {
    const { state, g, rest } = scene(
      [
        { type: 'warrior', at: MID },
        { type: 'warrior', at: MID + 1 },
      ],
      false,
    );
    state.cities.a = city('a', 0, MID - 4);
    const m = createMind(viewFor(state, 0), () => 0.4, 'play');
    const [me, one, two] = [g, ...rest].map((u) => m.mine.find((x) => x.id === u.id)!);
    m.order(one!, { do: 'move', to: MID + 2 });
    m.order(two!, { do: 'move', to: MID + 2 + 1 });
    commandGenerals(m);
    expect([MID + 2, MID + 3]).toContain(me!.order?.do === 'move' && me!.order.to);
  });
  it('are ordered by no more cities in one turn than may serve', () => {
    const { state } = scene([]);
    state.cities.a = city('a', 0, MID - 4);
    state.cities.a.making = 'unit:general';
    syncVision(state);
    const { count, tally } = assess(
      createMind(viewFor(state, 0), () => 0.4, 'play'),
      [],
      0,
    );
    expect(count.generals).toBe(2);
    tally('general');
    expect(count.generals).toBe(3);
  });
  it('train and use them in a real match', { timeout: 60_000 }, () => {
    let trained = 0;
    let led = 0;
    let idle = 0;
    const state = newMatch(0, 3, 'blitz');
    while (state.turn < 70 && !state.ending) {
      playTo(state, state.turn + 1, state.turn);
      const units = Object.values(state.units);
      const generals = units.filter((u) => u.type === 'general');
      trained = Math.max(trained, generals.length);
      const isLed = (g: Unit) =>
        units.some(
          (u) => canServe(u) && u.owner === g.owner && distance(state.grid, u.at, g.at) <= reachOf(g),
        );
      led += generals.filter(isLed).length;
      idle += generals.filter((g) => !isLed(g)).length;
    }
    expect(state.turn).toBeGreaterThanOrEqual(70);
    expect(trained).toBeGreaterThan(0);
    // Most of the time a general has somebody to lead.
    expect(led, `${led} led, ${idle} idle`).toBeGreaterThan(idle);
  });
});
