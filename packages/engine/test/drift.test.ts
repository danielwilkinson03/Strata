import { describe, expect, it } from 'vitest';
import { tiesOf } from '../src/drift.ts';
import { disc } from '../src/hex.ts';
import {
  DRIFT_TURNS,
  deserialize,
  driftNeeded,
  type GameState,
  LEAST_DRIFT,
  LURE,
  lureOf,
  SAVE_VERSION,
  SPEEDS,
  type SpeedId,
  seededRng,
  serialize,
  viewFor,
} from '../src/index.ts';
import { cityReport } from '../src/turn/economy.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, war } from './helpers.ts';

const [HOME, AT, ROME] = [1000, 1006, 1011];
/** Ann's border city `a` is crowded and unhappy. Ben's capital nearby has made far more culture. */
function border(units: Parameters<typeof arena>[0] = []): GameState {
  const { state } = arena(units);
  state.cities.home = { ...city('home', 0, HOME), size: 4, capital: true };
  state.cities.a = { ...city('a', 0, AT), size: 9, buildings: ['granary', 'library'] };
  state.cities.rome = { ...city('rome', 1, ROME), size: 12, capital: true };
  for (const [id, seat, at] of [
    ['home', 0, HOME],
    ['a', 0, AT],
    ['rome', 1, ROME],
  ] as const)
    for (const i of disc(state.grid, at, 2))
      if (!state.tiles[i]!.c) Object.assign(state.tiles[i]!, { o: seat, c: id });
  state.players[0]!.society.total = 100;
  state.players[1]!.society.total = 900;
  // Each has once been to the other's city, and remembers it.
  const scout = { type: 'scout', hp: 100, order: null, xp: 0, perks: [], pick: null } as const;
  state.units.x = { ...scout, perks: [], id: 'x', owner: 0, at: ROME };
  state.units.y = { ...scout, perks: [], id: 'y', owner: 1, at: AT };
  syncVision(state);
  delete state.units.x;
  delete state.units.y;
  syncVision(state);
  return state;
}
const next = (s: GameState) => {
  // Kept as crowded as it is, whatever it grows or starves.
  if (s.cities.a) Object.assign(s.cities.a, { size: 9, food: 0 });
  resolveTurn(s, seededRng(s.turn));
};
const news = (s: GameState, type: string, seat = 0) => s.players[seat]!.events.filter((e) => e.type === type);

describe('cities that change sides', () => {
  it('warns both countries, and then an unhappy city joins the stronger culture', () => {
    const s = border();
    expect(cityReport(s, s.cities.a!).happiness.total).toBeLessThan(0);
    next(s);
    expect(s.cities.a!.owner).toBe(0);
    const [first] = news(s, 'drift');
    expect(first).toMatchObject({ city: 'a', owner: 0, to: 1, on: true });
    const turns = (first as { turns: number }).turns;
    expect(turns).toBeGreaterThan(2);
    // The other side hears that they want to come, but not how unhappy they are.
    expect(news(s, 'drift', 1)[0]).not.toHaveProperty('turns');
    for (let i = 0; i < turns; i++) {
      expect(s.cities.a!.owner).toBe(0);
      next(s);
    }
    const a = s.cities.a!;
    expect(a).toMatchObject({ owner: 1, drift: null, buildings: expect.arrayContaining(['library']) });
    expect(s.tiles[AT + 1]!.o).toBe(1);
    for (const seat of [0, 1]) expect(news(s, 'joined-city', seat)).toMatchObject([{ from: 0, to: 1 }]);
    expect(viewFor(s, 0).cities.find((c) => c.id === 'a')!.owner).toBe(1);
    expect(s.players[1]!.ages.glories.map((g) => g.id)).toContain('welcome');
    expect(s.story.moments).toContainEqual(expect.objectContaining({ what: 'joined', seat: 1, from: 0 }));
  });

  it('always leaves time to act, at every speed', () => {
    for (const speed of Object.keys(SPEEDS) as SpeedId[])
      expect(driftNeeded(speed)).toBeGreaterThanOrEqual(LEAST_DRIFT);
    expect(driftNeeded('standard')).toBe(DRIFT_TURNS);
    const s = border();
    s.speed = 'blitz';
    let warned = 0;
    for (; s.cities.a!.owner === 0 && warned < 20; warned++) next(s);
    // Told as one turn ends, and still theirs for at least two more.
    expect(warned).toBeGreaterThanOrEqual(3);
  });

  it('makes a city a little unhappier while a foreign culture is stronger there', () => {
    const s = border();
    const drawn = cityReport(s, s.cities.a!).happiness;
    expect(drawn.parts.abroad).toBe(-LURE.most);
    s.players[0]!.society.total = 5000;
    expect(cityReport(s, s.cities.a!).happiness.total).toBe(drawn.total + LURE.most);
    expect(lureOf({ hold: 100, pull: 101, to: 1 })).toBe(1);
    expect(lureOf({ hold: 100, pull: 100, to: 1 })).toBe(0);
  });

  it('stops when the city is happy again, and both sides hear of it', () => {
    const s = border();
    next(s);
    next(s);
    s.players[0]!.society.total = 9000;
    const { n } = s.cities.a!.drift!;
    for (let i = 0; i < n; i++) next(s);
    expect(s.cities.a!.drift).toBeNull();
    for (const seat of [0, 1]) expect(news(s, 'drift', seat).at(-1)).toMatchObject({ on: false });
    expect(viewFor(s, 0).cities.find((c) => c.id === 'a')!.own!.drift).toBeNull();
  });

  it('never happens to a happy city, a capital, the last full city, or one that guides a ship to Mars', () => {
    const stays = (change: (s: GameState) => void) => {
      const s = border();
      change(s);
      for (let i = 0; i < 24; i++) next(s);
      expect(s.cities.a!.owner).toBe(0);
    };
    stays((s) => {
      s.cities.a!.buildings = ['temple', 'amphitheatre', 'theatre', 'stadium'] as never;
      // Drawn abroad, but not so strongly that all this is not enough.
      s.players[0]!.society.total = 500;
      expect(lureOf(tiesOf(s, s.cities.a!))).toBeGreaterThan(0);
    });
    stays((s) => {
      delete s.cities.home!.capital;
      s.cities.a!.capital = true;
    });
    stays((s) => {
      delete s.cities.home;
    });
    stays((s) => {
      s.players[0]!.ship = { city: 'a', lands: 999 };
    });
  });

  it('does not look to an enemy, and holds on longer with soldiers in the city', () => {
    const s = border([{ type: 'warrior', owner: 0, at: AT }]);
    const guarded = tiesOf(s, s.cities.a!)!;
    delete s.units.u0;
    const alone = tiesOf(s, s.cities.a!)!;
    expect(guarded.hold / alone.hold).toBeCloseTo(1.25);
    expect(guarded.pull).toBe(alone.pull);
    war(s, 0, 1);
    expect(tiesOf(s, s.cities.a!)).toBeNull();
  });

  it('goes only by what its owner knows, so it gives away no hidden city', () => {
    const s = border();
    const before = tiesOf(s, s.cities.a!)!.pull;
    s.cities.rome!.size = 30;
    s.cities.secret = { ...city('secret', 1, AT + 40), size: 20 };
    expect(tiesOf(s, s.cities.a!)!.pull).toBe(before);
    s.players[0]!.known[ROME] = 0;
    expect(tiesOf(s, s.cities.a!)).toBeNull();
    expect(viewFor(s, 0).cities.find((c) => c.id === 'a')!.own!.drift).toBeNull();
  });

  it('tells its owner everything, the country it looks to only how far it is, and others nothing', () => {
    const s = border([
      { type: 'warrior', owner: 1, at: AT + 2 },
      { type: 'warrior', owner: 2, at: AT - 2 },
    ]);
    next(s);
    const seen = (seat: number) => viewFor(s, seat).cities.find((c) => c.id === 'a')!;
    expect(seen(0).own!.drift).toMatchObject({ to: 1, need: driftNeeded(s.speed) });
    expect(seen(0).own!.drift!.lure).toBeGreaterThan(0);
    expect(seen(1).own).toBeUndefined();
    expect(seen(1).drawn).toBeGreaterThan(0);
    expect(seen(2).drawn).toBeUndefined();
    expect(news(s, 'drift', 2)).toHaveLength(0);
  });

  it('tells everyone when a city looks to another country instead, and gives time again', () => {
    const s = border();
    next(s);
    s.cities.a!.drift = { to: 2, n: driftNeeded(s.speed) - 1 };
    s.players[2]!.known[AT] = structuredClone(s.players[1]!.known[AT]!);
    next(s);
    expect(s.cities.a!).toMatchObject({ owner: 0, drift: { to: 1 } });
    expect(news(s, 'drift').at(-1)).toMatchObject({ to: 1, on: true, turns: 1 });
    expect(news(s, 'drift', 1).at(-1)).toMatchObject({ to: 1, on: true });
    expect(news(s, 'drift', 2).at(-1)).toMatchObject({ to: 2, on: false });
    next(s);
    expect(s.cities.a!.owner).toBe(1);
  });

  it('does not reward getting back a city that was lost before cities could change sides', () => {
    const s = border();
    s.players[0]!.ages.glories = [
      { id: 'conquest', of: 'rome', turn: 1, fame: 0 },
      { id: 'conquest', of: 'x', turn: 1, fame: 3 },
    ];
    const old = JSON.parse(serialize(s));
    const field = Object.keys(old).find((k) => old[k] === SAVE_VERSION)!;
    old[field] = 32;
    for (const p of old.players) delete p.plan.parks;
    const now = deserialize(JSON.stringify(old));
    expect(now.players[0]!.plan.parks).toEqual({});
    const welcome = now.players[0]!.ages.glories.filter((g) => g.id === 'welcome');
    expect(welcome).toMatchObject([{ of: 'rome', fame: 0 }]);
  });

  it('treats a town led by a defeated player like a country, and never takes that town itself', () => {
    const s = border();
    s.players[1]!.leads = { town: 'cahokia', friend: null } as never;
    // The town they lead is their capital. A city can still choose them.
    const need = driftNeeded(s.speed);
    s.cities.a!.drift = { to: 1, n: need - 1 };
    s.cities.rome!.drift = { to: 0, n: need };
    next(s);
    expect(s.cities.a!.owner).toBe(1);
    expect(s.cities.rome!.owner).toBe(1);
  });

  it('takes only one city of a country in a turn, and never its last', () => {
    const s = border();
    const need = driftNeeded(s.speed);
    s.cities.b = { ...city('b', 0, AT + 80), size: 9 };
    s.cities.a!.drift = { to: 1, n: need };
    s.cities.b.drift = { to: 1, n: need };
    next(s);
    const left = Object.values(s.cities).filter((c) => c.owner === 0 && !c.small);
    expect(left.length).toBeGreaterThanOrEqual(2);
  });

  it('sends soldiers home and lets treasures stay with their country', () => {
    const s = border([{ type: 'warrior', owner: 0, at: AT }]);
    s.players[1]!.society.total = 9000;
    s.cities.a!.buildings.push('museum' as never);
    s.cities.a!.drift = { to: 1, n: driftNeeded(s.speed) - 1 };
    act(s, 0, { type: 'order', unit: 'u0', order: { do: 'fortify' } });
    next(s);
    expect(s.cities.a!.owner).toBe(1);
    expect(s.units.u0!.at).not.toBe(AT);
  });
});
