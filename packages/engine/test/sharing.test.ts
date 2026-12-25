import { describe, expect, it } from 'vitest';
import {
  type Action,
  applyAction,
  BELIEF_IDS,
  eraOf,
  type GameState,
  parseAction,
  pilgrimCost,
  pilgrimGoals,
  recruitTurns,
  rescueInTime,
  seededRng,
  serialize,
  TECH_IDS,
  TECHS,
  viewFor,
} from '../src/index.ts';
import { startPact } from '../src/turn/diplomacy.ts';
import { spreadBeliefs } from '../src/turn/sharing.ts';
import { resolveSpies, writeReports } from '../src/turn/spies.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

const COST = pilgrimCost(0, 'standard');

/** Ann holds a belief and rules "a". Ben rules "b" and Cat "c", all in reach and in sight of each other. */
function world() {
  const { state } = arena([]);
  state.cities.a = { ...city('a', 0, 1000), capital: true };
  state.cities.b = { ...city('b', 1, 1006), capital: true };
  state.cities.c = { ...city('c', 2, 994), capital: true };
  for (const p of state.players)
    for (const c of Object.values(state.cities))
      p.known[c.at] = { city: { id: c.id, name: c.id, owner: c.owner, size: 1, hp: 100, maxHp: 100 } };
  syncVision(state);
  Object.assign(state.players[0]!.society, { beliefs: ['almsgiving'], faith: COST * 2 });
  return state;
}
const send = (to: string | null): Action => ({ type: 'pilgrims', city: to });
const news = (s: GameState, seat: number) => s.players[seat]!.events.map((e) => e.type);

describe('beliefs that travel', () => {
  it('follow a trade route both ways, and fade without one', () => {
    const s = world();
    s.players[1]!.society.beliefs = ['pilgrimage', 'sacred-texts'];
    s.cities.a!.route = 'b';
    for (let i = 0; i < 10; i++) spreadBeliefs(s);
    expect(s.cities.b!.followers).toEqual({ 0: 15 });
    expect(s.cities.a!.followers).toEqual({ 1: 20 });
    s.cities.a!.route = null;
    for (let i = 0; i < 16; i++) spreadBeliefs(s);
    expect(s.cities.b!.followers).toEqual({});
    expect(s.cities.a!.followers).toEqual({ 1: 4 });
  });

  it('bring something to both sides once enough people share them, but not in war', () => {
    const s = world();
    const income = (seat: number) => viewFor(s, seat).you.income;
    const [ann, ben] = [income(0), income(1)];
    s.cities.b!.followers = { 0: 39 };
    expect([income(0), income(1)]).toEqual([ann, ben]);
    s.cities.b!.followers = { 0: 40 };
    expect(viewFor(s, 0).you.society.sharedBy).toBe(1);
    expect(income(0).gold).toBeCloseTo(ann.gold + 1);
    expect(income(0).culture).toBeCloseTo(ann.culture + 1);
    expect(income(1).culture).toBeGreaterThan(ben.culture);
    war(s, 0, 1);
    expect(viewFor(s, 0).you.society.sharedBy).toBe(0);
  });

  it('never make more followers than there are people, and favour no seat', () => {
    const s = world();
    for (const seat of [0, 2])
      Object.assign(s.players[seat]!.society, { beliefs: ['almsgiving'], faith: 999 });
    for (let i = 0; i < 6; i++) {
      s.players[0]!.plan.pilgrims = 'b';
      s.players[2]!.plan.pilgrims = 'b';
      spreadBeliefs(s);
    }
    expect(s.cities.b!.followers).toEqual({ 0: 50, 2: 50 });
    expect(viewFor(s, 1).cities.find((c) => c.id === 'b')!.followers).toHaveLength(2);
  });

  it('stop counting for whoever comes to rule the city', () => {
    const s = world();
    s.cities.b!.followers = { 0: 80, 2: 20 };
    s.cities.b!.owner = 0;
    spreadBeliefs(s);
    expect(s.cities.b!.followers).toEqual({ 2: 19 });
  });
});

describe('pilgrims', () => {
  it('leave when the turn ends, cost faith and win people over', () => {
    const s = world();
    const before = JSON.stringify(viewFor(s, 1));
    expect(act(s, 0, send('b'))).toEqual({ ok: true });
    expect(s.players[0]!.society.faith).toBe(COST * 2);
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    endTurn(s);
    expect(s.players[0]!.society.faith).toBe(COST);
    expect(s.players[0]!.plan.pilgrims).toBeNull();
    expect(s.cities.b!.followers).toEqual({ 0: 30 });
    expect(news(s, 0)).toContain('pilgrims');
    act(s, 0, send('b'));
    endTurn(s);
    expect(s.cities.b!.followers).toEqual({ 0: 60 });
    expect(news(s, 0)).toContain('sharing');
    expect(news(s, 1)).toContain('sharing');
  });

  it('cost what they did when they were sent, even if a new era begins', () => {
    const s = world();
    const [ann] = s.players;
    ann!.society.faith = COST;
    act(s, 0, send('b'));
    ann!.techs = TECH_IDS.filter((t) => TECHS[t].era === 0);
    const next = TECH_IDS.find(
      (t) => TECHS[t].era === 1 && TECHS[t].needs.every((n) => ann!.techs.includes(n)),
    )!;
    ann!.research = next;
    ann!.spareScience = 9999;
    endTurn(s);
    expect(eraOf(ann!.techs)).toBeGreaterThan(0);
    expect(s.cities.b!.followers).toEqual({ 0: 30 });
  });

  it('stay at home and keep their faith when the way closes', () => {
    const s = world();
    act(s, 0, send('b'));
    s.embargoes = [{ by: 1, on: 0, since: 1 }];
    spreadBeliefs(s);
    expect(s.players[0]!.society.faith).toBe(COST * 2);
    expect(s.cities.b!.followers).toEqual({});
    expect(s.players[0]!.events.at(-1)).toMatchObject({ type: 'pilgrims', arrived: false });
  });

  it('are refused where the rules or the player’s own knowledge do not allow them', () => {
    const s = world();
    const refused = (seat: number, to: string) => expect(act(s, seat, send(to)).ok, to).toBe(false);
    refused(0, 'a');
    refused(0, 'nowhere');
    refused(1, 'a');
    s.players[0]!.known[1006] = 0;
    refused(0, 'b');
    s.embargoes = [{ by: 0, on: 2, since: 1 }];
    refused(0, 'c');
    s.embargoes = [];
    war(s, 0, 2);
    refused(0, 'c');
    s.wars = {};
    s.players[0]!.society.faith = COST - 1;
    refused(0, 'c');
    expect(serialize(s)).not.toContain('"pilgrims":"');
  });

  it('are offered by the app exactly where the server allows them', () => {
    const s = world();
    war(s, 0, 2);
    const goals = pilgrimGoals(viewFor(s, 0)).map((c) => c.id);
    expect(goals).toEqual(['b']);
    for (const id of ['a', 'b', 'c']) expect(act(s, 0, send(id)).ok).toBe(goals.includes(id));
  });

  it('cannot be sent after confirming, on another turn or with a malformed request', () => {
    const s = world();
    expect(applyAction(s, 0, s.turn + 1, send('b'))).toEqual({ ok: false, error: 'wrong-turn' });
    expect(applyAction(s, 0, s.turn - 1, send('b'))).toEqual({ ok: false, error: 'wrong-turn' });
    act(s, 0, { type: 'confirm' });
    expect(act(s, 0, send('b'))).toEqual({ ok: false, error: 'already-confirmed' });
    for (const bad of [undefined, 3, '__proto__', {}])
      expect(parseAction({ type: 'pilgrims', city: bad })).toBeNull();
  });

  it('are paid from faith saved after the last belief, and the rest becomes culture', () => {
    const s = world();
    const { society } = s.players[0]!;
    s.cities.a!.buildings = ['shrine'];
    Object.assign(society, { beliefs: BELIEF_IDS.slice(0, 4), faith: COST - 1, culture: 0 });
    endTurn(s);
    expect(society.faith).toBe(COST);
    const { culture } = society;
    endTurn(s);
    expect(society.faith).toBe(COST);
    expect(society.culture).toBeGreaterThan(culture + 2);
  });
});

describe('who sees what people believe', () => {
  it('tells a rival only about their own followers, and never names a country not met', () => {
    const s = world();
    s.cities.b!.followers = { 0: 50, 2: 30 };
    const seen = (seat: number) => viewFor(s, seat).cities.find((c) => c.id === 'b')!.followers;
    expect(seen(0)).toEqual([{ seat: 0, share: 50 }]);
    expect(seen(2)).toEqual([{ seat: 2, share: 30 }]);
    expect(seen(3)).toBeUndefined();
    s.players[1]!.met = [2];
    expect(seen(1)).toEqual([
      { seat: null, share: 50 },
      { seat: 2, share: 30 },
    ]);
  });
});

// ---- Spies ----

type Spy = GameState['players'][0]['spies'][0];
const spy = (id: string, more: Partial<Spy> = {}): Spy => ({
  id,
  skill: 0,
  city: null,
  mission: null,
  due: null,
  next: null,
  report: null,
  ...more,
});

/** Ends the mission of Ann's spy "x" in Ben's city, with a seed that makes it work, or fail. */
function finish(mission: Spy['mission'], works: boolean, prepare: (s: GameState) => void = () => {}) {
  for (let seed = 0; seed < 200; seed++) {
    const s = world();
    s.players[0]!.spies = [spy('x', { city: 'b', mission, due: s.turn })];
    prepare(s);
    resolveSpies(s, seededRng(seed));
    const types = news(s, 0);
    if (works ? types.includes('spy-done') : s.players[0]!.spies.some((o) => o.id === 'x' && o.held))
      return s;
  }
  throw new Error('Chance never brought this about');
}

describe('false reports', () => {
  it('cost a country trust without naming who spread them', () => {
    const s = finish('rumour', true);
    for (const seat of [0, 2]) expect(viewFor(s, seat).players[1]!.trust).toBe(40);
    expect(s.players[2]!.events.at(-1)).toMatchObject({ type: 'rumour', seat: 1 });
    const told = s.players[1]!.events.at(-1)!;
    expect(told).toMatchObject({ type: 'spied', mission: 'rumour', worked: true });
    expect(told).not.toHaveProperty('seat');
    // A lie is no reason to go to war.
    expect(viewFor(s, 2).players[1]!.reasons).toEqual([]);
  });

  it('do not add up', () => {
    const s = finish('rumour', true, (o) => {
      o.deeds = [{ by: 1, to: null, what: 'rumour', turn: o.turn - 1 }];
    });
    expect(s.deeds).toHaveLength(1);
  });

  it('reach only those who have met the country', () => {
    const s = finish('rumour', true, (o) => {
      o.players[3]!.met = [];
    });
    expect(news(s, 3)).not.toContain('rumour');
  });
});

describe('stealing treasures', () => {
  const shown = (s: GameState) => {
    s.treasures['rosetta-stone'] = { owner: 1, city: 'b' };
    s.treasures['lewis-chessmen'] = { owner: 1, city: null };
  };
  it('takes one that is on display, and never one in storage', () => {
    const s = finish('heist', true, shown);
    expect(s.treasures['rosetta-stone']).toEqual({ owner: 0, city: 'a' });
    expect(s.treasures['lewis-chessmen']!.owner).toBe(1);
    expect(s.players[1]!.events.at(-1)).toMatchObject({ type: 'spied', treasure: 'rosetta-stone' });
  });
  it('finds nothing in a city without any, and nobody notices', () => {
    const s = finish('heist', true);
    expect(s.treasures).toEqual({});
    expect(news(s, 1)).not.toContain('spied');
  });
  it('can be planned with what a watching spy reports', () => {
    const s = world();
    shown(s);
    s.players[0]!.spies = [spy('x', { city: 'b', mission: 'watch' })];
    writeReports(s);
    const seen = (seat: number) => viewFor(s, seat).cities.find((c) => c.id === 'b')!.spied?.treasures;
    expect(seen(0)).toEqual(['rosetta-stone']);
    expect(seen(2)).toBeUndefined();
  });
});

describe('spies who were caught', () => {
  const held = (s: GameState, more: Partial<Spy> = {}) =>
    spy('h', { skill: 2, held: { city: 'b', by: 1, until: s.turn + 5 }, ...more });

  it('are held, see nothing and take no orders', () => {
    const s = finish('sabotage', false);
    const [x] = s.players[0]!.spies;
    expect(x).toMatchObject({
      city: null,
      held: { city: 'b', by: 1, until: s.turn + recruitTurns(s.speed) },
    });
    expect(act(s, 0, { type: 'spy', spy: 'x', to: 'home' }).ok).toBe(false);
    expect(act(s, 0, { type: 'spy', spy: 'x', to: { city: 'c', mission: 'watch' } }).ok).toBe(false);
    writeReports(s);
    expect(viewFor(s, 0).cities.find((c) => c.id === 'b')!.spied).toBeUndefined();
    expect(viewFor(s, 0).you.spies[0]!.where).toMatchObject({ name: 'b' });
    expect(JSON.stringify(viewFor(s, 2))).not.toContain('"held"');
  });

  it('come home with their skill when another spy frees them', () => {
    const s = finish('rescue', true, (o) => o.players[0]!.spies.push(held(o)));
    expect(s.players[0]!.spies.find((o) => o.id === 'h')).toEqual(spy('h', { skill: 2 }));
    expect(s.players[1]!.events.at(-1)).toMatchObject({ type: 'spied', mission: 'rescue', worked: true });
  });

  it('can still be freed on the last turn', () => {
    const last = (s: GameState) => held(s, { held: { city: 'b', by: 1, until: s.turn } });
    const s = finish('rescue', true, (o) => o.players[0]!.spies.push(last(o)));
    expect(s.players[0]!.spies.find((o) => o.id === 'h')).toEqual(spy('h', { skill: 2 }));
    expect(rescueInTime(held(s), s.turn, s.speed)).toBe(true);
    expect(rescueInTime(last(s), s.turn, s.speed)).toBe(false);
  });

  it('can only be freed where they are held', () => {
    const s = world();
    const rescue = (to: string) => act(s, 0, { type: 'spy', spy: 'x', to: { city: to, mission: 'rescue' } });
    s.players[0]!.spies = [spy('x')];
    expect(rescue('b').ok).toBe(false);
    s.players[0]!.spies.push(held(s));
    expect(rescue('b').ok).toBe(true);
    expect(rescue('c').ok).toBe(false);
  });

  it('are replaced when nobody comes in time, exactly as before', () => {
    const s = world();
    s.players[0]!.techs = [...TECH_IDS];
    s.players[0]!.spies = ['p', 'q', 'r'].map((id) => spy(id));
    s.players[0]!.spies.push(held(s, { held: { city: 'b', by: 1, until: s.turn } }));
    resolveSpies(s, seededRng(1));
    expect(s.players[0]!.spies).toHaveLength(4);
    expect(s.players[0]!.spies.some((o) => o.id === 'h')).toBe(false);
  });

  it('come home when the city falls or its country becomes an ally', () => {
    for (const free of [
      (s: GameState) => {
        s.cities.b!.owner = 2;
      },
      (s: GameState) => startPact(s, 0, 1, 'alliance'),
    ]) {
      const s = world();
      s.players[0]!.spies = [held(s)];
      free(s);
      resolveSpies(s, seededRng(1));
      expect(s.players[0]!.spies[0]).toEqual(spy('h', { skill: 2 }));
      expect(news(s, 0)).toContain('spy-free');
    }
  });
});
