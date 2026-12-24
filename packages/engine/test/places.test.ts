import { describe, expect, it } from 'vitest';
import {
  type Action,
  applyAction,
  createMatch,
  deserialize,
  distance,
  type GameState,
  MAP_SIZES,
  MAP_TYPES,
  type MapSizeId,
  type MapTypeId,
  type NamedPlace,
  neighbours,
  PLACE_NAMES,
  parseAction,
  placeTitle,
  REAL_PLACES,
  SPARE_NAMES,
  seededRng,
  serialize,
  terrainDef,
  viewFor,
} from '../src/index.ts';
import { layPlaces } from '../src/world/places.ts';
import { act, arena, city, endTurn, newMatch, playTo } from './helpers.ts';

const KINDS = ['river', 'range', 'desert'] as const;
const TYPES = Object.keys(MAP_TYPES) as MapTypeId[];
const SIZES = Object.keys(MAP_SIZES) as MapSizeId[];
const events = (s: GameState, seat: number, type: string) =>
  viewFor(s, seat).you.events.filter((e) => e.type === type);

describe('the lists of names', () => {
  it('never offer the same name to two countries', () => {
    for (const k of KINDS) {
      const all = [...Object.values(PLACE_NAMES).flatMap((of) => of[k]), ...SPARE_NAMES[k]];
      expect(new Set(all).size, k).toBe(all.length);
    }
  });

  it('read well in full', () => {
    expect(placeTitle({ kind: 'river', name: 'Nile' })).toBe('Nile River');
    expect(placeTitle({ kind: 'river', name: 'Rio Grande' })).toBe('Rio Grande');
    expect(placeTitle({ kind: 'range', name: 'Alps' })).toBe('Alps');
  });
});

describe('places with a name', () => {
  it('are whole rivers, ranges, deserts and wonders, on every kind of map', () => {
    for (const type of TYPES) {
      const s = createMatch({ speed: 'blitz', seats: [], world: { type, size: 'standard' } }, seededRng(3));
      const places = s.places!;
      expect(new Set(places.map((p) => p.id)).size).toBe(places.length);
      for (const k of [...KINDS, 'wonder'] as const) expect(places.some((p) => p.kind === k)).toBe(true);
      for (const p of places) {
        expect(p).toMatchObject({ found: null, by: null });
        for (const i of p.tiles) {
          const t = s.tiles[i]!;
          if (p.kind === 'river') expect(t.rv).toBeGreaterThan(0);
          if (p.kind === 'range') expect(t.t).toBe('mountain');
          if (p.kind === 'desert') expect(t.t).toBe('desert');
          if (p.kind === 'wonder') expect(t.n).toBeDefined();
        }
      }
      const real = places.filter((p) => p.real && p.kind !== 'wonder').map((p) => p.name);
      expect(real.length > 0).toBe(type === 'earth');
      expect(new Set(real).size).toBe(real.length);
      if (type === 'earth')
        expect(real).toEqual(expect.arrayContaining(['Sahara', 'Andes', 'Himalayas', 'Rocky Mountains']));
    }
  });

  it('never leave two places with one name in a whole match', () => {
    for (const type of ['continents', 'earth'] as const) {
      const s = createMatch({ speed: 'blitz', seats: [], world: { type, size: 'large' } }, seededRng(8));
      playTo(s, 70);
      const names = s.places!.filter((p) => p.found !== null).map((p) => `${p.kind} ${p.name}`);
      expect(names.length).toBeGreaterThan(15);
      expect(new Set(names).size).toBe(names.length);
      const real = new Set(KINDS.flatMap((k) => REAL_PLACES[k].map((r) => r.name)));
      if (type === 'earth')
        for (const p of s.places!) if (!p.real && p.name) expect(real.has(p.name)).toBe(false);
    }
  });
});

/** Ann (seat 0, Egypt) and Ben (seat 1, Rome) near a range of mountains nobody has seen. */
function range(units: Parameters<typeof arena>[0], strangers = true) {
  const { state, unit } = arena([]);
  state.players[0]!.civ = 'egypt';
  state.players[1]!.civ = 'japan';
  for (const at of [1000, 1001, 1002]) state.tiles[at] = { t: 'mountain' };
  state.places = layPlaces(state, seededRng(1));
  if (strangers) for (const p of state.players) p.met = [];
  units.forEach((u, n) => {
    state.units[`s${n}`] = {
      id: `s${n}`,
      order: null,
      hp: 100,
      xp: 0,
      perks: [],
      pick: null,
      type: u.type,
      owner: u.owner,
      at: u.at,
    };
  });
  return { state, unit, place: state.places[0]! as NamedPlace };
}
const scout = (owner: number, at: number) => ({ type: 'scout' as const, owner, at });

describe('finding a place', () => {
  it('names it after something from the finder’s own country and tells only them', () => {
    const { state, place } = range([scout(0, 998)]);
    expect(viewFor(state, 0).places).toEqual([]);
    endTurn(state);
    expect(place).toMatchObject({ by: 0, found: 1, name: PLACE_NAMES.egypt.range[0] });
    expect(events(state, 0, 'place')).toHaveLength(1);
    expect(events(state, 1, 'place')).toHaveLength(0);
    expect(viewFor(state, 0).places[0]).toMatchObject({
      by: 0,
      name: place.name,
      options: [...PLACE_NAMES.egypt.range],
    });
    // Somebody who has not been there learns nothing.
    expect(viewFor(state, 1).places).toEqual([]);
    expect(JSON.stringify(viewFor(state, 1))).not.toContain(place.name);
  });

  it('gives credit to whoever saw more of it, and to chance when both saw the same', () => {
    const won = (a: number, b: number) => {
      const by = [0, 0];
      for (let seed = 0; seed < 40; seed++) {
        const { state, place } = range([scout(0, a), scout(1, b)]);
        endTurn(state, seededRng(seed));
        by[place.by!]!++;
      }
      return by;
    };
    // Tiles 999 and 1003 lie on either side of the range, and 997 further off.
    expect(won(997, 1003)[1]).toBe(40);
    const [a, b] = won(999, 1003);
    expect(Math.min(a!, b!)).toBeGreaterThan(8);
  });

  it('draws spare names by chance, so that they do not tell how many others were given', () => {
    const names = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const { state, place } = range([scout(0, 998)]);
      for (const n of PLACE_NAMES.egypt.range)
        state.places!.push({ ...place, id: n, tiles: [], name: n, found: 1, by: 0 });
      endTurn(state, seededRng(seed));
      expect(SPARE_NAMES.range).toContain(place.name);
      names.add(place.name);
    }
    expect(names.size).toBeGreaterThan(4);
  });

  it('hides the name and its giver from those who have not met them, until they do', () => {
    const { state, place } = range([scout(0, 999)]);
    endTurn(state);
    delete state.units.s0;
    state.units.s1 = { ...Object.values(state.units)[0]!, id: 's1', type: 'scout', owner: 1, at: 1003 };
    endTurn(state);
    const [seen] = viewFor(state, 1).places;
    expect(Object.keys(seen!).sort()).toEqual(['id', 'kind', 'tiles']);
    state.players[1]!.met = [0];
    expect(viewFor(state, 1).places[0]).toMatchObject({ name: place.name, by: 0, found: 1 });
    expect(viewFor(state, 1).places[0]!.options).toBeUndefined();
  });

  it('shows a real name to everyone, but its finder only to those who know them', () => {
    const { state, place } = range([scout(0, 999), scout(1, 1003)]);
    Object.assign(place, { name: 'Andes', real: true });
    endTurn(state);
    expect(place.name).toBe('Andes');
    const other = 1 - place.by!;
    expect(viewFor(state, other).places[0]).toMatchObject({ name: 'Andes', real: true });
    expect(viewFor(state, other).places[0]!.by).toBeUndefined();
    expect(viewFor(state, place.by!).places[0]!.options).toBeUndefined();
  });

  it('credits the first to find a natural wonder', () => {
    const { state } = arena([scout(0, 1000)]);
    state.tiles[1002] = { t: 'mountain', n: 'uluru' };
    state.places = layPlaces(state, seededRng(1));
    endTurn(state);
    expect(events(state, 0, 'wonder')[0]).toMatchObject({ first: true });
    state.units.u0!.owner = 1;
    endTurn(state);
    expect(events(state, 1, 'wonder')[0]).not.toHaveProperty('first');
    expect(viewFor(state, 1).places[0]).toMatchObject({ kind: 'wonder', name: 'Uluru', by: 0 });
  });
});

describe('choosing a name', () => {
  const found = () => {
    const made = range([scout(0, 999), scout(1, 1003)], false);
    made.state.players[1]!.known = made.state.players[1]!.known.map(() => 0);
    delete made.state.units.s1;
    endTurn(made.state);
    return made;
  };
  const name = (place: string, to: string | null): Action => ({ type: 'name', place, name: to });
  const [first, second] = PLACE_NAMES.egypt.range as [string, string];

  it('happens as the turn ends, unseen until then, and only once', () => {
    const { state, place } = found();
    state.units.s2 = { ...state.units.s0!, id: 's2', owner: 1, at: 1003 };
    endTurn(state);
    const before = JSON.stringify(viewFor(state, 1));
    expect(act(state, 0, name(place.id, second)).ok).toBe(true);
    expect(JSON.stringify(viewFor(state, 1))).toBe(before);
    expect(place.name).toBe(first);
    endTurn(state);
    expect(place.name).toBe(second);
    expect(viewFor(state, 1).places[0]!.name).toBe(second);
    expect(viewFor(state, 0).places[0]!.options).toBeUndefined();
    expect(act(state, 0, name(place.id, first)).ok).toBe(false);
  });

  it('can be taken back before the turn ends', () => {
    const { state, place } = found();
    act(state, 0, name(place.id, second));
    act(state, 0, name(place.id, null));
    endTurn(state);
    expect(place).toMatchObject({ name: first });
    expect(place.chosen).toBeUndefined();
  });

  it('is not used up by going back to the present name', () => {
    const { state, place } = found();
    act(state, 0, name(place.id, second));
    expect(act(state, 0, name(place.id, first)).ok).toBe(true);
    endTurn(state);
    expect(place.chosen).toBeUndefined();
    expect(viewFor(state, 0).places[0]!.options).toContain(second);
  });

  it('is refused for others, for other names, after confirming and on another turn', () => {
    const { state, place } = found();
    const refused = { ok: false, error: 'not-allowed' };
    expect(act(state, 1, name(place.id, PLACE_NAMES.japan.range[0]!))).toEqual(refused);
    expect(act(state, 1, name('nowhere', PLACE_NAMES.japan.range[0]!))).toEqual(refused);
    expect(act(state, 0, name(place.id, 'Nile'))).toEqual(refused);
    expect(act(state, 0, name(place.id, PLACE_NAMES.japan.range[0]!))).toEqual(refused);
    for (const turn of [state.turn - 1, state.turn + 1])
      expect(applyAction(state, 0, turn, name(place.id, second))).toEqual({ ok: false, error: 'wrong-turn' });
    act(state, 0, { type: 'confirm' });
    expect(act(state, 0, name(place.id, second))).toEqual({ ok: false, error: 'already-confirmed' });
  });

  it('cannot give two places one name', () => {
    const { state, place } = found();
    state.places!.push({ ...place, id: 'other', name: 'Alps' });
    expect(act(state, 0, name(place.id, second)).ok).toBe(true);
    // Neither is it offered for the other.
    const options = (id: string) => viewFor(state, 0).places.find((p) => p.id === id)!.options;
    expect(options('other')).not.toContain(second);
    expect(options(place.id)).toContain(second);
    expect(act(state, 0, name('other', second)).ok).toBe(false);
    expect(act(state, 0, name('other', first)).ok).toBe(false);
  });

  it('only takes names from the lists', () => {
    expect(parseAction({ type: 'name', place: 'abc', name: 'Nile', extra: 1 })).toEqual(name('abc', 'Nile'));
    expect(parseAction({ type: 'name', place: 'abc', name: null })).toEqual(name('abc', null));
    for (const bad of ['My river', '', 5, undefined, { a: 1 }, 'constructor'])
      expect(parseAction({ type: 'name', place: 'abc', name: bad })).toBeNull();
    expect(parseAction({ type: 'name', place: '../x', name: 'Nile' })).toBeNull();
  });
});

describe('abandoned settlements', () => {
  it('lie around every start in the same way', () => {
    for (const type of TYPES)
      for (const size of SIZES)
        for (let seed = 1; seed <= 2; seed++) {
          const s = createMatch({ speed: 'blitz', seats: [], world: { type, size } }, seededRng(seed));
          const homes = Object.values(s.units).flatMap((u) => (u.type === 'settler' ? [u.at] : []));
          const near = homes.map((h) =>
            s.finds
              .filter((f) => {
                const [mine, ...rest] = [h, ...homes.filter((o) => o !== h)].map((o) =>
                  distance(s.grid, o, f.at),
                );
                return rest.every((d) => d > mine! + 1);
              })
              .map((f) => f.gives)
              .sort()
              .join(),
          );
          expect(new Set(near).size, `${type} ${size} ${seed}: ${near.join(' ')}`).toBe(1);
          expect(near[0]).not.toBe('');
          for (const f of s.finds) {
            const t = s.tiles[f.at]!;
            expect(terrainDef(t.t).water ?? terrainDef(t.t).impassable ?? t.o ?? t.r).toBeUndefined();
            for (const h of homes) expect(distance(s.grid, h, f.at)).toBeGreaterThan(1);
          }
        }
  });

  const withFind = (gives: 'science' | 'gold' | 'map', units = [scout(0, 1002)]) => {
    const { state } = arena(units);
    state.finds = [{ at: 1000, gives }];
    endTurn(state);
    return state;
  };
  const go = (state: GameState, unit = 'u0') => {
    const { owner } = state.units[unit]!;
    expect(act(state, owner, { type: 'order', unit, order: { do: 'move', to: 1000 } }).ok).toBe(true);
  };

  it('are seen from afar, without saying what they hold', () => {
    const states = (['science', 'gold', 'map'] as const).map((g) => withFind(g));
    const views = states.map((s) => JSON.stringify(viewFor(s, 0)));
    expect(viewFor(states[0]!, 0).tiles[1000]!.find).toBe(1);
    expect(views[1]).toBe(views[0]);
    expect(views[2]).toBe(views[0]);
    expect(viewFor(states[0]!, 1).tiles[1000]).toBeNull();
  });

  it('reward the first to get there, once', () => {
    for (const gives of ['science', 'gold'] as const) {
      const s = withFind(gives);
      const p = s.players[0]!;
      p.gold = 100;
      const techs = p.techs.length;
      go(s);
      endTurn(s);
      expect(s.finds).toEqual([]);
      expect(viewFor(s, 0).tiles[1000]!.find).toBeUndefined();
      expect(events(s, 0, 'find')).toMatchObject([{ gives, at: 1000 }]);
      // Science goes straight into what is being studied.
      const studied = p.spareScience + Object.values(p.progress).reduce((a, b) => a + b, 0) + p.techs.length;
      expect(gives === 'gold' ? p.gold > 110 : studied > 10 + techs).toBe(true);
      endTurn(s);
      expect(events(s, 0, 'find')).toHaveLength(1);
      expect(events(s, 1, 'find')).toHaveLength(0);
    }
  });

  it('go to exactly one of two who arrive together, by chance', () => {
    const wins = [0, 0];
    for (let seed = 0; seed < 40; seed++) {
      const s = withFind('gold', [scout(0, 1002), scout(1, 998)]);
      go(s, 'u0');
      go(s, 'u1');
      endTurn(s, seededRng(seed));
      const got = [0, 1].map((seat) => events(s, seat, 'find').length);
      expect(got[0]! + got[1]!).toBe(1);
      wins[got.indexOf(1)]!++;
    }
    expect(Math.min(...wins)).toBeGreaterThan(8);
  });

  it('may hold a chart, which shows the land and nothing people did there', () => {
    const s = withFind('map');
    const far = 1006;
    s.tiles[far] = { t: 'plains', o: 1, i: 'farm', c: 'x' };
    s.cities.x = city('x', 1, 1005);
    s.tiles[1005] = { t: 'plains', o: 1, c: 'x' };
    s.camps = [{ at: 995, ready: 0 }];
    go(s);
    endTurn(s);
    const v = viewFor(s, 0);
    expect(v.tiles[far]).toEqual({ t: 'plains' });
    expect(v.tiles[1005]).toEqual({ t: 'plains' });
    expect(v.tiles[995]?.camp).toBeUndefined();
    expect(v.cities.filter((c) => c.owner === 1)).toEqual([]);
    expect(events(s, 0, 'find')[0]).toMatchObject({ gives: 'map' });
  });

  it('hold gold instead of a chart of land that is known already', () => {
    const s = withFind('map');
    s.players[0]!.known = s.tiles.map(() => ({}));
    go(s);
    endTurn(s);
    expect(events(s, 0, 'find')).toMatchObject([{ gives: 'gold' }]);
  });

  it('are visited by a Scout that explores alone', () => {
    const s = withFind('gold');
    expect(act(s, 0, { type: 'automate', unit: 'u0', on: true }).ok).toBe(true);
    for (let n = 0; n < 4; n++) endTurn(s);
    expect(events(s, 0, 'find')).toHaveLength(1);
  });

  it('are found by bots too', () => {
    const s = newMatch(0, 5, 'blitz');
    const all = s.finds.length;
    playTo(s, 40);
    expect(all - s.finds.length).toBeGreaterThan(all / 3);
    expect(s.players.filter((p) => p.techs.length > 0).length).toBe(5);
  });
});

describe('a match from before places had names', () => {
  it('names them as its next turn ends, without making anything up', () => {
    const s = newMatch(5, 2);
    playTo(s, 12);
    const seen = (p: NamedPlace) =>
      s.players.filter((o) => p.tiles.some((i) => o.known[i])).map((o) => o.seat);
    s.places = null;
    s.finds = [];
    s.players[1]!.known = s.players[0]!.known.map((k) => (k ? { ...k } : 0));
    const news = events(s, 0, 'place').length;
    endTurn(s);
    const [alone, shared] = [new Set<number | null>(), new Set<number | null>()];
    for (const p of s.places! as NamedPlace[]) {
      const by = seen(p);
      if (p.found === null) expect(by).toEqual([]);
      else {
        expect(p.name).not.toBe('');
        expect(p.found).toBe(0);
        if (by.length === 1) expect(p.by).toBe(by[0]);
        (by.length === 1 ? alone : shared).add(p.by);
      }
    }
    expect([...shared]).toEqual([null]);
    expect(events(s, 0, 'place').length).toBe(news);
    expect(viewFor(s, 0).places.length).toBeGreaterThan(0);
    // And it can be saved and loaded.
    expect(viewFor(deserialize(serialize(s)), 0)).toEqual(viewFor(s, 0));
  });

  it('keeps land that touches in one piece', () => {
    const { state } = arena([]);
    for (const at of [1000, 1001, 1002, 1200, 1201]) state.tiles[at] = { t: 'mountain' };
    const [only, ...rest] = layPlaces(state, seededRng(1));
    expect(rest).toEqual([]);
    expect(only!.tiles).toEqual([1000, 1001, 1002]);
    expect(neighbours(state.grid, 1000)).toContain(1001);
  });
});
