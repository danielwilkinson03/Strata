import { describe, expect, it } from 'vitest';
import { percentOf } from '../src/bots/cities.ts';
import { planTurn } from '../src/bots/index.ts';
import { createMind } from '../src/bots/mind.ts';
import { findSites } from '../src/bots/settling.ts';
import { countryValues, runCountry } from '../src/bots/society.ts';
import {
  type Action,
  applyAction,
  createMatch,
  DIFFICULTY_IDS,
  type Difficulty,
  distance,
  foundersOf,
  type GameState,
  GOVERNMENTS,
  type Item,
  MANNERS,
  nextStep,
  noTerms,
  type Order,
  PEOPLE,
  PERSON_IDS,
  parseAction,
  RULER_IDS,
  RULERS,
  runStep,
  scoreOf,
  seededRng,
  TECH_IDS,
  type Terms,
  TREASURE_IDS,
  viewFor,
  WONDER_IDS,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { arena, city, newMatch, playTo, war } from './helpers.ts';

const plan = (s: GameState, seat: number, seed = 1): Action[] =>
  planTurn(viewFor(s, seat), seededRng(seed), 'play');
const ordersIn = (actions: readonly Action[]): Record<string, Order | null> =>
  Object.fromEntries(actions.flatMap((a) => (a.type === 'order' ? [[a.unit, a.order]] : [])));

describe('bots play fair', () => {
  it('plan the same whatever happens out of their sight', () => {
    const s = newMatch(5);
    playTo(s, 80);
    const view = viewFor(s, 0);
    const before = plan(s, 0);
    const shown = new Set(view.units.map((u) => u.id));
    for (const u of Object.values(s.units)) if (!shown.has(u.id)) u.hp = 3;
    for (const p of s.players)
      if (p.seat) Object.assign(p, { gold: 9999, research: 'masonry', plan: { ...p.plan, declare: [0] } });
    // So is how they run their country, and what lies buried.
    for (const p of s.players)
      if (p.seat) Object.assign(p.society, { culture: 500, policies: ['corvee'], goal: 'scribes' });
    for (const site of s.sites ?? []) site.treasure = TREASURE_IDS[0]!;
    // What rivals ordered this turn is hidden too.
    for (const u of Object.values(s.units)) if (u.owner && u.owner < 5) u.order = { do: 'fortify' };
    expect(plan(s, 0)).toEqual(before);
    expect(before.length).toBeGreaterThan(4);
  });

  it('do not care whether a rival is a person or a bot', () => {
    for (const turn of [40, 120]) {
      const s = newMatch(5);
      playTo(s, turn);
      const people = plan(s, 0);
      for (const p of s.players) if (p.seat) Object.assign(p, { kind: 'bot', name: `Bot ${p.seat}` });
      expect(plan(s, 0)).toEqual(people);
    }
  });

  it('send only requests the server understands, and leave the view they were given alone', () => {
    const s = newMatch(0, 4);
    playTo(s, 200);
    for (const bots of DIFFICULTY_IDS) {
      const view = viewFor({ ...s, bots }, 1);
      const before = structuredClone(view);
      for (const a of planTurn(view, seededRng(2), 'play')) expect(parseAction(a)).toEqual(a);
      expect(view).toEqual(before);
    }
  });

  it('start with exactly the same at every level', () => {
    const start = (bots: Difficulty) => {
      const { bots: _, ...rest } = createMatch({ speed: 'quick', seats: [], bots }, seededRng(3));
      return rest;
    };
    expect(start('hard')).toEqual(start('easy'));
  });
});

describe('difficulty', () => {
  it('makes hard bots beat easy ones in the same matches', () => {
    const total = { hard: 0, easy: 0 };
    // Luck decides a lot in any one match, so it takes several to tell.
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const rng = seededRng(seed * 7919);
      const s = createMatch({ speed: 'blitz', seats: [], world: { type: 'pangaea', size: 'small' } }, rng);
      // Two of each. The fifth seat plays at the normal level and is not counted.
      const level = (seat: number): Difficulty =>
        seat === 4 ? 'normal' : (seat + seed) % 2 ? 'hard' : 'easy';
      for (let step = nextStep(s); step; step = nextStep(s)) {
        if (step.do === 'bot') s.bots = level(step.seat);
        runStep(s, step, rng);
      }
      for (const p of s.players.slice(0, 4)) total[level(p.seat) as 'hard' | 'easy'] += scoreOf(s, p);
    }
    expect(total.hard).toBeGreaterThan(total.easy * 1.12);
  }, 180_000);

  it('gives every ruler a manner', () => {
    for (const r of RULER_IDS) expect(MANNERS).toHaveProperty(RULERS[r].manner);
  });
});

describe('bots in the field', () => {
  /** Two countries at war on open grassland, with the bot in seat 0 at its best. */
  const field = (units: Parameters<typeof arena>[0]) => {
    const made = arena(units);
    // The independent towns of the original map would only get in the way.
    Object.assign(made.state, { bots: 'hard', towns: [], cities: {} });
    syncVision(made.state);
    for (const p of made.state.players) for (const k of p.known) if (k) delete k.city;
    return made;
  };
  const found = (s: GameState, id: string, owner: number, at: number, more = {}) => {
    s.cities[id] = { ...city(id, owner, at), size: 5, ...more };
    s.tiles[at] = { t: 'grassland', o: owner, c: id };
  };

  it('storm a weakened city together', () => {
    const { state } = field(
      [-1, 1, 2, -2].map((d) => ({ type: 'swordsman', owner: 0, at: 1000 + d }) as const),
    );
    const { width } = state.grid;
    state.units.u2!.at = 1000 - width;
    state.units.u3!.at = 1000 + width;
    found(state, 'home', 0, 1006);
    found(state, 'prey', 1, 1000, { hp: 60 });
    war(state, 0, 1);
    syncVision(state);
    const orders = ordersIn(plan(state, 0));
    const attackers = Object.values(orders).filter((o) => o?.do === 'move' && o.to === 1000);
    expect(attackers.length).toBeGreaterThanOrEqual(3);
  });

  it('walk into any city that others have worn down, if they get there in time', () => {
    const { state } = field([{ type: 'knight', owner: 0, at: 1000 }]);
    found(state, 'home', 0, 1006);
    found(state, 'near', 1, 1004, { size: 20 });
    found(state, 'worn', 1, 998, { hp: 5, size: 1 });
    war(state, 0, 1);
    syncVision(state);
    expect(ordersIn(plan(state, 0)).u0).toEqual({ do: 'move', to: 998 });
    for (const at of [999, 999 - state.grid.width, 999 + state.grid.width]) state.tiles[at]!.h = 1;
    for (const at of [998, 1000]) state.tiles[at]!.h = 1;
    state.units.u0!.at = 1001;
    syncVision(state);
    const m = createMind(viewFor(state, 0), seededRng(1), 'play');
    expect(m.arrives(m.mine.find((u) => u.id === 'u0')!, 998)).toBe(false);
  });

  it('still shoot when they are in the middle of a long march', () => {
    const { state } = field([
      { type: 'machine-gun', owner: 0, at: 1000, order: { do: 'move', to: 1007 } },
      { type: 'warrior', owner: 1, at: 1002 },
    ]);
    war(state, 0, 1);
    syncVision(state);
    expect(ordersIn(plan(state, 0)).u0).toEqual({ do: 'shoot', to: 1002 });
  });

  it('leave an escorted settler alone when the escort is too strong', () => {
    const { state } = field([
      { type: 'warrior', owner: 0, at: 1000, hp: 60 },
      { type: 'settler', owner: 1, at: 1001 },
      { type: 'scout', owner: 0, at: 1002 },
    ]);
    war(state, 0, 1);
    syncVision(state);
    expect(ordersIn(plan(state, 0)).u0).toEqual({ do: 'move', to: 1001 });
    state.units.escort = { ...state.units.u1!, id: 'escort', type: 'infantry' };
    syncVision(state);
    const orders = ordersIn(plan(state, 0));
    expect(orders.u0).not.toEqual({ do: 'move', to: 1001 });
    expect(orders.u2).not.toEqual({ do: 'move', to: 1001 });
  });

  it('do not all shoot at an enemy that one of them will finish', () => {
    const { state } = field([
      { type: 'machine-gun', owner: 0, at: 1000 },
      { type: 'machine-gun', owner: 0, at: 1001 },
      { type: 'warrior', owner: 1, at: 1002, hp: 5 },
      { type: 'archer', owner: 1, at: 1000 - 2 + 1, hp: 100 },
    ]);
    war(state, 0, 1);
    syncVision(state);
    const orders = ordersIn(plan(state, 0));
    const shots = [orders.u0, orders.u1].map((o) => (o?.do === 'shoot' ? o.to : null));
    expect(new Set(shots)).toEqual(new Set([1002, 999]));
  });

  it('keep settlers away from raiders, and from places where a city was refused', () => {
    const { state } = field([{ type: 'settler', owner: 0, at: 1010 }]);
    found(state, 'home', 0, 1004);
    syncVision(state);
    const sites = () => findSites(createMind(viewFor(state, 0), seededRng(1), 'play'));
    expect(sites().has(1010)).toBe(true);
    state.players[0]!.events = [{ turn: state.turn, type: 'found-failed', at: 1010 }];
    expect(sites().has(1010)).toBe(false);

    state.players[0]!.events = [];
    state.units.raider = { ...state.units.u0!, id: 'raider', type: 'warrior', owner: 100, at: 1012 };
    syncVision(state);
    const order = ordersIn(plan(state, 0)).u0;
    expect(order).toMatchObject({ do: 'move' });
    expect(distance(state.grid, (order as { to: number }).to, 1012)).toBeGreaterThan(2);
  });

  it('build a carrier for their aircraft, base them on it and keep it clear of the enemy', () => {
    const { state } = field([
      { type: 'jet-fighter', owner: 0, at: 1000 },
      { type: 'bomber', owner: 0, at: 1000 },
      { type: 'destroyer', owner: 0, at: 1001 },
      { type: 'infantry', owner: 0, at: 1000 },
      { type: 'infantry', owner: 0, at: 999 },
    ]);
    for (let i = 1001; i < 1016; i++)
      for (const row of [-2, -1, 0, 1, 2]) state.tiles[i + row * state.grid.width] = { t: 'coast' };
    found(state, 'home', 0, 1000, { size: 10 });
    state.tiles[999] = { t: 'grassland', o: 0, c: 'home', r: 'oil', i: 'mine' };
    found(state, 'prey', 1, 1016);
    Object.assign(state.players[0]!, { techs: [...TECH_IDS], gold: 1000 });
    state.wins = [];
    war(state, 0, 1);
    syncVision(state);
    // The bot has to know where the enemy is.
    state.units.eye = { ...state.units.u2!, id: 'eye', at: 1014 };
    syncVision(state);
    delete state.units.eye;
    const chosen = new Set<unknown>();
    for (let seed = 1; seed < 80; seed++)
      for (const a of plan(state, 0, seed)) if (a.type === 'produce') chosen.add(a.item);
    expect([...chosen]).toContain('unit:carrier');

    state.units.ship = { ...state.units.u2!, id: 'ship', type: 'carrier', at: 1004 };
    syncVision(state);
    const orders = ordersIn(plan(state, 0));
    const sail = orders.ship;
    expect(sail).toMatchObject({ do: 'move' });
    state.units.ship.at = 1011;
    syncVision(state);
    const actions = plan(state, 0);
    expect(ordersIn(actions).ship).toEqual({ do: 'fortify' });
    expect(ordersIn(actions).u1).toEqual({ do: 'move', to: 1011 });
    for (const action of actions.filter((a) => a.type === 'order'))
      expect(applyAction(state, 0, state.turn, action).ok).toBe(true);
  });
});

describe('bots running their country', () => {
  /** Seat 0 well into a match, knowing everything, with a country that likes what `civ` likes. */
  const realm = (civ: 'mali' | 'china') => {
    // In this match seat 0 has six cities. With only a few, a government that helps the capital is a fair choice.
    const s = newMatch(0, 2);
    playTo(s, 120);
    Object.assign(s, { bots: 'hard' });
    const p = s.players[0]!;
    p.civ = civ;
    p.society.reigns = [{ ruler: foundersOf(civ)[0]!, stage: 1, from: 1 }];
    p.techs = [...TECH_IDS];
    p.society.policies = ['corvee', 'scribes', 'coinage', 'open-fields', 'press-freedom', 'free-trade'];
    // Whatever they chose while playing must not decide what these tests see.
    Object.assign(p.society, { chosen: [], goal: null, government: 'chiefdom', next: null, settled: 1 });
    return s;
  };

  it('choose a better government, fill its places and set a goal', () => {
    const actions = plan(realm('china'), 0);
    const change = actions.find((a) => a.type === 'government');
    const { slots } = GOVERNMENTS[change!.government!];
    expect(slots).toBeGreaterThanOrEqual(5);
    expect(actions.find((a) => a.type === 'policies')?.active).toHaveLength(Math.min(slots, 6));
    expect(actions.some((a) => a.type === 'learn-policy')).toBe(true);
  });

  it('go on improving their country in a match that takes longer than expected', () => {
    const s = realm('china');
    s.turn = s.turnLimit + 30;
    expect(plan(s, 0).some((a) => a.type === 'government')).toBe(true);
  });

  it('value the same policy by their own taste', () => {
    const price = (civ: 'mali' | 'china') => {
      const m = createMind(viewFor(realm(civ), 0), seededRng(1), 'play');
      const value = countryValues(m);
      return value({ everywhere: { gold: 2 } }) / value({ everywhere: { science: 2 } });
    };
    expect(price('mali')).toBeGreaterThan(price('china') * 1.4);
  });

  it('price a percentage by what it adds on top of those a city already has', () => {
    const s = realm('china');
    const view = viewFor(s, 0);
    const c = view.cities.find((x) => x.own)!;
    c.own!.yields.science = 50;
    c.own!.percent.science = 0;
    expect(percentOf(c, { science: 10 }).science).toBe(5);
    c.own!.percent.science = 100;
    expect(percentOf(c, { science: 10 }).science).toBe(2.5);
  });

  it('see no more use in science once everything is discovered', () => {
    const s = realm('china');
    const price = () =>
      countryValues(createMind(viewFor(s, 0), seededRng(1), 'play'))({ everywhere: { science: 5 } });
    const before = price();
    s.players[0]!.techs = TECH_IDS.slice(0, -1);
    expect(price()).toBeGreaterThan(before * 5);
  });

  it('keep a policy that has just solved their problem', () => {
    const view = viewFor(realm('china'), 0);
    const price = (inForce: boolean) => {
      const limit = view.you.routes.used + (inForce ? 1 : 0);
      const you = { ...view.you, routes: { used: view.you.routes.used, limit } };
      return countryValues(createMind({ ...view, you }, seededRng(1), 'play'))({ routes: 1 }, inForce);
    };
    expect(price(true)).toBe(price(false));
  });

  it('do not spend a great engineer on a city that has just turned to soldiers', () => {
    const s = realm('china');
    const site = Object.values(s.cities).find((c) => c.owner === 0)!;
    site.making = `wonder:${WONDER_IDS.findLast((w) => !s.wonders[w])!}`;
    s.players[0]!.society.guests = [
      { id: PERSON_IDS.find((p) => PEOPLE[p].kind === 'engineer')!, use: null },
    ];
    const use = (started: Map<string, Item>) => {
      const m = createMind(viewFor(s, 0), seededRng(1), 'play');
      for (const c of m.myCities) if (c.id !== site.id) c.own!.making = null;
      runCountry(m, started);
      return m.plan.find((a) => a.type === 'person')?.use;
    };
    expect(use(new Map())).toEqual({ do: 'gift', city: site.id });
    expect(use(new Map([[site.id, 'unit:infantry']]))).toMatchObject({ do: 'settle' });
  });

  it('leave the country of an absent player as they arranged it', () => {
    const s = realm('china');
    const actions = planTurn(viewFor(s, 0), seededRng(1), 'cover');
    for (const type of ['government', 'policies', 'learn-policy', 'belief', 'person'])
      expect(actions.some((a) => a.type === type)).toBe(false);
  });

  it('send a worker to dig up what is buried at home', () => {
    const { state, unit } = arena([{ type: 'worker', owner: 0, at: 101 }]);
    state.players[0]!.techs = [...TECH_IDS];
    state.cities = { home: city('home', 0, 100) };
    state.tiles[101]!.o = 0;
    state.sites = [{ at: 101, treasure: TREASURE_IDS[0]! }];
    syncVision(state);
    expect(ordersIn(plan(state, 0))[unit[0]!.id]).toEqual({ do: 'dig' });
  });
});

describe('bots and other countries', () => {
  const talk = (s: GameState, seat: number, type: Action['type']) =>
    plan(s, seat).filter((a) => a.type === type);
  const terms = (t: object = {}): Terms => ({ ...noTerms(), ...t });

  it('take a fair deal and leave a bad one', () => {
    const { state: s } = arena([]);
    s.players[1]!.gold = 100;
    s.players[1]!.proposals = { 0: { give: terms({ gold: 90 }), take: terms({ gold: 10 }), pacts: [] } };
    expect(talk(s, 1, 'accept')).toEqual([{ type: 'accept', seat: 0, on: true }]);
    s.players[1]!.proposals = { 0: { give: terms({ gold: 10 }), take: terms({ gold: 90 }), pacts: [] } };
    expect(talk(s, 1, 'accept')).toEqual([]);
  });

  it('never sell a treasure for small change', () => {
    const { state: s } = arena([]);
    s.treasures['rosetta-stone'] = { owner: 1, city: null };
    s.players[1]!.proposals = {
      0: { give: terms({ gold: 60 }), take: terms({ treasures: ['rosetta-stone'] }), pacts: [] },
    };
    expect(talk(s, 1, 'accept')).toEqual([]);
  });

  it('do not attack an ally, or break a truce', () => {
    const declares = (pacts: GameState['pacts']) => {
      let times = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const { state: s } = arena(
          [900, 901, 902, 903, 904, 905].map((at) => ({ type: 'tank' as const, owner: 0, at })),
        );
        s.turn = 100;
        s.cities.a = city('a', 0, 900);
        s.cities.b = city('b', 1, 906);
        s.pacts = pacts;
        syncVision(s);
        times += plan(s, 0, seed).filter((a) => a.type === 'declare-war' && a.seat === 1).length;
      }
      return times;
    };
    expect(declares([])).toBeGreaterThan(0);
    expect(declares([{ kind: 'alliance', pair: [0, 1], since: 90 }])).toBe(0);
    expect(declares([{ kind: 'truce', pair: [0, 1], since: 90, until: 120 }])).toBe(0);
  });

  it('gather behind a friend with more votes, and never elect an enemy', () => {
    const { state: s } = arena([]);
    s.turn = 240;
    s.pacts = [{ kind: 'alliance', pair: [0, 1], since: 1 }];
    s.towns = s.towns.map((t, i) => ({ ...t, ally: i < 3 ? 0 : null }));
    expect(talk(s, 1, 'vote')).toEqual([{ type: 'vote', seat: 0 }]);
    s.pacts = [];
    war(s, 0, 1);
    expect(talk(s, 1, 'vote')).toEqual([{ type: 'vote', seat: 1 }]);
  });

  it('start the next space project in their best city, and put a spy on guard', () => {
    const { state: s } = arena([]);
    s.players[0]!.techs = [...TECH_IDS];
    s.players[0]!.gold = 500;
    s.cities.a = { ...city('a', 0, 900), size: 3, capital: true, making: 'building:walls' };
    s.cities.b = { ...city('b', 0, 912), making: 'building:walls' };
    syncVision(s);
    expect(talk(s, 0, 'produce')).toContainEqual({ type: 'produce', city: 'a', item: 'project:satellite' });
    s.cities.a.making = 'project:satellite';
    s.players[0]!.spies = [
      { id: 'x', skill: 2, city: null, mission: null, due: null, next: null, report: null },
    ];
    const sent = [1, 2, 3, 4, 5, 6].flatMap((seed) => plan(s, 0, seed).filter((a) => a.type === 'spy'));
    expect(sent).toContainEqual({ type: 'spy', spy: 'x', to: { city: 'a', mission: 'guard' } });
  });

  it('decide nothing about other countries for a player who ran out of time', () => {
    const { state: s } = arena([]);
    s.turn = 240;
    s.players[0]!.proposals = { 1: { give: terms({ gold: 90 }), take: terms(), pacts: [] } };
    s.players[0]!.spies = [
      { id: 'x', skill: 2, city: null, mission: null, due: null, next: null, report: null },
    ];
    const covered = planTurn(viewFor(s, 0), seededRng(1), 'cover').map((a) => a.type);
    for (const type of ['propose', 'accept', 'end-pact', 'vote', 'spy'] as const)
      expect(covered).not.toContain(type);
  });
});
