import { describe, expect, it } from 'vitest';
import {
  type Action,
  ARTIFACT_IDS,
  applyAction,
  BELIEFS,
  type BuildingId,
  deserialize,
  distance,
  GOVERNMENTS,
  governmentOptions,
  MAX_XP,
  PEOPLE,
  POLICIES,
  parseAction,
  personCost,
  policyCost,
  SAVE_VERSION,
  seededRng,
  serialize,
  settlingTurns,
  TECH_IDS,
  TECHS,
  TREASURES,
  viewFor,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';
import { act, arena, city, endTurn, newMatch, playTo, war } from './helpers.ts';

/** A world where Ann has the city "a" and Ben has "b". */
function realm(buildings: BuildingId[] = []) {
  const { state } = arena([]);
  state.cities.a = { ...city('a', 0, 1000), buildings, capital: true } as never;
  state.cities.b = { ...city('b', 1, 1200), capital: true } as never;
  state.sites = [];
  syncVision(state);
  return { state, ann: state.players[0]!, ben: state.players[1]! };
}

/** Everything a player can choose here, on a country where each choice is allowed. */
function ready() {
  const r = realm(['museum']);
  const s = r.ann.society;
  r.ann.techs = [...TECH_IDS];
  s.policies = ['corvee', 'scribes'];
  s.guests = [{ id: 'imhotep', use: null }];
  r.state.people.imhotep = { seat: 0, turn: 1 };
  r.state.treasures['rosetta-stone'] = { owner: 0, city: null };
  r.state.cities.a!.making = 'unit:warrior';
  const choices: Action[] = [
    { type: 'government', government: 'republic' },
    { type: 'learn-policy', policy: 'coinage' },
    { type: 'policies', active: ['scribes'] },
    { type: 'belief', belief: 'almsgiving' },
    { type: 'person', person: 'imhotep', use: { do: 'settle', city: 'a' } },
    { type: 'display', treasure: 'rosetta-stone', city: 'a' },
  ];
  return { ...r, choices };
}

describe('who may choose', () => {
  it('refuses every choice after confirming, on another turn and for another player', () => {
    const { state, choices } = ready();
    for (const a of choices) {
      expect(applyAction(state, 0, state.turn + 1, a)).toEqual({ ok: false, error: 'wrong-turn' });
      expect(applyAction(state, 0, state.turn - 1, a)).toEqual({ ok: false, error: 'wrong-turn' });
    }
    // Ben has not learned these, met this person or found this treasure.
    const before = serialize(state);
    for (const a of choices.filter((c) => !['belief'].includes(c.type)))
      expect(act(state, 1, a).ok, a.type).toBe(false);
    expect(serialize(state)).toBe(before);
    for (const a of choices) expect(act(state, 0, a), a.type).toEqual({ ok: true });
    act(state, 0, { type: 'confirm' });
    const after = serialize(state);
    for (const a of choices) expect(act(state, 0, a)).toEqual({ ok: false, error: 'already-confirmed' });
    expect(serialize(state)).toBe(after);
  });

  it('refuses to use a rival city, or to do what is not known yet', () => {
    const { state, ann } = ready();
    expect(act(state, 0, { type: 'person', person: 'imhotep', use: { do: 'settle', city: 'b' } })).toEqual({
      ok: false,
      error: 'not-yours',
    });
    expect(act(state, 0, { type: 'display', treasure: 'rosetta-stone', city: 'b' }).ok).toBe(false);
    // An engineer needs something to work on.
    expect(act(state, 0, { type: 'person', person: 'imhotep', use: { do: 'gift', city: null } }).ok).toBe(
      false,
    );
    expect(act(state, 0, { type: 'policies', active: ['mercantilism'] }).ok).toBe(false);
    ann.techs = ['agriculture'];
    expect(act(state, 0, { type: 'government', government: 'republic' }).ok).toBe(false);
    expect(act(state, 0, { type: 'learn-policy', policy: 'coinage' }).ok).toBe(false);
  });

  it('rejects malformed requests', () => {
    for (const bad of [
      { type: 'government', government: 'constructor' },
      { type: 'government' },
      { type: 'learn-policy', policy: '__proto__' },
      { type: 'learn-policy', policy: null },
      { type: 'policies', active: 'scribes' },
      { type: 'policies', active: ['scribes', 'toString'] },
      { type: 'policies', active: ['scribes', 'scribes'] },
      { type: 'policies', active: Array(999).fill('scribes') },
      { type: 'belief', belief: 7 },
      { type: 'person', person: 'constructor', use: null },
      { type: 'person', person: 'imhotep', use: { do: 'dance', city: 'a' } },
      { type: 'person', person: 'imhotep', use: { do: 'settle', city: null } },
      { type: 'person', person: 'imhotep', use: { do: 'settle', city: '__proto__' } },
      { type: 'display', treasure: 'valueOf', city: 'a' },
      { type: 'display', treasure: 'rosetta-stone', city: 3 },
    ])
      expect(parseAction(bad), JSON.stringify(bad)).toBeNull();
    for (const a of ready().choices) expect(parseAction({ ...a, extra: 1 })).toEqual(a);
  });
});

describe('what others can see', () => {
  it('shows a met rival’s government and nothing else about how they run their country', () => {
    const { state, choices } = ready();
    state.players[2]!.met = [];
    const [ben, cat] = [JSON.stringify(viewFor(state, 1)), JSON.stringify(viewFor(state, 2))];
    for (const a of choices) expect(act(state, 0, a).ok).toBe(true);
    Object.assign(state.players[0]!.society, { culture: 77, faith: 55, goal: 'coinage' });
    expect(JSON.stringify(viewFor(state, 1)) === ben).toBe(true);
    expect(JSON.stringify(viewFor(state, 2)) === cat).toBe(true);
    expect(viewFor(state, 1).players[0]!.government).toBe('chiefdom');
    expect(viewFor(state, 2).players[0]!.government).toBeUndefined();
    expect(ben).not.toContain('imhotep');
    expect(ben).not.toContain('rosetta-stone');
  });

  it('shows dig sites only once they can be found, only on explored land, and never what is there', () => {
    const { state, ann } = realm();
    state.sites = [
      { at: 1001, treasure: 'rosetta-stone' },
      { at: 1201, treasure: 'phaistos-disc' },
    ];
    endTurn(state);
    const digs = () => viewFor(state, 0).tiles.flatMap((t, i) => (t?.dig ? [i] : []));
    expect(digs()).toEqual([]);
    ann.techs.push('scientific-method');
    expect(digs()).toEqual([1001]);
    const seen = JSON.stringify(viewFor(state, 0));
    expect(seen).not.toContain('rosetta-stone');
    expect(seen).not.toContain('phaistos-disc');
  });

  it('does not reveal that a remembered site out of sight was dug up', () => {
    const { state, ann } = realm();
    ann.techs.push('scientific-method');
    state.sites = [{ at: 1001, treasure: 'rosetta-stone' }];
    endTurn(state);
    delete state.cities.a;
    endTurn(state);
    expect(viewFor(state, 0).tiles[1001]?.v).toBeFalsy();
    const before = viewFor(state, 0).tiles[1001];
    expect(before?.dig).toBeGreaterThan(0);
    state.sites = [];
    expect(viewFor(state, 0).tiles[1001]).toEqual(before);
  });
});

describe('government, policies and beliefs', () => {
  it('learns the chosen policy when there is enough culture, and saves culture without a choice', () => {
    const { state, ann } = realm();
    const cost = policyCost(0, state.speed);
    ann.techs = [...TECH_IDS];
    ann.society.culture = cost;
    endTurn(state);
    expect(ann.society.policies).toEqual([]);
    expect(ann.society.culture).toBeGreaterThanOrEqual(cost);
    act(state, 0, { type: 'learn-policy', policy: 'coinage' });
    endTurn(state);
    expect(ann.society).toMatchObject({ policies: ['coinage'], active: ['coinage'], goal: null });
    expect(ann.society.culture).toBeLessThan(cost);
    expect(ann.events.some((e) => e.type === 'policy' && e.policy === 'coinage')).toBe(true);
    endTurn(state);
    expect(ann.society.policies).toEqual(['coinage']);
  });

  it('never has more policies in force than the government allows', () => {
    const { state, ann } = realm();
    ann.techs = [...TECH_IDS];
    ann.society.policies = ['corvee', 'scribes', 'coinage', 'state-granaries'];
    const { slots } = GOVERNMENTS.chiefdom;
    expect(act(state, 0, { type: 'policies', active: [...ann.society.policies] })).toEqual({
      ok: false,
      error: 'no-room',
    });
    act(state, 0, { type: 'policies', active: ann.society.policies.slice(0, slots) });
    endTurn(state);
    expect(ann.society.active).toEqual(ann.society.policies.slice(0, slots));
  });

  it('lets a player choose what to drop when moving to a smaller government', () => {
    const { state, ann } = realm();
    ann.techs = [...TECH_IDS];
    const four = ['corvee', 'scribes', 'coinage', 'state-granaries'] as const;
    Object.assign(ann.society, {
      government: 'absolute-monarchy',
      policies: [...four],
      active: [...four],
      chosen: [...four],
    });
    act(state, 0, { type: 'government', government: 'republic' });
    expect(act(state, 0, { type: 'policies', active: ['scribes', 'coinage', 'state-granaries'] }).ok).toBe(
      true,
    );
    expect(act(state, 0, { type: 'policies', active: ['corvee', 'scribes', 'coinage'] }).ok).toBe(false);
    expect(act(state, 0, { type: 'policies', active: ['coinage', 'state-granaries'] }).ok).toBe(true);
    endTurn(state);
    expect(ann.society.active).toEqual(['coinage', 'state-granaries']);
  });

  it('takes back the extra health of a city when the policy behind it ends', () => {
    const { state, ann } = realm();
    ann.techs = [...TECH_IDS];
    ann.society.policies = ['civil-defence', 'scribes'];
    act(state, 0, { type: 'policies', active: ['civil-defence'] });
    endTurn(state);
    const max = () => viewFor(state, 0).cities.find((c) => c.id === 'a')!.maxHp;
    const strong = max();
    state.cities.a!.hp = strong;
    act(state, 0, { type: 'policies', active: ['scribes'] });
    endTurn(state);
    expect(max()).toBeLessThan(strong);
    expect(state.cities.a!.hp).toBe(max());
  });

  it('gives a new government its own strengths only after it settles in', () => {
    const { state, ann } = realm();
    ann.techs = [...TECH_IDS];
    act(state, 0, { type: 'government', government: 'digital-democracy' });
    expect(ann.society.government).toBe('chiefdom');
    endTurn(state);
    expect(ann.society.government).toBe('digital-democracy');
    expect(ann.society.settled).toBe(state.turn + settlingTurns(state.speed));
    const science = () => viewFor(state, 0).you.income.science;
    const early = science();
    state.turn = ann.society.settled;
    expect(science()).toBeGreaterThan(early);
  });

  it('takes up a belief and keeps it, and turns faith into culture after the last one', () => {
    const { state, ann } = realm(['shrine']);
    ann.society.faith = 1000;
    act(state, 0, { type: 'belief', belief: 'almsgiving' });
    endTurn(state);
    expect(ann.society.beliefs).toEqual(['almsgiving']);
    expect(act(state, 0, { type: 'belief', belief: 'almsgiving' }).ok).toBe(false);
    ann.society.beliefs = ['almsgiving', 'pilgrimage', 'sacred-art', 'sacred-texts'];
    expect(act(state, 0, { type: 'belief', belief: 'sacred-waters' }).ok).toBe(false);
    const { faith, culture } = ann.society;
    endTurn(state);
    expect(ann.society.faith).toBe(faith);
    expect(ann.society.culture).toBeGreaterThan(culture);
  });
});

describe('great people', () => {
  it('decides by chance who gets a person two countries want, and never sends one twice', () => {
    const winners = new Set<number>();
    for (let seed = 0; seed < 20; seed++) {
      const { state, ann, ben } = realm();
      // Everyone but one engineer has already come.
      for (const id of Object.keys(PEOPLE) as (keyof typeof PEOPLE)[])
        if (id !== 'archimedes') state.people[id] = { seat: 4, turn: 1 };
      for (const p of [ann, ben]) p.society.points.engineer = personCost(0, state.speed);
      endTurn(state, seededRng(seed));
      const got = [ann, ben].filter((p) => p.society.guests.some((g) => g.id === 'archimedes'));
      expect(got).toHaveLength(1);
      winners.add(got[0]!.seat);
    }
    expect(winners.size).toBe(2);
  });

  it('helps at once or settles for good', () => {
    const { state, ann } = realm();
    ann.society.guests = [
      { id: 'zheng-he', use: null },
      { id: 'newton', use: null },
      { id: 'virgil', use: null },
    ];
    const gold = ann.gold;
    act(state, 0, { type: 'person', person: 'zheng-he', use: { do: 'gift', city: null } });
    act(state, 0, { type: 'person', person: 'newton', use: { do: 'settle', city: 'a' } });
    act(state, 0, { type: 'person', person: 'virgil', use: { do: 'gift', city: null } });
    // Nothing happens before the turn ends, and the choice can still be changed.
    expect(ann.gold).toBe(gold);
    expect(state.treasures.aeneid).toBeUndefined();
    endTurn(state);
    expect(ann.gold).toBeGreaterThan(gold + 50);
    expect(state.cities.a!.people).toEqual(['newton']);
    expect(state.treasures.aeneid).toEqual({ owner: 0, city: 'a' });
    expect(ann.society.guests).toEqual([]);
  });

  it('does not waste an engineer on something already paid for', () => {
    const { state, ann } = realm();
    ann.society.guests = [{ id: 'imhotep', use: null }];
    const a = state.cities.a!;
    a.making = 'building:monument';
    const help = { type: 'person', person: 'imhotep', use: { do: 'gift', city: 'a' } } as const;
    expect(act(state, 0, help).ok).toBe(true);
    a.paid = 30;
    expect(act(state, 0, help).ok).toBe(false);
    endTurn(state);
    expect(ann.society.guests).toEqual([{ id: 'imhotep', use: null }]);
  });

  it('trains an army within the limit, and says who may be promoted', () => {
    const { state, unit } = arena([{ type: 'warrior', owner: 0, at: 1000 }]);
    unit[0]!.xp = MAX_XP - 1;
    state.players[0]!.society.guests = [{ id: 'yi-sun-sin', use: { do: 'gift', city: null } }];
    endTurn(state);
    expect(unit[0]!.xp).toBe(MAX_XP);
  });

  it('waits for another task if the chosen city falls first', () => {
    const { state, ann } = realm();
    ann.society.guests = [{ id: 'newton', use: null }];
    act(state, 0, { type: 'person', person: 'newton', use: { do: 'settle', city: 'a' } });
    state.cities.a!.owner = 1;
    endTurn(state);
    expect(ann.society.guests).toEqual([{ id: 'newton', use: null }]);
    expect(state.cities.a!.people).toEqual([]);
  });
});

describe('treasures', () => {
  it('buries every artifact, the same number near each start', () => {
    for (const seed of [1, 2, 3]) {
      const s = newMatch(5, seed);
      expect(s.sites!.map((x) => x.treasure).sort()).toEqual([...ARTIFACT_IDS].sort());
      const homes = s.players.map((p) => Object.values(s.units).find((u) => u.owner === p.seat)!.at);
      for (const h of homes)
        expect(s.sites!.filter((x) => distance(s.grid, x.at, h) <= 9).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('digs up an artifact over several turns and puts it on display', () => {
    const { state, unit } = arena([{ type: 'worker', owner: 0, at: 1001 }]);
    state.cities.a = { ...city('a', 0, 1000), capital: true } as never;
    state.sites = [{ at: 1001, treasure: 'rosetta-stone' }];
    const dig = { type: 'order', unit: unit[0]!.id, order: { do: 'dig' } } as const;
    expect(act(state, 0, dig).ok).toBe(false);
    state.players[0]!.techs.push('scientific-method');
    endTurn(state);
    expect(act(state, 0, dig).ok).toBe(true);
    const turns = viewFor(state, 0).tiles[1001]!.dig!;
    expect(turns).toBeGreaterThan(1);
    for (let i = 1; i < turns; i++) endTurn(state);
    expect(state.treasures['rosetta-stone']).toBeUndefined();
    endTurn(state);
    expect(state.treasures['rosetta-stone']).toEqual({ owner: 0, city: 'a' });
    expect(state.sites).toEqual([]);
    expect(unit[0]!.order).toBeNull();
    const e = state.players[0]!.events.find((x) => x.type === 'treasure');
    expect(e).toMatchObject({ treasure: 'rosetta-stone', city: 'a', at: 1001 });
  });

  it('never shows that a rival is digging at the same place', () => {
    const { state, unit } = arena([
      { type: 'worker', owner: 0, at: 1001 },
      { type: 'worker', owner: 1, at: 1020 },
    ]);
    for (const p of state.players) p.techs.push('scientific-method');
    state.sites = [{ at: 1001, treasure: 'rosetta-stone' }];
    syncVision(state);
    unit[0]!.order = { do: 'dig' };
    endTurn(state);
    const seen = viewFor(state, 0).tiles[1001]!.dig!;
    expect(seen).toBeLessThan(viewFor(state, 1).tiles[1001]?.dig ?? 99);
    unit[0]!.at = 300;
    Object.assign(unit[1]!, { at: 1001, order: { do: 'dig' } });
    for (let i = 0; i < 9; i++) {
      endTurn(state);
      expect(viewFor(state, 0).tiles[1001]!.dig).toBe(seen);
    }
    expect(state.treasures['rosetta-stone']!.owner).toBe(1);
  });

  it('keeps what has no room in storage, and gives more for a collection', () => {
    const { state } = realm(['museum']);
    const old = (Object.keys(TREASURES) as (keyof typeof TREASURES)[]).filter(
      (t) => TREASURES[t].age === 'ancient',
    );
    const culture = () => viewFor(state, 0).cities.find((c) => c.id === 'a')!.own!.yields.culture;
    const none = culture();
    const gains = [1, 2, 3].map((n) => {
      for (const t of old.slice(0, n)) state.treasures[t] = { owner: 0, city: 'a' };
      return culture() - none;
    });
    expect(gains[1]).toBeCloseTo(gains[0]! * 2, 0);
    expect(gains[2]).toBeGreaterThan(gains[0]! * 4);
    for (const t of old.slice(3, 6)) state.treasures[t] = { owner: 0, city: null };
    const { room } = viewFor(state, 0).cities.find((c) => c.id === 'a')!.own!;
    endTurn(state);
    const shown = Object.values(state.treasures).filter((t) => t!.city === 'a').length;
    expect(shown).toBe(room);
    expect(viewFor(state, 0).you.society.storage).toHaveLength(6 - room);
  });

  it('goes to whoever takes the city', () => {
    const { state, unit } = arena([{ type: 'swordsman', owner: 1, at: 1001 }]);
    const a = { ...city('a', 0, 1000), hp: 0 };
    state.cities.a = a;
    state.cities.far = city('far', 0, 1300);
    state.treasures = {
      'rosetta-stone': { owner: 0, city: 'a' },
      'phaistos-disc': { owner: 0, city: null },
    };
    war(state, 0, 1);
    act(state, 1, { type: 'order', unit: unit[0]!.id, order: { do: 'move', to: 1000 } });
    endTurn(state);
    expect(a.owner).toBe(1);
    expect(state.treasures['rosetta-stone']!.owner).toBe(1);
    expect(state.treasures['phaistos-disc']!.owner).toBe(0);
  });
});

describe('older matches', () => {
  it('gives a match saved before governments existed everything it needs', () => {
    const s = newMatch(5);
    playTo(s, 60);
    const old = JSON.parse(serialize(s));
    old.version = 5;
    for (const k of ['people', 'treasures', 'sites']) delete old[k];
    for (const p of old.players) delete p.society;
    for (const c of Object.values<Record<string, unknown>>(old.cities)) delete c.people;
    // Nor were there peoples on the move.
    for (const [id, u] of Object.entries<Record<string, unknown>>(old.units))
      if (u.folk) delete old.units[id];
    const back = deserialize(JSON.stringify(old));
    expect(back.version).toBe(SAVE_VERSION);
    expect(back.players[0]!.society.government).toBe('chiefdom');
    playTo(back, 63);
    expect(back.sites).toHaveLength(ARTIFACT_IDS.length);
  });
});

describe('the content', () => {
  const tables = { GOVERNMENTS, POLICIES, BELIEFS, PEOPLE, TREASURES };
  it('has a real story and a source for everything', () => {
    for (const [table, defs] of Object.entries(tables))
      for (const [id, d] of Object.entries(defs)) {
        expect(d.story.length, `${table} ${id}`).toBeGreaterThanOrEqual(60);
        expect(d.story.length, `${table} ${id}`).toBeLessThanOrEqual(230);
        expect(d.story).not.toMatch(/TODO|"/);
        expect(d.sources.length).toBeGreaterThan(0);
        for (const url of d.sources) expect(url).toMatch(/^https:\/\//);
      }
  });

  it('spreads governments and policies over real technologies', () => {
    for (const d of [...Object.values(GOVERNMENTS), ...Object.values(POLICIES)])
      if (d.tech) expect(TECHS).toHaveProperty(d.tech);
    expect(governmentOptions([...TECH_IDS], 'chiefdom')).toHaveLength(Object.keys(GOVERNMENTS).length - 1);
  });

  it('gives every artist one work of their own', () => {
    const works = Object.values(PEOPLE).flatMap((p) => ('work' in p && p.work ? [p.work] : []));
    const made = Object.entries(TREASURES).filter(([, t]) => t.kind === 'work');
    expect(works.sort()).toEqual(made.map(([id]) => id).sort());
  });
});
