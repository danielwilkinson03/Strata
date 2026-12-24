import { describe, expect, it } from 'vitest';
import {
  councilTurns,
  type GameState,
  MISSIONS,
  PACTS,
  PROJECT_IDS,
  PROJECTS,
  parseVictories,
  RENOWN_WIN_TECH,
  seededRng,
  serialize,
  TECHS,
  VICTORIES,
  viewFor,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn } from './helpers.ts';

const news = (s: GameState, seat: number) => s.players[seat]!.events;

describe('the science victory', () => {
  function ready() {
    const { state: s } = arena([]);
    s.cities.a = { ...city('a', 0, 1000), size: 5 };
    s.players[0]!.techs.push(...PROJECT_IDS.map((id) => PROJECTS[id].tech));
    syncVision(s);
    return s;
  }
  const finish = (s: GameState, id: (typeof PROJECT_IDS)[number]) => {
    expect(act(s, 0, { type: 'produce', city: 'a', item: `project:${id}` })).toEqual({ ok: true });
    s.cities.a!.stock = { [`project:${id}`]: 5000 };
    endTurn(s);
  };

  it('goes through every project in order, then flies to Mars', () => {
    const s = ready();
    expect(act(s, 0, { type: 'produce', city: 'a', item: 'project:mars' }).ok).toBe(false);
    s.players[1]!.met = [];
    for (const id of PROJECT_IDS) finish(s, id);
    expect(news(s, 2).filter((e) => e.type === 'project')).toHaveLength(4);
    expect(news(s, 1).find((e) => e.type === 'project')).toMatchObject({ seat: null });
    const { lands } = viewFor(s, 2).players[0]!.race!;
    while (!s.ending && s.turn < lands! + 3) endTurn(s);
    expect(s.ending).toMatchObject({ reason: 'science', winner: 0 });
    expect(s.turn).toBe(lands);
  });

  it('cannot be bought, and fails when the city that guides it falls', () => {
    const s = ready();
    act(s, 0, { type: 'produce', city: 'a', item: 'project:satellite' });
    s.players[0]!.gold = 99_999;
    expect(act(s, 0, { type: 'buy', city: 'a', on: true }).ok).toBe(false);
    for (const id of PROJECT_IDS) finish(s, id);
    s.cities.a!.owner = 1;
    endTurn(s);
    expect(s.players[0]!.ship).toBeNull();
    expect(s.players[0]!.projects).not.toContain('mars');
    expect(news(s, 3).some((e) => e.type === 'ship-lost')).toBe(true);
  });

  it('is not offered in a match without it', () => {
    const s = ready();
    s.wins = [];
    expect(act(s, 0, { type: 'produce', city: 'a', item: 'project:satellite' }).ok).toBe(false);
  });

  it('settles two landings in one turn by score, then by chance', () => {
    const won = new Set<number>();
    for (let seed = 0; seed < 20; seed++) {
      const { state: s } = arena([]);
      for (const seat of [1, 3]) {
        s.cities[`c${seat}`] = city(`c${seat}`, seat, 1000 + seat * 20);
        s.players[seat]!.ship = { city: `c${seat}`, lands: s.turn };
      }
      endTurn(s, seededRng(seed));
      won.add(s.ending!.winner);
    }
    expect(won).toEqual(new Set([1, 3]));
  });
});

describe('the culture victory', () => {
  it('needs renown above the culture of every other country', () => {
    const { state: s } = arena([]);
    s.players[0]!.techs.push('printing-press');
    s.cities.a = { ...city('a', 0, 1000), wonders: ['great-pyramid'] };
    for (const p of s.players) p.society.total = 100;
    s.players[0]!.society.renown = [0, 500, 500, 500, 99.9];
    s.players[0]!.met = [1, 2, 3];
    endTurn(s);
    expect(s.ending).toBeNull();
    expect(viewFor(s, 0).players[0]!.race!.favourites).toBe(3);
    s.players[0]!.met = [1, 2, 3, 4];
    endTurn(s);
    // Being the favourite everywhere is not enough before the whole world can be reached.
    expect(viewFor(s, 0).players[0]!.race!.favourites).toBe(4);
    expect(s.ending).toBeNull();
    s.players[0]!.techs.push(RENOWN_WIN_TECH);
    endTurn(s);
    expect(s.ending).toMatchObject({ reason: 'culture', winner: 0 });
    expect(news(s, 4).some((e) => e.type === 'favourite')).toBe(true);
  });
});

describe('the World Council', () => {
  function sitting(turn = councilTurns(300)[0]!) {
    const { state: s } = arena([]);
    s.turn = turn;
    return s;
  }
  it('votes only on its own turns, in secret', () => {
    const early = sitting(100);
    expect(act(early, 0, { type: 'vote', seat: 0 }).ok).toBe(false);
    const s = sitting();
    const before = JSON.stringify(viewFor(s, 1));
    expect(act(s, 0, { type: 'vote', seat: 1 }).ok).toBe(true);
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
    s.players[0]!.met = [1];
    expect(act(s, 0, { type: 'vote', seat: 4 }).ok).toBe(false);
    endTurn(s);
    expect(viewFor(s, 1).council!.last!.votes[0]).toEqual({ seat: 0, to: 1, count: 2 });
  });
  it('is won by being elected twice in a row', () => {
    const s = sitting();
    const elect = (to: number) => {
      for (const seat of [0, 1, 2, 3]) act(s, seat, { type: 'vote', seat: to });
      const next = councilTurns(300).find((t) => t > s.turn)!;
      endTurn(s);
      if (!s.ending) s.turn = next;
    };
    elect(2);
    expect(s.council.leader).toBe(2);
    elect(3);
    expect(s.ending).toBeNull();
    elect(3);
    expect(s.ending).toMatchObject({ reason: 'diplomacy', winner: 3 });
  });
  it('elects nobody without more than 60 of every 100 votes', () => {
    const s = sitting();
    for (const seat of [0, 1, 2]) act(s, seat, { type: 'vote', seat: 0 });
    endTurn(s);
    expect(s.council.leader).toBeNull();
    expect(s.council.last!.needed).toBe(7);
  });
  it('counts two votes more for each allied town', () => {
    const s = sitting();
    s.towns = [{ id: 'petra', owner: 101, city: 'none', met: [], standing: [90, 0, 0, 0, 0], ally: 0 }];
    expect(viewFor(s, 0).players[0]!.race!.votes).toBe(4);
  });
});

describe('ways to win', () => {
  it('never ends a match early when they are switched off', () => {
    const { state: s } = arena([]);
    s.wins = [];
    s.players[0]!.ship = { city: 'a', lands: s.turn };
    s.players[0]!.society.renown = [0, 9e9, 9e9, 9e9, 9e9];
    endTurn(s);
    expect(s.ending).toBeNull();
    expect(viewFor(s, 0).council).toBeNull();
  });
  it('accepts only choices it knows', () => {
    expect(parseVictories(['culture', 'science'])).toEqual(['science', 'culture']);
    expect(parseVictories([])).toEqual([]);
    for (const bad of [null, 'science', ['constructor'], [1], ['science', 'x']])
      expect(parseVictories(bad)).toBeNull();
  });
  it('keeps a match with treaties, spies and projects through saving', () => {
    const { state: s } = arena([]);
    expect(JSON.parse(serialize(s))).toMatchObject({ pacts: [], flows: [], wins: expect.any(Array) });
  });
  it('tells a sourced story for every treaty, mission, project and victory', () => {
    for (const d of [PACTS, MISSIONS, PROJECTS, VICTORIES].flatMap((t) => Object.values(t))) {
      expect(d.story.length, d.name).toBeGreaterThan(60);
      expect(d.story.length, d.name).toBeLessThanOrEqual(230);
      for (const src of d.sources) expect(src).toMatch(/^https:\/\//);
      if ('tech' in d && d.tech) expect(TECHS).toHaveProperty(d.tech);
    }
  });
});
