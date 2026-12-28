import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  ABILITIES,
  applyAction,
  CIVS,
  canResearch,
  createMatch,
  deserialize,
  ERAS,
  eraOf,
  isMilitary,
  nextCouncil,
  nextStep,
  RULERS,
  researchable,
  runStep,
  SAVE_VERSION,
  SPEEDS,
  type SpeedId,
  STARTING_TECHS,
  secureRng,
  seededRng,
  serialize,
  TECHS,
  terrainDef,
  UNITS,
  viewFor,
  yearOf,
} from '../src/index.ts';
import { aboutToWin, endTurn, newMatch } from './helpers.ts';

describe('a match nobody has won yet', () => {
  it('goes on after its expected turns, with elections and votes, until someone wins', () => {
    const s = createMatch({ speed: 'blitz', seats: [], wins: ['diplomacy'] }, seededRng(5));
    s.turn = s.turnLimit;
    endTurn(s);
    expect(s).toMatchObject({ ending: null, turn: 101 });
    expect(nextCouncil(s)).toBe(104);
    s.turn = 104;
    endTurn(s);
    expect(s.council.last!.turn).toBe(104);
    expect(s.laws.agenda!.turn).toBeGreaterThan(104);
    s.wins = ['culture'];
    aboutToWin(s, 2);
    endTurn(s);
    expect(s.ending).toMatchObject({ reason: 'culture', winner: 2 });
  });

  it('goes on if it was saved on what used to be its last turn', () => {
    const file = new URL('fixtures/match-v35.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    s.turn = s.turnLimit;
    const again = deserialize(serialize(s));
    endTurn(again);
    expect(again).toMatchObject({ ending: null, turn: s.turnLimit + 1 });
  });

  it('is won on points once only bots are left, so that they do not play each other for ever', () => {
    const s = createMatch(
      { speed: 'blitz', seats: [{ kind: 'human', name: 'Ann' }], wins: [] },
      seededRng(5),
    );
    s.turn = s.turnLimit;
    const watched = deserialize(serialize(s));
    endTurn(watched);
    expect(watched.ending).toBeNull();
    for (const [id, u] of Object.entries(s.units)) if (u.owner === 0) delete s.units[id];
    s.players[0]!.alive = false;
    s.turn = s.turnLimit - 1;
    endTurn(s);
    expect(s.ending).toBeNull();
    endTurn(s);
    expect(s.ending).toMatchObject({ reason: 'time' });
    expect(s.ending!.winner).not.toBe(0);
  });

  it('is usually won within the expected turns, though nothing makes it end', () => {
    const rng = seededRng(31);
    const s = createMatch({ speed: 'blitz', seats: [] }, rng);
    for (let step = nextStep(s); step && s.turn < 200; step = nextStep(s)) runStep(s, step, rng);
    expect(s.ending).not.toBeNull();
    expect(s.ending!.reason).not.toBe('time');
  });
});

describe.each(Object.keys(SPEEDS) as SpeedId[])('a full %s match with five bots', (speed) => {
  it('goes on past its expected turns, reaches the future and stays small enough to save', () => {
    const rng = seededRng(2024);
    const s = createMatch({ speed, seats: [], wins: [] }, rng);
    const last = Math.round(SPEEDS[speed].turns * 1.1);
    // With the other ways to win switched off, only conquest could end it.
    for (let step = nextStep(s); step && s.turn <= last; step = nextStep(s)) {
      runStep(s, step, rng);
      if (step.do === 'resolve') {
        for (const u of Object.values(s.units)) {
          expect(u.hp > 0 && u.hp <= 100).toBe(true);
          if (terrainDef(s.tiles[u.at]!.t).impassable) throw new Error(`${u.type} is on a mountain`);
        }
        for (const p of s.players) expect(Number.isFinite(p.gold) && p.gold >= 0).toBe(true);
      }
    }
    expect(s.ending).toBeNull();
    expect(s.turn).toBe(last + 1);
    // Even the fastest speed must reach every era.
    expect(Math.max(...s.players.map((p) => eraOf(p.techs)))).toBe(ERAS.length - 1);
    expect(Object.keys(s.cities).length).toBeGreaterThan(15);
    // Also the most a single write may cost: the database refuses rows over 2 MB on some plans.
    expect(serialize(s).length).toBeLessThan(1_000_000);
  }, 180_000);
});

describe('a match that can be won early', () => {
  it.each(['blitz', 'quick'] as const)(
    'has countries dealing, spying and racing at %s speed',
    (speed) => {
      const happened = new Set<string>();
      const governed: Record<string, number> = {};
      const sampled = () => Object.values(governed).reduce((a, b) => a + b, 0);
      // A match won early says little about the last two eras, so then more are played.
      for (let seed = 1; seed <= 2 || (sampled() < 100 && seed <= 6); seed++) {
        const rng = seededRng(seed * 7919);
        const s = createMatch({ speed, seats: [], bots: 'normal' }, rng);
        for (let step = nextStep(s); step; step = nextStep(s)) {
          runStep(s, step, rng);
          for (const p of s.players) for (const e of p.events) happened.add(e.type);
          // Every turn of the last two eras counts, because countries can happen to agree at one moment.
          if (step.do === 'resolve')
            for (const { alive, techs, society } of s.players)
              if (alive && eraOf(techs) >= ERAS.length - 2)
                governed[society.government] = (governed[society.government] ?? 0) + 1;
        }
        // Everyone gets most of the match to build a country.
        expect(s.turn).toBeGreaterThan(SPEEDS[speed].turns * 0.65);
      }
      for (const type of ['deal', 'deal-refused', 'pact', 'spy-done', 'spy-failed', 'project', 'council'])
        expect([...happened]).toContain(type);
      // No government is the only sensible one.
      expect(sampled()).toBeGreaterThanOrEqual(100);
      expect(Math.max(...Object.values(governed)) / sampled()).toBeLessThan(0.85);
    },
    240_000,
  );
});

describe('starting a match', () => {
  it('fills empty seats with bots and gives everyone a separate country and start', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const s = newMatch(2, seed);
      expect(s.players.map((p) => p.kind)).toEqual(['human', 'human', 'bot', 'bot', 'bot']);
      expect(new Set(s.players.map((p) => p.civ)).size).toBe(5);
      for (const p of s.players) {
        const units = Object.values(s.units).filter((u) => u.owner === p.seat);
        expect(units).toHaveLength(3);
        expect(units.filter(isMilitary)).toHaveLength(2);
      }
    }
  });

  it('works with real randomness', () => {
    const s = createMatch({ speed: 'blitz', seats: [] }, secureRng());
    expect(s.players).toHaveLength(5);
  });
});

describe('saved matches', () => {
  it('survives saving and loading in the middle of a turn', () => {
    const play = (reload: boolean) => {
      let s = newMatch(0, 3, 'blitz');
      const rng = seededRng(4);
      for (let i = 0; i < 120; i++) {
        runStep(s, nextStep(s)!, rng);
        if (reload) s = deserialize(serialize(s));
      }
      return serialize(s);
    };
    expect(play(true)).toBe(play(false));
  });

  const fixtures = readdirSync(new URL('./fixtures', import.meta.url));
  it('has a saved match from every version of the format', () => {
    expect(fixtures.sort()).toEqual(
      Array.from({ length: SAVE_VERSION }, (_, i) => `match-v${i + 1}.json.gz`).sort(),
    );
  });
  it.each(fixtures)('loads %s and keeps playing', (file) => {
    const json = gunzipSync(readFileSync(new URL(`./fixtures/${file}`, import.meta.url))).toString();
    const s = deserialize(json);
    expect(s.version).toBe(SAVE_VERSION);
    for (const p of s.players) expect(p.plan).toMatchObject({ camps: {}, hire: [], stay: {} });
    const from = s.turn;
    expect(viewFor(s, 0).units.length).toBeGreaterThan(0);
    for (let i = 0; i < 3; i++) endTurn(s);
    expect(s.turn).toBe(from + 3);
  });

  it('lays roads in a match that began without them', () => {
    const file = new URL('./fixtures/match-v11.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    expect(s.tiles.some((t) => t.rd)).toBe(false);
    for (const p of s.players) p.kind = 'bot';
    for (let i = 0; i < 12; i++) endTurn(s);
    expect(s.tiles.some((t) => t.rd)).toBe(true);
  });

  it('keeps research that was chosen before the technology tree changed', () => {
    const file = new URL('./fixtures/match-v1.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    const moved = s.players.filter((p) => p.research && !canResearch(p.techs, p.research, null));
    expect(moved.length).toBeGreaterThan(0);
    const before = moved.map((p) => ({ p, tech: p.research!, done: p.progress[p.research!] ?? 0 }));
    endTurn(s);
    for (const { p, tech, done } of before)
      expect(p.techs.includes(tech) || p.progress[tech]! > done, tech).toBe(true);
  });

  it('lets a player look at other research and go back to work begun before the tree changed', () => {
    const file = new URL('./fixtures/match-v1.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    const p = s.players.find(
      (x) => x.research && x.progress[x.research] && !canResearch(x.techs, x.research, null),
    )!;
    p.kind = 'human';
    p.confirmed = false;
    const begun = p.research!;
    const other = researchable(p.techs, null)[0]!;
    expect(applyAction(s, p.seat, s.turn, { type: 'research', tech: other }).ok).toBe(true);
    expect(viewFor(s, p.seat).you.choices.map((c) => c.tech)).toContain(begun);
    expect(applyAction(s, p.seat, s.turn, { type: 'research', tech: begun }).ok).toBe(true);
  });

  it('refuses a match from a newer version instead of damaging it', () => {
    expect(() => deserialize(JSON.stringify({ version: SAVE_VERSION + 1 }))).toThrow(/newer version/);
    expect(() => deserialize('{}')).toThrow();
  });
});

describe('content', () => {
  it('has a technology tree that never needs a later era', () => {
    for (const [id, t] of Object.entries(TECHS))
      for (const n of t.needs) {
        expect(TECHS, `${id} needs ${n}`).toHaveProperty(n);
        expect(TECHS[n as keyof typeof TECHS].era).toBeLessThanOrEqual(t.era);
      }
  });
  it('only refers to things that exist', () => {
    for (const u of Object.values(UNITS)) {
      for (const t of [u.tech, u.obsolete]) if (t) expect(TECHS).toHaveProperty(t);
      if (u.upgrade) expect(UNITS).toHaveProperty(u.upgrade);
    }
  });
  it('makes every technology worth something: each one before the last era leads to another', () => {
    const used = new Set<string>(Object.values(TECHS).flatMap((t) => t.needs));
    const deadEnds = Object.entries(TECHS).filter(([id, t]) => t.era < ERAS.length - 1 && !used.has(id));
    expect(deadEnds.map(([id]) => id)).toEqual([]);
  });
  it('lets a player learn the whole tree', () => {
    const known = [...STARTING_TECHS];
    for (let next = researchable(known, null); next.length; next = researchable(known, null))
      known.push(...next);
    expect(known).toHaveLength(Object.keys(TECHS).length);
  });
  it('tells a sourced story for every technology, ruler, country and era', () => {
    const all = [...Object.values(TECHS), ...Object.values(RULERS), ...Object.values(ABILITIES), ...ERAS];
    for (const { name, story, sources } of all) {
      expect(story.length, name).toBeGreaterThan(60);
      // Longer than this does not fit a phone card.
      expect(story.length, name).toBeLessThanOrEqual(230);
      expect(sources.length, name).toBeGreaterThan(0);
      for (const s of sources) expect(s, name).toMatch(/^https:\/\//);
    }
  });
  it('gives countries colours that can be told apart and city names that can be read', () => {
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return { r, g, b, y: 0.2126 * r + 0.7152 * g + 0.0722 * b };
    };
    /** Distance in CIELAB, where about 2 is the smallest difference people notice. */
    const lab = (hex: string) => {
      const { r, g, b, y } = light(hex);
      const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
      const fx = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
      const fz = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
      return [116 * f(y) - 16, 500 * (fx - f(y)), 200 * (f(y) - fz)];
    };
    const all = Object.values(CIVS);
    all.forEach((a, i) => {
      const [dark, bright] = a.colours.map((c) => light(c).y).sort((x, y) => x - y);
      expect((bright! + 0.05) / (dark! + 0.05), a.name).toBeGreaterThanOrEqual(4.5);
      for (const b of all.slice(i + 1)) {
        const [p, q] = [lab(a.colours[0]), lab(b.colours[0])];
        expect(Math.hypot(...p.map((v, k) => v - q[k]!)), `${a.name} and ${b.name}`).toBeGreaterThan(20);
      }
    });
  });
  it('gives every country its own city names, enough for a full match', () => {
    const cities = Object.values(CIVS).flatMap((c) => c.cities);
    expect(new Set(cities).size).toBe(cities.length);
    for (const c of Object.values(CIVS)) expect(c.cities.length, c.name).toBeGreaterThanOrEqual(8);
  });
  it('moves the calendar forward every turn at every speed', () => {
    for (const { turns } of Object.values(SPEEDS)) {
      for (let t = 2; t <= turns * 2; t++)
        expect(yearOf(t, turns)).toBeGreaterThanOrEqual(yearOf(t - 1, turns));
      expect(yearOf(turns * 2, turns)).toBeGreaterThan(yearOf(turns, turns));
    }
  });
});
