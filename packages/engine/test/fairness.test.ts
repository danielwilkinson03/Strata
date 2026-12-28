import { describe, expect, it } from 'vitest';
import { planTurn } from '../src/bots/index.ts';
import {
  applyAction,
  coverSeat,
  deserialize,
  inTrench,
  isAircraft,
  noTerms,
  parseAction,
  researchCost,
  seededRng,
  serialize,
  slotOf,
  viewFor,
} from '../src/index.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { aboutToWin, act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

/** What a view says about a country's reputation. */
const STANDING = ['trust', 'deeds', 'statements', 'embargoes', 'vows', 'reasons', 'warAs'];

describe('hidden information', () => {
  it("does not change a player's view when rivals plan their turn", () => {
    const s = newMatch(5);
    playTo(s, 90);
    const before = JSON.stringify(viewFor(s, 0));
    let planned = 0;
    for (const seat of [1, 2, 3, 4])
      for (const a of planTurn(viewFor(s, seat), seededRng(seat), 'play')) if (act(s, seat, a).ok) planned++;
    for (const u of Object.values(s.units))
      if (u.owner !== 0 && act(s, u.owner, { type: 'order', unit: u.id, order: { do: 'disband' } }).ok)
        planned++;
    for (const seat of [1, 2, 3, 4]) act(s, seat, { type: 'confirm' });
    expect(planned).toBeGreaterThan(20);
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
  });

  it('does not change a view when anything out of sight changes', () => {
    const s = newMatch(5);
    playTo(s, 60);
    // Deals the bots made: what a partner delivers, and an offer of their own, are the player's to see.
    s.flows = [];
    for (const p of s.players) p.proposals = {};
    const before = JSON.stringify(viewFor(s, 0));
    const view = viewFor(s, 0);
    const shown = new Set(view.units.map((u) => u.id));
    for (const u of Object.values(s.units)) if (!shown.has(u.id)) u.hp = 7;
    s.tiles.forEach((t, i) => {
      if (!view.tiles[i]?.v) {
        t.i = 'farm';
        t.rd = 2;
        t.q = 'market';
        t.qw = 3;
        t.pk = 1;
        t.fl = 1;
        delete t.o;
        delete t.w;
      }
      if (!view.tiles[i]) t.t = 'desert';
    });
    for (const p of s.players)
      if (p.seat !== 0) {
        p.gold = 9999;
        p.research = 'masonry';
        p.progress = { masonry: 3 };
        p.plan.declare = [0];
        p.events = [{ turn: 1, type: 'covered' }];
        // What rivals offer each other or this player, how they vote, and where their spies are.
        const deal = { give: { ...noTerms(), gold: 5 }, take: noTerms(), pacts: [] };
        Object.assign(p.plan, { deals: { 0: deal }, accept: { 2: 5 }, pledged: 5, vote: 0 });
        // And what they are about to say and do in public.
        Object.assign(p.plan, { words: { 0: 'condemn' }, embargo: { 0: true } });
        // What this player offered them stays, because it is this player's to know.
        const own = p.proposals[0];
        Object.assign(p.plan, { laws: { 'free-trade': true }, join: { 0: true } });
        // How they run their settlements.
        const theirs = Object.values(s.cities).find((c) => c.owner === p.seat)!.id;
        Object.assign(p.plan, { roles: { [theirs]: { to: 'fort', gold: 0 } }, governors: { judge: theirs } });
        Object.assign(p.plan, { parks: { [theirs]: { at: 3, gold: 50 } } });
        p.governors = [{ id: 'scholar', city: theirs, from: 0, served: 50 }];
        p.proposals = { [p.seat === 1 ? 2 : 1]: deal };
        if (own) p.proposals[0] = own;
        const mine = Object.values(s.cities).find((c) => c.owner === 0)!;
        const spy = {
          skill: 1,
          city: mine.id,
          mission: 'watch' as const,
          due: null,
          next: null,
          report: null,
        };
        p.spies = [{ id: `x${p.seat}`, ...spy }];
        p.recruits = [70];
        p.fate = {
          part: 3,
          open: { id: 'eclipse', era: 1, city: mine.name, seat: 0, until: 99, answer: 'wait', paid: 0 },
          coming: [{ id: 'comet', answer: 'watch', era: 1, city: mine.name, due: 70 }],
          past: [{ id: 'comet', answer: 'watch', city: mine.name, turn: 50 }],
        };
        Object.assign(p.plan, { camps: { 5: { gold: 9, against: 0 } }, stay: { x: 9 } });
        p.plan.hire = [{ city: mine.id, unit: 'warrior', gold: 9 }];
        p.plan.companies = { tea: { do: 'found', city: mine.id, gold: 9 } };
        p.giving = 50;
      }
    for (const p of s.players) if (p.seat !== 0) p.wonders = ['uluru'];
    for (const p of s.players)
      if (p.seat !== 0)
        Object.assign(p.society, {
          culture: 9999,
          faith: 9999,
          next: 'republic',
          goal: 'coinage',
          met: 9,
          heir: 'solon',
          boons: [{ id: 'comet', answer: 'calm', later: false, until: 999 }],
        });
    s.sites = s.sites!.filter((x) => view.tiles[x.at]?.v);
    for (const t of s.towns) if (!t.met.includes(0)) t.standing = [0, 99, 3, 0, 0];
    s.camps = s.camps.filter((c) => view.tiles[c.at]?.v);
    // What others agreed with raiders, even at a camp in plain sight.
    for (const c of s.camps)
      Object.assign(c, { ready: 1, truces: { 1: 99 }, job: { by: 2, against: 0, until: 99 } });
    for (const u of Object.values(s.units)) if (u.owner === 1) u.until = 99;
    for (const c of Object.values(s.cities))
      if (c.owner !== 0) Object.assign(c, { stock: { 'unit:warrior': 5 }, plots: { campus: 5 } });
    // A city that looks to somebody else is between those two.
    for (const c of Object.values(s.cities)) if (c.owner > 1 && c.owner < 5) c.drift = { to: 1, n: 3 };
    // Scores of met rivals are public and depend on land and buildings, so compare everything else.
    const strip = (json: string) => json.replace(/"score":\d+/g, '');
    expect(strip(JSON.stringify(viewFor(s, 0)))).toBe(strip(before));
  });

  it("never includes a rival's private details", () => {
    const s = newMatch(5);
    playTo(s, 120);
    const v = viewFor(s, 0);
    for (const u of v.units)
      if (u.owner !== 0) {
        // A general's name is on the map for everyone. Which soldiers belong to an army is not.
        const name = u.type === 'general' ? ['who'] : [];
        // A finished trench can be seen. That someone has only started to dig is their secret.
        const trench = inTrench(u) ? ['dug'] : [];
        expect(Object.keys(u).sort()).toEqual([
          'at',
          ...trench,
          'hp',
          'id',
          'owner',
          'perks',
          'type',
          ...name,
        ]);
      }
    for (const c of v.cities) if (c.owner !== 0) expect(c.own).toBeUndefined();
    for (const p of v.players)
      if (!p.met) {
        expect(p.score).toBeUndefined();
        expect(p.government).toBeUndefined();
      }
    const mine = new Set(v.units.filter((u) => u.owner === 0).map((u) => u.at));
    v.tiles.forEach((t, i) => {
      if (!t || t.o === 0) return;
      expect(t.c).toBeUndefined();
      // Where one of your own Workers builds a road on land nobody owns, you see how far it is.
      if (t.o !== undefined || !mine.has(i)) expect(t.w).toBeUndefined();
    });
  });

  it("keeps everyone's score history secret until the match is over", () => {
    const s = newMatch(5);
    playTo(s, 30);
    expect(s.history).toHaveLength(29);
    expect(viewFor(s, 0).history).toBeUndefined();
    aboutToWin(s);
    endTurn(s);
    const v = viewFor(s, 0);
    expect(v.history).toHaveLength(30);
    expect(v.history!.at(-1)).toEqual(v.ending!.scores);
  });

  it("explains your own score and nobody else's", () => {
    const s = newMatch(5);
    playTo(s, 60);
    const v = viewFor(s, 0);
    expect(Object.values(v.you.score).reduce((a, b) => a + b, 0)).toBe(v.players[0]!.score);
    for (const p of v.players)
      expect(
        Object.keys(p)
          .filter(
            (k) =>
              !STANDING.includes(k) &&
              ![
                'score',
                'government',
                'age',
                'race',
                'companies',
                'allies',
                'wars',
                'pacts',
                'flows',
                'proposal',
                'offered',
                'sent',
              ].includes(k),
          )
          .sort(),
      ).toEqual(['alive', 'atWar', 'civ', 'kind', 'met', 'name', 'offersPeace', 'reign', 'seat']);
    // Its companies are heard of, but not where they are run from, what they earn or how many sources they use.
    for (const c of v.players.flatMap((p) => p.companies ?? []))
      expect(Object.keys(c).sort()).toEqual(['good', 'size', 'sole']);
  });

  it('hides resources until the technology that reveals them is known', () => {
    const s = newMatch(1);
    const at = Object.values(s.units).find((u) => u.owner === 0)!.at;
    s.tiles[at]!.r = 'uranium';
    expect(viewFor(s, 0).tiles[at]!.r).toBeUndefined();
    s.players[0]!.techs.push('nuclear-fission');
    expect(viewFor(s, 0).tiles[at]!.r).toBe('uranium');
  });

  it('gives the same refusal whether or not a hidden rival is there', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'warrior', owner: 1, at: 1012 },
    ]);
    const move = { type: 'order', unit: unit[0]!.id, order: { do: 'move', to: 1012 } } as const;
    const withRival = act(state, 0, move);
    delete state.units[unit[1]!.id];
    expect(act(state, 0, move)).toEqual(withRival);
  });
});

describe('turn rules', () => {
  it('refuses actions after confirming, for another turn, for another player and after the end', () => {
    const s = newMatch(2);
    const mine = Object.values(s.units).find((u) => u.owner === 0)!.id;
    const order = { type: 'order', unit: mine, order: { do: 'wait' } } as const;
    expect(applyAction(s, 1, 1, order)).toEqual({ ok: false, error: 'not-yours' });
    expect(applyAction(s, 0, 2, order)).toEqual({ ok: false, error: 'wrong-turn' });
    expect(applyAction(s, 0, 0, { type: 'confirm' })).toEqual({ ok: false, error: 'wrong-turn' });
    expect(applyAction(s, 7, 1, order)).toEqual({ ok: false, error: 'bad-request' });
    expect(applyAction(s, 0, 1, order).ok).toBe(true);
    expect(applyAction(s, 0, 1, { type: 'confirm' }).ok).toBe(true);
    expect(applyAction(s, 0, 1, order)).toEqual({ ok: false, error: 'already-confirmed' });
    expect(applyAction(s, 0, 1, { type: 'confirm' })).toEqual({ ok: false, error: 'already-confirmed' });
    s.ending = { reason: 'time', winner: 0, scores: [] };
    expect(applyAction(s, 1, 1, { type: 'confirm' })).toEqual({ ok: false, error: 'match-over' });
  });

  it('changes nothing when it refuses', () => {
    const s = newMatch(2);
    const before = serialize(s);
    const theirs = Object.values(s.units).find((u) => u.owner === 1)!;
    act(s, 0, { type: 'order', unit: theirs.id, order: { do: 'disband' } });
    act(s, 0, { type: 'research', tech: 'mars-settlement' });
    act(s, 0, { type: 'declare-war', seat: 1, on: true });
    act(s, 0, { type: 'declare-war', seat: 0, on: true });
    expect(serialize(s)).toBe(before);
  });

  it('does not depend on the order players submit or confirm in', () => {
    const base = newMatch(5);
    playTo(base, 80);
    const saved = serialize(base);
    const outcome = (seats: number[]) => {
      const s = deserialize(saved);
      const plans = seats.map((seat) => ({
        seat,
        plan: planTurn(viewFor(s, seat), seededRng(seat), 'play'),
      }));
      for (const { seat, plan } of plans) {
        for (const a of plan) act(s, seat, a);
        act(s, seat, { type: 'confirm' });
      }
      resolveTurn(s, seededRng(3));
      return serialize(s);
    };
    expect(outcome([4, 2, 0, 3, 1])).toBe(outcome([0, 1, 2, 3, 4]));
  });

  it('rejects malformed and hostile requests', () => {
    for (const bad of [
      null,
      1,
      'confirm',
      [],
      {},
      { type: 'constructor' },
      { type: 'research', tech: 'constructor' },
      { type: 'research', tech: '__proto__' },
      { type: 'produce', city: 'abc', item: 'unit:toString' },
      { type: 'produce', city: 'abc', item: 'unit:warrior:x' },
      { type: 'produce', city: '__proto__', item: null },
      { type: 'order', unit: 'abc', order: { do: 'move', to: -1 } },
      { type: 'order', unit: 'abc', order: { do: 'move', to: 1.5 } },
      { type: 'order', unit: 'abc', order: { do: 'improve', what: 'valueOf' } },
      { type: 'order', unit: 'abc', order: { do: 'nuke', to: 'everywhere' } },
      { type: 'promote', unit: 'abc', perk: 'constructor' },
      { type: 'promote', unit: '__proto__', perk: null },
      { type: 'declare-war', seat: '1', on: true },
      { type: 'pay-raiders', camp: -1, against: null, on: true },
      { type: 'pay-raiders', camp: 5, on: true },
      { type: 'hire', city: 'abc', unit: 'constructor', on: true },
      { type: 'keep-hired', unit: '__proto__', on: true },
      { type: 'company', good: 'constructor', want: { do: 'close' } },
      { type: 'company', good: 'tea', want: { do: 'move', city: '__proto__' } },
    ])
      expect(parseAction(bad)).toBeNull();
    expect(parseAction({ type: 'confirm', extra: 1 })).toEqual({ type: 'confirm' });
    const s = newMatch(1);
    expect(act(s, 0, { type: 'produce', city: 'constructor', item: null }).ok).toBe(false);
  });

  it('keeps what a player already chose when a bot finishes their turn', () => {
    const s = newMatch(1);
    const settler = Object.values(s.units).find((u) => u.owner === 0 && u.type === 'settler')!;
    act(s, 0, { type: 'order', unit: settler.id, order: { do: 'wait' } });
    act(s, 0, { type: 'research', tech: 'mining' });
    coverSeat(s, 0, seededRng(1));
    expect(settler.order).toEqual({ do: 'wait' });
    expect(s.players[0]).toMatchObject({ research: 'mining', confirmed: true });
    expect(s.players[0]!.events.at(-1)?.type).toBe('covered');
  });
});

describe('nothing is wasted or stuck', () => {
  it('leaves fortified units alone when a bot covers a turn', () => {
    const s = newMatch(5);
    playTo(s, 100);
    const mine = Object.values(s.units).filter((u) => u.owner === 0);
    for (const u of mine) u.order = { do: 'fortify' };
    coverSeat(s, 0, seededRng(1));
    expect(mine.length).toBeGreaterThan(3);
    for (const u of mine) expect(u.order).toEqual({ do: 'fortify' });
  });

  it('asks for the next research after a discovery and keeps the leftover science', () => {
    const { state } = arena([]);
    act(state, 0, { type: 'research', tech: 'mining' });
    state.cities.a = { ...city('a', 0, 1000), size: 3 };
    state.players[0]!.progress = { mining: researchCost('mining', state.speed) - 0.1 };
    endTurn(state);
    const p = state.players[0]!;
    expect(p.techs).toContain('mining');
    expect(p.research).toBeNull();
    const spare = p.spareScience;
    expect(spare).toBeGreaterThan(0);
    act(state, 0, { type: 'research', tech: 'pottery' });
    endTurn(state);
    expect(p.progress.pottery).toBeGreaterThan(spare);
    expect(p.spareScience).toBe(0);
  });

  it('spends plenty of spare science on the cheapest technologies, then asks for the next one', () => {
    const { state } = arena([]);
    act(state, 0, { type: 'research', tech: 'mining' });
    state.players[0]!.spareScience = 200;
    state.cities.a = city('a', 0, 1000);
    endTurn(state);
    const p = state.players[0]!;
    const learned = p.events.filter((e) => e.type === 'learned').map((e) => e.tech);
    expect(learned[0]).toBe('mining');
    expect(learned.length).toBeGreaterThan(3);
    expect(new Set(p.techs).size).toBe(p.techs.length);
    expect(p.research).toBeNull();
    const cheapest = Math.min(...viewFor(state, 0).you.choices.map((c) => c.cost));
    expect(p.spareScience).toBeGreaterThanOrEqual(0);
    expect(p.spareScience).toBeLessThan(cheapest);
  });

  it('asks for new orders when a unit is blocked and gets nowhere', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: 1000, order: { do: 'move', to: 1001 } },
      { type: 'scout', owner: 0, at: 1001, order: { do: 'fortify' } },
    ]);
    endTurn(state);
    expect(unit[0]).toMatchObject({ at: 1000, order: null });
    expect(state.players[0]!.events.some((e) => e.type === 'blocked')).toBe(true);
  });

  it('moves work on an outdated unit to its replacement', () => {
    const { state } = arena([]);
    state.cities.a = { ...city('a', 0, 1000), making: 'unit:warrior', stock: { 'unit:warrior': 20 } };
    state.players[0]!.techs.push('mining', 'bronze-working', 'iron-working');
    Object.assign(state.tiles[1000]!, { o: 0, r: 'iron' });
    endTurn(state);
    expect(state.cities.a.making).toBe('unit:swordsman');
    expect(state.cities.a.stock['unit:swordsman']).toBeGreaterThan(20);
    expect(state.cities.a.stock['unit:warrior']).toBeUndefined();
  });

  it('does not favour any seat when final scores are tied', () => {
    const wins = new Set<number>();
    for (let seed = 0; seed < 60; seed++) {
      const { state } = arena([]);
      for (const p of state.players) aboutToWin(state, p.seat);
      endTurn(state, seededRng(seed));
      wins.add(state.ending!.winner);
    }
    expect(wins.size).toBe(5);
  });
});

describe('clashes', () => {
  const both = (state: ReturnType<typeof arena>['state'], seed: number) => endTurn(state, seededRng(seed));

  it('settles a peaceful race for a tile by chance, evenly', () => {
    const wins = [0, 0];
    for (let seed = 0; seed < 200; seed++) {
      const { state, unit } = arena([
        { type: 'warrior', owner: 0, at: 1000, order: { do: 'move', to: 1001 } },
        { type: 'warrior', owner: 1, at: 1002, order: { do: 'move', to: 1001 } },
      ]);
      both(state, seed);
      const there = unit.filter((u) => u.at === 1001);
      expect(there).toHaveLength(1);
      expect(unit.every((u) => u.hp === 100)).toBe(true);
      wins[there[0]!.owner]!++;
    }
    expect(Math.min(...wins)).toBeGreaterThan(70);
  });

  it('makes enemies fight when they reach the same tile or try to swap', () => {
    for (const [start, a, b] of [
      [1002, 1001, 1001],
      [1001, 1001, 1000],
    ] as const) {
      const { state, unit } = arena([
        { type: 'warrior', owner: 0, at: 1000, order: { do: 'move', to: a } },
        { type: 'warrior', owner: 1, at: start, order: { do: 'move', to: b } },
      ]);
      war(state, 0, 1);
      both(state, 1);
      expect(unit[0]!.hp).toBeLessThan(100);
      expect(unit[1]!.hp).toBeLessThan(100);
      expect(new Set(unit.map((u) => u.at)).size).toBe(2);
    }
  });

  it('lands all shots together, so two archers can defeat each other', () => {
    const { state, unit } = arena([
      { type: 'archer', owner: 0, at: 1000, hp: 5, order: { do: 'shoot', to: 1002 } },
      { type: 'archer', owner: 1, at: 1002, hp: 5, order: { do: 'shoot', to: 1000 } },
    ]);
    war(state, 0, 1);
    both(state, 1);
    expect(unit.filter((u) => state.units[u.id])).toHaveLength(0);
  });

  it('captures a lone civilian and stops it from finishing its own move', () => {
    const { state, unit } = arena([
      { type: 'horseman', owner: 0, at: 1000, order: { do: 'move', to: 1001 } },
      { type: 'worker', owner: 1, at: 1001, order: { do: 'move', to: 1006 } },
    ]);
    war(state, 0, 1);
    both(state, 1);
    expect(unit[1]).toMatchObject({ owner: 0, at: 1001 });
  });

  it('keeps units of different owners off the same tile, and one of each kind per owner', () => {
    const s = newMatch(5);
    playTo(s, 200);
    const seen = new Map<number, string[]>();
    for (const u of Object.values(s.units)) {
      if (isAircraft(u)) continue;
      const kind = slotOf(u);
      seen.set(u.at, [...(seen.get(u.at) ?? []), `${u.owner} ${kind}`]);
    }
    for (const here of seen.values()) {
      expect(new Set(here).size).toBe(here.length);
      expect(new Set(here.map((h) => h[0])).size).toBe(1);
    }
  });

  it('gives a full turn of warning before war, and peace only when both agree', () => {
    const { state, unit } = arena([
      { type: 'warrior', owner: 0, at: 1000 },
      { type: 'warrior', owner: 1, at: 1001 },
    ]);
    expect(act(state, 0, { type: 'declare-war', seat: 1, on: true }).ok).toBe(true);
    const attack = { type: 'order', unit: unit[0]!.id, order: { do: 'move', to: 1001 } } as const;
    expect(act(state, 0, attack)).toEqual({ ok: false, error: 'at-peace' });
    endTurn(state);
    expect(viewFor(state, 1).players[0]!.atWar).toBe(true);
    expect(act(state, 0, attack).ok).toBe(true);
    act(state, 0, { type: 'offer-peace', seat: 1, on: true });
    endTurn(state);
    expect(viewFor(state, 1).players[0]).toMatchObject({ atWar: true, offersPeace: true });
    act(state, 1, { type: 'offer-peace', seat: 0, on: true });
    endTurn(state);
    expect(viewFor(state, 0).players[1]!.atWar).toBe(false);
  });
});
