import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  createMatch,
  deserialize,
  type GameState,
  isWhole,
  longestPeace,
  MEDALS,
  type Moment,
  medalsOf,
  NOBODY,
  nextStep,
  placesOf,
  runStep,
  StoryWorld,
  seededRng,
  serialize,
  TECH_IDS,
  TECHS,
  terrainIn,
  viewFor,
} from '../src/index.ts';
import { recordStory } from '../src/story.ts';
import { aboutToWin, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

/** A whole match between bots, once for all tests that only read it. */
let played: GameState | undefined;
const match = (): GameState => {
  if (!played) {
    const rng = seededRng(21);
    played = createMatch({ speed: 'blitz', seats: [] }, rng);
    while (!played.ending) runStep(played, nextStep(played)!, rng);
  }
  return played;
};
const last = (s: GameState): void => {
  aboutToWin(s);
  endTurn(s);
};
const what = <W extends Moment['what']>(s: GameState, kind: W) =>
  s.story.moments.filter((m): m is Extract<Moment, { what: W }> => m.what === kind);

describe('the story of a match', () => {
  it('tells the same as the match itself, turn after turn', () => {
    const s = newMatch(5);
    const world = new StoryWorld();
    let read = 0;
    for (let turn = 2; turn <= 60; turn++) {
      playTo(s, turn);
      while (read < s.story.frames.length) world.apply(s.story.frames[read++]!);
      expect(s.story.frames.every((f) => f.t < turn)).toBe(true);
      s.tiles.forEach(({ o = NOBODY }, at) => {
        if ((world.land.get(at) ?? NOBODY) !== o) throw new Error(`Turn ${turn}, tile ${at}`);
      });
      expect([...world.cities].map(([at, c]) => ({ at, ...c })).sort((a, b) => a.at - b.at)).toEqual(
        Object.values(s.cities)
          .map(({ at, owner, size, name }) => ({ at, owner, size, name }))
          .sort((a, b) => a.at - b.at),
      );
    }
    expect(isWhole(s.story, 1)).toBe(true);
  });

  it('keeps the first cities, wars, peace and captures', () => {
    const { state: s } = arena([{ type: 'warrior', owner: 0, at: 500, order: { do: 'move', to: 501 } }]);
    s.cities.b = { ...city('Ur', 1, 501), hp: 0 };
    s.cities.c = city('Uruk', 1, 900);
    war(s, 0, 1);
    endTurn(s);
    expect(what(s, 'took')).toMatchObject([{ seat: 0, from: 1, city: 'Ur', at: 501, turn: 1 }]);
    expect(what(s, 'war')).toMatchObject([{ seat: 0, on: 1, turn: 1 }]);
    endTurn(s);
    expect(what(s, 'war')).toHaveLength(1);
    delete s.wars['0-1'];
    endTurn(s);
    expect(what(s, 'peace')).toMatchObject([{ seat: 0, with: 1, turn: 3 }]);
  });

  it('names only the first country into an era, also while the leader moves on', () => {
    const { state: s } = arena([]);
    const learn = (seat: number, era: number) => {
      const tech = TECH_IDS.find((t) => TECHS[t].era === era)!;
      s.players[seat]!.techs.push(tech);
      s.players[seat]!.events.push({ turn: s.turn, type: 'era', era });
    };
    learn(0, 1);
    recordStory(s);
    s.turn++;
    // In one turn the leader reaches the next era and another country the one before it.
    learn(0, 2);
    learn(1, 1);
    recordStory(s);
    expect(what(s, 'era').map((m) => [m.seat, m.era])).toEqual([
      [0, 1],
      [0, 2],
    ]);
  });

  it('is told in full by a whole match, and saves and loads unchanged', () => {
    const s = match();
    expect(what(s, 'capital').length).toBeGreaterThanOrEqual(5);
    expect(what(s, 'wonder').length).toBe(Object.keys(s.wonders).length);
    // An era has one first country, or several that got there in the same turn.
    const eras = Map.groupBy(what(s, 'era'), (m) => m.era);
    for (const all of eras.values()) expect(new Set(all.map((m) => m.turn)).size).toBe(1);
    expect(deserialize(serialize(s)).story).toEqual(s.story);
    // Hundreds of turns must not make a save unwieldy.
    expect(JSON.stringify(s.story).length).toBeLessThan(60_000);
  });

  it('starts late in a match from before stories were kept', () => {
    const file = new URL('./fixtures/match-v19.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(s.story).toEqual({ frames: [], moments: [], era: null });
    const { turn } = s;
    endTurn(s);
    expect(s.story.frames[0]!.t).toBe(turn);
    expect(s.story.frames[0]!.c!.length).toBe(Object.keys(s.cities).length * 3);
    expect(isWhole(s.story, 1)).toBe(false);
    expect(longestPeace(s)).toBeNull();
    last(s);
    // What only a whole story can tell earns no medal.
    const { medals } = viewFor(s, 0);
    expect(
      medals!.some(
        (m) =>
          ![
            'builder',
            'metropolis',
            'pathfinder',
            'patron',
            'curator',
            'trusted',
            'driven',
            'comeback',
            'finish',
          ].includes(m.medal),
      ),
    ).toBe(false);
  });

  it('stays secret until the match is over, and then everyone gets the same', () => {
    const s = newMatch(5);
    for (const turn of [2, 40]) {
      playTo(s, turn);
      for (const { seat } of s.players) {
        const v = viewFor(s, seat);
        expect(v).not.toHaveProperty('story');
        expect(v).not.toHaveProperty('medals');
        expect(medalsOf(s)).toEqual([]);
      }
    }
    // A rival's hidden doings change nothing that a player gets.
    const before = JSON.stringify(viewFor(s, 0));
    s.story.moments.push({ turn: 39, seat: 1, what: 'fallen' });
    s.story.frames.push({ t: 39, l: [5, 1] });
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
    s.story.moments.pop();
    s.story.frames.pop();
    last(s);
    const views = s.players.map((p) => viewFor(s, p.seat));
    for (const v of views) {
      expect(v.story).toEqual(views[0]!.story);
      expect(v.medals).toEqual(views[0]!.medals);
    }
    s.tiles.forEach(({ t, h }, at) => {
      expect(terrainIn(views[0]!.story!, at)).toEqual({ t, h: !!h });
    });
  });
});

describe('medals', () => {
  it('go to the best, to no more than two, and never for nothing', () => {
    const s = match();
    const medals = medalsOf(s);
    expect(medals.length).toBeGreaterThan(2);
    for (const { medal, value } of medals) {
      expect(medals.filter((m) => m.medal === medal).length).toBeLessThanOrEqual(2);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(MEDALS[medal].many).toContain('#');
    }
    expect(medalsOf(deserialize(serialize(s)))).toEqual(medals);
    expect(placesOf(s)[0]).toBe(s.ending!.winner);
  });

  it('measure the longest peace, also around a fallen rival', () => {
    const s = newMatch(5);
    s.turn = 100;
    s.story.frames = [{ t: 1 }];
    s.story.moments = [
      { turn: 30, seat: 0, what: 'war', on: 1 },
      { turn: 40, seat: 0, what: 'peace', with: 1 },
      { turn: 50, seat: 2, what: 'war', on: 1 },
      { turn: 60, seat: 1, what: 'fallen' },
    ];
    expect(longestPeace(s)).toEqual([60, 30, 50, 100, 100]);
    s.ending = { reason: 'time', winner: 0, scores: [10, 0, 5, 4, 3] };
    s.turnLimit = 200;
    // Countries 3 and 4 share it, with exactly half the match. One turn less would not do.
    const peace = () => medalsOf(s).filter((m) => m.medal === 'peace');
    expect(peace()).toEqual([
      { medal: 'peace', seat: 3, value: 100 },
      { medal: 'peace', seat: 4, value: 100 },
    ]);
    s.turnLimit = 202;
    expect(peace()).toEqual([]);
  });
});
