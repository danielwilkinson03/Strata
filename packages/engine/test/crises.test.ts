import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import { tradesWith } from '../src/cities.ts';
import { leaveCrisis } from '../src/crises.ts';
import {
  type Action,
  boonEffects,
  type City,
  CRISES,
  CRISIS_ERAS,
  CRISIS_KINDS,
  type Crisis,
  type CrisisKind,
  createMatch,
  crisisDates,
  crisisGrade,
  DEFAULT_RULES,
  deserialize,
  distance,
  eraEnds,
  type GameState,
  HEALTHY,
  makeable,
  neighbours,
  newTally,
  RAIDERS,
  RELIEF,
  riskOf,
  SPEEDS,
  seededRng,
  serialize,
  type Unit,
  viewFor,
  welcomePrice,
} from '../src/index.ts';
import { cedeCity } from '../src/turn/capture.ts';
import { resolveCrises } from '../src/turn/crises.ts';
import { cityReport } from '../src/turn/economy.ts';
import { syncVision } from '../src/vision.ts';
import { planRaiders, resolveCamps } from '../src/world/raiders.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

const HERE = 56 * 18 + 28;
const LATER = 20;

/** A crisis that has begun and lasts for a while, in a world with only what the test puts there. */
function crisis(kind: CrisisKind, units: Parameters<typeof arena>[0] = []) {
  const { state, unit } = arena(units);
  const now: Crisis = {
    kind,
    era: 1,
    starts: state.turn,
    ends: state.turn + LATER,
    tally: state.players.map(newTally),
  };
  state.crises = { now, past: [] };
  return { state, unit, now };
}
function put(s: GameState, id: string, owner: number, at: number, more: Partial<City> = {}): City {
  s.cities[id] = { ...city(id, owner, at), size: 6, ...more };
  s.tiles[at]!.o = owner;
  s.tiles[at]!.c = id;
  syncVision(s);
  return s.cities[id];
}
const ill = (seat: number, left = 8) => ({ left, alone: 0, lost: 0, help: [], seat });
function people(s: GameState, at: number, to: string, seat = 0): Unit {
  const id = `folk${Object.keys(s.units).length}`;
  s.units[id] = {
    id,
    type: 'migrants',
    owner: RAIDERS,
    at,
    hp: 100,
    order: null,
    xp: 0,
    perks: [],
    pick: null,
    folk: { to, seat, waited: 0, guided: 0 },
  };
  s.crises!.now!.tally[seat]!.all += 1;
  syncVision(s);
  return s.units[id];
}
const news = (s: GameState, seat: number, type: string) =>
  s.players[seat]!.events.filter((e) => e.type === type);
/** Chance never strikes, or always does. */
const never = () => 0.999;
const always = () => 0;

describe('when a crisis comes', () => {
  it('ends with its era at every speed, after a warning', () => {
    for (const speed of Object.keys(SPEEDS) as (keyof typeof SPEEDS)[]) {
      let before = 0;
      for (const era of CRISIS_ERAS) {
        const { turns } = SPEEDS[speed];
        const { omen, starts, ends } = crisisDates(era, turns, speed);
        expect(ends).toBe(eraEnds(era, turns));
        expect(omen).toBeLessThan(starts);
        expect(ends - starts).toBeGreaterThanOrEqual(5);
        expect(omen).toBeGreaterThan(before);
        before = ends;
      }
    }
  });

  it('is announced, begins, is settled and brings both kinds before either comes back', () => {
    const s = newMatch(5, 3, 'blitz');
    for (const p of s.players) p.met = [];
    const rng = seededRng(4);
    for (const seat of [0, 1, 2]) put(s, `c${seat}`, seat, HERE + seat * 8);
    const heard: string[] = [];
    for (; s.turn < 100; s.turn++) {
      resolveCrises(s, rng);
      for (const e of s.players[0]!.events)
        if (e.turn === s.turn && e.type.startsWith('crisis')) heard.push(`${e.type}@${s.turn}`);
    }
    // Everyone reads the news of a turn when the next one begins.
    const expected = CRISIS_ERAS.flatMap((era) => {
      const { omen, starts, ends } = crisisDates(era, 100, 'blitz');
      return [`crisis-omen@${omen - 1}`, `crisis@${starts - 1}`, `crisis-over@${ends}`];
    });
    expect(heard).toEqual(expected);
    const kinds = s.crises!.past.map((p) => p.kind);
    expect(kinds).toHaveLength(3);
    expect(new Set(kinds.slice(0, 2)).size).toBe(2);
  });

  it('gives countries of the same size the same trouble', () => {
    for (const kind of CRISIS_KINDS) {
      const { state, now } = crisis(kind);
      for (const seat of [0, 1])
        for (let n = 0; n < 5; n++) put(state, `c${seat}${n}`, seat, 56 * (8 + seat * 16) + 4 + n * 10);
      now.starts = state.turn + 1;
      resolveCrises(state, seededRng(2));
      expect(now.tally[0]!.all).toBe(now.tally[1]!.all);
      expect(now.tally[0]!.all).toBeGreaterThan(1);
      const healers = (seat: number) =>
        Object.values(state.units).filter((u) => u.type === 'healers' && u.owner === seat).length;
      expect([healers(0), healers(1)]).toEqual(kind === 'plague' ? [2, 2] : [0, 0]);
    }
  });

  it('can be switched off', () => {
    const s = createMatch(
      { speed: 'blitz', seats: [], rules: { ...DEFAULT_RULES, crises: false } },
      seededRng(6),
    );
    playTo(s, 26);
    expect(s.crises).toBeNull();
    expect(viewFor(s, 0).crises).toBeNull();
    expect(s.players.some((p) => p.events.some((e) => e.type.startsWith('crisis')))).toBe(false);
  });

  it('leaves the start of a match as it was', () => {
    const [on, off] = [true, false].map((crises) =>
      createMatch({ speed: 'blitz', seats: [], rules: { ...DEFAULT_RULES, crises } }, seededRng(6)),
    );
    expect(serialize({ ...on!, crises: null, rules: off!.rules })).toBe(serialize(off!));
  });

  it('has a source for every story', () => {
    for (const kind of CRISIS_KINDS)
      for (const era of CRISIS_ERAS) {
        expect(CRISES[kind][era].story.length).toBeGreaterThan(60);
        expect(CRISES[kind][era].source).toMatch(/^https:/);
      }
  });
});

describe('a plague', () => {
  it('costs work, stops growth, and takes citizens where nobody helps', () => {
    const { state } = crisis('plague');
    const c = put(state, 'a', 0, HERE);
    const well = cityReport(state, c);
    c.ill = ill(0);
    const sick = cityReport(state, c);
    expect(sick.percent.gold).toBe(well.percent.gold - 20);
    expect(sick.surplus).toBeLessThanOrEqual(0);
    for (let n = 0; n < 8; n++) resolveCrises(state, never);
    expect(c.size).toBe(2);
    expect(c.ill.left).toBe(0);
    expect(news(state, 0, 'recovered')).toMatchObject([{ city: 'a', lost: 4, help: [] }]);
    // Nobody catches it twice.
    resolveCrises(state, always);
    expect(c.ill.left).toBe(0);
  });

  it('passes twice as fast with Healers beside the city, and nobody dies', () => {
    const { state, now } = crisis('plague', [{ type: 'healers', owner: 0, at: HERE + 1 }]);
    const c = put(state, 'a', 0, HERE, { ill: ill(0) });
    now.tally[0]!.all = 1;
    expect(viewFor(state, 0).cities[0]!.own!.ill).toEqual({ left: 8, lost: 0, helped: true });
    for (let n = 0; n < 4; n++) resolveCrises(state, never);
    expect(c).toMatchObject({ size: 6, ill: { left: 0 } });
    expect(now.tally[0]).toEqual({ all: 1, good: 1, abroad: 0 });
  });

  it('rewards Healers sent abroad, and never those of an enemy', () => {
    for (const enemies of [false, true]) {
      const { state, now } = crisis('plague', [{ type: 'healers', owner: 1, at: HERE + 1 }]);
      put(state, 'a', 0, HERE, { ill: ill(0) });
      now.tally[0]!.all = 1;
      if (enemies) war(state, 0, 1);
      for (let n = 0; n < 8; n++) resolveCrises(state, never);
      expect(now.tally[1]!.abroad).toBe(enemies ? 0 : 1);
      expect(state.deeds.filter((d) => d.what === 'healed')).toHaveLength(enemies ? 0 : 1);
      expect(news(state, 1, 'healed')).toHaveLength(enemies ? 0 : 1);
    }
  });

  it('spreads by trade and to cities nearby, but not through closed gates', () => {
    const far = HERE + 14;
    for (const [at, route, closed, catches] of [
      [HERE + 4, false, false, 'near'],
      [far, true, false, 'trade'],
      [far, false, false, null],
      [far, true, true, null],
      [HERE + 4, false, true, null],
    ] as const) {
      const { state } = crisis('plague');
      put(state, 'a', 0, HERE, { ill: ill(0), ...(closed ? { closed } : {}) });
      const b = put(state, 'b', 1, at, route ? { route: 'a', trade: 'a' } : {});
      resolveCrises(state, always);
      expect(!!b.ill).toBe(!!catches);
      if (catches) expect(news(state, 1, 'sick')).toMatchObject([{ city: 'b', by: catches }]);
    }
  });

  it('is held back by clean water and medicine', () => {
    const clean = [...HEALTHY];
    expect(riskOf({ buildings: [] })).toBe(1);
    expect(riskOf({ buildings: clean.slice(0, 1) })).toBeLessThan(0.7);
    expect(riskOf({ buildings: clean })).toBeLessThan(0.1);
  });

  it('closes gates only once the turn ends, which stops trade at both ends', () => {
    const { state } = crisis('plague');
    const a = put(state, 'a', 0, HERE, { route: 'b', trade: 'b' });
    const b = put(state, 'b', 1, HERE + 12);
    const before = JSON.stringify(viewFor(state, 1));
    const open = cityReport(state, a).yields.gold;
    const host = cityReport(state, b).yields.gold;
    expect(act(state, 0, { type: 'gates', city: 'a', shut: true }).ok).toBe(true);
    expect(JSON.stringify(viewFor(state, 1))).toBe(before);
    expect(cityReport(state, a).yields.gold).toBe(open);
    resolveCrises(state, never);
    expect(a.closed).toBe(true);
    expect(cityReport(state, a).yields.gold).toBeLessThan(open);
    expect(cityReport(state, b).yields.gold).toBeLessThan(host);
    act(state, 0, { type: 'gates', city: 'a', shut: false });
    resolveCrises(state, never);
    expect(a.closed).toBeUndefined();
  });

  it('counts a city for whoever looked after it to the end', () => {
    const { state, now } = crisis('plague', [{ type: 'healers', owner: 1, at: HERE + 1 }]);
    const c = put(state, 'a', 0, HERE, { ill: ill(0, 2) });
    now.tally[0]!.all = 1;
    c.owner = 1;
    resolveCrises(state, never);
    expect(now.tally[0]).toEqual(newTally());
    expect(now.tally[1]).toEqual({ all: 1, good: 1, abroad: 0 });
  });

  it('leaves nothing behind when it is over', () => {
    const { state, now } = crisis('plague', [{ type: 'healers', owner: 0, at: HERE + 1 }]);
    const c = put(state, 'a', 0, HERE, { ill: ill(0), shut: true, closed: true });
    put(state, 'b', 1, HERE + 2);
    now.tally[0]!.all = 1;
    now.ends = state.turn;
    // Someone who saw it long ago would otherwise think for ever that it is ill.
    expect(state.players[1]!.known[HERE]).toMatchObject({ city: { sick: true, closed: true } });
    resolveCrises(state, never);
    expect(c.ill ?? c.shut ?? c.closed).toBeUndefined();
    expect(Object.values(state.units).some((u) => u.type === 'healers')).toBe(false);
    expect(JSON.stringify(state.players[1]!.known[HERE])).not.toMatch(/sick|closed/);
    expect(state.crises!.now).toBeNull();
  });
});

describe('peoples on the move', () => {
  it('walk towards a city and never into anyone', () => {
    const { state } = crisis('peoples');
    put(state, 'a', 0, HERE);
    const u = people(state, HERE + 6, 'a');
    const steps = [];
    for (let n = 0; n < 4; n++) {
      resolveCrises(state, never);
      steps.push(distance(state.grid, u.at, HERE));
    }
    expect(steps).toEqual([4, 2, 1, 1]);
  });

  it('find a home for gold, and the city grows', () => {
    const { state, now } = crisis('peoples');
    const c = put(state, 'a', 0, HERE);
    const u = people(state, HERE + 2, 'a');
    const price = welcomePrice(1, state.speed);
    state.players[0]!.gold = price + 5;
    const welcome: Action = { type: 'welcome', unit: u.id, on: true };
    expect(viewFor(state, 0).units.find((x) => x.id === u.id)).toMatchObject({
      truce: true,
      folk: { host: 'a', price },
    });
    expect(act(state, 0, welcome).ok).toBe(true);
    // The gold is spoken for, so it cannot be promised twice.
    const other = people(state, HERE - 2, 'a');
    expect(act(state, 0, { ...welcome, unit: other.id })).toEqual({ ok: false, error: 'too-poor' });
    resolveCrises(state, never);
    expect(c.size).toBe(8);
    expect(state.players[0]!.gold).toBe(5);
    expect(state.units[u.id]).toBeUndefined();
    expect(now.tally[0]).toEqual({ all: 2, good: 1, abroad: 0 });
  });

  it('go to the nearest city that offers, and by chance between equals', () => {
    const homes = new Set<number>();
    for (let seed = 1; seed < 20; seed++) {
      const { state } = crisis('peoples');
      put(state, 'a', 0, HERE);
      put(state, 'b', 1, HERE + 4);
      const u = people(state, HERE + 2, 'a');
      for (const seat of [0, 1]) {
        state.players[seat]!.gold = 500;
        expect(act(state, seat, { type: 'welcome', unit: u.id, on: true }).ok).toBe(true);
      }
      resolveCrises(state, seededRng(seed));
      const won = state.cities.a!.size > 6 ? 0 : 1;
      homes.add(won);
      expect(state.players[1 - won]!.gold).toBe(500);
      expect(news(state, 1 - won, 'folk-missed')).toHaveLength(1);
    }
    expect(homes.size).toBe(2);
  });

  it('are seen safely on by soldiers beside them', () => {
    const { state, now } = crisis('peoples', [{ type: 'warrior', owner: 0, at: HERE + 3 }]);
    put(state, 'a', 0, HERE);
    const u = people(state, HERE + 2, 'a');
    for (let n = 0; n < 3; n++) resolveCrises(state, never);
    expect(state.units[u.id]).toBeUndefined();
    expect(now.tally[0]).toEqual({ all: 1, good: 1, abroad: 0 });
  });

  it('live off the land and rise up when nobody helps', () => {
    const { state, now } = crisis('peoples');
    put(state, 'a', 0, HERE);
    const next = neighbours(state.grid, HERE)[0]!;
    Object.assign(state.tiles[next]!, { i: 'farm', o: 0, c: 'a' });
    const u = people(state, next, 'a');
    resolveCrises(state, never);
    expect(state.tiles[next]!.i).toBeUndefined();
    expect(news(state, 0, 'folk-stripped')).toHaveLength(1);
    for (let n = 0; n < 4; n++) resolveCrises(state, never);
    expect(state.units[u.id]).toBeUndefined();
    expect(Object.values(state.units).filter((x) => x.owner === RAIDERS)).toMatchObject([{ at: next }]);
    expect(now.tally[0]).toEqual({ all: 1, good: 0, abroad: 0 });
  });

  it('cannot be attacked or taken, by players or by raiders', () => {
    const { state, unit } = crisis('peoples', [
      { type: 'warrior', owner: 0, at: HERE },
      { type: 'archer', owner: 0, at: HERE + 2 },
      { type: 'warrior', owner: RAIDERS, at: HERE + 10 },
    ]);
    const u = people(state, HERE + 1, 'a');
    const order = (id: string, o: object) => act(state, 0, { type: 'order', unit: id, order: o } as Action);
    expect(order('u0', { do: 'move', to: HERE + 1 })).toEqual({ ok: false, error: 'at-peace' });
    expect(order('u1', { do: 'shoot', to: HERE + 1 })).toEqual({ ok: false, error: 'at-peace' });
    planRaiders(state, seededRng(1));
    expect(u.order).toBeNull();
    for (let n = 0; n < 50; n++) resolveCamps(state, seededRng(n));
    expect(state.units[u.id]).toBe(u);
    expect(unit[0]!.hp).toBe(100);
  });
});

describe('what comes of it', () => {
  it('depends on how it was handled, and is never a penalty', () => {
    expect(crisisGrade({ all: 0, good: 0, abroad: 0 })).toBeNull();
    expect(crisisGrade({ all: 0, good: 0, abroad: 1 })).toBe('well');
    expect(crisisGrade({ all: 3, good: 2, abroad: 0 })).toBe('well');
    expect(crisisGrade({ all: 3, good: 1, abroad: 0 })).toBe('fair');
    expect(crisisGrade({ all: 4, good: 1, abroad: 0 })).toBe('poor');
    for (const kind of CRISIS_KINDS)
      for (const [grade, all] of [
        ['well', 1],
        ['fair', 2],
        ['poor', 9],
      ] as const) {
        const { state, now } = crisis(kind);
        now.tally[0] = { all, good: 1, abroad: 0 };
        now.ends = state.turn;
        resolveCrises(state, never);
        const { boons } = state.players[0]!.society;
        expect(boons).toHaveLength(grade === 'poor' ? 0 : 1);
        if (boons[0]) expect(boonEffects(boons[0])).toBe(RELIEF[kind][grade]);
        expect(news(state, 0, 'crisis-over')).toMatchObject([{ grade }]);
      }
  });
});

describe('fairness', () => {
  function plague() {
    const { state } = crisis('plague');
    put(state, 'a', 0, HERE, { ill: ill(0) });
    put(state, 'b', 1, HERE + 20, { ill: ill(1) });
    for (const p of state.players) p.kind = 'human';
    return state;
  }

  it('lets nobody act after confirming, on another turn, for someone else or outside a crisis', () => {
    const s = plague();
    const shut = (id: string): Action => ({ type: 'gates', city: id, shut: true });
    expect(act(s, 0, shut('b'))).toEqual({ ok: false, error: 'not-yours' });
    act(s, 0, { type: 'confirm' });
    expect(act(s, 0, shut('a'))).toEqual({ ok: false, error: 'already-confirmed' });
    s.turn += 1;
    s.players[0]!.confirmed = false;
    s.crises!.now = null;
    expect(act(s, 0, shut('a'))).toEqual({ ok: false, error: 'not-allowed' });

    const { state } = crisis('peoples');
    put(state, 'a', 0, HERE);
    const [near, hidden] = [people(state, HERE + 2, 'a'), people(state, HERE + 25, 'a')];
    state.players[0]!.gold = 900;
    const welcome = (unit: string): Action => ({ type: 'welcome', unit, on: true });
    // One out of sight gets the same answer as one that does not exist.
    expect(act(state, 0, welcome(hidden.id))).toEqual(act(state, 0, welcome('nobody')));
    act(state, 0, { type: 'confirm' });
    expect(act(state, 0, welcome(near.id))).toEqual({ ok: false, error: 'already-confirmed' });
  });

  it('never tells one country how another is doing', () => {
    const s = plague();
    const before = JSON.stringify(viewFor(s, 0));
    Object.assign(s.crises!.now!.tally[1]!, { all: 5, good: 2, abroad: 1 });
    Object.assign(s.cities.b!, { ill: ill(1, 2), shut: true, closed: true });
    s.players[1]!.plan.welcome = { x: 5 };
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
    // Someone who sees the city can tell that it is ill, and no more than that.
    s.cities.b!.at = HERE + 2;
    syncVision(s);
    const [seen] = viewFor(s, 0).cities.filter((c) => c.owner === 1);
    expect(seen).toMatchObject({ sick: true, closed: true });
    expect(JSON.stringify(seen)).not.toMatch(/ill|lost|shut/);
  });

  it('does not tell where a people is heading', () => {
    const { state } = crisis('peoples');
    put(state, 'a', 0, HERE);
    const u = people(state, HERE + 2, 'a');
    put(state, 'b', 1, HERE + 20);
    const before = JSON.stringify(viewFor(state, 0));
    Object.assign(u.folk!, { to: 'b', seat: 1 });
    expect(JSON.stringify(viewFor(state, 0))).toBe(before);
  });
});

describe('bots', () => {
  it('send Healers to the sick, close gates and take in peoples', () => {
    const { state } = crisis('plague', [{ type: 'healers', owner: 0, at: HERE + 6 }]);
    state.bots = 'hard';
    put(state, 'a', 0, HERE, { ill: ill(0) });
    const plan = planTurn(viewFor(state, 0), seededRng(1), 'play');
    expect(plan).toContainEqual({ type: 'gates', city: 'a', shut: true });
    expect(plan.find((a) => a.type === 'order' && a.unit === 'u0')).toMatchObject({ order: { do: 'move' } });

    const second = crisis('peoples', [{ type: 'warrior', owner: 0, at: HERE + 1 }]).state;
    put(second, 'a', 0, HERE);
    const u = people(second, HERE + 2, 'a');
    second.players[0]!.gold = 400;
    const welcome = { type: 'welcome', unit: u.id, on: true };
    expect(planTurn(viewFor(second, 0), seededRng(1), 'play')).toContainEqual(welcome);
    // A stand-in spends none of the player's gold.
    expect(planTurn(viewFor(second, 0), seededRng(1), 'cover')).not.toContainEqual(welcome);
  });
});

it('no city can train what only a crisis brings', () => {
  const s = newMatch(1);
  const c = put(s, 'a', 0, HERE);
  expect(makeable(s, c).some((i) => i === 'unit:healers' || i === 'unit:migrants')).toBe(false);
});

it('loads a match from before crises, which stays without them', () => {
  const file = new URL('./fixtures/match-v33.json.gz', import.meta.url);
  const s = deserialize(gunzipSync(readFileSync(file)).toString());
  expect(s.crises).toBeNull();
  expect(s.rules.crises).toBe(false);
  for (const p of s.players) expect(p.plan.welcome).toEqual({});
  const { turn } = s;
  endTurn(s);
  expect(s.turn).toBe(turn + 1);
});

it('leaves the crisis of a fallen country to whoever holds its cities', () => {
  const { state: s, now } = crisis('plague');
  const taken = put(s, 'taken', 1, HERE, { ill: ill(0) });
  put(s, 'theirs', 1, HERE + 6, { ill: ill(1) });
  now.tally[0] = { all: 3, good: 1, abroad: 2 };
  now.tally[1] = { all: 1, good: 0, abroad: 0 };
  const u = people(s, HERE + 3, 'taken');
  leaveCrisis(s, 0);
  expect(taken.ill!.seat).toBe(1);
  expect(u.folk!.seat).toBe(1);
  expect(now.tally[0]).toEqual(newTally());
  expect(now.tally[1]!.all).toBe(3);
});

it('nobody falls ill so late that it is over before anyone could help', () => {
  const { state: s, now } = crisis('plague');
  put(s, 'sick', 0, HERE, { ill: ill(0, 20) });
  const near = put(s, 'near', 1, HERE + 4);
  now.ends = s.turn + 1;
  resolveCrises(s, always);
  expect(near.ill).toBeUndefined();
  expect(now.tally[1]!.all).toBe(0);
});

it('makes a people the concern of whoever takes the city they are heading for', () => {
  const { state: s, now } = crisis('peoples');
  const c = put(s, 'x', 0, HERE);
  const u = people(s, HERE + 4, 'x');
  c.owner = 1;
  resolveCrises(s, never);
  expect(u.folk!.seat).toBe(1);
  expect(now.tally.map((t) => t.all)).toEqual([0, 1, 0, 0, 0]);
});

it('goes on in a city that chose another country', () => {
  const { state, now, unit } = crisis('plague', [{ type: 'healers', owner: 0, at: HERE }]);
  const c = put(state, 'a', 0, HERE, { ill: ill(0, 2), shut: true, closed: true });
  now.tally[0]!.all = 1;
  // Its old country's Healers have to leave, and nobody else is there to help.
  const healers = unit[0]!;
  cedeCity(state, c, 1, 'joined-city');
  expect(healers.at).not.toBe(HERE);
  delete state.units[healers.id];
  resolveCrises(state, seededRng(1));
  // Its new country decides about the gates, and answers for how it ends.
  expect(c).toMatchObject({ owner: 1, ill: { left: 1 } });
  expect(c.shut ?? c.closed).toBeUndefined();
  resolveCrises(state, seededRng(1));
  expect(c.ill!.left).toBe(0);
  expect(now.tally[0]!.all).toBe(0);
  // Two turns without Healers cost it a citizen, so it did not end well.
  expect(now.tally[1]).toMatchObject({ all: 1, good: 0 });
});

it('does not let a city that is ill grow back from what it has stored', () => {
  const { state } = crisis('plague');
  // One turn without Healers has passed, so this one costs a citizen.
  const c = put(state, 'a', 0, HERE, { size: 3, food: 1000, ill: { ...ill(0), alone: 1 } });
  endTurn(state);
  expect(c.ill).toMatchObject({ lost: 1 });
  expect(state.cities.a!.size).toBe(2);
});

it('sends nothing along a route while either end has closed its gates', () => {
  const { state } = crisis('plague');
  const a = put(state, 'a', 0, HERE, { route: 'b', trade: 'b' });
  const b = put(state, 'b', 1, HERE + 6);
  expect(tradesWith(state, a)).toBe(b);
  for (const c of [a, b]) {
    c.closed = true;
    expect(tradesWith(state, a)).toBeUndefined();
    delete c.closed;
  }
});

it('sends a people to another city when there is no way to the first', () => {
  for (let seed = 0; seed < 6; seed++) {
    const { state, now } = crisis('peoples');
    // One city is alone on an island, and the other has land around it.
    put(state, 'isle', 0, HERE);
    for (const i of neighbours(state.grid, HERE)) state.tiles[i]!.t = 'ocean';
    put(state, 'main', 0, HERE + 20);
    now.starts = state.turn + 1;
    resolveCrises(state, seededRng(seed));
    expect(now.tally[0]!.all).toBe(1);
    expect(Object.values(state.units).find((u) => u.folk?.seat === 0)!.folk!.to).toBe('main');
  }
});

it('bots only send the guard of a city to a people in quiet times', () => {
  for (const enemies of [false, true]) {
    const { state } = crisis('peoples', [{ type: 'warrior', owner: 0, at: HERE }]);
    state.bots = 'hard';
    put(state, 'a', 0, HERE);
    people(state, HERE + 2, 'a');
    state.players[0]!.gold = 0;
    if (enemies) {
      // Near enough to be worth a guard.
      put(state, 'b', 1, HERE - 2);
      war(state, 0, 1);
    }
    const plan = planTurn(viewFor(state, 0), seededRng(1), 'play');
    const left = plan.some((a) => a.type === 'order' && a.unit === 'u0' && a.order?.do === 'move');
    expect(left).toBe(!enemies);
  }
});
