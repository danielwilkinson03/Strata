import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  AIM_IDS,
  AIM_SCORE,
  AIMS,
  type AimDef,
  aimDef,
  aimReward,
  aimTarget,
  applyAction,
  BUILDINGS,
  canResearch,
  coverSeat,
  deserialize,
  effectsOf,
  type Feat,
  featCounter,
  fittingAims,
  type GameState,
  HEAD_START,
  headStart,
  IMPROVEMENTS,
  newFeats,
  nextOffer,
  openTasks,
  parseAction,
  pathTo,
  researchCost,
  SPEEDS,
  STAGES,
  STARTING_TECHS,
  scoreParts,
  seededRng,
  serialize,
  stageAt,
  stageEnd,
  TASKS,
  TECH_IDS,
  type TechId,
  taskOf,
  UNITS,
  viewFor,
} from '../src/index.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo } from './helpers.ts';

const AT = 1000;
function town(size = 1): GameState {
  const { state } = arena([]);
  state.cities.a = { ...city('a', 0, AT), size };
  Object.assign(state.tiles[AT]!, { o: 0, c: 'a' });
  syncVision(state);
  return state;
}
const next = (s: GameState) => resolveTurn(s, seededRng(2));
const news = (s: GameState, type: string, seat = 0) => s.players[seat]!.events.filter((e) => e.type === type);
/** Puts these goals on offer now. */
const suggest = (s: GameState, ...offer: (typeof AIM_IDS)[number][]) =>
  Object.assign(s.players[0]!.feats, { stage: 0, offer });

describe('the feats that help with technologies', () => {
  it('has one for every technology that is not known from the start', () => {
    expect(TECH_IDS.filter((t) => !TASKS[t])).toEqual([...STARTING_TECHS]);
  });

  it('never asks for something that needs the technology itself', () => {
    const needs = (feat: Feat): TechId | undefined => {
      const [kind, id] = feat.split(':');
      const def =
        kind === 'unit'
          ? UNITS[id as keyof typeof UNITS]
          : kind === 'building'
            ? BUILDINGS[id as keyof typeof BUILDINGS]
            : kind === 'land'
              ? IMPROVEMENTS[id as keyof typeof IMPROVEMENTS]
              : undefined;
      return (def as { tech?: TechId } | undefined)?.tech;
    };
    for (const t of TECH_IDS) {
      const tech = TASKS[t] && needs(TASKS[t][0]);
      if (tech) expect(pathTo(tech, [], null), `${t} needs ${tech}`).not.toContain(t);
    }
  });

  it('asks for fewer in a shorter match, but always for at least one', () => {
    for (const t of TECH_IDS) {
      const task = (speed: keyof typeof SPEEDS) => taskOf(t, speed)?.n ?? 1;
      expect(task('blitz')).toBeGreaterThanOrEqual(1);
      expect(task('blitz')).toBeLessThanOrEqual(task('standard'));
      expect(task('standard')).toBeLessThanOrEqual(task('epic'));
    }
  });
});

describe('head starts', () => {
  it('give part of the work once, as the turn ends', () => {
    const s = town();
    const p = s.players[0]!;
    p.research = 'mining';
    p.techs.push('pottery', 'weaving');
    expect(p.progress.sailing).toBeUndefined();
    s.tiles[AT + 1]!.t = 'coast';
    next(s);
    expect(p.progress.sailing).toBe(headStart('sailing', s.speed));
    expect(headStart('sailing', s.speed)).toBeCloseTo(researchCost('sailing', s.speed) * HEAD_START, 0);
    expect(news(s, 'head-start')).toContainEqual({
      turn: s.turn - 1,
      type: 'head-start',
      techs: expect.arrayContaining(['sailing']),
    });
    const told = news(s, 'head-start').length;
    next(s);
    expect(p.progress.sailing).toBe(headStart('sailing', s.speed));
    expect(news(s, 'head-start')).toHaveLength(told);
  });

  it('wait until the technology can be studied, and never open it early', () => {
    const s = town();
    const p = s.players[0]!;
    s.tiles[AT + 1]!.t = 'coast';
    next(s);
    expect(viewFor(s, 0).you.feats.starts).toContain('sailing');
    expect(viewFor(s, 0).you.choices.map((c) => c.tech)).not.toContain('sailing');
    expect(act(s, 0, { type: 'research', tech: 'sailing' }).ok).toBe(false);
    p.techs.push('weaving');
    p.research = 'pottery';
    p.progress.pottery = researchCost('pottery', s.speed) - 0.1;
    next(s);
    expect(p.techs).toContain('pottery');
    expect(p.progress.sailing).toBe(headStart('sailing', s.speed));
    expect(p.feats.waiting).not.toContain('sailing');
  });

  it('lose nothing when most of the work was already done', () => {
    const s = town();
    const p = s.players[0]!;
    p.techs.push('pottery', 'weaving');
    p.research = 'sailing';
    p.progress.sailing = researchCost('sailing', s.speed) - 0.5;
    p.spareScience = 0;
    s.cities.a!.hp = 100;
    s.tiles[AT + 1]!.t = 'coast';
    p.research = 'mining';
    next(s);
    act(s, 0, { type: 'research', tech: 'sailing' });
    next(s);
    expect(p.techs).toContain('sailing');
    expect(p.spareScience).toBeGreaterThan(headStart('sailing', s.speed) - 1);
  });

  it('count battles and camps from the news, each once', () => {
    const s = town();
    const p = s.players[0]!;
    const fight = { type: 'fight', at: 5, mine: 'warrior', theirs: 'warrior', seat: 1, dealt: 9, taken: 9 };
    p.events.push(
      { ...fight, turn: s.turn, won: true, lost: false } as never,
      { ...fight, turn: s.turn, won: false, lost: true } as never,
      // A second unit in the same battle, and a city worn down but not taken.
      { ...fight, turn: s.turn, won: true, lost: false } as never,
      { ...fight, at: 9, theirs: null, turn: s.turn, won: true, lost: false } as never,
    );
    next(s);
    next(s);
    expect(p.feats.tally).toEqual({ battles: 1 });
    expect(p.feats.starts.archery).toBe(s.turn - 2);
  });

  it('do not take a feat back when a unit is upgraded', () => {
    const { state } = arena([
      { type: 'pikeman', owner: 0, at: AT },
      { type: 'spearman', owner: 0, at: AT + 3 },
    ]);
    expect(featCounter(state, 0)('unit:spearman')).toBe(2);
    expect(featCounter(state, 0)('unit:pikeman')).toBe(1);
  });
});

describe('personal goals', () => {
  it('says when the next goals come', () => {
    const { turns } = SPEEDS.standard;
    const fresh = newFeats();
    expect(nextOffer(fresh, 1, turns)).toBe(2);
    // Too late to join the first stage, so it waits for the second.
    expect(nextOffer(fresh, 60, turns)).toBe(stageEnd(0, turns) + 1);
    // Whoever had goals in this stage gets the next ones when it is over.
    expect(nextOffer({ ...fresh, stage: 0 }, 5, turns)).toBe(stageEnd(0, turns) + 1);
    expect(nextOffer({ ...fresh, stage: 3 }, 299, turns)).toBeNull();
  });

  it('never suggests more friendly towns than the country knows', () => {
    const s = newMatch(5);
    const known = s.towns.slice(0, 2);
    for (const t of s.towns) t.met = known.includes(t) ? [0] : [];
    const offered = (friends: number) =>
      fittingAims(s, 0, 2, (d) => (d === 'friends' ? friends : 0)).includes('patron');
    expect(known.length).toBe(2);
    expect(offered(0)).toBe(true);
    expect(offered(1)).toBe(false);
  });

  it('splits every match into stages without a gap, and leaves the last era free', () => {
    for (const { turns } of Object.values(SPEEDS)) {
      const stages = Array.from({ length: turns }, (_, i) => stageAt(i + 1, turns));
      for (const i of STAGES.keys()) {
        expect(stages.lastIndexOf(i) + 1).toBe(stageEnd(i, turns));
        expect(stages.filter((x) => x === i).length).toBeGreaterThan(turns * 0.2);
      }
      expect(stages.at(-1)).toBeNull();
      expect(stages.filter((x) => x === null).length).toBeLessThan(turns * 0.12);
    }
  });

  it('can always offer three, one of each kind', () => {
    for (const [stage] of STAGES.entries())
      for (const kind of ['land', 'mind', 'world']) {
        const fits = AIM_IDS.filter((id) => aimDef(id).kind === kind && aimDef(id).more[stage] !== null);
        // Every goal reached before is left out, and so are up to three that do not suit the country.
        expect(fits.length, `${kind} ${stage}`).toBeGreaterThanOrEqual(3);
      }
    for (const id of AIM_IDS) {
      const { more }: AimDef = AIMS[id];
      expect(more).toHaveLength(STAGES.length);
    }
  });

  it('are offered once a country has a city, and to nobody else', () => {
    const s = town();
    next(s);
    expect(s.players[0]!.feats.offer.map((id) => AIMS[id].kind)).toEqual(['land', 'mind', 'world']);
    expect(news(s, 'aim-offer')).toHaveLength(1);
    expect(s.players[1]!.feats).toMatchObject({ stage: -1, offer: [] });
  });

  it('can be swapped until the turn ends, and never after', () => {
    const s = town();
    suggest(s, 'realm', 'laws', 'victories');
    expect(act(s, 0, { type: 'aim', aim: 'minds' })).toEqual({ ok: false, error: 'not-allowed' });
    expect(act(s, 0, { type: 'aim', aim: 'realm' }).ok).toBe(true);
    expect(act(s, 0, { type: 'aim', aim: null }).ok).toBe(true);
    expect(s.players[0]!.feats.aim).toBeNull();
    expect(act(s, 0, { type: 'aim', aim: 'laws' }).ok).toBe(true);
    expect(viewFor(s, 0).you.feats.aim).toMatchObject({ aim: 'laws', open: true });
    next(s);
    expect(viewFor(s, 0).you.feats).toMatchObject({ aim: { aim: 'laws', open: false }, offer: [] });
    for (const aim of ['realm', 'laws', null] as const)
      expect(act(s, 0, { type: 'aim', aim })).toEqual({ ok: false, error: 'not-allowed' });
  });

  it('takes more the more a country already has, so waiting does not help', () => {
    for (const id of AIM_IDS)
      for (const [stage, more] of aimDef(id).more.entries()) {
        if (more === null) continue;
        for (const speed of ['blitz', 'epic'] as const)
          for (const have of [0, 1, 5, 40]) expect(aimTarget(id, stage, have, speed)).toBeGreaterThan(have);
      }
  });

  it('bring a lasting reward and score when reached, once', () => {
    const s = town();
    const p = s.players[0]!;
    suggest(s, 'metropolis', 'laws', 'victories');
    act(s, 0, { type: 'aim', aim: 'metropolis' });
    next(s);
    expect(p.society.honours).toEqual([]);
    const before = viewFor(s, 0).you.income.culture;
    s.cities.a!.size = p.feats.aim!.to + 2;
    next(s);
    expect(p.society.honours).toEqual([{ aim: 'metropolis', stage: 0, turn: s.turn - 1 }]);
    expect(news(s, 'aim-reached')).toHaveLength(1);
    expect(scoreParts(s, p).goals).toBe(AIM_SCORE);
    expect(viewFor(s, 0).you.income.culture).toBeGreaterThan(before);
    expect(effectsOf(p, s.turn, []).capital.culture).toBe(aimReward('metropolis', 0).capital!.culture);
    next(s);
    expect(p.society.honours).toHaveLength(1);
    expect(p.feats.aim).toBeNull();
  });

  it('run out at the end of their stage, and make way for new ones', () => {
    const s = town();
    const p = s.players[0]!;
    s.turn = stageEnd(0, s.turnLimit) - 1;
    suggest(s, 'realm', 'laws', 'victories');
    act(s, 0, { type: 'aim', aim: 'realm' });
    next(s);
    expect(p.feats.aim?.id).toBe('realm');
    next(s);
    expect(news(s, 'aim-missed')).toHaveLength(1);
    expect(p.feats).toMatchObject({ aim: null, stage: 1 });
    expect(p.feats.offer).toHaveLength(3);
  });

  it('are not chosen for a player by the bot that finishes their turn', () => {
    const s = town();
    suggest(s, 'realm', 'laws', 'victories');
    coverSeat(s, 0, seededRng(1));
    expect(s.players[0]!.feats.aim).toBeNull();
    s.players[0]!.confirmed = false;
    s.players[0]!.kind = 'bot';
    coverSeat(s, 0, seededRng(1));
    expect(s.players[0]!.feats.aim).not.toBeNull();
  });
});

describe('fairness of feats and goals', () => {
  it('refuses a goal after confirming, on another turn, and one that is only offered to someone else', () => {
    const s = town();
    suggest(s, 'realm', 'laws', 'victories');
    const aim = { type: 'aim', aim: 'realm' } as const;
    expect(applyAction(s, 1, s.turn, aim)).toEqual({ ok: false, error: 'not-allowed' });
    expect(applyAction(s, 0, s.turn + 1, aim)).toEqual({ ok: false, error: 'wrong-turn' });
    act(s, 0, { type: 'confirm' });
    expect(act(s, 0, aim)).toEqual({ ok: false, error: 'already-confirmed' });
    expect(s.players[0]!.feats.aim).toBeNull();
    for (const bad of ['constructor', '__proto__', 1, undefined])
      expect(parseAction({ type: 'aim', aim: bad })).toBeNull();
  });

  it('never shows a rival what a country has done or aims for', () => {
    const s = newMatch(5);
    playTo(s, 90);
    const before = JSON.stringify(viewFor(s, 0));
    for (const p of s.players)
      if (p.seat)
        p.feats = {
          tally: { battles: 99 },
          starts: { sailing: 3 },
          waiting: ['mars-settlement'],
          stage: 1,
          offer: ['shores'],
          aim: { id: 'shores', since: 90, from: 1, to: 3 },
        };
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
    // The reward shows only where every strength does: in the score.
    const { score } = viewFor(s, 0).players[1]!;
    s.players[1]!.society.honours.push({ aim: 'shores', stage: 0, turn: 5 });
    const after = viewFor(s, 0);
    if (score !== undefined) expect(after.players[1]!.score).toBe(score + AIM_SCORE);
    // The player may have the same goal, and sees that one.
    const named = (json: string) => json.split('"shores"').length;
    expect(named(JSON.stringify(after))).toBe(named(before));
  });

  it('offers and counts the same whatever is out of sight', () => {
    const s = newMatch(5);
    playTo(s, 40);
    const v = viewFor(s, 0);
    const feats = JSON.stringify(v.you.feats);
    s.tiles.forEach((t, i) => {
      if (!v.tiles[i]?.v) t.i = 'farm';
    });
    for (const u of Object.values(s.units)) if (u.owner !== 0) delete s.units[u.id];
    expect(JSON.stringify(viewFor(s, 0).you.feats)).toBe(feats);
  });
});

describe('matches that began before feats existed', () => {
  it('get head starts and goals from the next turn on', () => {
    const file = new URL('./fixtures/match-v13.json.gz', import.meta.url);
    const s = deserialize(gunzipSync(readFileSync(file)).toString());
    for (const p of s.players) {
      expect(p.feats).toEqual({ tally: {}, starts: {}, waiting: [], stage: -1, offer: [], aim: null });
      expect(p.society.honours).toEqual([]);
    }
    const known = s.players.map((p) => p.techs.length);
    endTurn(s);
    for (const p of s.players) {
      // Everything already done counts at once, and nothing else does.
      const count = featCounter(s, p.seat);
      const due = openTasks(p).filter((t) => count(TASKS[t]![0]) >= taskOf(t, s.speed)!.n);
      expect(due).toEqual([]);
      for (const t of p.feats.waiting) expect(canResearch(p.techs, t, null)).toBe(false);
      expect(p.techs.length).toBeLessThan(known[p.seat]! + 4);
    }
    expect(s.players.filter((p) => Object.keys(p.feats.starts).length).length).toBeGreaterThan(2);
    // Turn 140 is early in the third stage, so everyone still gets goals for it.
    const from = s.turn;
    for (let n = 0; n < 4; n++) endTurn(s);
    expect(s.turn).toBe(from + 4);
    expect(s.players.filter((p) => p.alive).every((p) => p.feats.stage === 2)).toBe(true);
    expect(deserialize(serialize(s))).toEqual(s);
  });
});
