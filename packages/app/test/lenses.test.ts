import {
  createMatch,
  distance,
  neighbours,
  RAIDERS,
  seededRng,
  type View,
  type ViewCity,
  type ViewUnit,
  viewFor,
} from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { LENS_IDS, lensOf, SHADE_IDS } from '../src/map/lenses.ts';

/** The first player's view of a wide, empty plain. */
function plain(): View {
  const view = structuredClone(viewFor(createMatch({ speed: 'quick', seats: [] }, seededRng(3)), 0));
  view.tiles = view.tiles.map(() => ({ t: 'grassland', v: 1 }));
  view.units = [];
  view.cities = [];
  return view;
}
const START = 1000;
const unit = (type: ViewUnit['type'], owner: number, at: number): ViewUnit =>
  ({ id: `${type}${at}`, type, owner, at, hp: 100, perks: [], order: null }) as unknown as ViewUnit;
const town = (id: string, owner: number, at: number, trade: string | null = null) =>
  ({
    id,
    name: id,
    at,
    owner,
    size: 4,
    ...(owner ? {} : { own: { trade, buildings: [] } }),
  }) as unknown as ViewCity;

describe('map views', () => {
  it('colours only land the player knows', () => {
    const view = plain();
    view.units = [unit('warrior', 1, START)];
    view.players[1]!.atWar = true;
    view.tiles.forEach((_, i) => {
      if (i !== START) view.tiles[i] = null;
    });
    for (const id of LENS_IDS)
      for (const [at, shade] of lensOf(view, id).tiles) {
        expect(at).toBe(START);
        expect(SHADE_IDS).toContain(shade);
      }
  });

  it('explains every colour it uses', () => {
    const view = plain();
    view.players[1]!.atWar = true;
    view.units = [0, 1, 2, 3].map((i) => unit('warrior', 1, START + i));
    view.tiles[START - 5]!.r = 'iron';
    view.tiles[START - 6]!.r = 'wheat';
    view.cities = [town('a', 0, START + 20)];
    for (const id of LENS_IDS) {
      const lens = lensOf(view, id);
      const known = lens.key.map((k) => k.shade);
      for (const shade of lens.tiles.values()) expect(known).toContain(shade);
    }
  });

  it('shows which land the rising sea takes first, and ticks land behind Sea Walls', () => {
    const view = plain();
    for (const at of neighbours(view.grid, START)) view.tiles[at]!.t = 'coast';
    view.tiles[START + 10]!.fl = 1;
    expect(lensOf(view, 'sea').tiles.get(START)).toBe('deadly');
    expect(lensOf(view, 'sea').tiles.get(START + 10)).toBe('water');
    view.tiles[START]!.h = 1;
    expect(lensOf(view, 'sea').tiles.has(START)).toBe(false);
    delete view.tiles[START]!.h;
    const home = town('a', 0, START + 3);
    home.own!.buildings = ['sea-walls'];
    view.cities = [home];
    view.tiles[START]!.c = 'a';
    expect(lensOf(view, 'sea').tiles.has(START)).toBe(false);
    expect(lensOf(view, 'sea').labels).toEqual([{ at: START, text: '✓' }]);
    view.climate = null;
    expect(lensOf(view, 'sea').tiles.size).toBe(0);
  });

  it('ticks a resource once it is in use', () => {
    const view = plain();
    Object.assign(view.tiles[START]!, { r: 'iron', o: 0 });
    Object.assign(view.tiles[START + 1]!, { r: 'iron', o: 0, i: 'mine' });
    Object.assign(view.tiles[START + 2]!, { r: 'iron', o: 1, i: 'mine' });
    Object.assign(view.tiles[START + 3]!, { t: 'coast', r: 'pearls', o: 0 });
    const lens = lensOf(view, 'resources');
    expect([...lens.tiles.keys()]).toEqual([START, START + 1, START + 2, START + 3]);
    // Pearls need no improvement.
    expect(lens.labels.map((l) => l.at)).toEqual([START + 1, START + 3]);
  });

  it('offers no city place where a city could not be founded', () => {
    const view = plain();
    view.cities = [town('a', 1, START)];
    view.tiles[START + 10]!.o = 1;
    view.tiles[START + 11]!.t = 'ocean';
    const { tiles, labels } = lensOf(view, 'sites');
    expect(tiles.size).toBeGreaterThan(50);
    for (const at of tiles.keys()) expect(distance(view.grid, at, START)).toBeGreaterThan(3);
    expect(tiles.has(START + 10) || tiles.has(START + 11)).toBe(false);
    for (const { at } of labels) expect(tiles.get(at)).toBe('best');
  });

  it('counts how many enemies could strike a tile, and leaves out everyone at peace', () => {
    const view = plain();
    view.units = [unit('warrior', 1, START), unit('warrior', 2, START + 30), unit('warrior', 0, START + 1)];
    expect(lensOf(view, 'danger').tiles.size).toBe(0);
    view.players[1]!.atWar = true;
    const one = lensOf(view, 'danger');
    expect(one.tiles.get(START + 1)).toBe('risk');
    expect(one.labels).toEqual([{ at: START + 1, text: '!' }]);
    expect([...one.tiles.keys()].every((at) => distance(view.grid, at, START) <= 2)).toBe(true);
    view.units.push(unit('warrior', 1, START + 2));
    expect(lensOf(view, 'danger').tiles.get(START + 1)).toBe('peril');
  });

  it('leaves out raiders who were paid to stay away', () => {
    const view = plain();
    const raider = unit('warrior', RAIDERS, START);
    view.units = [raider];
    view.tiles[START]!.camp = 1;
    expect(lensOf(view, 'danger').tiles.size).toBeGreaterThan(0);
    view.camps = [{ at: START, targets: [], truce: 9 }];
    raider.truce = true;
    expect(lensOf(view, 'danger').tiles.size).toBe(0);
  });

  it('lets an enemy cross the ocean they are seen on, whatever the player knows', () => {
    const view = plain();
    view.tiles.forEach((t, i) => {
      if (distance(view.grid, i, START) < 6) t!.t = 'ocean';
    });
    view.players[1]!.atWar = true;
    expect(view.you.techs).not.toContain('navigation');
    for (const type of ['galley', 'warrior'] as const) {
      view.units = [unit(type, 1, START)];
      expect(lensOf(view, 'danger').tiles.has(START + 2), type).toBe(true);
    }
  });

  it('shows running trade routes, and the best new one while there is room for it', () => {
    const view = plain();
    view.cities = [town('a', 0, START, 'b'), town('b', 0, START + 6), town('c', 1, START + 9)];
    view.you.routes = { used: 1, limit: 2 };
    const lens = lensOf(view, 'trade');
    expect(lens.lines).toEqual([
      { from: START, to: START + 6, running: true },
      { from: START + 6, to: START + 9, running: false },
    ]);
    view.you.routes.limit = 1;
    expect(lensOf(view, 'trade').lines).toHaveLength(1);
  });
});
