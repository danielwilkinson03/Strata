import { describe, expect, it } from 'vitest';
import { PARK_RENOWN } from '../src/content/renown.ts';
import {
  beautyOf,
  canImprove,
  canPave,
  canPlot,
  disc,
  type GameState,
  neighbours,
  parkAt,
  parkGains,
  parkOf,
  parkPlots,
  parkPrice,
  parseAction,
  renownOf,
  seededRng,
  viewFor,
} from '../src/index.ts';
import { tradersWay } from '../src/roads.ts';
import { captureCity } from '../src/turn/capture.ts';
import { cityReport } from '../src/turn/economy.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { planPath } from '../src/turn/movement.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, war } from './helpers.ts';

const AT = 1008;
/** A city with a mountain two tiles away and woods on three tiles beside that. */
function country(units: Parameters<typeof arena>[0] = []): GameState {
  const { state } = arena(units);
  state.cities.a = { ...city('a', 0, AT), size: 3, capital: true };
  for (const i of disc(state.grid, AT, 3)) Object.assign(state.tiles[i]!, { o: 0, c: 'a' });
  state.tiles[PEAK]!.t = 'mountain';
  for (const i of WOODS(state)) state.tiles[i]!.f = 'forest';
  Object.assign(state.players[0]!, { gold: 900, techs: ['photography'] });
  syncVision(state);
  return state;
}
const PEAK = AT + 2;
const WOODS = (s: GameState) =>
  neighbours(s.grid, PEAK)
    .filter((i) => s.tiles[i]!.c === 'a')
    .slice(0, 3);
const next = (s: GameState) => resolveTurn(s, seededRng(2));
const plan = (s: GameState, at: number | null = PEAK, seat = 0, id = 'a') =>
  act(s, seat, { type: 'park', city: id, at });
const open = (s: GameState) => {
  expect(plan(s).ok).toBe(true);
  next(s);
  expect(parkOf(s, s.cities.a!)).toHaveLength(4);
};
const news = (s: GameState, type: string, seat = 0) => s.players[seat]!.events.filter((e) => e.type === type);

describe('national parks', () => {
  it('opens as the turn ends, for gold, and brings culture, visitors and happiness', () => {
    const s = country();
    const { gold } = s.players[0]!;
    expect(plan(s).ok).toBe(true);
    expect(s.tiles.some((t) => t.pk)).toBe(false);
    expect(s.players[0]!.gold).toBe(gold);
    next(s);
    expect(news(s, 'park')).toMatchObject([{ city: 'a', tiles: 4, at: PEAK }]);
    const after = cityReport(s, s.cities.a!);
    for (const t of s.tiles) delete t.pk;
    const before = cityReport(s, s.cities.a!);
    // At least, because a happier city also works better.
    expect(after.yields.culture - before.yields.culture).toBeGreaterThanOrEqual(5);
    expect(after.yields.gold - before.yields.gold).toBeGreaterThanOrEqual(2.5);
    expect(parkGains(s, parkAt(s, s.cities.a!, PEAK, ['photography'])!, [])).toMatchObject({
      culture: 5,
      gold: 2.5,
      happiness: 1,
    });
    expect(after.happiness.total - before.happiness.total).toBe(1);
    expect(s.players[0]!.gold).toBeLessThan(gold - parkPrice(5, s.speed) + 20);
  });

  it('takes a beautiful heart, wild land round it, the right technology and enough gold', () => {
    const s = country();
    expect(plan(s, AT)).toEqual({ ok: false, error: 'not-allowed' });
    expect(plan(s, AT - 1)).toEqual({ ok: false, error: 'not-allowed' });
    const p = s.players[0]!;
    p.techs = [];
    expect(plan(s)).toEqual({ ok: false, error: 'not-allowed' });
    p.techs = ['photography'];
    p.gold = 10;
    expect(plan(s)).toEqual({ ok: false, error: 'too-poor' });
    p.gold = 900;
    const [a, b] = WOODS(s) as [number, number];
    s.tiles[a]!.i = 'hunting-camp';
    expect(parkAt(s, s.cities.a!, PEAK, p.techs)).toHaveLength(3);
    s.tiles[b]!.r = 'deer';
    expect(plan(s)).toEqual({ ok: false, error: 'not-allowed' });
    // What nobody can see yet does not give itself away.
    s.tiles[b]!.r = 'uranium';
    expect(plan(s).ok).toBe(true);
  });

  it('can grow round a natural wonder in the sea', () => {
    const s = country();
    for (const i of [PEAK, ...neighbours(s.grid, PEAK)]) s.tiles[i] = { ...s.tiles[i]!, t: 'coast' };
    for (const i of WOODS(s)) delete s.tiles[i]!.f;
    expect(parkPlots(s, s.cities.a!, ['photography'])).toEqual([]);
    s.tiles[PEAK]!.n = 'great-barrier-reef';
    const [best] = parkPlots(s, s.cities.a!, ['photography']);
    expect(best!.at).toBe(PEAK);
    expect(best!.beauty).toBe(4 + best!.tiles.length);
  });

  it('protects the land for good, also when the city falls', () => {
    const s = country([{ type: 'warrior', owner: 1, at: AT }]);
    open(s);
    const [tree] = WOODS(s) as [number];
    const { techs } = s.players[0]!;
    delete s.tiles[tree]!.f;
    expect(canImprove(s.tiles[tree]!, 'farm', techs)).toBe(false);
    expect(canImprove(s.tiles[tree]!, 'fort', techs)).toBe(false);
    expect(canPave(s.tiles[tree]!, 0, 2)).toBe(false);
    expect(canPlot(s, s.cities.a!, 'campus', tree, techs)).toBe(false);
    s.tiles[tree]!.f = 'forest';
    expect(plan(s)).toEqual({ ok: false, error: 'not-allowed' });
    captureCity(s, s.cities.a!, s.units.u0!, seededRng(1));
    expect(parkOf(s, s.cities.a!)).toHaveLength(4);
    expect(renownOf(s, 1)).toBe(0);
    s.players[1]!.techs = ['printing-press'];
    expect(renownOf(s, 1)).toBeCloseTo(5 * PARK_RENOWN);
  });

  it('has no visitors under fallout or where an enemy stands', () => {
    const s = country([{ type: 'warrior', owner: 1, at: WOODS(country())[0]! }]);
    const tiles = [PEAK, ...WOODS(s)];
    const full = parkGains(s, tiles, []).culture;
    war(s, 0, 1);
    for (const i of tiles) s.tiles[i]!.pk = 1;
    const held = cityReport(s, s.cities.a!).yields.culture;
    delete s.units.u0;
    expect(cityReport(s, s.cities.a!).yields.culture - held).toBeCloseTo(1);
    // Forest under the sea brings nobody either, and nothing new can be protected there.
    const [low] = WOODS(s) as [number];
    s.tiles[low]!.fl = 1;
    expect(parkGains(s, tiles, []).culture).toBe(full - 1);
    for (const i of tiles) delete s.tiles[i]!.pk;
    expect(parkAt(s, s.cities.a!, PEAK, ['photography'])).not.toContain(low);
    delete s.tiles[low]!.fl;
    s.tiles[PEAK]!.x = 5;
    expect(parkGains(s, tiles, []).culture).toBe(full - 2);
    for (const i of tiles) s.tiles[i]!.x = 5;
    expect(parkGains(s, tiles, [])).toMatchObject({ culture: 0, gold: 0, happiness: 0 });
  });

  it('brings more gold once visitors can fly', () => {
    const s = country();
    const tiles = [PEAK, ...WOODS(s)];
    expect(parkGains(s, tiles, ['flight']).gold).toBe(beautyOf(s, tiles));
  });

  it('costs nothing if the land or the gold is gone when the turn ends', () => {
    const s = country();
    plan(s);
    for (const i of WOODS(s)) s.tiles[i]!.i = 'hunting-camp';
    next(s);
    expect(news(s, 'park-failed')).toHaveLength(1);
    expect(s.players[0]!.gold).toBeGreaterThanOrEqual(900);
    const t = country();
    plan(t);
    t.players[0]!.gold = 1;
    next(t);
    expect(news(t, 'unpaid')).toMatchObject([{ what: 'park', city: 'a' }]);
    expect(t.tiles.some((x) => x.pk)).toBe(false);
  });

  it('leaves land alone that is meant for a district', () => {
    const s = country();
    const [tree] = WOODS(s) as [number];
    s.cities.a!.plots = { campus: tree };
    expect(parkAt(s, s.cities.a!, PEAK, ['photography'])).not.toContain(tree);
    expect(parkAt(viewFor(s, 0), viewFor(s, 0).cities[0]!, PEAK, ['photography'])).not.toContain(tree);
    s.cities.a!.plots = { campus: PEAK };
    expect(plan(s)).toEqual({ ok: false, error: 'not-allowed' });
  });

  it('sends new roads round it, and lets one that was there become a railway', () => {
    const s = country([{ type: 'worker', owner: 0, at: AT + 4 }]);
    s.cities.b = { ...city('b', 0, AT + 8) };
    const straight = tradersWay(s, s.cities.a!, s.cities.b)!;
    for (const i of straight) if (i !== s.cities.b.at) s.tiles[i]!.pk = 1;
    syncVision(s);
    const round = tradersWay(s, s.cities.a!, s.cities.b)!;
    expect(round.some((i) => s.tiles[i]!.pk)).toBe(false);
    const built = planPath(s, s.units.u0!, s.cities.b.at, undefined, true);
    expect(built?.some((i) => s.tiles[i]!.pk) ?? false).toBe(false);
    const old = s.tiles[straight[0]!]!;
    old.rd = 1;
    expect(canPave(old, 0, 2)).toBe(true);
    expect(canPave(old, 0, 1)).toBe(false);
  });

  it('can be taken back before the turn ends, and one plan replaces another', () => {
    const s = country();
    plan(s);
    const [tree] = WOODS(s) as [number];
    if (parkAt(s, s.cities.a!, tree, ['photography'])) expect(plan(s, tree).ok).toBe(true);
    expect(Object.keys(s.players[0]!.plan.parks)).toEqual(['a']);
    expect(plan(s, null).ok).toBe(true);
    expect(s.players[0]!.plan.parks).toEqual({});
  });

  it('is only for the country itself, on the open turn, before confirming, and nobody else learns the plan', () => {
    const s = country([{ type: 'warrior', owner: 1, at: AT + 5 }]);
    s.players[1]!.techs = ['photography'];
    s.players[1]!.gold = 900;
    s.players[0]!.kind = s.players[1]!.kind = 'human';
    expect(plan(s, PEAK, 1)).toEqual({ ok: false, error: 'not-yours' });
    const before = JSON.stringify(viewFor(s, 1));
    expect(plan(s).ok).toBe(true);
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    act(s, 0, { type: 'confirm' });
    expect(plan(s, null)).toEqual({ ok: false, error: 'already-confirmed' });
    next(s);
    // A park is there for all who can see the land.
    expect(viewFor(s, 0).tiles[PEAK]!.pk).toBe(1);
    expect(viewFor(s, 1).tiles[PEAK]).toBeNull();
    s.units.u0!.at = PEAK + 2;
    syncVision(s);
    expect(viewFor(s, 1).tiles[PEAK]!.pk).toBe(1);
    expect(news(s, 'park', 1)).toHaveLength(0);
  });

  it('rebuilds requests from known parts', () => {
    expect(parseAction({ type: 'park', city: 'a', at: 5, x: 1 })).toEqual({ type: 'park', city: 'a', at: 5 });
    expect(parseAction({ type: 'park', city: 'a', at: null })).toEqual({ type: 'park', city: 'a', at: null });
    for (const at of [-1, 1.5, '5', undefined])
      expect(parseAction({ type: 'park', city: 'a', at })).toBeNull();
  });
});
