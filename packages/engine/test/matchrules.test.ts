import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  CIV_IDS,
  type CivId,
  calendarEra,
  canResearch,
  createMatch,
  DEFAULT_RULES,
  deserialize,
  distance,
  ERAS,
  effectsOf,
  firstTurn,
  type GameState,
  governsAtOnce,
  HOMES,
  LAST_START,
  LATE_STARTS,
  MAP_SIZES,
  type MapSizeId,
  type MatchRules,
  makeUnit,
  needsOf,
  neighbours,
  POWER,
  parseRules,
  pathTo,
  previewFight,
  STARTING_TECHS,
  seededRng,
  serialize,
  shiftOf,
  shuffleTree,
  TECH_IDS,
  taskNeeds,
  techDef,
  turnsPlayed,
  UNITS,
  type UnitTypeId,
  viewFor,
  WONDERS,
} from '../src/index.ts';
import { shiftPower } from '../src/turn/rulers.ts';
import { resolveFounding } from '../src/turn/settle.ts';
import { syncVision } from '../src/vision.ts';
import { homeTile } from '../src/world/homes.ts';
import { act, arena, city, endTurn, playTo } from './helpers.ts';

const make = (
  rules: Partial<MatchRules>,
  over: Partial<Parameters<typeof createMatch>[0]> = {},
  seed = 1,
): GameState =>
  createMatch(
    {
      speed: 'blitz',
      seats: [{ kind: 'human', name: 'Ann' }],
      rules: { ...DEFAULT_RULES, ...rules },
      ...over,
    },
    seededRng(seed),
  );
const EARTH = { type: 'earth', size: 'standard' } as const;
const of = (s: GameState, seat: number) => Object.values(s.units).filter((u) => u.owner === seat);
const founds = (u: { type: UnitTypeId }) => !!UNITS[u.type].can?.includes('found');
const settlerOf = (s: GameState, seat: number) => of(s, seat).find((u) => founds(u))!.at;

describe('the rules of a match', () => {
  it('are checked when they come from an app', () => {
    const good = { ...DEFAULT_RULES, era: LAST_START, homes: true };
    expect(parseRules({ ...good, extra: 'dropped' })).toEqual(good);
    for (const bad of [null, 'none', [], {}, { ...good, era: LAST_START + 1 }, { ...good, era: -1 }])
      expect(parseRules(bad)).toBeNull();
    for (const bad of [
      { era: 1.5 },
      { era: '1' },
      { nukes: 1 },
      { raiders: null },
      { crises: 'on' },
      { power: 'yes' },
    ])
      expect(parseRules({ ...good, ...bad })).toBeNull();
  });
  it('change nothing unless they are chosen', () => {
    const usual = createMatch({ speed: 'blitz', seats: [] }, seededRng(3));
    const asked = createMatch({ speed: 'blitz', seats: [], rules: { ...DEFAULT_RULES } }, seededRng(3));
    expect(serialize(asked)).toBe(serialize(usual));
    expect(usual).toMatchObject({ turn: 1, tree: null, rules: DEFAULT_RULES });
    expect(usual.players.every((p) => p.society.power === null)).toBe(true);
  });
  it('keep homes and power to the Earth map', () => {
    expect(make({ homes: true, power: true }).rules).toEqual(DEFAULT_RULES);
    expect(make({ homes: true, power: true }, { world: EARTH }).rules).toMatchObject({
      homes: true,
      power: true,
    });
  });
  it('are the usual ones in a match from before there was a choice', () => {
    const old = gunzipSync(readFileSync(new URL('./fixtures/match-v23.json.gz', import.meta.url))).toString();
    expect(JSON.parse(old).rules).toBeUndefined();
    const s = deserialize(old);
    // Crises are the one rule that a match already under way goes on without.
    expect(s).toMatchObject({ rules: { ...DEFAULT_RULES, crises: false }, tree: null });
    expect(s.players.every((p) => p.society.power === null)).toBe(true);
    const from = s.turn;
    endTurn(s);
    expect(s.turn).toBe(from + 1);
  });
});

describe('starting in a later era', () => {
  const eras = Array.from({ length: LAST_START }, (_, i) => i + 1);
  it.each(eras)('gives everyone the same in era %i, and a place for everything', (era) => {
    const s = make({ era });
    const begin = LATE_STARTS[era]!;
    expect(calendarEra(s.turn, s.turnLimit)).toBe(era);
    expect(calendarEra(s.turn - 1, s.turnLimit)).toBe(era - 1);
    expect(turnsPlayed(s)).toBe(0);
    for (const p of s.players) {
      expect([...p.techs].sort()).toEqual(
        TECH_IDS.filter((t) => techDef(t).era < era || STARTING_TECHS.includes(t)).sort(),
      );
      const units = of(s, p.seat);
      expect(units.filter((u) => founds(u))).toHaveLength(begin.settlers);
      expect(units.filter((u) => u.type === 'worker')).toHaveLength(begin.workers);
      expect(units).toHaveLength(begin.settlers + begin.workers + begin.soldiers + 1);
      // One soldier and one civilian to a tile, as always.
      const spots = units.map((u) => `${u.at} ${UNITS[u.type].kind}`);
      expect(new Set(spots).size).toBe(spots.length);
      for (const u of units) expect(UNITS[u.type].resource).toBeUndefined();
      expect(p.gold).toBe(s.players[0]!.gold);
      expect(p.society.culture).toBe(s.players[0]!.society.culture);
    }
  });
  it.each(eras)('plays on from era %i, with cities that suit it', (era) => {
    const s = make({ era });
    const first = s.turn;
    const settler = of(s, 0).find(founds)!.id;
    expect(act(s, 0, { type: 'order', unit: settler, order: { do: 'found' } }).ok).toBe(true);
    endTurn(s);
    const mine = Object.values(s.cities).find((c) => c.owner === 0)!;
    expect(mine.size).toBeGreaterThanOrEqual(LATE_STARTS[era]!.size);
    expect(mine.buildings.length).toBeGreaterThanOrEqual(LATE_STARTS[era]!.buildings.length);
    playTo(s, first + 10);
    for (const p of s.players) {
      expect(Object.values(s.cities).filter((c) => c.owner === p.seat).length).toBeGreaterThan(1);
      expect(p.society.policies.length).toBeGreaterThan(0);
    }
  });
  it('still gives each country what its new cities start with', () => {
    for (const civ of ['rome', 'america'] as const)
      for (const era of [0, ...eras]) {
        const found = (c: CivId) => {
          const s = make({ era }, { seats: [{ kind: 'human', name: 'Ann', civ: c }] });
          const unit = of(s, 0).find(founds)!.id;
          expect(act(s, 0, { type: 'order', unit, order: { do: 'found' } }).ok).toBe(true);
          resolveFounding(s, seededRng(1));
          return Object.values(s.cities).find((x) => x.owner === 0)!;
        };
        const [own, usual] = [found(civ), found('france')];
        const label = `${civ} in era ${era}`;
        if (civ === 'rome') expect(own.buildings.length, label).toBe(usual.buildings.length + 1);
        else expect(own.food, label).toBeGreaterThan(usual.food);
      }
  });
  it('lets a new government rule at once on the first turn, and not after it', () => {
    const s = make({ era: 3 });
    const change = () => {
      const government = viewFor(s, 0).you.society.governments[0]!;
      expect(act(s, 0, { type: 'government', government }).ok).toBe(true);
      endTurn(s);
      expect(s.players[0]!.society.government).toBe(government);
      return s.players[0]!.society.settled - s.turn;
    };
    expect(governsAtOnce(s)).toBe(true);
    expect(change()).toBeLessThanOrEqual(0);
    expect(governsAtOnce(s)).toBe(false);
    expect(change()).toBeGreaterThan(0);
  });
  it('sees bots found their first city at once, and nobody stuck behind others', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const s = make(
        { era: 3, homes: true },
        { world: EARTH, seats: [], speed: 'quick', bots: 'hard' },
        seed,
      );
      const first = s.turn;
      // In a war, waiting for soldiers to clear the way is wise.
      const atWar = (seat: number) => viewFor(s, seat).players.some((p) => p.atWar);
      const still = new Map<string, { at: number; turns: number }>();
      for (let t = 1; t <= 12; t++) {
        playTo(s, first + t);
        if (t === 1)
          for (const p of s.players)
            expect(
              Object.values(s.cities).some((c) => c.owner === p.seat),
              `match ${seed}, ${p.civ}`,
            ).toBe(true);
        for (const u of Object.values(s.units).filter((x) => founds(x) && x.owner < 5 && !atWar(x.owner))) {
          const before = still.get(u.id);
          const turns = before?.at === u.at ? before.turns + 1 : 0;
          still.set(u.id, { at: u.at, turns });
          expect(turns, `match ${seed}, ${s.players[u.owner]!.civ}`).toBeLessThan(5);
        }
      }
    }
  });
  it('offers goals, and leaves out the wonders of the eras before', () => {
    for (const era of eras) {
      const s = make({ era });
      const first = s.turn;
      let offered = false;
      for (let t = first + 1; t < first + 25 && !offered; t++) {
        playTo(s, t);
        offered = s.players[0]!.events.some((e) => e.type === 'aim-offer');
      }
      expect(offered, ERAS[era]!.name).toBe(true);
      for (const [id, w] of Object.entries(WONDERS))
        if (w.tech && techDef(w.tech).era < era) expect(s.wonders).not.toHaveProperty(id);
    }
  });
});

describe('a shuffled technology tree', () => {
  it('keeps every technology in its era and within reach', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const tree = shuffleTree(seededRng(seed));
      expect(Object.keys(tree).sort()).toEqual([...TECH_IDS].sort());
      const known = [...STARTING_TECHS];
      for (const t of TECH_IDS) {
        for (const n of needsOf(t, tree)) expect(techDef(n).era).toBeLessThanOrEqual(techDef(t).era);
        const path = pathTo(t, [], tree);
        expect(path.at(-1)).toBe(t);
        // In this order, everything can be studied.
        const learned = [...known];
        for (const step of path) {
          if (learned.includes(step)) continue;
          expect(canResearch(learned, step, tree)).toBe(true);
          learned.push(step);
        }
      }
    }
  });
  it('never asks for a head start that needs the technology itself', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const tree = shuffleTree(seededRng(seed));
      for (const t of TECH_IDS) {
        const need = taskNeeds(t);
        if (need) expect(pathTo(need, [], tree), `${t} needs ${need}`).not.toContain(t);
      }
    }
  });
  it('is the same for everyone, open to all, and kept with the match', () => {
    const s = make({ shuffled: true });
    expect(s.tree).not.toBeNull();
    expect(TECH_IDS.some((t) => String(needsOf(t, s.tree)) !== String(techDef(t).needs))).toBe(true);
    for (const p of s.players) expect(viewFor(s, p.seat).tree).toEqual(s.tree);
    expect(deserialize(serialize(s)).tree).toEqual(s.tree);
  });
  it('decides what can be studied, for players and bots', () => {
    const s = make({ shuffled: true });
    const { choices } = viewFor(s, 0).you;
    for (const t of TECH_IDS) {
      const allowed = canResearch(s.players[0]!.techs, t, s.tree);
      expect(choices.some((c) => c.tech === t)).toBe(allowed);
      expect(act(s, 0, { type: 'research', tech: t }).ok).toBe(allowed);
    }
    playTo(s, 50);
    for (const p of s.players)
      for (const t of p.techs)
        if (!STARTING_TECHS.includes(t)) for (const n of needsOf(t, s.tree)) expect(p.techs).toContain(n);
  });
});

describe('a match without nuclear weapons', () => {
  const armed = (nukes: boolean) => {
    const { state: s } = arena([]);
    s.rules = { ...DEFAULT_RULES, nukes };
    s.cities.a = { ...city('a', 0, 300), size: 20 };
    s.players[0]!.techs = [...TECH_IDS];
    for (const [i, r] of (['uranium', 'oil', 'aluminium'] as const).entries())
      s.tiles[301 + i] = { t: 'grassland', r, o: 0, c: 'a', i: 'mine' };
    s.players[0]!.gold = 99999;
    syncVision(s);
    return s;
  };
  const nukes = Object.values(UNITS).filter((u) => u.nuke);
  it('refuses to make one, and does not offer it', () => {
    expect(nukes.length).toBeGreaterThan(0);
    const making = (s: GameState, id: UnitTypeId) =>
      act(s, 0, { type: 'produce', city: 'a', item: `unit:${id}` }).ok;
    const ids = (Object.keys(UNITS) as UnitTypeId[]).filter((id) => UNITS[id].nuke);
    expect(ids.some((id) => making(armed(true), id))).toBe(true);
    for (const id of ids) {
      const s = armed(false);
      expect(making(s, id)).toBe(false);
      const options = viewFor(s, 0).cities.find((c) => c.id === 'a')!.own!.options;
      expect(options.length).toBeGreaterThan(0);
      expect(options.map((o) => o.item)).not.toContain(`unit:${id}`);
    }
  });
});

describe('more raiders', () => {
  it('brings more camps', () => {
    const camps = (raiders: boolean) =>
      [1, 2, 3, 4, 5, 6].reduce((n, seed) => {
        const s = make({ raiders }, {}, seed);
        playTo(s, 20);
        return n + s.camps.length;
      }, 0);
    expect(camps(true)).toBeGreaterThan(camps(false) * 1.15);
  });
});

describe('true starting places', () => {
  it('know where every capital really lies', () => {
    for (const civ of CIV_IDS) {
      const [lat, lon] = HOMES[civ].where;
      expect(Math.abs(lat), civ).toBeLessThan(65);
      expect(Math.abs(lon), civ).toBeLessThanOrEqual(180);
      expect(HOMES[civ].source, civ).toMatch(/^https/);
    }
  });
  it.each(Object.keys(MAP_SIZES) as MapSizeId[])('put everyone near home on a %s map', (size) => {
    const groups: CivId[][] = [
      ['rome', 'france', 'england', 'greece', 'ottomans'],
      ['japan', 'korea', 'china', 'khmer', 'maurya'],
      ['aztec', 'maya', 'inca', 'brazil', 'america'],
      ['egypt', 'ethiopia', 'mali', 'persia', 'russia'],
    ];
    for (const [n, civs] of groups.entries()) {
      const s = make(
        { homes: true },
        { world: { type: 'earth', size }, seats: civs.map((civ) => ({ kind: 'human', name: civ, civ })) },
        n + 1,
      );
      expect(s.players.map((p) => p.civ)).toEqual(civs);
      const at = civs.map((_, seat) => settlerOf(s, seat));
      civs.forEach((civ, seat) => {
        expect(distance(s.grid, at[seat]!, homeTile(s.grid, civ)), civ).toBeLessThanOrEqual(3);
        for (const other of at.slice(seat + 1))
          expect(distance(s.grid, at[seat]!, other)).toBeGreaterThanOrEqual(4);
        // Room for a first city.
        const { ok } = act(s, seat, {
          type: 'order',
          unit: of(s, seat).find((u) => founds(u))!.id,
          order: { do: 'found' },
        });
        expect(ok, civ).toBe(true);
      });
    }
  });
  it('are found quickly, whoever plays', () => {
    const groups: CivId[][] = [
      ['inca', 'khmer', 'aztec', 'ottomans', 'greece'],
      ['rome', 'greece', 'ottomans', 'egypt', 'persia'],
      ['maya', 'aztec', 'inca', 'japan', 'korea'],
    ];
    for (const civs of groups)
      for (const size of Object.keys(MAP_SIZES) as MapSizeId[]) {
        const start = performance.now();
        const seats = civs.map((civ) => ({ kind: 'human' as const, name: civ, civ }));
        make({ homes: true }, { world: { type: 'earth', size }, seats });
        expect(performance.now() - start, `${civs} on ${size}`).toBeLessThan(1500);
      }
  });
  it('spread out the countries nobody chose', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const s = make({ homes: true }, { world: EARTH, seats: [] }, seed);
      const at = s.players.map((p) => settlerOf(s, p.seat));
      const gaps = at.flatMap((a, i) => at.slice(i + 1).map((b) => distance(s.grid, a, b)));
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(6);
      expect(new Set(s.players.map((p) => p.civ)).size).toBe(5);
    }
  });
});

describe('realistic power', () => {
  it('has Rome on top in the Classical Era, and the United States and China at the end', () => {
    const top = (era: number) => CIV_IDS.filter((c) => POWER[c].levels[era] === 4);
    expect(top(1)).toEqual(['rome']);
    expect(top(7).sort()).toEqual(['america', 'china']);
    expect(top(8).sort()).toEqual(['america', 'china']);
    ERAS.forEach((e, i) => {
      expect(top(i).length, e.name).toBeGreaterThan(0);
    });
    for (const c of CIV_IDS) expect(POWER[c].sources.length).toBeGreaterThan(0);
  });

  /** Rome and Greece on the last turn of the Ancient Era. */
  const eve = () => {
    const { state: s } = arena([]);
    s.rules = { ...DEFAULT_RULES, homes: true, power: true };
    s.players[0]!.civ = 'rome';
    s.players[1]!.civ = 'egypt';
    for (const p of s.players) p.society.power = { level: POWER[p.civ].levels[0], era: 0 };
    s.cities.a = { ...city('a', 0, 300), size: 5, capital: true };
    s.cities.b = { ...city('b', 0, 306), size: 2 };
    s.cities.c = { ...city('c', 1, 320), size: 9, capital: true };
    s.turn = firstTurn({ era: 1 }, s.turnLimit) - 1;
    return s;
  };
  it('moves people and Settlers when a new era begins, and only then', () => {
    const s = eve();
    s.turn--;
    shiftPower(s, seededRng(1));
    expect(s.cities.a!.size).toBe(5);
    s.turn++;
    const before = of(s, 0).length;
    shiftPower(s, seededRng(1));
    const { people, settlers } = shiftOf(1, { level: 4, era: 1 });
    expect(s.players[0]!.society.power).toEqual({ level: 4, era: 1 });
    expect([s.cities.a!.size, s.cities.b!.size]).toEqual([5 + people, 2 + people]);
    expect(of(s, 0)).toHaveLength(before + settlers * 2);
    // Egypt falls from the top. Nobody is ever sent away from a small city.
    expect(s.cities.c!.size).toBeLessThan(9);
    expect(s.players[1]!.society.power).toEqual({ level: 2, era: 1 });
    const again = serialize(s);
    shiftPower(s, seededRng(1));
    expect(serialize(s)).toBe(again);
  });
  it('finds room for everyone when the land beside the capital is full', () => {
    const s = eve();
    const { settlers } = shiftOf(1, { level: 4, era: 1 });
    for (const i of [300, ...neighbours(s.grid, 300)])
      for (const type of ['settler', 'warrior'] as const) {
        const id = `${type}${i}`;
        s.units[id] = { ...makeUnit(seededRng(i), type, 0, i), id };
      }
    const before = of(s, 0).length;
    shiftPower(s, seededRng(1));
    expect(of(s, 0)).toHaveLength(before + settlers * 2);
  });
  it('passes by a town that someone took over', () => {
    const s = eve();
    s.players[0]!.leads = { town: s.towns[0]?.id ?? 'troy', city: 'a', friend: null } as never;
    s.players[0]!.society.power = null;
    delete s.cities.b;
    const before = of(s, 0).length;
    shiftPower(s, seededRng(1));
    expect(s.players[0]!.society.power).toBeNull();
    expect(s.cities.a!.size).toBe(5);
    expect(of(s, 0)).toHaveLength(before);
  });
  it('never empties a city', () => {
    const s = eve();
    s.cities.c!.size = 4;
    s.cities.d = { ...city('d', 1, 330), size: 1 };
    s.turn = firstTurn({ era: 1 }, s.turnLimit) - 1;
    shiftPower(s, seededRng(1));
    expect(s.cities.c!.size).toBeGreaterThanOrEqual(3);
    expect(s.cities.d!.size).toBe(1);
  });
  it('helps a country and its soldiers, and shows everyone the same', () => {
    const s = eve();
    const weak = effectsOf(s.players[0]!, s.turn, []).everywherePercent.production;
    shiftPower(s, seededRng(1));
    expect(effectsOf(s.players[0]!, s.turn, []).everywherePercent.production).toBeGreaterThan(weak);
    for (const p of s.players)
      expect(viewFor(s, p.seat).players.map((o) => o.power)).toEqual(s.players.map((o) => o.society.power));
    // Only countries that have met one hear that it became a superpower.
    expect(s.players[2]!.events.some((e) => e.type === 'power' && e.seat === 0)).toBe(true);
    const t = eve();
    t.players[2]!.met = [];
    shiftPower(t, seededRng(1));
    expect(t.players[2]!.events.some((e) => e.type === 'power' && e.seat !== 2)).toBe(false);
  });
  it('counts in a fight', () => {
    const fight = (level: 0 | 4) => {
      const { state: s, unit } = arena([
        { type: 'warrior', owner: 0, at: 300 },
        { type: 'warrior', owner: 1, at: 301 },
      ]);
      s.wars['0-1'] = 1;
      s.players[0]!.society.power = { level, era: 1 };
      const view = viewFor(s, 0);
      return previewFight(
        view,
        view.units.find((u) => u.id === unit[0]!.id)!,
        view.units.find((u) => u.id === unit[1]!.id)!.at,
      );
    };
    expect(JSON.stringify(fight(4))).not.toBe(JSON.stringify(fight(0)));
  });
});

describe('fairness with other rules', () => {
  const s = () => make({ era: 2, shuffled: true, raiders: true, homes: true, power: true }, { world: EARTH });
  it('refuses to act for a turn that is not now, after confirming, or for someone else', () => {
    const m = s();
    const tech = viewFor(m, 0).you.choices[0]!.tech;
    m.turn++;
    m.turn--;
    const theirs = of(m, 1)[0]!.id;
    expect(act(m, 0, { type: 'order', unit: theirs, order: { do: 'wait' } }).ok).toBe(false);
    expect(act(m, 0, { type: 'research', tech }).ok).toBe(true);
    expect(act(m, 0, { type: 'confirm' }).ok).toBe(true);
    expect(act(m, 0, { type: 'research', tech }).ok).toBe(false);
  });
  it('tells nobody what is hidden', () => {
    const m = s();
    const view = viewFor(m, 0);
    const seen = new Set(view.units.map((u) => u.id));
    for (const p of m.players.slice(1)) for (const u of of(m, p.seat)) expect(seen.has(u.id)).toBe(false);
    // What a rival does this turn changes nothing for anyone else.
    const before = JSON.stringify(viewFor(m, 0));
    m.players[1]!.kind = 'human';
    act(m, 1, { type: 'research', tech: viewFor(m, 1).you.choices[0]!.tech });
    m.players[1]!.kind = 'bot';
    expect(JSON.stringify(viewFor(m, 0))).toBe(before);
  });
});
