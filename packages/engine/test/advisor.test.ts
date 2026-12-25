import { describe, expect, it } from 'vitest';
import {
  type Action,
  type Advice,
  adviseFor,
  applyAction,
  CITY_SPACING,
  disc,
  distance,
  type GameState,
  generalsAllowed,
  PROJECT_IDS,
  parseItem,
  SEA_STEPS,
  TREASURE_IDS,
  UNITS,
  viewFor,
  WINNING_PROJECTS,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, newMatch, playTo, war } from './helpers.ts';

const advise = (s: GameState, seat = 0, cities: string[] = []) => adviseFor(viewFor(s, seat), cities);
const kinds = (a: Advice) => a.danger.map((d) => d.kind);
/** Every full city of a country, so that the advisor thinks about all of them. */
const own = (s: GameState, seat: number) =>
  Object.values(s.cities)
    .filter((c) => c.owner === seat && !c.small)
    .map((c) => c.id);

/** Open grassland with one city of the player's in the middle. */
const field = (units: Parameters<typeof arena>[0], at = 1000) => {
  const { state, unit } = arena(units);
  // The city keeps the player in the match, so the spare Settler can go.
  delete state.units.home0;
  Object.assign(state, { towns: [], cities: { home: { ...city('home', 0, at), size: 3, capital: true } } });
  state.tiles[at] = { t: 'grassland', o: 0, c: 'home' };
  syncVision(state);
  return { state, unit };
};

describe('the advisor', () => {
  it('knows nothing that the player cannot see', () => {
    const s = newMatch(5);
    playTo(s, 90);
    const before = advise(s, 0, own(s, 0));
    expect(before.build.length).toBeGreaterThan(0);
    expect(before.study.length).toBeGreaterThan(0);
    const shown = new Set(viewFor(s, 0).units.map((u) => u.id));
    for (const u of Object.values(s.units)) {
      if (!shown.has(u.id)) u.hp = 3;
      if (u.owner && u.owner < 5) u.order = { do: 'fortify' };
    }
    for (const p of s.players)
      if (p.seat) {
        Object.assign(p, { gold: 9999, research: 'masonry', plan: { ...p.plan, declare: [0] } });
        Object.assign(p.society, { culture: 500, policies: ['corvee'], goal: 'scribes' });
      }
    for (const site of s.sites ?? []) site.treasure = TREASURE_IDS[0]!;
    for (const c of Object.values(s.cities)) if (c.owner) c.making = null;
    expect(advise(s, 0, own(s, 0))).toEqual(before);
  });

  it('stays silent about an enemy until someone sees it', () => {
    const { state, unit } = field([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'swordsman', owner: 1, at: 1004 },
    ]);
    war(state, 0, 1);
    syncVision(state);
    const near = advise(state);
    const sees = viewFor(state, 0).units.some((u) => u.id === unit[1]!.id);
    expect(kinds(near).includes('enemies')).toBe(sees);
    unit[1]!.at = 1002;
    syncVision(state);
    expect(advise(state).danger[0]).toMatchObject({ kind: 'enemies', exposed: true, level: 3 });
    unit[1]!.at = 1020;
    syncVision(state);
    expect(kinds(advise(state))).not.toContain('enemies');
  });

  it('gives the same answer twice, and leaves the view alone', () => {
    const s = newMatch(5);
    playTo(s, 60);
    const view = viewFor(s, 2);
    const copy = structuredClone(view);
    const once = adviseFor(view, own(s, 2));
    expect(adviseFor(view, own(s, 2))).toEqual(once);
    expect(view).toEqual(copy);
  });

  it('suggests only what the rules allow, all through a match', () => {
    const s = newMatch(5, 3, 'blitz');
    let builds = 0;
    let dangers = 0;
    for (const turn of [1, 8, 25, 45, 65, 85]) {
      playTo(s, turn);
      for (const seat of [0, 1, 2, 3, 4]) {
        const all = own(s, seat);
        const advice = advise(s, seat, all);
        const copy = structuredClone(s);
        const works = (a: Action) => expect(act(copy, seat, a), JSON.stringify(a)).toEqual({ ok: true });
        for (const { city: id, picks } of advice.build)
          for (const { item, reasons } of picks) {
            expect(reasons.length, item).toBeGreaterThan(0);
            works({ type: 'produce', city: id, item });
            // Each stands on its own: two together may need more iron than there is.
            copy.cities[id] = structuredClone(s.cities[id]!);
            builds++;
          }
        for (const { tech, reasons } of advice.study) {
          expect(reasons.length, tech).toBeGreaterThan(0);
          works({ type: 'research', tech });
        }
        for (const { unit, at, away } of advice.settle)
          works({ type: 'order', unit, order: away ? { do: 'move', to: at } : { do: 'found' } });
        dangers += advice.danger.length;
      }
    }
    expect(builds).toBeGreaterThan(50);
    expect(dangers).toBeGreaterThan(10);
  }, 60_000);

  it('cannot be used to act after confirming', () => {
    const s = newMatch(1);
    const { tech } = advise(s).study[0]!;
    act(s, 0, { type: 'confirm' });
    expect(advise(s).study[0]!.tech).toBe(tech);
    expect(applyAction(s, 0, s.turn, { type: 'research', tech })).toEqual({
      ok: false,
      error: 'already-confirmed',
    });
  });

  it('cannot be used on another turn or for another country', () => {
    const s = newMatch(5, 3, 'blitz');
    playTo(s, 25);
    const { build, study } = advise(s, 0, own(s, 0));
    const { city: id, picks } = build.find((b) => b.picks.length)!;
    const produce: Action = { type: 'produce', city: id, item: picks[0]!.item };
    const before = structuredClone(s.cities[id]);
    expect(applyAction(s, 1, s.turn, produce).ok).toBe(false);
    for (const turn of [s.turn - 1, s.turn + 1])
      for (const a of [produce, { type: 'research', tech: study[0]!.tech } as Action])
        expect(applyAction(s, 0, turn, a).ok).toBe(false);
    expect(s.cities[id]).toEqual(before);
    // Asking about a rival's city gives nothing away.
    const rival = Object.values(s.cities).find((c) => c.owner === 1)!;
    expect(advise(s, 0, [rival.id]).build.map((b) => b.city)).not.toContain(rival.id);
  });

  it('names enemies near several cities once, and leaves big work to strong cities', () => {
    const { state } = field([{ type: 'swordsman', owner: 1, at: 1002 }]);
    state.cities.other = { ...city('other', 0, 1004), size: 3 };
    state.tiles[1004] = { t: 'grassland', o: 0, c: 'other' };
    war(state, 0, 1);
    syncVision(state);
    const enemies = advise(state).danger.filter((d) => d.kind === 'enemies');
    expect(enemies).toMatchObject([{ cities: ['home', 'other'], count: 1 }]);

    const s = newMatch(5, 3, 'blitz');
    playTo(s, 65);
    for (const seat of [0, 1, 2, 3, 4]) {
      const all = viewFor(s, seat).cities.filter((c) => c.own && own(s, seat).includes(c.id));
      const best = Math.max(...all.map((c) => c.own!.yields.production));
      for (const { city: id, picks } of advise(s, seat, own(s, seat)).build) {
        const pace = all.find((c) => c.id === id)!.own!.yields.production;
        if (pace * 2.5 < best)
          expect(picks.flatMap((p) => p.reasons.map((r) => r.why))).not.toContain('army');
      }
    }
  });

  it('sends two Settlers to two places, whether or not the first has left', () => {
    const { state } = field([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'settler', owner: 0, at: 1000 },
      { type: 'settler', owner: 0, at: 1001 },
      { type: 'warrior', owner: 0, at: 1005 },
      { type: 'warrior', owner: 0, at: 995 },
    ]);
    const [a, b] = advise(state).settle;
    const { grid } = state;
    expect(distance(grid, a!.at, b!.at)).toBeGreaterThanOrEqual(CITY_SPACING);
    state.units[a!.unit]!.order = { do: 'move', to: a!.at };
    const [left, ...rest] = advise(state).settle;
    expect(rest).toEqual([]);
    expect(distance(grid, a!.at, left!.at)).toBeGreaterThanOrEqual(CITY_SPACING);
  });

  it('sends a Settler around danger, and is honest about poor land', () => {
    const { state } = field([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'settler', owner: 0, at: 1000 },
    ]);
    const safe = advise(state).settle[0]!;
    expect(safe).toMatchObject({ to: safe.at, poor: false });
    // The only good land lies past an enemy, so the Settler gets a safe first step instead.
    const { state: hot } = field([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'settler', owner: 0, at: 1000 },
      { type: 'warrior', owner: 0, at: 1008 },
      { type: 'warrior', owner: 0, at: 1004 + 2 * state.grid.width },
      { type: 'swordsman', owner: 1, at: 1004 },
    ]);
    const patch = new Set(disc(hot.grid, 1008, 2));
    for (const [i, t] of hot.tiles.entries())
      if (t && i !== 1000 && !patch.has(i)) hot.tiles[i] = { t: 'desert' };
    war(hot, 0, 1);
    syncVision(hot);
    const [round] = advise(hot).settle;
    expect(round!.to).not.toBe(round!.at);
    expect(distance(hot.grid, 1004, round!.to)).toBeGreaterThan(2);
    for (const [i, t] of state.tiles.entries()) if (t && i !== 1000) state.tiles[i] = { t: 'desert' };
    syncVision(state);
    for (const s of advise(state).settle) expect(s.poor).toBe(true);
  });

  it('counts only soldiers who exist, and suggests no more generals than may serve', () => {
    const s = newMatch(5, 3, 'blitz');
    let armies = 0;
    let generals = 0;
    for (const turn of [25, 45, 65]) {
      playTo(s, turn);
      for (const seat of [0, 1, 2, 3, 4]) {
        const view = viewFor(s, seat);
        const has = (role: string) =>
          view.units.filter((u) => u.owner === seat && UNITS[u.type].role === role).length;
        const { build } = advise(s, seat, own(s, seat));
        const reasons = build.flatMap((b) => b.picks.flatMap((p) => p.reasons));
        const soldiers = view.units.filter((u) => {
          const { kind, domain, role } = UNITS[u.type];
          return u.owner === seat && kind === 'military' && domain === 'land' && role !== 'recon';
        }).length;
        for (const r of reasons) if (r.why === 'army') expect(r.have).toBe(soldiers);
        armies += reasons.filter((r) => r.why === 'army').length;
        // A busy city is told what else it could make, which adds nothing up. Idle ones share the work.
        const idle = structuredClone(s);
        for (const c of Object.values(idle.cities)) c.making = null;
        const first = advise(idle, seat).build.filter((b) => b.picks[0]?.item === 'unit:general').length;
        generals += first;
        expect(first + has('general')).toBeLessThanOrEqual(
          Math.max(has('general'), generalsAllowed(view.you.era)),
        );
      }
    }
    expect(armies).toBeGreaterThan(0);
    expect(generals).toBeGreaterThan(0);
  });

  it('keeps showing the way to Mars once a city works on it', () => {
    const { state } = field([{ type: 'warrior', owner: 0, at: 1000 }]);
    const view = viewFor(state, 0);
    const home = view.cities.find((c) => c.id === 'home')!;
    const item = `project:${PROJECT_IDS[0]!}` as const;
    home.own!.options.push({ item, cost: 100 } as never);
    view.you.gold = 900;
    const picks = () => adviseFor(view, ['home']).build[0]!.picks.map((p) => p.item);
    expect(picks()).toContain(item);
    home.own!.making = item;
    expect(picks()).toContain(item);
  });

  it('has nothing to say once the match is over or the country has fallen', () => {
    const s = newMatch(2);
    s.players[0]!.alive = false;
    expect(advise(s)).toEqual({ danger: [], settle: [], build: [], study: [] });
    s.ending = { reason: 'time', winner: 1, scores: [0, 0, 0, 0, 0] };
    expect(advise(s, 1).study).toEqual([]);
  });

  it('sends the first Settler to a place for a city', () => {
    const s = newMatch(1);
    const { settle, build } = advise(s);
    expect(settle).toHaveLength(1);
    expect(settle[0]!.away).toBeLessThanOrEqual(2);
    expect(build).toEqual([]);
  });

  it('asks for a soldier first when a city is in danger or has none', () => {
    const { state } = field([]);
    const calm = advise(state).build[0]!.picks[0]!;
    expect(parseItem(calm.item).unit).toBeTruthy();
    expect(calm.reasons).toEqual([{ why: 'unguarded' }]);
    expect(kinds(advise(state))).toContain('unguarded');
    const { state: hot } = field([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'swordsman', owner: 1, at: 1002 },
    ]);
    war(hot, 0, 1);
    syncVision(hot);
    expect(advise(hot).build[0]!.picks[0]!.reasons).toEqual([{ why: 'threat' }]);
  });

  it('does not send every idle city after the same thing', () => {
    const s = newMatch(5, 3, 'blitz');
    playTo(s, 45);
    for (const c of Object.values(s.cities)) if (c.owner === 0) c.making = null;
    const first = advise(s).build.map((b) => b.picks[0]?.item);
    const wonders = first.filter((i) => i?.startsWith('wonder:'));
    expect(first.length).toBeGreaterThan(2);
    expect(new Set(wonders).size).toBe(wonders.length);
  });

  it('puts the technology the player works towards first', () => {
    const s = newMatch(1);
    act(s, 0, { type: 'goal', tech: 'currency' });
    const [first] = advise(s).study;
    expect(first!.reasons[0]).toEqual({ for: 'goal', tech: 'currency' });
    expect(viewFor(s, 0).you.research).toBe(first!.tech);
  });

  it('warns of what nature, gold and unhappy people bring', () => {
    const { state } = field([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'worker', owner: 0, at: 1003 },
    ]);
    expect(kinds(advise(state))).toEqual([]);
    const home = state.cities.home!;
    state.disasters = {
      coming: [{ kind: 'eruption', at: 1003, tiles: [1003], strikes: state.turn }],
      past: [],
    } as never;
    state.crises = null;
    expect(advise(state).danger[0]).toMatchObject({ kind: 'disaster', level: 3, units: ['u1'] });
    state.disasters = null;
    home.ill = { left: 5, lost: 0 } as never;
    expect(advise(state).danger[0]).toMatchObject({ kind: 'plague', level: 3 });
    delete home.ill;
    home.size = 30;
    expect(kinds(advise(state))).toContain('unhappy');
    home.size = 3;
    state.players[0]!.gold = 0;
    const view = viewFor(state, 0);
    view.you.income.gold = -4;
    expect(adviseFor(view).danger[0]).toEqual({ kind: 'broke', turns: 0, level: 3 });
    // Low land beside the sea, once the water is on its way.
    state.tiles[1001] = { t: 'grassland', o: 0, c: 'home' };
    const { width } = state.grid;
    for (const i of [1002, 1001 - width, 1001 + width, 1002 - width, 1002 + width])
      state.tiles[i] = { t: 'coast' };
    state.climate = { ...state.climate!, warmth: SEA_STEPS[0], sea: 0, rises: state.turn + 3 };
    syncVision(state);
    expect(kinds(advise(state))).toContain('sea');
  });

  it('warns of a rival on the way to Mars only if that can win', () => {
    const { state } = field([{ type: 'warrior', owner: 0, at: 1000 }]);
    state.players[1]!.ship = { city: 'far', lands: state.turn + 6 };
    expect(advise(state).danger[0]).toEqual({
      kind: 'winning',
      seat: 1,
      how: 'science',
      lands: state.turn + 6,
      level: 3,
    });
    // Close on two roads at once: both are worth knowing.
    const view = viewFor(state, 0);
    const { race } = view.players[1]!;
    delete race!.lands;
    Object.assign(race!, { projects: PROJECT_IDS.slice(0, WINNING_PROJECTS), favourites: 3 });
    view.turn = view.turnLimit - 5;
    const hows = adviseFor(view).danger.flatMap((d) => (d.kind === 'winning' ? [d.how] : []));
    expect(hows).toEqual(['science', 'culture']);
    state.players[0]!.met = [2];
    expect(kinds(advise(state))).not.toContain('winning');
    state.players[0]!.met = [1];
    state.wins = ['culture'];
    expect(kinds(advise(state))).not.toContain('winning');
  });
});
