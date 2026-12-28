import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  allyEffects,
  COUNTRY_AGAIN,
  coverSeat,
  deserialize,
  FAIR_IDS,
  type GameEvent,
  type GameState,
  heirsOf,
  inRace,
  longestPeace,
  makeable,
  nextStep,
  parseAction,
  placesOf,
  seededRng,
  serialize,
  TOWNS,
  techsOf,
  viewFor,
  votesOf,
  WONDER_IDS,
} from '../src/index.ts';
import { reasonsFor } from '../src/standing.ts';
import { resolveCouncil } from '../src/turn/victory.ts';
import { syncVision, visibleTo } from '../src/vision.ts';
import { townGifts } from '../src/world/towns.ts';
import { aboutToWin, act, arena, city, endTurn, newMatch, playTo, town, war } from './helpers.ts';

const land = (state: GameState, id: string, owner: number, at: number) => {
  state.cities[id] = { ...city(id, owner, at), size: 3 };
  Object.assign(state.tiles[at]!, { o: owner, c: id });
};

/** Ann (seat 0) has just lost everything. She knows Samarkand. Ragusa is known to nobody. */
function scene() {
  const { state } = arena([]);
  land(state, 'town', 101, 1000);
  land(state, 'other', 102, 500);
  land(state, 'port', 1, 990);
  land(state, 'cats', 2, 1300);
  state.towns = [town('town', { met: [0, 1] }), town('other', { id: 'ragusa', owner: 102 })];
  state.units.eye = { ...state.units.home1!, id: 'eye', type: 'scout', at: 1002 };
  syncVision(state);
  delete state.units.home0;
  endTurn(state);
  return state;
}
const lead = (state: GameState, town: number | 'any' | null, seat = 0) =>
  act(state, seat, { type: 'lead-town', town });
const news = (state: GameState, seat: number, type: GameEvent['type']) =>
  state.players[seat]!.events.filter((e) => e.type === type);
const no = (error: string) => ({ ok: false, error });

/** Ann leads Samarkand. */
function leading() {
  const s = scene();
  lead(s, 101);
  endTurn(s);
  return s;
}

describe('after a defeat', () => {
  it('the match waits one turn for the player to choose a town', () => {
    const s = scene();
    const p = s.players[0]!;
    expect(p).toMatchObject({ alive: false, choosing: true, confirmed: false });
    expect(viewFor(s, 0).you.lead).toEqual({ towns: [101], any: false, open: true });
    for (const seat of [1, 2, 3, 4]) act(s, seat, { type: 'confirm' });
    expect(nextStep(s)).toBeNull();
    expect(act(s, 0, { type: 'confirm' })).toEqual({ ok: true });
    expect(nextStep(s)).toEqual({ do: 'resolve' });
    // Nothing more from this player for this turn, just as for anyone else.
    expect(lead(s, 101)).toEqual(no('already-confirmed'));
    expect(act(s, 0, { type: 'confirm' })).toEqual(no('already-confirmed'));
    expect(viewFor(s, 0).you.lead!.open).toBe(false);

    endTurn(s);
    // From now on nobody waits, but the choice stays open.
    expect(p).toMatchObject({ alive: false, choosing: false, confirmed: true });
    expect(lead(s, 101)).toEqual({ ok: true });
    endTurn(s);
    expect(p).toMatchObject({ alive: true, confirmed: false, leads: { town: 'samarkand', friend: null } });
  });

  it('leaves behind what history asked of the old country, and what was still to come', () => {
    const s = scene();
    const p = s.players[0]!;
    p.fate = {
      part: 9,
      open: { id: 'comet', era: 0, city: 'gone', until: s.turn, answer: 'wait', paid: 0 },
      coming: [{ id: 'eclipse', answer: 'sign', era: 0, city: 'gone', due: s.turn }],
      past: [{ id: 'far-west', answer: 'wait', city: 'gone', turn: 1 }],
    };
    p.society.boons = [{ id: 'comet', answer: 'calm', later: false, until: 999 }];
    lead(s, 101);
    endTurn(s);
    expect(p.fate).toMatchObject({ open: null, coming: [], past: [{ id: 'far-west' }] });
    expect(p.society.boons).toEqual([]);
    expect(news(s, 0, 'dilemma-back')).toEqual([]);
  });

  it('hands over the town with its land, soldiers and a little more', () => {
    const s = scene();
    const guard = Object.values(s.units).find((u) => u.owner === 101)!;
    Object.assign(s.tiles[1001]!, { o: 101, c: 'town' });
    s.players[0]!.gold = 5000;
    lead(s, 101);
    endTurn(s);
    expect(s.cities.town).toMatchObject({ owner: 0, capital: true });
    expect(s.tiles[1001]!.o).toBe(0);
    expect(guard.owner).toBe(0);
    expect(s.towns.map((t) => t.owner)).toEqual([102]);
    const mine = Object.values(s.units).filter((u) => u.owner === 0);
    expect(mine.map((u) => u.type).sort()).toEqual(['warrior', 'warrior', 'worker']);
    // Gold from before does not come along, so nobody gains by losing.
    expect(s.players[0]!.gold).toBeLessThan(200);
    // It can be played like any country.
    expect(act(s, 0, { type: 'produce', city: 'town', item: 'building:monument' })).toEqual({ ok: true });
    expect(act(s, 0, { type: 'order', unit: guard.id, order: { do: 'move', to: 999 } })).toEqual({
      ok: true,
    });
    // Everyone hears of it, but only those who know the town learn where.
    expect(news(s, 1, 'town-lead')).toMatchObject([{ seat: 0, town: 'samarkand', at: 1000 }]);
    expect(news(s, 2, 'town-lead')[0]).not.toHaveProperty('at');
    expect(viewFor(s, 1).cities.find((c) => c.id === 'town')!.owner).toBe(0);
  });

  it('gives an old town the buildings of its past', () => {
    const s = scene();
    s.turn = Math.round(s.turnLimit * 0.8);
    lead(s, 101);
    endTurn(s);
    expect(s.cities.town!.buildings).toEqual(expect.arrayContaining(['library', 'university']));
    expect(new Set(s.cities.town!.buildings).size).toBe(s.cities.town!.buildings.length);
    expect(viewFor(s, 0).you.techs).toEqual(expect.arrayContaining([...techsOf(s, 101)]));
  });

  it('leaves old wars behind and takes over those of the town', () => {
    const s = scene();
    war(s, 0, 1);
    s.wars['2-101'] = 1;
    s.players[0]!.met = [1];
    s.players[2]!.met = [1];
    Object.assign(s.towns[0]!, { ally: 1, standing: [0, 100, 0, 0, 0] });
    lead(s, 101);
    endTurn(s);
    expect(Object.keys(s.wars)).toEqual(['0-2']);
    expect(s.players[0]!.met).toContain(2);
    expect(s.players[2]!.met).toContain(0);
    // Both hear of the war, and that they have met.
    for (const [me, them] of [
      [0, 2],
      [2, 0],
    ] as const) {
      expect(news(s, me, 'war')).toMatchObject([{ seat: them, town: 'samarkand' }]);
      expect(news(s, me, 'met')).toMatchObject([{ seat: them }]);
    }
    // The town's ally goes on getting what it gave.
    expect(s.players[0]!.leads!.friend).toBe(1);
  });

  it('makes the leader and the ally of the town known to each other', () => {
    const s = scene();
    s.players[0]!.met = [];
    s.players[1]!.met = [];
    Object.assign(s.towns[0]!, { ally: 1, standing: [0, 100, 0, 0, 0] });
    lead(s, 101);
    endTurn(s);
    for (const seat of [0, 1]) expect(viewFor(s, seat).players[0]!.friend).toBe(1);
  });

  it('is remembered for what it did before', () => {
    const { state } = arena([]);
    land(state, 'town', 101, 1000);
    state.towns = [town('town', { met: [0] })];
    state.deeds = [{ by: 0, to: 1, what: 'surprise-war', turn: state.turn }];
    delete state.units.home0;
    endTurn(state);
    lead(state, 101);
    endTurn(state);
    expect(state.players[0]!.alive).toBe(true);
    expect(state.deeds).toHaveLength(1);
  });

  it('tells the story of the old war, the return and the new war in order', () => {
    const s = scene();
    const start = s.turn;
    s.story.moments = [
      { turn: 1, what: 'war', seat: 1, on: 0 },
      { turn: 1, what: 'fallen', seat: 0 },
    ];
    s.wars['0-1'] = 1;
    s.wars['2-101'] = 1;
    lead(s, 101);
    endTurn(s);
    expect(s.story.moments.slice(2)).toMatchObject([
      { turn: start, what: 'return', seat: 0 },
      { turn: start, what: 'war', seat: 0, on: 2, both: true },
    ]);
    for (let i = 0; i < 4; i++) endTurn(s);
    s.story.frames[0]!.t = 1;
    // Only the turn before the old war was peaceful: the town came with a war that never ended.
    expect(longestPeace(s)![0]).toBe(1);
  });

  it('starts afresh in an open fair and in the era', () => {
    const s = scene();
    const p = s.players[0]!;
    s.fairs.open = {
      fair: FAIR_IDS[0]!,
      since: s.turn,
      until: s.turn + 20,
      base: [0.5, 5, 5, 5, 5],
      work: [900, 0, 0, 0, 0],
    };
    p.giving = 10;
    p.society.age = { kind: 'golden', era: 0, focus: [] };
    p.ages.glories.push({ id: 'wonder', of: 'pyramids', turn: s.turn, fame: 9 });
    lead(s, 101);
    endTurn(s);
    expect(p.giving).toBe(0);
    expect(s.fairs.open!.work[0]).toBe(0);
    expect(s.fairs.open!.base[0]).toBeGreaterThanOrEqual(5);
    expect(p.society.age.kind).toBe('steady');
    expect(p.ages).toMatchObject({ era: 0, low: 0 });
    expect(p.ages.glories.every((g) => g.fame === 0)).toBe(true);
  });

  it('knows who took what it lost, and nothing newer', () => {
    const { state: s } = arena([]);
    land(s, 'town', 101, 1000);
    land(s, 'home', 0, 700);
    s.towns = [town('town', { met: [0] })];
    syncVision(s);
    delete s.units.home0;
    // Ben took the city, and Cat has taken it from him since.
    s.cities.home!.owner = 2;
    s.tiles[700]!.o = 2;
    s.players[0]!.events.push({ type: 'lost-city', city: 'home', to: 1, at: 700, turn: s.turn });
    endTurn(s);
    lead(s, 101);
    endTurn(s);
    const v = viewFor(s, 0);
    expect(v.cities.find((c) => c.at === 700)).toMatchObject({ owner: 1 });
    expect(v.tiles[700]!.o).toBe(1);
    expect(s.players[0]!.known.some((k, i) => k && k.o === 0 && s.tiles[i]!.o !== 0)).toBe(false);
  });

  it('gets the ruler of the time, however long it stayed out', () => {
    const s = scene();
    const p = s.players[0]!;
    p.society.reigns = [{ ruler: heirsOf(p.civ, [])[0]!, stage: 1, from: 1 }];
    const [first] = p.society.reigns;
    s.turn = Math.round(s.turnLimit * 0.8);
    lead(s, 101);
    endTurn(s);
    const { reigns } = p.society;
    expect(reigns).toHaveLength(2);
    expect(reigns[1]).toMatchObject({ stage: 3, from: s.turn });
    expect(reigns[1]!.ruler).not.toBe(first!.ruler);
  });

  it('lets chance decide between two who want the same town', () => {
    const won = [0, 0];
    for (let seed = 1; seed <= 20; seed++) {
      const s = scene();
      s.towns[0]!.met = [0, 1];
      delete s.units.home1;
      delete s.cities.port;
      endTurn(s);
      lead(s, 101);
      lead(s, 101, 1);
      endTurn(s, seededRng(seed));
      const [a, b] = [s.players[0]!, s.players[1]!];
      expect(a.alive).toBe(!b.alive);
      won[a.alive ? 0 : 1]! += 1;
      const loser = a.alive ? 1 : 0;
      expect(news(s, loser, 'lead-failed')).toHaveLength(1);
      expect(s.players[loser]!.choosing).toBe(true);
    }
    expect(Math.min(...won)).toBeGreaterThan(2);
  });

  it('sends someone who knows no town to any of them', () => {
    const s = scene();
    s.towns[0]!.met = [1];
    expect(viewFor(s, 0).you.lead).toEqual({ towns: [], any: true, open: true });
    expect(lead(s, 101)).toEqual(no('not-allowed'));
    expect(lead(s, 'any')).toEqual({ ok: true });
    endTurn(s);
    expect(s.players[0]!.alive).toBe(true);
  });

  it('is over when no town is left, and never waits for a bot', () => {
    const s = scene();
    for (const c of ['town', 'other']) s.cities[c]!.owner = 2;
    endTurn(s);
    expect(viewFor(s, 0).you.lead).toBeNull();
    expect(s.players[0]!.choosing).toBe(false);
    expect(lead(s, 101)).toEqual(no('not-allowed'));

    const { state } = arena([]);
    land(state, 'town', 101, 1000);
    state.towns = [town('town', { met: [0] })];
    state.players[0]!.kind = 'bot';
    delete state.units.home0;
    endTurn(state);
    expect(state.players[0]).toMatchObject({ alive: false, choosing: false, confirmed: true });
    expect(viewFor(state, 0).you.lead).toBeNull();
  });

  it('a town can fall again, and its leader can choose another', () => {
    const s = leading();
    s.cities.town!.owner = 2;
    for (const u of Object.values(s.units)) if (u.owner === 0) delete s.units[u.id];
    endTurn(s);
    expect(s.players[0]).toMatchObject({ alive: false, leads: null, choosing: true });
    expect(viewFor(s, 0).you.lead).toMatchObject({ any: true });
  });

  it('a stand-in ends the turn without choosing for them', () => {
    const s = scene();
    coverSeat(s, 0, seededRng(1));
    expect(s.players[0]!.confirmed).toBe(true);
    expect(s.players[0]!.plan.lead).toBeNull();
    endTurn(s);
    expect(s.players[0]!.choosing).toBe(false);
  });
});

describe('a town led by a player', () => {
  it('stands by one country, which gets what an ally got before', () => {
    const s = leading();
    const before = { effects: allyEffects(s, 1), gifts: townGifts(s, 1).science };
    expect(before).toEqual({ effects: [], gifts: 0 });
    expect(act(s, 0, { type: 'befriend', seat: 1 })).toEqual({ ok: true });
    // A plan like any other: nobody else can tell before the turn ends.
    expect(viewFor(s, 1).players[0]!.friend).toBeUndefined();
    expect(townGifts(s, 1).science).toBe(0);
    endTurn(s);
    expect(allyEffects(s, 1)).toEqual([TOWNS.samarkand.ally.effects]);
    expect(townGifts(s, 1).science).toBeGreaterThan(0);
    expect(viewFor(s, 1).players[0]).toMatchObject({ friend: 1, leads: 'samarkand' });
    expect(news(s, 1, 'town-friend')).toMatchObject([{ on: true, seat: 0 }]);

    act(s, 0, { type: 'befriend', seat: 2 });
    endTurn(s);
    expect(allyEffects(s, 1)).toEqual([]);
    expect(allyEffects(s, 2)).toHaveLength(1);
    expect(news(s, 1, 'town-friend').at(-1)).toMatchObject({ on: false });
    // Someone who has not met both does not learn whom it helps.
    s.players[3]!.met = [0];
    expect(viewFor(s, 3).players[0]!.friend).toBeUndefined();

    war(s, 0, 2);
    expect(allyEffects(s, 2)).toEqual([]);
    endTurn(s);
    expect(s.players[0]!.leads!.friend).toBeNull();
  });

  it('gives its friend the votes and the sight an ally had', () => {
    const s = scene();
    delete s.units.eye;
    Object.assign(s.towns[0]!, { ally: 1, standing: [0, 100, 0, 0, 0] });
    const [votes, seen] = [votesOf(s, 1), [...visibleTo(s, 1)]];
    lead(s, 101);
    endTurn(s);
    expect(votesOf(s, 1)).toBe(votes);
    const now = visibleTo(s, 1);
    expect(seen.every((v, i) => !v || now[i])).toBe(true);
  });

  it('gives nothing any more once its leader has lost it', () => {
    const s = leading();
    act(s, 0, { type: 'befriend', seat: 1 });
    endTurn(s);
    expect(viewFor(s, 0).you.holdsTown).toBe(true);
    land(s, 'more', 0, 1500);
    s.cities.town!.owner = 2;
    expect(allyEffects(s, 1)).toEqual([]);
    expect(votesOf(s, 1)).toBe(2);
    expect(viewFor(s, 0).you.holdsTown).toBe(false);
    expect(act(s, 0, { type: 'befriend', seat: 2 })).toEqual(no('not-allowed'));
    endTurn(s);
    expect(s.players[0]).toMatchObject({ alive: true, leads: { friend: null } });
  });

  it('only stands by a living country it has met and is at peace with', () => {
    const s = leading();
    war(s, 0, 2);
    s.players[0]!.met = [1, 2];
    for (const seat of [0, 2, 3, 9, 101])
      expect(act(s, 0, { type: 'befriend', seat })).toEqual(no('not-allowed'));
    expect(act(s, 1, { type: 'befriend', seat: 0 })).toEqual(no('not-allowed'));
  });

  it('cannot win or send out settlers until it is a country again', () => {
    const s = leading();
    const settlers = () => makeable(s, s.cities.town!).includes('unit:settler');
    expect(inRace(s, 0)).toBe(false);
    expect(settlers()).toBe(false);
    expect(viewFor(s, 1).players[0]!.outOfRace).toBe(true);
    for (let n = 1; n < COUNTRY_AGAIN; n++) land(s, `more${n}`, 0, 1500 + n * 10);
    expect(inRace(s, 0)).toBe(true);
    expect(settlers()).toBe(true);
    expect(viewFor(s, 1).players[0]!.outOfRace).toBeUndefined();
  });

  it('does not win, and comes after the countries in the final order', () => {
    const s = leading();
    s.cities.town!.wonders = WONDER_IDS.slice(0, 12);
    s.cities.town!.size = 40;
    aboutToWin(s, 0);
    aboutToWin(s, 1);
    endTurn(s);
    expect(s.ending!.scores[0]).toBe(Math.max(...s.ending!.scores));
    expect(s.ending!.winner).toBe(1);
    expect(placesOf(s)[4]).toBe(0);
  });

  it('is no reason for war, however far its old country got', () => {
    const s = leading();
    s.players[0]!.projects = ['satellite', 'moon', 'station'] as never;
    expect(reasonsFor(s, 1, 0)).toEqual([]);
    s.players[1]!.projects = s.players[0]!.projects;
    expect(reasonsFor(s, 0, 1)).toEqual([{ why: 'winning' }]);
  });

  it('wins when nobody else is left at all', () => {
    const s = leading();
    for (const seat of [1, 2, 3, 4]) {
      delete s.units[`home${seat}`];
      for (const c of Object.values(s.cities)) if (c.owner === seat) delete s.cities[c.id];
      s.players[seat]!.kind = 'bot';
    }
    endTurn(s);
    expect(s.ending).toMatchObject({ reason: 'conquest', winner: 0 });
  });

  it('does not stand in the way of the last country', () => {
    const s = leading();
    for (const seat of [2, 3, 4]) {
      delete s.units[`home${seat}`];
      for (const c of Object.values(s.cities)) if (c.owner === seat) delete s.cities[c.id];
      s.players[seat]!.kind = 'bot';
    }
    endTurn(s);
    expect(s.ending).toMatchObject({ reason: 'conquest', winner: 1 });
  });

  it('votes in the council, but cannot be elected', () => {
    const s = leading();
    s.turn = Math.round(s.turnLimit * 0.8);
    expect(votesOf(s, 0)).toBe(2);
    expect(act(s, 1, { type: 'vote', seat: 0 })).toEqual(no('not-allowed'));
    expect(act(s, 0, { type: 'vote', seat: 1 })).toEqual({ ok: true });
    s.players[1]!.plan.vote = 0;
    resolveCouncil(s);
    expect(s.council.last!.votes[1]!.to).toBeNull();
    expect(s.council.last!.votes[0]!.to).toBe(1);
  });
});

describe('fairness for and against the defeated', () => {
  it('shows them nothing they have not seen, and nothing live', () => {
    const s = scene();
    const spy = {
      id: 'x',
      skill: 1,
      city: 'cats',
      mission: 'watch' as const,
      due: null,
      next: null,
      report: null,
    };
    s.players[0]!.spies = [spy];
    s.pacts = [];
    expect([...visibleTo(s, 0)].some(Boolean)).toBe(false);
    const v = viewFor(s, 0);
    expect(v.units).toEqual([]);
    expect(JSON.stringify(v)).not.toContain('ragusa');
    expect(JSON.stringify(v)).not.toContain('other');
  });

  it('gives away nothing about land that somebody only knows from an old chart', () => {
    const s = scene();
    s.players[3]!.known[1000] = { t: 'grassland' } as never;
    const before = JSON.stringify(s.players[3]!.known[1000]);
    lead(s, 101);
    endTurn(s);
    expect(JSON.stringify(s.players[3]!.known[1000])).toBe(before);
    expect(viewFor(s, 3).tiles[1000]).not.toHaveProperty('o');
  });

  it('hides whom others want to lead until the turn ends', () => {
    const s = scene();
    const before = [1, 2, 3, 4].map((seat) => JSON.stringify(viewFor(s, seat)));
    lead(s, 101);
    expect([1, 2, 3, 4].map((seat) => JSON.stringify(viewFor(s, seat)))).toEqual(before);
  });

  it('refuses everything else, other turns, and those who still have a country', () => {
    const s = scene();
    const { applyAction } = { applyAction: act };
    expect(applyAction(s, 1, { type: 'lead-town', town: 101 })).toEqual(no('not-allowed'));
    expect(act(s, 0, { type: 'research', tech: 'writing' })).toEqual(no('eliminated'));
    expect(act(s, 0, { type: 'order', unit: 'home1', order: null })).toEqual(no('eliminated'));
    expect(lead(s, 102)).toEqual(no('not-allowed'));
    expect(lead(s, 1)).toEqual(no('not-allowed'));
    // A town they cannot name because they do not know it gets the same answer as one that does not exist.
    expect(lead(s, 150)).toEqual(lead(s, 102));
    for (const town of ['samarkand', -1, 1.5, undefined, {}])
      expect(parseAction({ type: 'lead-town', town })).toBeNull();
    for (const seat of ['any', -1, undefined]) expect(parseAction({ type: 'befriend', seat })).toBeNull();
    expect(parseAction({ type: 'lead-town', town: 'any', extra: 1 })).toEqual({
      type: 'lead-town',
      town: 'any',
    });
  });
});

describe('saved matches', () => {
  it('lets someone who fell before this existed take over a town', () => {
    const file = new URL('./fixtures/match-v26.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    const p = s.players[0]!;
    for (const c of Object.values(s.cities)) if (c.owner === 0) c.owner = 1;
    for (const u of Object.values(s.units)) if (u.owner === 0) delete s.units[u.id];
    Object.assign(p, { alive: false, confirmed: true });
    expect(nextStep(s)).not.toEqual({ do: 'resolve' });
    const { towns, any } = viewFor(s, 0).you.lead!;
    expect(lead(s, any ? 'any' : towns[0]!)).toEqual({ ok: true });
    endTurn(s);
    expect(p.alive).toBe(true);
    for (let i = 0; i < 3; i++) endTurn(s);
  });

  it('plays a whole match with leaders of towns, saved and loaded on the way', () => {
    let s = newMatch(3, 4, 'blitz');
    playTo(s, 35);
    const rng = seededRng(3);
    let took = 0;
    while (!s.ending) {
      // Ann loses everything now and then.
      if (s.turn === 36 || s.turn === 60)
        for (const c of Object.values(s.cities)) if (c.owner === 0) c.owner = 1;
      if (s.turn === 36 || s.turn === 60)
        for (const u of Object.values(s.units)) if (u.owner === 0) delete s.units[u.id];
      const choice = viewFor(s, 0).you.lead;
      if (choice?.open && lead(s, choice.any ? 'any' : choice.towns[0]!).ok) took++;
      for (const seat of [0, 1, 2]) coverSeat(s, seat, rng);
      endTurn(s, rng);
      s = deserialize(serialize(s));
    }
    expect(took).toBeGreaterThan(1);
    // The last town can still fall on the last turn.
    expect(!!s.players[0]!.leads).toBe(s.players[0]!.alive);
    expect(viewFor(s, 0).story!.moments.filter((m) => m.what === 'return').length).toBe(took);
    expect(s.ending.winner).not.toBe(0);
  });
});
