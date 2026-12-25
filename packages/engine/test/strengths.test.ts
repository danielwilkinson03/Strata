import { describe, expect, it } from 'vitest';
import { featCounter } from '../src/feats.ts';
import {
  ABILITIES,
  BUILDING_IDS,
  BUILDINGS,
  CIV_IDS,
  type CivId,
  canMake,
  createMatch,
  cultureNeeded,
  deserialize,
  type GameState,
  type Item,
  type Order,
  perksOf,
  plainBuilding,
  previewFight,
  SAVE_VERSION,
  seededRng,
  TECH_IDS,
  tradePartners,
  UNIT_IDS,
  UNITS,
  type UnitTypeId,
  upgradesOf,
  viewFor,
} from '../src/index.ts';
import { tileYields } from '../src/rules.ts';
import { captureCity, cedeCity } from '../src/turn/capture.ts';
import { cityReport, upkeep } from '../src/turn/economy.ts';
import { perkChoices, resolvePromotions, resolveUpgrades } from '../src/turn/service.ts';
import { syncVision } from '../src/vision.ts';
import { landSoldiers } from '../src/world/raiders.ts';
import { act, arena, city, endTurn, war } from './helpers.ts';

const order = (unit: string, o: Order) => ({ type: 'order', unit, order: o }) as const;

/** A country with one city that knows everything and has every strategic resource. */
function realm(civ: CivId, units: Parameters<typeof arena>[0] = []) {
  const { state, unit } = arena(units);
  const ann = state.players[0]!;
  ann.civ = civ;
  state.cities.a = { ...city('a', 0, 1000), size: 5, capital: true };
  for (const i of [999, 1000, 1001]) Object.assign(state.tiles[i]!, { o: 0, c: 'a' });
  return { state, unit, ann, a: state.cities.a };
}
const report = (s: GameState) => cityReport(s, s.cities.a!);

describe('what each country has of its own', () => {
  it('is one ability, one unit and one building for every country, each with its history', () => {
    for (const civ of CIV_IDS) {
      const units = UNIT_IDS.filter((u) => UNITS[u].civ === civ).map((u) => UNITS[u]);
      const buildings = BUILDING_IDS.filter((b) => BUILDINGS[b].civ === civ).map((b) => BUILDINGS[b]);
      expect([units.length, buildings.length], civ).toEqual([1, 1]);
      for (const { name, story, sources } of [ABILITIES[civ], ...units, ...buildings]) {
        expect(story!.length, name).toBeGreaterThan(60);
        // Longer than this does not fit a phone card.
        expect(story!.length, name).toBeLessThanOrEqual(230);
        for (const s of sources!) expect(s, name).toMatch(/^https:\/\//);
      }
    }
  });
  it('replaces something ordinary for the same price at the same time', () => {
    for (const id of UNIT_IDS) {
      const { civ, replaces, ...own } = UNITS[id];
      if (!civ) continue;
      const plain = UNITS[replaces!];
      expect(plain.civ, id).toBeUndefined();
      expect([own.cost, own.tech, own.upgrade, own.role, own.domain], id).toEqual([
        plain.cost,
        plain.tech,
        plain.upgrade,
        plain.role,
        plain.domain,
      ]);
      const next = own.upgrade && UNITS[own.upgrade];
      if (next) expect(next.strength, id).toBeGreaterThan(own.strength);
    }
    for (const id of BUILDING_IDS) {
      const { civ, replaces, ...own } = BUILDINGS[id];
      if (!civ) continue;
      const plain = BUILDINGS[replaces!];
      expect([own.guards, own.river, own.coastal], id).toEqual([plain.guards, plain.river, plain.coastal]);
      expect(plain.civ, id).toBeUndefined();
      expect([own.cost, own.tech, own.needs], id).toEqual([plain.cost, plain.tech, plain.needs]);
      // Other buildings and tests name the ordinary one, never a country's own.
      expect(BUILDING_IDS.filter((b) => BUILDINGS[b].needs === id)).toEqual([]);
    }
  });
});

describe('making them', () => {
  it('offers a country its own unit and building, and never those of others', () => {
    for (const civ of CIV_IDS) {
      const { state, ann, a } = realm(civ);
      // Everything known, and enough of everything, one technology at a time.
      for (const id of UNIT_IDS.filter((u) => UNITS[u].civ)) {
        const { tech, resource, replaces } = UNITS[id];
        ann.techs = tech ? [tech, 'animal-husbandry', 'iron-working', 'gunpowder'] : [];
        if (id === 'chasqui') ann.techs = [];
        ann.techs = ann.techs.filter((t) => t === tech || resource);
        state.tiles[1000]!.r = resource ?? 'horses';
        const mine = UNITS[id].civ === civ;
        expect(canMake(state, a, `unit:${id}`), `${civ} ${id}`).toBe(mine);
        if (mine) expect(canMake(state, a, `unit:${replaces!}`), `${civ} ${replaces}`).toBe(false);
      }
      for (const id of BUILDING_IDS.filter((b) => BUILDINGS[b].civ)) {
        const { tech, needs, replaces } = BUILDINGS[id];
        ann.techs = tech ? [tech] : [];
        a.buildings = needs ? [needs] : [];
        const mine = BUILDINGS[id].civ === civ;
        expect(canMake(state, a, `building:${id}`), `${civ} ${id}`).toBe(mine);
        expect(canMake(state, a, `building:${replaces!}`), `${civ} ${replaces}`).toBe(
          !BUILDING_IDS.some((b) => BUILDINGS[b].civ === civ && BUILDINGS[b].replaces === replaces),
        );
      }
    }
  });

  it('refuses an order to make what belongs to another country', () => {
    const { state } = realm('egypt');
    state.players[0]!.techs.push('pottery', 'iron-working', 'currency');
    for (const item of ['building:forum', 'building:granary', 'unit:legionary'] as Item[])
      expect(act(state, 0, { type: 'produce', city: 'a', item })).toEqual({
        ok: false,
        error: 'not-allowed',
      });
    expect(act(state, 0, { type: 'produce', city: 'a', item: 'building:nilometer' }).ok).toBe(true);
    act(state, 0, { type: 'confirm' });
    expect(act(state, 0, { type: 'produce', city: 'a', item: 'building:nilometer' })).toEqual({
      ok: false,
      error: 'already-confirmed',
    });
  });

  it('counts a country’s own building as the ordinary one where that is needed', () => {
    const { state, ann, a } = realm('maya');
    ann.techs.push('philosophy');
    expect(canMake(state, a, 'building:temple')).toBe(false);
    a.buildings = ['e-group'];
    expect(canMake(state, a, 'building:temple')).toBe(true);
  });

  it('upgrades into the country’s own unit and on from it', () => {
    expect(upgradesOf('warrior', 'rome').slice(0, 2)).toEqual(['legionary', 'musketeer']);
    expect(upgradesOf('warrior').slice(0, 2)).toEqual(['swordsman', 'musketeer']);
    const { state, unit, ann } = realm('aztec', [{ type: 'warrior', owner: 0, at: 1001 }]);
    ann.techs.push('iron-working');
    ann.gold = 500;
    // Jaguar warriors need no iron.
    expect(act(state, 0, order('u0', { do: 'upgrade', into: 'swordsman' })).ok).toBe(false);
    expect(act(state, 0, order('u0', { do: 'upgrade', into: 'jaguar-warrior' })).ok).toBe(true);
    endTurn(state);
    expect(unit[0]!.type).toBe('jaguar-warrior');
  });

  it('never gives raiders and towns a country’s own soldiers', () => {
    const all = [...new Set(UNIT_IDS.flatMap((u) => UNITS[u].tech ?? []))];
    for (let n = 0; n <= all.length; n += 5)
      for (const ranged of [true, false])
        for (const id of landSoldiers(all.slice(0, n), ranged)) expect(UNITS[id].civ, id).toBeUndefined();
  });

  it('turns a country’s own buildings into ordinary ones when a city falls', () => {
    const { state, unit, a } = realm('rome', [{ type: 'warrior', owner: 1, at: 1002 }]);
    a.buildings = ['forum', 'monument'];
    captureCity(state, a, unit[0]!, () => 0);
    expect(a.buildings).toEqual(['market', 'monument']);
    expect(plainBuilding('forum')).toBe('market');
  });
});

describe('a match that began before countries had strengths', () => {
  /** The match as it is after the update, from a save of this version or of an older one. */
  const load = (state: GameState, version = SAVE_VERSION) =>
    deserialize(JSON.stringify({ ...state, version }));
  const old = () => {
    const { state, ann, a } = realm('rome');
    ann.techs.push('currency', 'mining', 'iron-working', 'masonry');
    state.tiles[1000]!.r = 'iron';
    return { state, ann, a };
  };

  it('carries work, lists and payment over to the country’s own version', () => {
    const { state, a } = old();
    Object.assign(a, {
      making: 'unit:swordsman',
      queue: ['building:market', 'building:walls'],
      stock: { 'unit:swordsman': 30, 'building:market': 12 },
    });
    expect(load(state).cities.a).toMatchObject({
      making: 'unit:legionary',
      queue: ['building:forum', 'building:walls'],
      stock: { 'unit:legionary': 30, 'building:forum': 12 },
    });
  });
  it.each([SAVE_VERSION, SAVE_VERSION - 1])('finishes what was paid for, saved in version %i', (version) => {
    const { state, a } = old();
    Object.assign(a, { making: 'building:market', paid: 100 });
    const after = load(state, version);
    expect(after.cities.a).toMatchObject({ making: 'building:forum', paid: 100 });
    endTurn(after);
    expect(after.cities.a!.buildings).toEqual(['forum']);
  });
  it('gives gold back for paid work that the rules no longer allow', () => {
    const { state, ann, a } = old();
    Object.assign(a, { making: 'building:university', paid: 100 });
    const after = load(state, SAVE_VERSION - 1);
    expect(after.cities.a!.making).toBeNull();
    expect(after.cities.a!.paid).toBeUndefined();
    expect(after.players[0]!.gold).toBe(ann.gold + 100);
  });
  it('still carries out an upgrade that was ordered', () => {
    const { state, unit } = realm('japan', [{ type: 'horseman', owner: 0, at: 1000 }]);
    unit[0]!.order = { do: 'upgrade', into: 'knight' };
    expect(load(state).units.u0!.order).toEqual({ do: 'upgrade', into: 'samurai' });
  });
  it('keeps what was already built, and does not offer it twice', () => {
    const { state, ann, a } = realm('rome');
    ann.techs.push('currency');
    a.buildings = ['market'];
    endTurn(state);
    expect(a.buildings).toEqual(['market']);
    expect(canMake(state, a, 'building:forum')).toBe(false);
  });
});

describe('abilities', () => {
  it('make some land better, both for the city and on the player’s screen', () => {
    const { land } = ABILITIES.inca.effects;
    expect(tileYields({ t: 'plains', h: 1, i: 'mine' }, [], land).food).toBe(
      tileYields({ t: 'plains', h: 1, i: 'mine' }, []).food + 1,
    );
    expect(tileYields({ t: 'plains', h: 1 }, [], land).food).toBe(tileYields({ t: 'plains', h: 1 }, []).food);
    expect(tileYields({ t: 'mountain' }, [], land).food).toBe(0);
    const hills = (civ: CivId) => {
      const { state } = realm(civ);
      for (const i of [999, 1001]) Object.assign(state.tiles[i]!, { h: 1, i: 'mine' });
      return report(state).yields.food;
    };
    expect(hills('inca')).toBe(hills('egypt') + 2);
  });

  it('start new cities with something extra', () => {
    const found = (civ: CivId) => {
      const { state } = arena([{ type: 'settler', owner: 0, at: 1000, order: { do: 'found' } }]);
      state.players[0]!.civ = civ;
      endTurn(state);
      return Object.values(state.cities).find((c) => c.at === 1000)!;
    };
    expect(found('rome').buildings).toEqual(['monument']);
    expect(found('america').food).toBeGreaterThan(found('egypt').food + 2);
    expect(found('egypt')).toMatchObject({ size: 1, buildings: [] });
  });

  it('claim land for less, train soldiers and leave some unpaid', () => {
    const { state, a } = realm('russia');
    syncVision(state);
    const cost = (civ: CivId) => {
      state.players[0]!.civ = civ;
      return viewFor(state, 0).cities[0]!.own!.cultureNeeded;
    };
    expect(cost('egypt')).toBe(cultureNeeded(0, state.speed));
    expect(cost('russia')).toBeLessThan(cost('egypt'));

    state.players[0]!.civ = 'aztec';
    Object.assign(a, { making: 'unit:warrior', stock: { 'unit:warrior': 999 } });
    endTurn(state);
    expect(Object.values(state.units).find((u) => u.type === 'warrior')!.xp).toBe(10);

    const army = (type: UnitTypeId) => {
      const r = realm(
        'brazil',
        [1100, 1102, 1104, 1106, 1108, 1110].map((at) => ({ type, owner: 0, at })),
      );
      return upkeep(r.state, 0);
    };
    expect(army('rifleman')).toBeGreaterThan(0);
    expect(army('fatherland-volunteer')).toBe(0);
  });

  it('add to foreign trade exactly what the player was shown', () => {
    const { state, ann, a } = realm('mali');
    ann.techs.push('currency');
    state.cities.b = { ...city('b', 1, 1006), size: 4 };
    syncVision(state);
    for (const i of [1006])
      ann.known[i] = { city: { id: 'b', name: 'b', owner: 1, size: 4, hp: 1, maxHp: 1 } };
    const before = report(state).yields.gold;
    const offer = tradePartners(viewFor(state, 0), viewFor(state, 0).cities.find((c) => c.own)!)[0]!;
    a.route = 'b';
    expect(report(state).yields.gold).toBeCloseTo(before + offer.yields.gold!, 0);
    ann.civ = 'egypt';
    expect(report(state).yields.gold).toBeCloseTo(
      before + offer.yields.gold! - ABILITIES.mali.effects.abroad!.gold!,
      0,
    );
  });

  it('change a fight, and the preview allows for it', () => {
    /** Damage a warrior of seat 0 deals to one of seat 1, and what its owner expected. */
    const fight = (civ: CivId, home = false) => {
      const { state, unit } = arena([
        { type: 'warrior', owner: 0, at: 1000 },
        { type: 'warrior', owner: 1, at: 1001 },
      ]);
      state.players[0]!.civ = civ;
      if (home) state.tiles[1000]!.o = 0;
      war(state, 0, 1);
      syncVision(state);
      act(state, 0, order('u0', { do: 'move', to: 1001 }));
      const view = viewFor(state, 0);
      const expected = previewFight(view, view.units.find((u) => u.id === 'u0')!, 1001)!;
      endTurn(state, () => 0.5);
      return { dealt: 100 - unit[1]!.hp, expected: expected.dealt };
    };
    const plain = fight('egypt');
    expect(fight('ethiopia').dealt).toBe(plain.dealt);
    for (const strong of [fight('aztec'), fight('ethiopia', true)]) {
      expect(strong.dealt).toBeGreaterThan(plain.dealt);
      expect(strong.dealt).toBeGreaterThanOrEqual(strong.expected[0]);
      expect(strong.dealt).toBeLessThanOrEqual(strong.expected[1]);
    }
  });

  it('come with skills that cannot be learned twice but can be built on', () => {
    const choices = perkChoices({ type: 'samurai', xp: 10, perks: [] });
    expect(choices).not.toContain('assault');
    expect(choices).toContain('shock');
    expect(perkChoices({ type: 'knight', xp: 10, perks: [] })).not.toContain('shock');
  });

  it('are not lost or counted twice when an older unit upgrades into one', () => {
    const { state, ann, unit } = realm('japan', [{ type: 'horseman', owner: 0, at: 1000 }]);
    ann.gold = 9999;
    ann.techs = [...TECH_IDS];
    const u = unit[0]!;
    u.xp = 10;
    u.perks = ['assault'];
    u.order = { do: 'upgrade', into: 'samurai' };
    resolveUpgrades(state);
    expect(u.type).toBe('samurai');
    expect(u.perks).toEqual([]);
    expect(perkChoices(u).length).toBeGreaterThan(0);
    expect(perksOf({ type: 'samurai', perks: ['assault'] })).toEqual(['assault']);
  });

  it('leave a promotion chosen before an upgrade alone', () => {
    const { state, ann, unit } = realm('japan', [{ type: 'samurai', owner: 0, at: 1000 }]);
    ann.gold = 9999;
    ann.techs = [...TECH_IDS].filter((t) => !UNITS.cavalry.obsolete || t !== UNITS.cavalry.obsolete);
    const u = unit[0]!;
    // Shock builds on Assault, which a Samurai knows by nature and Cavalry does not.
    Object.assign(u, { xp: 10, pick: 'shock', order: { do: 'upgrade', into: 'cavalry' } });
    resolveUpgrades(state);
    resolvePromotions(state);
    expect(u.type).toBe('cavalry');
    expect(u.perks).toEqual(['shock']);
  });

  it('count from the very first turn', () => {
    const state = createMatch(
      { speed: 'standard', seats: [{ kind: 'human', name: 'Ann', civ: 'inca' }] },
      seededRng(3),
    );
    const mine = Object.values(state.units).filter((u) => u.owner === 0);
    expect(mine.map((u) => u.type)).toContain('chasqui');
    expect(mine.map((u) => u.type)).not.toContain('scout');
  });

  it('allow for a border on the way in the fight preview', () => {
    const { state } = arena([
      { type: 'horseman', owner: 0, at: 1000 },
      { type: 'warrior', owner: 1, at: 1002 },
    ]);
    war(state, 0, 1);
    const expected = (civ: CivId, owned: number[]) => {
      state.players[0]!.civ = civ;
      for (const i of [999, 1000, 1001]) delete state.tiles[i]!.o;
      for (const i of owned) state.tiles[i]!.o = 0;
      syncVision(state);
      const view = viewFor(state, 0);
      return previewFight(view, view.units.find((u) => u.id === 'u0')!, 1002)!.dealt;
    };
    const plain = expected('egypt', []);
    for (const owned of [[], [1000], [1001]]) {
      const [least, most] = expected('ethiopia', owned);
      expect(least).toBe(plain[0]);
      expect(most).toBeGreaterThan(plain[1]);
    }
  });

  it('fit in the lists of what cities make next', () => {
    const { state, ann, a } = realm('rome');
    ann.techs = [...TECH_IDS];
    a.buildings = [];
    // What needs a Market can follow a Forum.
    Object.assign(a, { making: 'building:forum', queue: [] });
    syncVision(state);
    const after = BUILDING_IDS.filter((b) => BUILDINGS[b].needs === 'market' && !BUILDINGS[b].civ);
    expect(after.length).toBeGreaterThan(0);
    const { later } = viewFor(state, 0).cities.find((c) => c.own)!.own!;
    for (const b of after) expect(later.map((l) => l.item)).toContain(`building:${b}`);
  });

  it('count for feats like what they replace', () => {
    const { state, a } = realm('rome', [{ type: 'legionary', owner: 0, at: 1000 }]);
    a.buildings = ['forum'];
    const count = featCounter(state, 0);
    expect(count('building:market')).toBe(1);
    expect(count('unit:swordsman')).toBe(1);
    expect(count('unit:warrior')).toBe(1);
    expect(count('unit:musketeer')).toBe(0);
  });

  it('stay behind when a city is handed over in a peace deal', () => {
    const { state, a } = realm('rome');
    a.buildings = ['forum', 'monument'];
    syncVision(state);
    cedeCity(state, a, 1);
    expect(a.buildings).toEqual(['market', 'monument']);
  });
});
