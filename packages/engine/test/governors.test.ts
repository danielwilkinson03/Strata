import { describe, expect, it } from 'vitest';
import {
  cityDefence,
  cityMaxHp,
  type GameState,
  GOVERNOR_IDS,
  GOVERNORS,
  type GovernorId,
  governorDef,
  missionOdds,
  OFFICE_ERAS,
  officesIn,
  parseAction,
  previewFight,
  rankAt,
  rankOf,
  seededRng,
  TECH_IDS,
  techDef,
  travelTurns,
  viewFor,
} from '../src/index.ts';
import { captureCity } from '../src/turn/capture.ts';
import { cityReport } from '../src/turn/economy.ts';
import { resolveTurn } from '../src/turn/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, newMatch, playTo, war } from './helpers.ts';

const [A, B] = [1000, 1012];
/** Two cities of a country that has reached an era. */
function country(era = 2, units: Parameters<typeof arena>[0] = []): GameState {
  const { state } = arena(units);
  state.cities.a = { ...city('a', 0, A), size: 5, capital: true };
  state.cities.b = { ...city('b', 0, B), size: 4 };
  state.players[0]!.techs = TECH_IDS.filter((t) => techDef(t).era <= era);
  syncVision(state);
  return state;
}
const next = (s: GameState) => resolveTurn(s, seededRng(2));
const appoint = (s: GameState, governor: GovernorId, to: string | null, seat = 0) =>
  act(s, seat, { type: 'appoint', governor, city: to });
const serving = (s: GameState, id: GovernorId, to: string, served = 0) => {
  s.players[0]!.governors.push({ id, city: to, from: 0, served });
};

describe('appointing governors', () => {
  it('a country gets more of them as it reaches new eras', () => {
    expect(officesIn(0)).toBe(0);
    expect(officesIn(8)).toBe(OFFICE_ERAS.length);
    const s = country(0);
    expect(appoint(s, 'builder', 'a')).toEqual({ ok: false, error: 'no-room' });
    const t = country(1);
    expect(appoint(t, 'builder', 'a').ok).toBe(true);
    expect(appoint(t, 'judge', 'b')).toEqual({ ok: false, error: 'no-room' });
    // A change of mind about the same city needs no second office.
    expect(appoint(t, 'judge', 'a').ok).toBe(true);
    expect(t.players[0]!.plan.governors).toEqual({ judge: 'a' });
    expect(appoint(t, 'judge', null).ok).toBe(true);
    expect(t.players[0]!.plan.governors).toEqual({});
  });

  it('nobody is sent to a city that is about to become a small town', () => {
    const s = country();
    const stay = (to: 'farming' | null) => act(s, 0, { type: 'role', city: 'b', to });
    appoint(s, 'builder', 'b');
    expect(stay('farming').ok).toBe(true);
    expect(s.players[0]!.plan.governors).toEqual({});
    expect(appoint(s, 'builder', 'b')).toEqual({ ok: false, error: 'not-allowed' });
    stay(null);
    expect(appoint(s, 'builder', 'b').ok).toBe(true);
  });

  it('takes office after the journey, and gets better with every turn there', () => {
    const s = country();
    const science = () => cityReport(s, s.cities.a!).yields.science;
    /** What they add this turn. Without fields the city shrinks meanwhile, so it is compared with itself. */
    const added = () => {
      const { governors } = s.players[0]!;
      const all = science();
      s.players[0]!.governors = [];
      const without = science();
      s.players[0]!.governors = governors;
      return all - without;
    };
    appoint(s, 'scholar', 'a');
    expect(s.players[0]!.governors).toEqual([]);
    next(s);
    for (let i = 0; i < travelTurns(s.speed); i++) {
      expect(s.players[0]!.governors[0]!.served).toBe(0);
      expect(added()).toBe(0);
      next(s);
    }
    expect(added()).toBeGreaterThanOrEqual(1);
    const g = s.players[0]!.governors[0]!;
    g.served = rankAt(1, s.speed) - 1;
    const low = added();
    next(s);
    expect(rankOf(g.served, s.speed)).toBe(1);
    expect(added()).toBeGreaterThan(low);
    expect(s.players[0]!.events).toContainEqual(
      expect.objectContaining({ type: 'governor', news: 'rank', rank: 1 }),
    );
  });

  it('one city has one governor, and two can change places', () => {
    const s = country();
    serving(s, 'builder', 'a', 9);
    serving(s, 'judge', 'b', 9);
    appoint(s, 'builder', 'b');
    appoint(s, 'judge', 'a');
    next(s);
    expect(s.players[0]!.governors.map((g) => g.city)).toEqual(['b', 'a']);
    appoint(s, 'builder', 'a');
    next(s);
    expect(s.players[0]!.governors.map((g) => g.city)).toEqual(['a', null]);
    expect(s.players[0]!.governors[1]!.served).toBe(10);
  });

  it('comes home with all experience when the city is lost or becomes a small town', () => {
    const s = country(2, [{ type: 'swordsman', owner: 1, at: A + 1 }]);
    serving(s, 'builder', 'a', 9);
    serving(s, 'judge', 'b', 9);
    captureCity(s, s.cities.a!, s.units.u0!, seededRng(1));
    s.cities.c = city('c', 0, 2000);
    s.cities.c.capital = true;
    act(s, 0, { type: 'role', city: 'b', to: 'farming' });
    next(s);
    expect(s.players[0]!.governors).toMatchObject([
      { city: null, served: 9 },
      { city: null, served: 9 },
    ]);
    expect(s.players[0]!.events.filter((e) => e.type === 'governor')).toHaveLength(2);
    expect(appoint(s, 'judge', 'b')).toEqual({ ok: false, error: 'not-allowed' });
  });
});

describe('what governors do', () => {
  it('are based on real people, and each rank is better than the last', () => {
    for (const id of GOVERNOR_IDS) {
      const { ranks, sources } = governorDef(id);
      expect(sources.length).toBeGreaterThan(0);
      const sizes = ranks.map((r) =>
        [r.gains, r.percent, r.making]
          .flatMap((x) => Object.values(x ?? {}))
          .reduce((a, b) => a + b, r.growth ?? 0),
      );
      expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
      expect(new Set(sizes).size).toBe(3);
    }
  });

  it('each helps their own city, and nobody else', () => {
    for (const id of GOVERNOR_IDS) {
      const s = country();
      const at = (c: string) => ({
        ...cityReport(s, s.cities[c]!),
        defence: cityDefence(s, s.cities[c]!),
        helps: viewFor(s, 0).cities.find((o) => o.id === c)!.own!.helps,
      });
      const [a, b] = [at('a'), at('b')];
      serving(s, id, 'a');
      expect(at('a'), id).not.toEqual(a);
      expect(at('b'), id).toEqual(b);
    }
  });

  it('a judge makes people happier, and spies less sure of themselves', () => {
    const s = country();
    const { total } = cityReport(s, s.cities.a!).happiness;
    serving(s, 'judge', 'a');
    expect(cityReport(s, s.cities.a!).happiness.total).toBe(total + GOVERNORS.judge.ranks[0].gains.happiness);
    expect(missionOdds('gold', 0, false, 10)).toBe(missionOdds('gold', 0, false) - 10);
  });

  it('a builder makes buildings go up faster, and the app is told how much', () => {
    const s = country();
    act(s, 0, { type: 'produce', city: 'a', item: 'building:library' });
    serving(s, 'builder', 'a');
    const own = viewFor(s, 0).cities.find((c) => c.id === 'a')!.own!;
    expect(own.helps.building).toBe(10);
    next(s);
    expect(s.cities.a!.stock['building:library']).toBeCloseTo(own.yields.production * 1.1, 1);
  });

  it('a defender trains new soldiers', () => {
    const s = country();
    serving(s, 'defender', 'a');
    act(s, 0, { type: 'produce', city: 'a', item: 'unit:worker' });
    const item = viewFor(s, 0)
      .cities.find((c) => c.id === 'a')!
      .own!.options.find(
        (o) =>
          o.item.startsWith('unit:') && !['unit:settler', 'unit:worker', 'unit:general'].includes(o.item),
      )!.item;
    act(s, 0, { type: 'produce', city: 'a', item });
    s.cities.a!.stock[item] = 9999;
    const before = new Set(Object.keys(s.units));
    next(s);
    expect(Object.values(s.units).find((u) => !before.has(u.id))!.xp).toBeGreaterThanOrEqual(5);
  });
});

describe('fair play', () => {
  it('only for cities of your own, and not after confirming', () => {
    const s = country();
    s.cities.c = city('c', 1, 2000);
    expect(appoint(s, 'judge', 'c')).toEqual({ ok: false, error: 'not-yours' });
    expect(appoint(s, 'judge', 'nowhere')).toEqual({ ok: false, error: 'not-yours' });
    act(s, 0, { type: 'confirm' });
    expect(appoint(s, 'judge', 'a')).toEqual({ ok: false, error: 'already-confirmed' });
  });

  it('refuses requests that make no sense', () => {
    for (const bad of [
      { type: 'appoint', governor: 'toString', city: 'a' },
      { type: 'appoint', governor: 'judge' },
      { type: 'appoint', governor: 'judge', city: 7 },
    ])
      expect(parseAction(bad)).toBeNull();
  });

  it('nobody else learns of them', () => {
    const s = country(2, [{ type: 'scout', owner: 1, at: A + 2 }]);
    const before = JSON.stringify(viewFor(s, 1));
    appoint(s, 'judge', 'a');
    serving(s, 'scholar', 'b');
    expect(JSON.stringify(viewFor(s, 1))).toBe(before);
  });

  it('a rival who attacks is warned that there may be one', () => {
    const s = country(2, [{ type: 'warrior', owner: 1, at: A + 1 }]);
    war(s, 0, 1);
    syncVision(s);
    const seen = () => {
      const v = viewFor(s, 1);
      return previewFight(v, v.units.find((u) => u.owner === 1)!, A)!;
    };
    const plain = seen();
    // A small town never has a governor, so less is uncertain there.
    s.cities.a!.small = { role: 'farming', from: 1 };
    syncVision(s);
    expect(plain.dealt[0]).toBeLessThan(seen().dealt[0]);
    s.cities.a!.small = null;
    serving(s, 'defender', 'a');
    syncVision(s);
    expect(seen()).toEqual(plain);
  });

  it('nobody else sees them in the health of a city, but its owner does', () => {
    const s = country(2, [{ type: 'scout', owner: 1, at: A + 2 }]);
    const seen = (seat: number) => {
      syncVision(s);
      const { hp, maxHp } = viewFor(s, seat).cities.find((c) => c.id === 'a')!;
      return { hp, maxHp };
    };
    const [rival, own] = [seen(1), seen(0)];
    serving(s, 'defender', 'a');
    s.cities.a!.hp = cityMaxHp(s, s.cities.a!);
    expect(seen(1)).toEqual({ hp: rival.maxHp, maxHp: rival.maxHp });
    expect(seen(0).maxHp).toBe(own.maxHp + 24);
  });
});

it('bots fill their offices', () => {
  const s = newMatch(0, 3, 'blitz');
  playTo(s, 60);
  for (const p of s.players.filter((o) => o.alive)) expect(p.governors.length).toBeGreaterThan(0);
});
