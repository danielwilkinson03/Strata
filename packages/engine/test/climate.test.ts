import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { climateFor, lowAt, stormier, sumGrid } from '../src/climate.ts';
import {
  BUILDINGS,
  type BuildingId,
  canMake,
  carbonOf,
  DISASTERS,
  deserialize,
  disc,
  type GameState,
  gridOf,
  makeable,
  neighbours,
  SEA_STEPS,
  TECH_IDS,
  tileYields,
  UNPOWERED,
  viewFor,
} from '../src/index.ts';
import { carbonDues, lawDues } from '../src/laws.ts';
import { isWalled } from '../src/strength.ts';
import { resolveClimate } from '../src/turn/climate.ts';
import { cityReport } from '../src/turn/economy.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo } from './helpers.ts';

const AT = 1000;
/** A city on a plain that knows every technology, with a coal mine and an oil well where asked. */
function town(buildings: BuildingId[] = [], fuels: ('coal' | 'oil')[] = []): GameState {
  const { state } = arena([]);
  state.cities.a = { ...city('a', 0, AT), size: 9, buildings };
  for (const i of disc(state.grid, AT, 3)) Object.assign(state.tiles[i]!, { o: 0, c: 'a' });
  fuels.forEach((r, n) => {
    Object.assign(state.tiles[AT + 1 + n]!, { r, i: 'mine' });
  });
  state.players[0]!.techs = [...TECH_IDS];
  syncVision(state);
  return state;
}
/** A spit of land: a tile of the city with water on `sides` sides. */
function shore(s: GameState, sides: number): number {
  const at = AT + 2;
  for (const i of neighbours(s.grid, at)
    .filter((n) => n !== AT)
    .slice(0, sides))
    s.tiles[i] = { t: 'coast' };
  return at;
}
const warm = (s: GameState, warmth: number) => Object.assign(s.climate!, { warmth, before: warmth });
const kinds = (s: GameState, seat = 0) => s.players[seat]!.events.map((e) => e.type);

describe('power', () => {
  it('uses clean power first, then oil, then coal', () => {
    const all: BuildingId[] = ['factory', 'steelworks', 'oil-power-station', 'power-station'];
    const { need, burnt, fuel } = sumGrid(all, { coal: 1, oil: 1 });
    expect(need).toBe(6);
    expect(burnt).toEqual({ oil: 6, coal: 0 });
    expect(fuel.coal).toBeGreaterThan(0);
    const cleaner = sumGrid([...all, 'wind-farm'], { coal: 1, oil: 1 });
    expect(cleaner.burnt.oil).toBe(6 - BUILDINGS['wind-farm'].power!);
    expect(cleaner.share).toBe(1);
  });

  it('leaves a power station idle without its fuel', () => {
    const s = town(['factory', 'oil-power-station']);
    expect(gridOf(s, 0)).toMatchObject({ share: 0, idle: { oil: BUILDINGS['oil-power-station'].power } });
    const fed = town(['factory', 'oil-power-station'], ['oil']);
    expect(gridOf(fed, 0)).toMatchObject({ share: 1, idle: {} });
  });

  it('makes a factory give less without power, and shares power between cities', () => {
    const s = town(['factory']);
    const at = (x: GameState) => cityReport(x, x.cities.a!).yields.production;
    const dark = at(s);
    s.cities.b = { ...city('b', 0, AT + 8), buildings: ['wind-farm'] };
    const lit = at(s);
    expect(lit).toBeGreaterThan(dark);
    expect(UNPOWERED).toBeGreaterThan(0);
    s.climate = null;
    s.cities.b!.buildings = [];
    // Without climate change in the match, factories work as they always did.
    expect(at(s)).toBe(lit);
  });

  it('counts carbon from power stations, factories, units and what is captured', () => {
    expect(carbonOf(town(['wind-farm', 'factory']), 0).net).toBe(0);
    expect(carbonOf(town(['factory']), 0)).toMatchObject({ stations: 0, engines: 1.5 });
    const s = town(['factory', 'oil-power-station'], ['oil']);
    expect(carbonOf(s, 0)).toMatchObject({ stations: 2.1, engines: 0, net: 2.1 });
    s.cities.a!.buildings.push('carbon-capture-plant', 'wind-farm');
    expect(carbonOf(s, 0).net).toBeLessThan(0);
  });
});

describe('the climate', () => {
  it('warms with the carbon of every country, and cools without it', () => {
    const s = town(['factory']);
    resolveClimate(s);
    const first = s.climate!.warmth;
    expect(first).toBeGreaterThan(0);
    expect(s.climate!.total[0]).toBe(1.5);
    s.cities.a!.buildings = [];
    resolveClimate(s);
    expect(s.climate!.warmth).toBeLessThan(first);
    expect(s.climate!.warmth).toBeGreaterThanOrEqual(0);
  });

  it('warns everyone before the sea rises, then floods low land beside it', () => {
    const s = town();
    const at = shore(s, 3);
    Object.assign(s.tiles[at]!, { i: 'farm', rd: 1 });
    warm(s, SEA_STEPS[0] + 0.3);
    resolveClimate(s);
    const { rises } = s.climate!;
    expect(rises).toBeGreaterThan(s.turn + 2);
    for (const p of s.players) expect(kinds(s, p.seat)).toContain('sea-warning');
    expect(s.tiles[at]!.fl).toBeUndefined();
    s.turn = rises! - 1;
    resolveClimate(s);
    expect(s.tiles[at]!.fl).toBeUndefined();
    s.turn = rises!;
    resolveClimate(s);
    expect(s.climate!.sea).toBe(1);
    expect(s.tiles[at]).toMatchObject({ fl: 1, rd: 1, o: 0 });
    expect(s.tiles[at]!.i).toBeUndefined();
    expect(kinds(s)).toContain('flooded');
    expect(kinds(s, 1)).not.toContain('flooded');
    expect(tileYields(s.tiles[at]!, TECH_IDS)).toMatchObject({ food: 1, production: 0, gold: 0 });
  });

  it('takes land with less water around it later, and never hills or the city itself', () => {
    expect(
      [1, 2, 3].map((n) => {
        const s = town();
        return lowAt(s, shore(s, n));
      }),
    ).toEqual([3, 2, 1]);
    const s = town();
    const at = shore(s, 3);
    s.tiles[at]!.h = 1;
    expect(lowAt(s, at)).toBe(0);
    for (const i of neighbours(s.grid, AT)) s.tiles[i] = { t: 'coast' };
    Object.assign(s.climate!, { sea: 3 });
    warm(s, 3.5);
    resolveClimate(s);
    expect(s.tiles[AT]!.fl).toBeUndefined();
  });

  it('dries the land again when the world cools, or when a city builds Sea Walls', () => {
    const wet = () => {
      const s = town();
      const at = shore(s, 3);
      s.climate!.sea = 1;
      warm(s, SEA_STEPS[0]);
      resolveClimate(s);
      expect(s.tiles[at]!.fl).toBe(1);
      return { s, at };
    };
    const cool = wet();
    warm(cool.s, SEA_STEPS[0] - 0.1);
    resolveClimate(cool.s);
    expect(cool.s.tiles[cool.at]!.fl).toBe(1);
    warm(cool.s, SEA_STEPS[0] - 0.5);
    resolveClimate(cool.s);
    expect(cool.s.climate!.sea).toBe(0);
    expect(cool.s.tiles[cool.at]!.fl).toBeUndefined();
    const walled = wet();
    walled.s.cities.a!.buildings.push('sea-walls');
    resolveClimate(walled.s);
    expect(walled.s.tiles[walled.at]!.fl).toBeUndefined();
    expect(walled.s.climate!.sea).toBe(1);
  });

  it('stops a flooded garrison from sheltering anyone', () => {
    const tile = { t: 'grassland', q: 'garrison', o: 0 } as const;
    expect(isWalled(tile, 0)).toBe(true);
    expect(isWalled({ ...tile, fl: 1 }, 0)).toBe(false);
  });

  it('offers Sea Walls only to a city with low land', () => {
    const s = town();
    expect(canMake(s, s.cities.a!, 'building:sea-walls')).toBe(false);
    shore(s, 1);
    expect(canMake(s, s.cities.a!, 'building:sea-walls')).toBe(true);
  });

  it('brings more hurricanes and floods to a warmer world', () => {
    const s = town();
    expect(stormier(s.climate, DISASTERS.hurricane.warms)).toBe(1);
    warm(s, 2);
    expect(stormier(s.climate, DISASTERS.hurricane.warms)).toBeGreaterThan(1.5);
    expect(stormier(s.climate, DISASTERS.flood.warms)).toBeGreaterThan(1);
    expect(stormier(null, DISASTERS.hurricane.warms)).toBe(1);
  });

  it('shares out a carbon tax, so that it costs the world nothing', () => {
    const s = town();
    s.climate!.carbon = [20, 0, 5, 0, -8];
    const dues = s.players.map((p) => carbonDues(s.climate!.carbon, p.seat, s));
    expect(dues.reduce((a, b) => a + b, 0)).toBeCloseTo(0);
    expect(dues[0]).toBeGreaterThan(0);
    expect(dues[1]).toBeLessThan(0);
    expect(lawDues(s, 0)).toBe(0);
  });
});

describe('what players know of the climate', () => {
  it('names only the countries a player has met', () => {
    const s = town();
    s.climate!.carbon = s.climate!.total = [10, 20, 30, 40, 0];
    s.players[0]!.met = [1];
    const { shares } = climateFor(s, 0)!;
    expect(shares.map((x) => x.seat)).toEqual([0, 1, null]);
    expect(shares.map((x) => x.now)).toEqual([10, 20, 70]);
  });

  it("does not show what a rival builds or burns this turn, or a rival's power", () => {
    const s = town();
    const before = JSON.stringify(viewFor(s, 0).climate);
    s.cities.b = { ...city('b', 1, 300), buildings: ['factory', 'oil-power-station'] };
    const view = viewFor(s, 0);
    expect(JSON.stringify(view.climate)).toBe(before);
    expect(view.you.grid.need).toBe(0);
    for (const p of view.players) for (const key of ['grid', 'carbon']) expect(p).not.toHaveProperty(key);
  });

  it('remembers land as it was last seen, and shows no flood out of sight', () => {
    const s = town();
    const view = viewFor(s, 0);
    const far = view.tiles.findIndex((t) => !t);
    s.tiles[far]!.fl = 1;
    expect(viewFor(s, 0).tiles[far]).toBeNull();
  });

  it('cannot be acted on after confirming, on another turn or for another player', () => {
    const s = newMatch(2);
    Object.assign(s.cities, { a: { ...city('a', 0, AT), size: 5 } });
    s.players[0]!.techs = [...TECH_IDS];
    const build = { type: 'produce', city: 'a', item: 'building:wind-farm' } as const;
    expect(act(s, 1, build).ok).toBe(false);
    expect(act(s, 0, build).ok).toBe(true);
    expect(act(s, 0, { type: 'confirm' }).ok).toBe(true);
    expect(act(s, 0, build).ok).toBe(false);
  });
});

describe('matches begun before climate change', () => {
  it('go on without it', () => {
    const file = new URL('./fixtures/match-v20.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(s.climate).toBeNull();
    for (const p of s.players) p.techs = [...TECH_IDS];
    const mine = Object.values(s.cities).filter((c) => s.players[c.owner]);
    for (const c of mine)
      for (const item of makeable(s, c)) {
        const id = item.split(':')[1] as BuildingId;
        if (item.startsWith('building:')) expect(BUILDINGS[id].climate, id).toBeUndefined();
      }
    const turn = s.turn;
    endTurn(s);
    playTo(s, turn + 4);
    expect(s.turn).toBeGreaterThan(turn);
    expect(s.climate).toBeNull();
    expect(viewFor(s, 0).climate).toBeNull();
    expect(viewFor(s, 0).you.grid.share).toBe(1);
  });
});

describe('bots', () => {
  it('build power stations, and clean ones among them', () => {
    const s = newMatch(0, 4, 'blitz');
    playTo(s, 95);
    const built = Object.values(s.cities).flatMap((c) => c.buildings);
    expect(built.some((b) => BUILDINGS[b].power)).toBe(true);
    expect(built.some((b) => BUILDINGS[b].power && !BUILDINGS[b].fuel)).toBe(true);
    expect(s.climate!.warmth).toBeGreaterThan(0.2);
  }, 120_000);
});
