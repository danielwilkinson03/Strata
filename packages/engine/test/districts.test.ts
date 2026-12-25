import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  canPlot,
  cityDefence,
  DISTRICT_IDS,
  DISTRICT_REPAIR,
  DISTRICTS,
  deserialize,
  disc,
  districtDef,
  districtRoom,
  type GameState,
  hostOf,
  type Item,
  neighbours,
  parseAction,
  placeParts,
  plotOf,
  plotsFor,
  scaled,
  seededRng,
  serialize,
  TECHS,
  type Tile,
  viewFor,
} from '../src/index.ts';
import { captureCity } from '../src/turn/capture.ts';
import { cityReport, upkeep } from '../src/turn/economy.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

const AT = 1000;
/** A city that owns all land around it, in an empty world of grass. Its owner knows everything about districts. */
function town(size = 9, units: Parameters<typeof arena>[0] = []): GameState {
  const { state } = arena(units);
  state.cities.a = { ...city('a', 0, AT), size };
  for (const i of disc(state.grid, AT, 3)) Object.assign(state.tiles[i]!, { o: 0, c: 'a' });
  state.players[0]!.techs = [...new Set(DISTRICT_IDS.map((d) => DISTRICTS[d].tech))];
  syncVision(state);
  return state;
}
const ring = (s: GameState, r: number) => {
  const inner = new Set(disc(s.grid, AT, r - 1));
  return disc(s.grid, AT, r).filter((i) => !inner.has(i));
};
const next = (s: GameState) => resolveTurn(s, seededRng(2));
const finish = (s: GameState, item: Item) => {
  s.cities.a!.stock[item] = 99_999;
  next(s);
};
const make = (s: GameState, item: Item | null, seat = 0) =>
  act(s, seat, { type: 'produce', city: 'a', item });
const plot = (s: GameState, district: (typeof DISTRICT_IDS)[number], at: number | null, seat = 0) =>
  act(s, seat, { type: 'plot', city: 'a', district, at });
const standing = (s: GameState) => s.tiles.flatMap((t, at) => (t.q ? [{ q: t.q, at }] : []));

describe('what districts are', () => {
  it('names real buildings and technologies, and each building belongs to one district at most', () => {
    const seen = new Set<string>();
    for (const id of DISTRICT_IDS) {
      const d = districtDef(id);
      expect(TECHS).toHaveProperty([d.tech]);
      expect(d.sources.length).toBeGreaterThan(0);
      for (const b of d.buildings) {
        expect(BUILDINGS).toHaveProperty([b]);
        // A country's own version counts by itself, through the building it replaces.
        expect(BUILDINGS[b].replaces, b).toBeUndefined();
        expect(seen.has(b), b).toBe(false);
        seen.add(b);
      }
    }
  });
});

describe('building a district', () => {
  it('puts it on the chosen tile, in place of what was there', () => {
    const s = town();
    const at = ring(s, 2)[3]!;
    Object.assign(s.tiles[at]!, { i: 'farm', f: 'forest', w: { i: 'mine', left: 2 } });
    expect(plot(s, 'campus', at).ok).toBe(true);
    expect(make(s, 'district:campus').ok).toBe(true);
    finish(s, 'district:campus');
    expect(standing(s)).toEqual([{ q: 'campus', at }]);
    expect(s.tiles[at]).toMatchObject({ t: 'grassland', o: 0, c: 'a' });
    for (const gone of ['i', 'f', 'w'] as const) expect(s.tiles[at]![gone]).toBeUndefined();
    expect(s.cities.a).toMatchObject({ making: null, plots: {} });
    expect(s.players[0]!.events).toContainEqual(
      expect.objectContaining({ type: 'built', item: 'district:campus', at }),
    );
  });

  it('finds the best place by itself, and keeps to it while the work goes on', () => {
    const s = town();
    const best = ring(s, 2)[0]!;
    const out = neighbours(s.grid, best).filter((i) => !disc(s.grid, AT, 2).includes(i));
    for (const i of out) s.tiles[i]!.t = 'mountain';
    make(s, 'district:campus');
    expect(s.cities.a!.plots.campus).toBe(best);
    // A better place comes up later, but the work has begun.
    for (const i of neighbours(s.grid, ring(s, 1)[3]!)) if (i !== AT) s.tiles[i]!.rv = 63;
    finish(s, 'district:campus');
    expect(standing(s)).toEqual([{ q: 'campus', at: best }]);
  });

  it('chooses again if the place is lost, and waits if there is none', () => {
    const s = town();
    const at = ring(s, 2)[0]!;
    plot(s, 'campus', at);
    make(s, 'district:campus');
    Object.assign(s.tiles[at]!, { o: 1, c: 'b' });
    expect(plotOf(s, s.cities.a!, 'campus', s.players[0]!.techs)).not.toBe(at);
    for (const i of disc(s.grid, AT, 3)) if (i !== AT) Object.assign(s.tiles[i]!, { o: 1, c: 'b' });
    s.cities.a!.stock['district:campus'] = 50;
    next(s);
    expect(standing(s)).toEqual([]);
    expect(s.cities.a!.stock['district:campus']).toBe(50);
  });

  it('refuses the city itself, other land, mountains, wonders, visible resources and other districts', () => {
    const s = town();
    const [a, b, c, d, e, f] = ring(s, 2);
    s.tiles[a!]!.t = 'mountain';
    s.tiles[b!]!.n = 'uluru';
    s.tiles[c!]!.r = 'wheat';
    s.tiles[d!]!.q = 'market';
    s.tiles[e!]!.c = 'other';
    s.tiles[f!]!.f = 'oasis';
    const far = disc(s.grid, AT, 4).at(-1)!;
    Object.assign(s.tiles[far]!, { o: 0, c: 'a' });
    for (const at of [AT, a, b, c, d, e, f, far, 999_999])
      expect(plot(s, 'campus', at!), `${at}`).toEqual({ ok: false, error: 'not-allowed' });
    expect(plot(s, 'campus', ring(s, 1)[0]!).ok).toBe(true);
    expect(plot(s, 'port', ring(s, 1)[0]!).ok).toBe(false);
  });

  it('does not give away a resource the player cannot see yet', () => {
    const s = town();
    const at = ring(s, 2)[0]!;
    s.tiles[at]!.r = 'uranium';
    expect(plot(s, 'campus', at).ok).toBe(true);
    make(s, 'district:campus');
    finish(s, 'district:campus');
    // Once it comes to light, a district does not stand in the way of using it.
    s.players[0]!.techs = Object.keys(TECHS) as never;
    expect(viewFor(s, 0).you.supply.uranium?.have).toBeGreaterThan(0);
  });

  it('keeps the places of two districts apart, and the latest choice counts', () => {
    const s = town(9);
    const best = plotOf(s, s.cities.a!, 'market', s.players[0]!.techs)!;
    plot(s, 'campus', best);
    make(s, 'district:market');
    expect(s.cities.a!.plots.campus).toBe(best);
    expect(s.cities.a!.plots.market).not.toBe(best);
    // The player gives the place away after all.
    plot(s, 'market', best);
    expect(s.cities.a!.plots).toEqual({ market: best });
  });

  it('a place chosen before a resource turned up there can still be chosen', () => {
    const s = town();
    const at = ring(s, 1)[0]!;
    const p = s.players[0]!;
    p.techs = p.techs.filter((t) => t !== 'iron-working' && t !== 'bronze-working');
    s.tiles[at]!.r = 'iron';
    expect(plot(s, 'campus', at)).toEqual({ ok: true });
    p.techs.push('bronze-working', 'iron-working');
    expect(plot(s, 'campus', at)).toEqual({ ok: true });
    expect(plot(s, 'industry', at)).toEqual({ ok: false, error: 'not-allowed' });
    const v = viewFor(s, 0);
    expect(plotsFor(v, hostOf(v.cities[0]!), 'campus', p.techs).some((o) => o.at === at)).toBe(true);
  });

  it('never tears down a fort by itself, but lets the player do so', () => {
    const s = town();
    const spare = ring(s, 1)[0]!;
    for (const i of disc(s.grid, AT, 3)) if (i !== AT && i !== spare) s.tiles[i]!.i = 'fort';
    expect(plotOf(s, s.cities.a!, 'campus', s.players[0]!.techs)).toBe(spare);
    expect(plot(s, 'campus', ring(s, 1)[1]!)).toEqual({ ok: true });
  });

  it('has room for one, and one more for every four citizens, and never two of a kind', () => {
    expect([1, 3, 4, 8, 12].map(districtRoom)).toEqual([1, 1, 2, 3, 4]);
    const s = town(3);
    s.tiles[ring(s, 1)[0]!]!.q = 'campus';
    expect(make(s, 'district:market').ok).toBe(false);
    s.cities.a!.size = 4;
    expect(make(s, 'district:campus').ok).toBe(false);
    expect(make(s, 'district:market').ok).toBe(true);
  });

  it('can be lined up before there is room for it, and starts once there is', () => {
    const s = town(3);
    s.tiles[ring(s, 1)[0]!]!.q = 'campus';
    make(s, 'unit:warrior');
    expect(act(s, 0, { type: 'queue', city: 'a', items: ['district:campus'] }).ok).toBe(false);
    expect(act(s, 0, { type: 'queue', city: 'a', items: ['district:market'] }).ok).toBe(true);
    finish(s, 'unit:warrior');
    expect(s.cities.a).toMatchObject({ making: null, queue: ['district:market'] });
    s.cities.a!.size = 4;
    next(s);
    expect(s.cities.a).toMatchObject({ making: 'district:market', queue: [] });
  });

  it('can be bought', () => {
    const s = town();
    s.players[0]!.gold = 5000;
    make(s, 'district:campus');
    expect(act(s, 0, { type: 'buy', city: 'a', on: true }).ok).toBe(true);
    next(s);
    expect(standing(s)).toHaveLength(1);
  });
});

describe('what a district gives', () => {
  it('is better in the right place', () => {
    const s = town();
    const at = ring(s, 2)[0]!;
    const { techs } = s.players[0]!;
    const before = placeParts(s, s.cities.a!, 'campus', at, techs);
    expect(before).toEqual([]);
    const around = neighbours(s.grid, at);
    s.tiles[around[0]!]!.t = 'mountain';
    s.tiles[around[1]!]!.t = 'mountain';
    s.tiles[around[2]!]!.q = 'market';
    s.tiles[at]!.rv = 1;
    expect(placeParts(s, s.cities.a!, 'campus', at, techs)).toEqual([
      { by: 'mountain', n: 2, gain: 2 },
      { by: 'river', n: 1, gain: 1 },
      { by: 'district', n: 1, gain: 0.5 },
    ]);
  });

  it('reaches the city, together with its buildings, and costs upkeep', () => {
    const s = town(3);
    const plain = cityReport(s, s.cities.a!).yields.science;
    const cost = upkeep(s, 0);
    s.tiles[ring(s, 3)[0]!]!.q = 'campus';
    expect(cityReport(s, s.cities.a!).yields.science).toBeCloseTo(plain + 2);
    expect(upkeep(s, 0)).toBe(cost + 1);
    s.cities.a!.buildings = ['library'];
    const withBoth = cityReport(s, s.cities.a!).yields.science;
    delete s.tiles[ring(s, 3)[0]!]!.q;
    expect(withBoth - cityReport(s, s.cities.a!).yields.science).toBeGreaterThanOrEqual(3);
  });

  it('brings happiness, faith, defence and training', () => {
    const s = town();
    const [a, b, c] = ring(s, 3);
    const was = { ...cityReport(s, s.cities.a!), defence: cityDefence(s, s.cities.a!) };
    s.tiles[a!]!.q = 'gardens';
    s.tiles[b!]!.q = 'sanctuary';
    s.tiles[c!]!.q = 'garrison';
    const now = cityReport(s, s.cities.a!);
    expect(now.happiness.total).toBe(was.happiness.total + 1);
    expect(now.faith).toBeGreaterThan(was.faith);
    expect(cityDefence(s, s.cities.a!)).toBe(was.defence + 4);
    make(s, 'unit:warrior');
    finish(s, 'unit:warrior');
    expect(Object.values(s.units).find((u) => u.type === 'warrior')!.xp).toBe(5);
  });

  it('nobody works its tile', () => {
    const s = town(40);
    const full = cityReport(s, s.cities.a!).idle;
    s.tiles[ring(s, 3)[0]!]!.q = 'sanctuary';
    expect(cityReport(s, s.cities.a!).idle).toBe(full + 1);
  });

  it('a port lets a city away from the shore build ships', () => {
    const s = town();
    const [at, more] = ring(s, 2);
    Object.assign(s.tiles[at!]!, { t: 'coast' });
    Object.assign(s.tiles[more!]!, { t: 'coast' });
    expect(make(s, 'unit:galley').ok).toBe(false);
    expect(make(s, 'building:lighthouse').ok).toBe(false);
    plot(s, 'port', at!);
    make(s, 'district:port');
    finish(s, 'district:port');
    expect(standing(s)).toEqual([{ q: 'port', at }]);
    expect(make(s, 'building:lighthouse').ok).toBe(true);
    expect(make(s, 'unit:galley').ok).toBe(true);
    finish(s, 'unit:galley');
    expect(Object.values(s.units).find((u) => u.type === 'galley')!.at).toBe(at);
  });

  it('shows the owner exactly what the server counts', () => {
    const s = newMatch(5);
    playTo(s, 150);
    let compared = 0;
    for (const p of s.players) {
      const v = viewFor(s, p.seat);
      for (const c of v.cities.filter((x) => x.own))
        for (const id of DISTRICT_IDS) {
          expect(plotsFor(v, hostOf(c), id, v.you.techs)).toEqual(plotsFor(s, s.cities[c.id]!, id, p.techs));
          compared++;
        }
    }
    expect(compared).toBeGreaterThan(40);
    expect(standing(s).length).toBeGreaterThan(5);
  });
});

describe('ruins', () => {
  /** An enemy soldier standing on the campus. */
  const raid = () => {
    const at = AT + 2;
    const s = town(9, [{ type: 'swordsman', owner: 1, at, order: { do: 'pillage' } }]);
    s.tiles[at]!.q = 'campus';
    war(s, 0, 1);
    syncVision(s);
    return { s, at };
  };

  it('an enemy can wreck one, and it is not repaired while they stay', () => {
    const { s, at } = raid();
    const gold = s.players[1]!.gold;
    next(s);
    expect(s.tiles[at]).toMatchObject({ q: 'campus', qw: scaled(DISTRICT_REPAIR, s.speed) });
    expect(s.players[1]!.gold).toBeGreaterThan(gold);
    expect(s.players[0]!.events).toContainEqual(
      expect.objectContaining({ type: 'lost-land', what: 'campus' }),
    );
    const plain = cityReport(s, s.cities.a!).yields.science;
    // What lies in ruins cannot be plundered again.
    s.units.u0!.order = { do: 'pillage' };
    next(s);
    expect(s.players[1]!.events.filter((e) => e.type === 'wrecked')).toHaveLength(1);
    delete s.units.u0;
    for (let i = 0; i < DISTRICT_REPAIR; i++) {
      expect(cityReport(s, s.cities.a!).yields.science).toBe(plain);
      next(s);
    }
    expect(s.tiles[at]!.qw).toBeUndefined();
    expect(cityReport(s, s.cities.a!).yields.science).toBeGreaterThan(plain);
  });

  it('gives nothing while an enemy stands in it', () => {
    const { s, at } = raid();
    s.units.u0!.order = null;
    const held = cityReport(s, s.cities.a!).yields.science;
    delete s.units.u0;
    expect(cityReport(s, s.cities.a!).yields.science).toBeGreaterThan(held);
    expect(s.tiles[at]!.qw).toBeUndefined();
  });

  it('stay with a city that is captured, some of them damaged', () => {
    let [whole, ruined] = [0, 0];
    for (let n = 0; n < 12; n++) {
      const s = town(9, [{ type: 'swordsman', owner: 1, at: AT + 1 }]);
      ring(s, 2).forEach((i, k) => {
        s.tiles[i]!.q = DISTRICT_IDS[k % DISTRICT_IDS.length]!;
      });
      s.cities.a!.plots = { campus: ring(s, 3)[0]! };
      captureCity(s, s.cities.a!, s.units.u0!, seededRng(n));
      expect(s.cities.a).toMatchObject({ owner: 1, plots: {} });
      expect(standing(s)).toHaveLength(12);
      ruined += s.tiles.filter((t) => t.qw).length;
      whole += s.tiles.filter((t) => t.q && !t.qw).length;
    }
    expect(ruined).toBeGreaterThan(20);
    expect(whole).toBeGreaterThan(ruined);
  });

  it('a garrison protects its own soldiers like a fort, and not the enemy', () => {
    const lost = (owner: number, q?: Tile['q']) => {
      const s = town(9, [
        { type: 'swordsman', owner: 0, at: AT + 2 },
        { type: 'swordsman', owner: 1, at: AT + 3, order: { do: 'move', to: AT + 2 } },
      ]);
      const [mine, foe] = [s.units.u0!, s.units.u1!];
      if (owner === 1) Object.assign(mine, { owner: 1 }) && Object.assign(foe, { owner: 0 });
      if (q) s.tiles[AT + 2]!.q = q;
      war(s, 0, 1);
      syncVision(s);
      next(s);
      return 100 - (s.units.u0?.hp ?? 0);
    };
    expect(lost(0, 'garrison')).toBeLessThan(lost(0));
    expect(lost(1, 'garrison')).toBe(lost(1));
  });
});

describe('fair play', () => {
  it('only the owner chooses, and not after confirming or for another turn', () => {
    const s = town();
    const at = ring(s, 2)[0]!;
    expect(plot(s, 'campus', at, 1)).toEqual({ ok: false, error: 'not-yours' });
    expect(act(s, 0, { type: 'confirm' }).ok).toBe(true);
    expect(plot(s, 'campus', at).ok).toBe(false);
    expect(s.cities.a!.plots).toEqual({});
    s.players[0]!.confirmed = false;
    s.turn += 1;
    expect(plot(s, 'campus', at).ok).toBe(true);
    expect(plot(s, 'campus', null).ok).toBe(true);
    expect(s.cities.a!.plots).toEqual({});
  });

  it('refuses requests that make no sense', () => {
    for (const bad of [
      { type: 'plot', city: 'a', district: 'casino', at: 3 },
      { type: 'plot', city: 'a', district: 'toString', at: 3 },
      { type: 'plot', city: 'a', district: 'campus', at: -1 },
      { type: 'plot', city: 'a', district: 'campus', at: 1.5 },
      { type: 'plot', city: 'a', district: 'campus' },
      { type: 'produce', city: 'a', item: 'district:casino' },
    ])
      expect(parseAction(bad), JSON.stringify(bad)).toBeNull();
    const extra = { type: 'plot', city: 'a', district: 'campus', at: 3, gold: 99 };
    expect(parseAction(extra)).toEqual({ type: 'plot', city: 'a', district: 'campus', at: 3 });
  });

  it('rivals see a district that stands, but not one that is planned or how long repairs take', () => {
    const s = town(9, [{ type: 'scout', owner: 1, at: AT + 3 }]);
    const at = AT + 2;
    syncVision(s);
    const before = JSON.stringify(viewFor(s, 1));
    plot(s, 'campus', at);
    make(s, 'district:campus');
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    Object.assign(s.tiles[at]!, { q: 'campus', qw: 4 });
    syncVision(s);
    expect(viewFor(s, 0).tiles[at]).toMatchObject({ q: 'campus', qw: 4 });
    expect(viewFor(s, 1).tiles[at]).toMatchObject({ q: 'campus', qw: 1 });
    // Out of sight, a rival remembers what they saw.
    delete s.units.u0;
    syncVision(s);
    delete s.tiles[at]!.qw;
    syncVision(s);
    expect(viewFor(s, 1).tiles[at]).toMatchObject({ q: 'campus', qw: 1 });
    expect(viewFor(s, 1).tiles[at]!.v).toBeUndefined();
  });
});

describe('matches that began without districts', () => {
  it('gets them once it is loaded', () => {
    const file = new URL('./fixtures/match-v19.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(standing(s)).toEqual([]);
    for (const c of Object.values(s.cities)) expect(c.plots).toEqual({});
    for (const p of s.players) p.kind = 'bot';
    for (let i = 0; i < 25; i++) endTurn(s);
    expect(standing(s).length).toBeGreaterThan(3);
    const again = deserialize(serialize(s));
    expect(serialize(again)).toBe(serialize(s));
  }, 60_000);
});

describe('bots', () => {
  it('build districts, and put them in good places', () => {
    const s = newMatch(5, 3, 'blitz');
    playTo(s, 70);
    const all = standing(s);
    expect(all.length).toBeGreaterThan(15);
    expect(new Set(all.map((d) => d.q)).size).toBeGreaterThan(4);
    for (const { q, at } of all) {
      const t = s.tiles[at]!;
      expect(t.i, q).toBeUndefined();
      expect(canPlot(s, s.cities[t.c!]!, q, at, [])).toBe(false);
    }
  }, 60_000);
});
