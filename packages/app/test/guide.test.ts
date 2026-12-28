import {
  ABILITIES,
  AIMS,
  answersOf,
  applyAction,
  BELIEFS,
  BUILDINGS,
  CALLS,
  CIV_IDS,
  CIVS,
  COMPANIES,
  CRISIS_ERAS,
  CRISIS_KINDS,
  createMatch,
  DEFAULT_RULES,
  DILEMMA_IDS,
  DILEMMAS,
  DISASTER_KINDS,
  DISASTERS,
  DISTRICTS,
  ERAS,
  FAIRS,
  firstStep,
  foundersOf,
  type GameEvent,
  GLORY_IDS,
  type GloryId,
  GOVERNMENTS,
  GOVERNORS,
  heirNotice,
  heirsOf,
  IMPROVEMENTS,
  LAWS,
  type LawId,
  MISSIONS,
  NATURAL_WONDERS,
  needsOf,
  nextStep,
  noTerms,
  PACTS,
  PEOPLE,
  POLICIES,
  PROJECTS,
  pathTo,
  REIGNS,
  RESOURCES,
  ROLES,
  RULER_IDS,
  RULERS,
  runStep,
  seededRng,
  shuffleTree,
  successionTurns,
  TASKS,
  TECH_IDS,
  TECHS,
  type TechId,
  TOWNS,
  TREASURES,
  techDef,
  UNITS,
  VICTORIES,
  VOLCANOES,
  VOWS,
  viewFor,
  WONDERS,
} from '@strata/engine';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildBook, search } from '../src/guide/book.ts';
import { abilityText, ownBuilding, ownUnit, powerText, reignText, unitEdge } from '../src/guide/effects.ts';
import { newEra, newsSince, visit } from '../src/guide/recap.ts';
import { learned, readTips, TIPS, tipFor } from '../src/guide/tips.ts';
import { layoutTree } from '../src/guide/tree.ts';
import {
  ageNeeds,
  aimNeeds,
  fairNeeds,
  heirNeeds,
  lawsOpen,
  momentNeeds,
  rivalNeeds,
  timeLeft,
} from '../src/screens/game/shared.ts';
import { undecided } from '../src/screens/game/undecided.ts';
import { cleanSettings, DEFAULTS } from '../src/settings.ts';
import {
  featText,
  gloryRule,
  gloryText,
  inPlace,
  lengthText,
  newsFor,
  rulesText,
  toGoText,
  turnText,
} from '../src/text.ts';

type Untimed = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, 'turn'> : never) : never;
const newMatch = () =>
  createMatch({ speed: 'standard', seats: [{ kind: 'human', name: 'Ann' }] }, seededRng(4));

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
  });
});

describe('the encyclopedia', () => {
  const book = buildBook();
  it('covers everything in the game', () => {
    const tables = {
      tech: TECHS,
      unit: UNITS,
      building: BUILDINGS,
      wonder: WONDERS,
      improvement: IMPROVEMENTS,
      resource: RESOURCES,
      company: COMPANIES,
      civ: CIVS,
      natural: NATURAL_WONDERS,
      volcano: VOLCANOES,
      disaster: DISASTERS,
      town: TOWNS,
      government: GOVERNMENTS,
      policy: POLICIES,
      belief: BELIEFS,
      person: PEOPLE,
      treasure: TREASURES,
      pact: PACTS,
      promise: VOWS,
      law: LAWS,
      call: CALLS,
      fair: FAIRS,
      mission: MISSIONS,
      victory: VICTORIES,
      project: PROJECTS,
      moment: DILEMMAS,
      district: DISTRICTS,
      role: ROLES,
      governor: GOVERNORS,
    };
    for (const [kind, table] of Object.entries(tables))
      for (const id of Object.keys(table)) expect([...book.keys()]).toContain(`${kind}:${id}`);
    for (const e of ERAS) expect(book.has(`era:${e.id}`)).toBe(true);
    for (const kind of CRISIS_KINDS)
      for (const era of CRISIS_ERAS) expect(book.get(`crisis:${kind}-${era}`)!.sources).toHaveLength(1);
  });
  it('has no dead links or blank pages', () => {
    for (const e of book.values()) {
      expect(e.name && e.brief, e.id).toBeTruthy();
      for (const [label, to] of e.links)
        for (const id of to) expect(book.has(id), `${e.id} ${label} ${id}`).toBe(true);
    }
  });
  it('says nothing of power in a match from before power and climate change', () => {
    const old = buildBook('standard', false);
    for (const id of ['building:wind-farm', 'building:sea-walls', 'guide:power', 'law:carbon-tax'] as const) {
      expect(book.has(id)).toBe(true);
      expect(old.has(id)).toBe(false);
    }
    expect(book.get('building:factory')!.brief).toContain('needs 3 power');
    for (const e of old.values()) {
      if (e.id.startsWith('building:')) expect(e.brief, e.id).not.toMatch(/ power|carbon/);
      for (const [label, to] of e.links)
        for (const id of to) expect(old.has(id), `${e.id} ${label} ${id}`).toBe(true);
    }
  });
  it('says what is special about every country, and where that is known from', () => {
    for (const id of CIV_IDS) {
      const e = book.get(`civ:${id}`)!;
      const ability = ABILITIES[id];
      const said = abilityText(id);
      expect(said, id).toBeTruthy();
      expect(said, id).not.toMatch(/undefined|NaN/);
      expect(e.facts.some(([name, text]) => name === ability.name && text === said)).toBe(true);
      for (const source of ability.sources) expect(e.sources).toContain(source);
      const links = e.links.flatMap(([, to]) => to);
      expect(links).toContain(`unit:${ownUnit(id)}`);
      expect(links).toContain(`building:${ownBuilding(id)}`);
      expect(unitEdge(ownUnit(id)), id).toBeTruthy();
    }
  });
  it('says what every ruler brings in each quarter of the match', () => {
    for (const id of RULER_IDS) {
      const e = book.get(`ruler:${id}`)!;
      for (let n = 0; n < REIGNS; n++) {
        const said = reignText(id, n);
        expect(said, id).toMatch(/^[A-Z+].*\d/);
        expect(said, id).not.toMatch(/undefined|NaN|\.$/);
      }
      expect(e.facts.length, id).toBe(foundersOf(RULERS[id].civ).includes(id) ? 6 : 5);
      expect(book.get(`civ:${RULERS[id].civ}`)!.links.flatMap(([, to]) => to)).toContain(`ruler:${id}`);
    }
  });
  it('finds entries by name first, ignoring capitals and accents', () => {
    expect(search(book, 'ÁRCH')[0]!.name).toMatch(/^Arch/);
    expect(search(book, 'borders').some((e) => e.id.startsWith('guide:'))).toBe(true);
    expect(search(book, '  ')).toEqual([]);
    expect(search(book, 'zzzz')).toEqual([]);
  });
});

describe.each([
  ['the technology tree', null],
  ['a shuffled technology tree', shuffleTree(seededRng(7))],
])('%s', (_, order) => {
  const tree = layoutTree(order);
  it('gives every technology its own place, after everything it needs', () => {
    expect(tree.spots.size).toBe(TECH_IDS.length);
    const places = new Set<string>();
    for (const s of tree.spots.values()) {
      expect(s.row).toBeGreaterThanOrEqual(0);
      expect(s.row).toBeLessThan(tree.rows);
      places.add(`${s.col},${s.row}`);
      for (const n of needsOf(s.tech, order)) expect(tree.spots.get(n)!.col).toBeLessThan(s.col);
    }
    expect(places.size).toBe(TECH_IDS.length);
  });
  it('keeps eras apart', () => {
    for (const s of tree.spots.values()) {
      const era = tree.eras.find((e) => e.era === techDef(s.tech).era)!;
      expect(s.col >= era.from && s.col < era.from + era.width).toBe(true);
    }
  });
  it('is what the encyclopedia shows', () => {
    const book = buildBook('quick', true, order);
    for (const t of TECH_IDS) {
      const links = new Map(book.get(`tech:${t}`)!.links);
      expect(links.get('Needs') ?? []).toEqual(needsOf(t, order).map((n) => `tech:${n}`));
      for (const n of needsOf(t, order))
        expect(new Map(book.get(`tech:${n}`)!.links).get('Leads to')).toContain(`tech:${t}`);
    }
  });
  it('can always say what to study first for a far-off goal', () => {
    for (const goal of TECH_IDS) {
      const known = ['agriculture'] as const;
      const path = pathTo(goal, known, order);
      if (goal === 'agriculture') expect(path).toEqual([]);
      else {
        expect(path.at(-1)).toBe(goal);
        expect(path).toContain(firstStep(goal, known, 'standard', order));
      }
    }
  });
});

describe('catching up', () => {
  it('remembers the turn last seen, and starts again for a new match with the same name', () => {
    expect(visit('practice', 5)).toBe(5);
    expect(visit('practice', 9)).toBe(5);
    expect(visit('other', 40)).toBe(40);
    expect(visit('practice', 9)).toBe(9);
    expect(visit('practice', 1)).toBe(1);
  });
  it('lists only what is new, newest turn first and bad news first', () => {
    const s = newMatch();
    s.turn = 8;
    s.players[0]!.events = [
      { turn: 4, type: 'learned', tech: 'pottery' },
      { turn: 5, type: 'learned', tech: 'mining' },
      { turn: 7, type: 'era', era: 1 },
      { turn: 7, type: 'covered' },
    ] satisfies GameEvent[];
    const v = viewFor(s, 0);
    const news = newsSince(v, 5);
    expect(news.map((t) => t.turn)).toEqual([7, 5]);
    expect(news[0]!.items.map((n) => n.tone)).toEqual(['bad', 'good']);
    expect(newEra(v, 7)).toBe(1);
    expect(newEra(v, 8)).toBeNull();
  });
});

describe('tips', () => {
  it('walks a new player through their first turn', () => {
    const s = newMatch();
    const read: string[] = [];
    const settler = Object.values(s.units).find((u) => u.owner === 0 && u.type === 'settler')!;
    const now = (unit?: string, ready = false) => {
      const view = viewFor(s, 0);
      const m = { view, unit: view.units.find((u) => u.id === unit), ready };
      read.push(...learned(m, read));
      return tipFor(m, read)?.id;
    };
    expect(now(settler.id)).toBe('welcome');
    read.push('welcome');
    expect(now(settler.id)).toBe('found');
    applyAction(s, 0, 1, { type: 'order', unit: settler.id, order: { do: 'found' } });
    expect(now(settler.id)).toBe('research');
    applyAction(s, 0, 1, { type: 'research', tech: 'mining' });
    const scout = Object.values(s.units).find((u) => u.owner === 0 && u.type === 'scout')!;
    expect(now(scout.id)).toBe('move');
    applyAction(s, 0, 1, { type: 'order', unit: scout.id, order: { do: 'move', to: scout.at + 1 } });
    expect(now(undefined, true)).toBe('end');
    applyAction(s, 0, 1, { type: 'confirm' });
    expect(now(undefined, true)).toBeUndefined();
    for (let step = nextStep(s); step && s.turn === 1; step = nextStep(s)) runStep(s, step, seededRng(1));
    expect(now()).toBe('produce');
  });
  it('has separate ids and survives damaged notes', () => {
    expect(new Set(TIPS.map((t) => t.id)).size).toBe(TIPS.length);
    localStorage.setItem('strata.tips', '{"oops":1}');
    expect(readTips()).toEqual([]);
    localStorage.setItem('strata.tips', 'not json');
    expect(readTips()).toEqual([]);
  });
});

describe('feats and goals', () => {
  it('says what every feat takes, for one and for many', () => {
    for (const [feat] of [...Object.values(TASKS), ...Object.values(AIMS).map((a) => [a.feat] as const)])
      for (const n of [1, 3]) {
        const text = featText(feat, n);
        expect(text, feat).toMatch(n === 1 ? /^[A-Z]/ : /^[A-Z].*3/);
        expect(text, feat).not.toMatch(/undefined|#/);
      }
    expect(featText('coasts', 1)).toBe('Have a city beside the sea');
    expect(featText('building:armoury', 2)).toBe('Have an Armoury in 2 cities');
    expect(featText('unit:spearman', 1)).toBe('Have a Spearman or better');
    expect(featText('land:farm', 4)).toBe('Have 4 farms');
  });
  it('names every great deed, before and after it is done', () => {
    const view = viewFor(newMatch(), 0);
    const of: Partial<Record<GloryId, string>> = {
      wonder: 'stonehenge',
      project: 'mars',
      goal: 'realm',
      landmark: Object.keys(NATURAL_WONDERS)[0]!,
      person: Object.keys(PEOPLE)[0]!,
      ally: Object.keys(TOWNS)[0]!,
      treasure: Object.keys(TREASURES)[0]!,
      pact: 'alliance:2',
      mission: Object.keys(MISSIONS)[0]!,
      conquest: 'Rome',
    };
    for (const id of GLORY_IDS) {
      expect(gloryRule(id, 'blitz'), id).toMatch(/^[A-Z][^#]+$/);
      const text = gloryText({ id, of: of[id] ?? '1' }, view);
      expect(text, id).toMatch(/^[A-Z][^#]+$/);
      expect(text, id).not.toMatch(/undefined|NaN/);
    }
  });
  it('asks for a strength until there are enough', () => {
    const s = newMatch();
    expect(ageNeeds(viewFor(s, 0))).toBe(false);
    s.players[0]!.society.age = { kind: 'renewal', era: 1, focus: [] };
    applyAction(s, 0, 1, { type: 'focus', focus: 'arts', on: true });
    expect(ageNeeds(viewFor(s, 0))).toBe(true);
    applyAction(s, 0, 1, { type: 'focus', focus: 'trade', on: true });
    expect(ageNeeds(viewFor(s, 0))).toBe(false);
  });
  it('points at goals on offer until one is chosen', () => {
    const s = newMatch();
    expect(aimNeeds(viewFor(s, 0))).toBe(false);
    Object.assign(s.players[0]!.feats, { stage: 0, offer: ['realm', 'laws', 'victories'] });
    expect(aimNeeds(viewFor(s, 0))).toBe(true);
    applyAction(s, 0, 1, { type: 'aim', aim: 'laws' });
    expect(aimNeeds(viewFor(s, 0))).toBe(false);
  });
});

describe('choosing the next ruler', () => {
  it('asks only when the succession is near, until someone is chosen', () => {
    const s = newMatch();
    const [last] = successionTurns(s.turnLimit);
    const needs = (turn: number) => {
      s.turn = turn;
      return heirNeeds(viewFor(s, 0));
    };
    expect(needs(1)).toBe(false);
    expect(needs(last! - heirNotice(s.speed))).toBe(false);
    expect(needs(last! - heirNotice(s.speed) + 1)).toBe(true);
    expect(undecided(viewFor(s, 0)).join()).not.toContain('next ruler');
    expect(needs(last!)).toBe(true);
    expect(undecided(viewFor(s, 0)).join()).toContain('next ruler');
    const ruler = heirsOf(s.players[0]!.civ, s.players[0]!.society.reigns)[1]!;
    applyAction(s, 0, s.turn, { type: 'heir', ruler });
    expect(heirNeeds(viewFor(s, 0))).toBe(false);
    expect(undecided(viewFor(s, 0)).join()).not.toContain('next ruler');
  });
});

describe('events from history', () => {
  const during = (turn: number) => {
    const s = newMatch();
    s.turn = turn;
    s.players[0]!.fate.open = { id: 'comet', era: 0, city: 'Rome', until: 40, answer: null, paid: 0 };
    return s;
  };
  it('wait for an answer until there is one, and warn on the last turn', () => {
    const s = during(39);
    const warned = () => undecided(viewFor(s, 0)).filter((t) => t.includes('A comet in the sky'));
    expect(momentNeeds(viewFor(s, 0))).toBe(true);
    expect(warned()).toEqual([]);
    s.turn = 40;
    expect(warned()).toEqual([
      'This is the last turn to decide: A comet in the sky. If you do not, this happens: let it pass.',
    ]);
    s.players[0]!.fate.open!.answer = 'wait';
    expect(momentNeeds(viewFor(s, 0))).toBe(false);
    expect(warned()).toEqual([]);
  });
  it('ask nothing more of a country that has fallen', () => {
    const s = during(39);
    s.players[0]!.alive = false;
    expect(momentNeeds(viewFor(s, 0))).toBe(false);
  });
  it('spell every name as it is, whatever is in it', () => {
    const s = newMatch();
    s.players[1]!.kind = 'human';
    for (const name of ['A$$AP', 'Ca$&', "$'x"]) {
      s.players[1]!.name = name;
      const where = { city: name, seat: 1 };
      expect(inPlace('In {city}, near {rival}.', where, viewFor(s, 0))).toContain(`In ${name}, near ${name}`);
    }
  });
  it('have news and a full page for every answer', () => {
    const view = viewFor(newMatch(), 0);
    const texts = DILEMMA_IDS.flatMap((dilemma) =>
      answersOf(dilemma).flatMap((answer) => {
        const e = { turn: 1, dilemma, answer, era: DILEMMAS[dilemma].eras[0], city: 'Rome', seat: 1 };
        const later = DILEMMAS[dilemma].answers[answer]!.later;
        return [
          newsFor({ ...e, type: 'dilemma-settled' }, view),
          ...(later ? [newsFor({ ...e, type: 'dilemma-back', twice: true }, view)] : []),
        ].map((n) => n!.text);
      }),
    );
    for (const id of DILEMMA_IDS)
      for (const [name, value] of buildBook().get(`moment:${id}`)!.facts) texts.push(`${name}: ${value}`);
    for (const t of texts) expect(t).not.toMatch(/undefined|NaN|[{}]|\.\.|\(\)|^[a-z]/);
  });
});

describe('fairs and games', () => {
  it('asks once as an event begins, and again on its last turn if nothing was given', () => {
    const s = newMatch();
    const settler = Object.values(s.units).find((u) => u.owner === 0 && u.type === 'settler')!;
    applyAction(s, 0, 1, { type: 'order', unit: settler.id, order: { do: 'found' } });
    applyAction(s, 0, 1, { type: 'confirm' });
    for (let step = nextStep(s); step && s.turn === 1; step = nextStep(s)) runStep(s, step, seededRng(1));
    s.fairs.open = {
      fair: 'olympia',
      since: 2,
      until: 4,
      base: [10, 10, 10, 10, 10],
      work: [0, 0, 0, 0, 0],
    };
    expect(fairNeeds(viewFor(s, 0))).toBe(true);
    applyAction(s, 0, 2, { type: 'give', share: 10 });
    expect(fairNeeds(viewFor(s, 0))).toBe(false);
    applyAction(s, 0, 2, { type: 'give', share: 0 });
    s.turn = 3;
    expect(fairNeeds(viewFor(s, 0))).toBe(false);
    s.turn = 4;
    // One turn cannot win a medal from nothing, but it can finish one.
    expect(fairNeeds(viewFor(s, 0))).toBe(false);
    const { bronze } = viewFor(s, 0).fairs.now!.marks;
    s.fairs.open.work[0] = bronze - 0.5;
    expect(fairNeeds(viewFor(s, 0))).toBe(true);
    s.fairs.open.work[0] = bronze;
    expect(fairNeeds(viewFor(s, 0))).toBe(false);
  });
});

describe('small things', () => {
  it('ignores settings it does not understand', () => {
    expect(cleanSettings(null)).toEqual(DEFAULTS);
    expect(cleanSettings({ text: 'constructor', calm: 'yes', contrast: true })).toEqual({
      ...DEFAULTS,
      contrast: true,
    });
  });
  it('writes the time left the way people say it', () => {
    const at = (minutes: number) => timeLeft(minutes * 60_000, 0);
    expect(timeLeft(null, 0)).toBeNull();
    expect([at(720), at(150), at(59.5), at(0), at(-5)]).toEqual([
      '12 h',
      '2 h 30 min',
      '1 h',
      '0:00',
      '0:00',
    ]);
    expect([at(10), at(9.98), at(1.1), at(0.05)]).toEqual(['10 min', '9:59', '1:06', '0:03']);
  });
  it('never asks a small town, or a city about to become one, what to make', () => {
    const s = newMatch();
    const id = 'town';
    for (const u of Object.values(s.units)) if (u.owner === 0) u.order = { do: 'fortify' };
    s.players[0]!.research = 'mining';
    s.cities[id] = {
      ...{ id: id, name: 'Ostia', owner: 0, at: 500, size: 2, hp: 100, food: 0, culture: 0, claimed: 0 },
      ...{ making: null, queue: [], plots: {}, stock: {}, buildings: [], wonders: [], people: [] },
      ...{ specialists: {}, trade: null, route: null, followers: {}, small: null, drift: null },
    };
    s.players[0]!.known[500] = { city: { id: id, name: 'Ostia', owner: 0, size: 2, hp: 100, maxHp: 100 } };
    const asked = () => undecided(viewFor(s, 0)).join(' ').includes('Ostia');
    expect(asked()).toBe(true);
    s.players[0]!.plan.roles[id] = { to: 'farming', gold: 0 };
    expect(asked()).toBe(false);
    s.players[0]!.plan.roles = {};
    s.cities[id]!.small = { role: 'farming', from: 1 };
    s.players[0]!.known[500] = {
      city: { id, name: 'Ostia', owner: 0, size: 2, hp: 100, maxHp: 100, small: 'farming' },
    };
    expect(asked()).toBe(false);
  });
  it('says what is still undecided before a turn ends early', () => {
    const s = newMatch();
    expect(undecided(viewFor(s, 0))).toHaveLength(2);
    applyAction(s, 0, 1, { type: 'research', tech: 'mining' });
    for (const u of Object.values(s.units))
      if (u.owner === 0) applyAction(s, 0, 1, { type: 'order', unit: u.id, order: { do: 'wait' } });
    expect(undecided(viewFor(s, 0))).toEqual([]);
  });
  it('points at an offer, a vote and an idle spy, each until it was looked at', () => {
    const s = newMatch();
    for (const p of s.players) p.met = [0, 1, 2, 3, 4].filter((o) => o !== p.seat);
    expect(rivalNeeds(viewFor(s, 0), [])).toBeNull();
    s.turn = 240;
    s.players[0]!.proposals = { 2: { give: { ...noTerms(), gold: 9 }, take: noTerms(), pacts: [] } };
    s.players[0]!.spies = [
      { id: 'a', skill: 0, city: null, mission: null, due: null, next: null, report: null },
    ];
    const keys: string[] = [];
    for (let need = rivalNeeds(viewFor(s, 0), keys); need; need = rivalNeeds(viewFor(s, 0), keys))
      keys.push(need.key);
    expect(keys).toEqual(['offer:2', 'vote', 'spies']);
    const left = undecided(viewFor(s, 0)).join(' ');
    expect(left).toContain('runs out when this turn ends');
    expect(left).toContain('World Council');
    expect(applyAction(s, 0, 240, { type: 'accept', seat: 2, on: true }).ok).toBe(true);
    expect(rivalNeeds(viewFor(s, 0), [])!.key).toBe('vote');
  });
  it('has news for everything that happens in a crisis', () => {
    const view = viewFor(newMatch(), 0);
    const counts = { all: 3, good: 2, abroad: 1 };
    const events = [
      ...CRISIS_KINDS.flatMap((kind) =>
        CRISIS_ERAS.flatMap((era): Untimed[] => [
          { type: 'crisis-omen', kind, era, starts: 20 },
          { type: 'crisis', kind, era, healers: 2 },
          { type: 'crisis-over', kind, era, grade: 'well', ...counts },
          { type: 'crisis-over', kind, era, grade: null, all: 0, good: 0, abroad: 0 },
        ]),
      ),
      ...(['start', 'trade', 'near'] as const).map(
        (by): Untimed => ({ type: 'sick', city: 'Rome', at: 5, by }),
      ),
      { type: 'recovered', city: 'Rome', at: 5, lost: 1, help: [1] },
      { type: 'healed', city: 'Rome', at: 5, seat: 1 },
      { type: 'folk-home', city: 'Rome', at: 5, size: 2, gold: 40 },
      { type: 'folk-guided', at: 5 },
      { type: 'folk-missed', poor: true },
      { type: 'folk-missed', poor: false },
      { type: 'folk-stripped', what: 'farm', at: 5 },
      { type: 'folk-risen', at: 5 },
    ] satisfies Untimed[];
    for (const e of events) {
      const item = newsFor({ turn: 1, ...e } as GameEvent, view)!;
      expect(item.text, e.type).toMatch(/^[A-Z0-9].*[.]$/);
      expect(item.text, e.type).not.toMatch(/undefined|NaN|\.\./);
    }
    const over = newsFor(
      { turn: 1, type: 'crisis-over', kind: 'plague', era: 1, grade: 'well', ...counts },
      view,
    )!;
    expect(over).toMatchObject({ tone: 'good' });
    expect(over.text).toContain('2 of 3 cities that fell ill came through without losing anyone.');
  });
  it('warns before a people that nobody helped takes up arms', () => {
    const view = viewFor(newMatch(), 0);
    const u = { ...view.units[0]!, id: 'folk', type: 'migrants' as const, owner: 100 };
    const folk = { patience: 1, waiting: true, guide: 2, host: 'c1', price: 10 };
    const seen = (more: object) =>
      undecided({ ...view, units: [{ ...u, folk: { ...folk, ...more } }] }).join(' ');
    expect(seen({})).toContain('take up arms');
    expect(seen({ patience: 2 })).not.toContain('take up arms');
  });
  it('has news for every disaster, before and after it strikes', () => {
    const view = viewFor(newMatch(), 0);
    for (const kind of DISASTER_KINDS) {
      const coming = newsFor({ turn: 1, type: 'disaster-coming', kind, at: 5, strikes: 2 }, view)!;
      expect(coming).toMatchObject({ tone: 'bad', at: 5 });
      expect(coming.text).toMatch(/expected when turn 2 ends/);
      const text = (hurt: number, land: number, soil: number, cities: string[]) =>
        newsFor({ turn: 1, type: 'disaster', kind, at: 5, tiles: [5], hurt, land, soil, cities }, view)!;
      expect(text(0, 0, 0, []).text).toMatch(/you lost nothing\.$/);
      expect(text(1, 2, 0, ['Rome']).text).toMatch(/Rome suffered, 1 of your units was hurt and 2 /);
      expect(text(0, 0, 3, [])).toMatchObject({ tone: 'good' });
    }
  });
  it('points at votes on rules and calls to join forces, and not at a vote that was promised', () => {
    const s = newMatch();
    for (const p of s.players) p.met = [0, 1, 2, 3, 4].filter((o) => o !== p.seat);
    s.turn = 150;
    s.laws.agenda = { turn: 150, laws: ['free-trade', 'heritage'] };
    s.coalitions = [{ against: 3, why: 'nuke', since: 149, until: 150, formed: false, members: [2] }];
    expect(rivalNeeds(viewFor(s, 0), [])!.key).toBe('laws');
    expect(rivalNeeds(viewFor(s, 0), ['laws'])!.key).toBe('call:3');
    expect(rivalNeeds(viewFor(s, 0), ['laws', 'call:3'])).toBeNull();
    expect(undecided(viewFor(s, 0)).join(' ')).toMatch(
      /Free trade.*World heritage.*last turn to join forces/,
    );
    // A vote sold this turn is already promised.
    s.players[0]!.proposals = {
      1: { give: { ...noTerms(), gold: 9 }, take: { ...noTerms(), vows: ['no:heritage'] }, pacts: [] },
    };
    expect(applyAction(s, 0, 150, { type: 'accept', seat: 1, on: true }).ok).toBe(true);
    expect(lawsOpen(viewFor(s, 0))).toEqual(['free-trade']);
    s.players[0]!.plan.accept = {};
    s.players[0]!.proposals = {};
    s.vows = [{ by: 0, to: 1, what: 'yes:free-trade', since: 140, until: 150 }];
    applyAction(s, 0, 150, { type: 'law-vote', law: 'heritage', yes: false });
    applyAction(s, 0, 150, { type: 'coalition', against: 3, on: true });
    expect(rivalNeeds(viewFor(s, 0), [])).toBeNull();
  });
  it('has news for feats, goals and everything that can happen between countries', () => {
    const seat = 1;
    const place = { city: 'Rome', at: 5 };
    const events = [
      { type: 'deal-offer', seat },
      { type: 'deal', seat },
      { type: 'deal-refused', seat },
      { type: 'deal-failed', seat },
      { type: 'deal-broken', seat, byMe: true },
      { type: 'pact', pact: 'alliance', seat },
      { type: 'pact-ending', pact: 'borders', seat, byMe: false, until: 9 },
      { type: 'pact-ended', pact: 'truce', seat },
      { type: 'ally-war', ally: 2, seat },
      { type: 'spy-new' },
      { type: 'spy-home', city: '' },
      { type: 'spy-done', mission: 'plans', ...place, tech: 'mining' },
      { type: 'spy-done', mission: 'gold', ...place, amount: 0 },
      { type: 'spy-failed', mission: 'gold', ...place, caught: true },
      { type: 'spied', mission: 'sabotage', ...place, worked: true, amount: 4, item: 'unit:warrior' },
      { type: 'spied', mission: 'gold', ...place, worked: false, seat },
      { type: 'project', project: 'mars', seat: null, lands: 80 },
      { type: 'project', project: 'moon', seat: 0, ...place },
      { type: 'ship-lost', seat: null },
      { type: 'favourite', by: 0, of: 1, on: true },
      { type: 'council', leader: null, again: false },
      { type: 'council', leader: 1, again: true },
      { type: 'raid-deal', at: 5, gold: 20, until: 9 },
      { type: 'raid-deal', at: 5, gold: 20, until: 9, seat },
      { type: 'raid-refused', at: 5, gone: true },
      { type: 'raid-refused', at: 5, gone: false },
      { type: 'raid-over', at: 5, why: 'time' },
      { type: 'raid-over', at: 5, why: 'gone' },
      { type: 'raid-over', at: 5, why: 'time', seat },
      { type: 'raid-over', at: 5, why: 'early', seat },
      { type: 'raid-over', at: 5, why: 'gone', seat },
      { type: 'camp-cleared', gold: 9, at: 5, by: seat },
      { type: 'plundered', to: 'Ostia', gold: 9, ...place },
      { type: 'pillaged', what: 'farm', at: 5, sea: true },
      { type: 'hired', unit: 'archer', until: 9, ...place },
      { type: 'hire-failed', unit: 'archer', city: 'Rome', gold: 9 },
      { type: 'hire-over', unit: 'archer', at: 5 },
      { type: 'unpaid', what: 'company', gold: 9 },
      { type: 'company', good: 'tea', seat: 0, ...place },
      { type: 'company', good: 'tea', seat },
      { type: 'company-failed', good: 'gems', gold: 100 },
      { type: 'company-grew', good: 'gems', size: 2, at: 5 },
      { type: 'company-idle', good: 'furs', at: 5 },
      { type: 'company-fled', good: 'silk', shrank: true, ...place },
      { type: 'monopoly', good: 'silk', seat: 0, on: true },
      { type: 'monopoly', good: 'silk', seat: 0, on: false },
      { type: 'monopoly', good: 'silk', seat, on: true },
      { type: 'unpaid', what: 'stay', unit: 'archer', gold: 9 },
      { type: 'unpaid', what: 'raiders', gold: 9 },
      { type: 'unpaid', what: 'city', city: 'Rome', gold: 90 },
      { type: 'unpaid', what: 'park', city: 'Rome', gold: 90 },
      { type: 'joined-city', from: seat, to: 0, ...place },
      { type: 'joined-city', from: 0, to: seat, ...place },
      { type: 'drift', owner: 0, to: seat, on: true, turns: 5, ...place },
      { type: 'drift', owner: 0, to: seat, on: false, ...place },
      { type: 'drift', owner: seat, to: 0, on: true, ...place },
      { type: 'drift', owner: seat, to: 0, on: false, ...place },
      { type: 'park', tiles: 4, ...place },
      { type: 'park-failed', ...place },
      { type: 'role', role: 'mining', ...place },
      { type: 'role', role: null, ...place },
      { type: 'role', role: null, free: true, ...place },
      { type: 'governor', governor: 'judge', news: 'rank', rank: 1, ...place },
      { type: 'governor', governor: 'poet', news: 'home' },
      { type: 'head-start' as const, techs: ['sailing'] as TechId[] },
      { type: 'head-start' as const, techs: ['sailing', 'mining', 'flight'] as TechId[] },
      { type: 'head-start' as const, techs: ['sailing', 'mining', 'flight', 'radio'] as TechId[] },
      { type: 'heirs', on: 75 },
      { type: 'ruler', seat: 0, ruler: 'trajan', was: 'augustus' },
      { type: 'ruler', seat, ruler: 'solon' },
      {
        type: 'glory' as const,
        glories: [
          { id: 'camp', of: '7', fame: 1 },
          { id: 'realm', of: '0', fame: 2 },
        ] as { id: GloryId; of: string; fame: number }[],
      },
      { type: 'age', seat: 1, kind: 'dark', era: 3 },
      { type: 'age', seat: 1, kind: 'steady', era: 3 },
      { type: 'age', seat: 0, kind: 'renewal', era: 3 },
      { type: 'aim-offer' },
      { type: 'aim-missed', aim: 'shores' },
      { type: 'fair-open', fair: 'olympia', until: 57 },
      { type: 'fair-over', fair: 'olympia', medal: null },
      { type: 'fair-over', fair: 'olympia', medal: 'gold', winner: 0 },
      { type: 'fair-over', fair: 'expo', medal: 'bronze', winner: 1 },
      { type: 'fair-over', fair: 'expo', medal: null, winner: null },
      { type: 'agenda', laws: ['free-trade', 'no-nukes'] as LawId[], on: 90 },
      { type: 'law', law: 'relief', repeal: false, passed: true },
      { type: 'law', law: 'relief', repeal: true, passed: false },
      { type: 'call', against: 1, why: 'capital', until: 90, victim: 0, city: 'Rome' },
      { type: 'call', against: 0, why: 'nuke', until: 90 },
      { type: 'joined', seat: 1, against: 0, on: true },
      { type: 'joined', seat: 0, against: 1, on: false },
      ...(['formed', 'lapsed', 'won', 'failed'] as const).flatMap((end) => [
        { type: 'coalition' as const, against: 1, end, mine: true, gold: 300 },
        { type: 'coalition' as const, against: 0, end, mine: false },
      ]),
      { type: 'promise', by: 1, to: 0, what: 'yes:free-trade', kept: true },
      { type: 'promise', by: 0, to: 1, what: 'elect:1', kept: false },
    ] as const;
    const view = viewFor(newMatch(), 0);
    for (const e of events) {
      const { text } = newsFor({ ...e, turn: 1 }, view)!;
      expect(text, e.type).toMatch(/^[A-Z].*\.$/);
      expect(text, e.type).not.toMatch(/undefined|null|NaN/);
    }
  });
});

describe('bots in the news', () => {
  it('go by their country, because a new ruler gives them another name', () => {
    const s = createMatch(
      {
        speed: 'standard',
        seats: [
          { kind: 'human', name: 'Ann', civ: 'egypt' },
          { kind: 'bot', name: '', civ: 'ottomans' },
          { kind: 'human', name: 'Ben', civ: 'rome' },
        ],
      },
      seededRng(4),
    );
    for (const p of s.players) p.met = [0, 1, 2, 3, 4].filter((o) => o !== p.seat);
    const view = viewFor(s, 0);
    const war = (seat: number) => newsFor({ turn: 1, type: 'war', seat, byMe: false }, view)!.text;
    expect(war(1)).toMatch(/^The Ottoman Empire declared war/);
    expect(war(2)).toMatch(/^Ben \(Rome\) declared war/);
    expect(newsFor({ turn: 1, type: 'peace', seat: 1 }, view)!.text).toBe(
      'You are at peace with the Ottoman Empire.',
    );
  });
});

describe('how long a match takes', () => {
  it('is told in turns, hours and days', () => {
    expect(lengthText(100)).toBe('About 3 to 5 hours of play, or 5 to 10 days at 10 to 20 turns a day');
    expect(lengthText(300)).toBe('About 10 to 15 hours of play, or 2 to 4 weeks at 10 to 20 turns a day');
  });
  it('is only a guess, and stops being one when the match takes longer', () => {
    const wins = ['science' as const];
    expect(turnText(12, 160)).toBe('Turn 12 of about 160');
    expect(turnText(161, 160)).toBe('Turn 161');
    expect(toGoText({ turn: 141, turnLimit: 160, wins })).toMatch(/about 20 more, or 40 to 60 minutes/);
    expect(toGoText({ turn: 161, turnLimit: 160, wins })).toMatch(/longer than most/);
    expect(toGoText({ turn: 12, turnLimit: 160, wins: ['culture'] })).toMatch(/Nobody can say/);
  });
});

describe('the rules of a match', () => {
  const odd = {
    era: 3,
    nukes: false,
    raiders: true,
    shuffled: true,
    homes: true,
    power: true,
    crises: false,
  };
  it('are told in full, and only where they differ from usual', () => {
    expect(rulesText(DEFAULT_RULES, 160)).toEqual([]);
    const said = rulesText(odd, 160);
    expect(said).toHaveLength(7);
    expect(said.join(' ')).toMatch(/Renaissance Era, on turn 55\. That leaves about 106 turns.*fair/);
  });
  it('say what each level of power gives', () => {
    for (const level of [0, 1, 2, 3, 4] as const)
      for (const era of ERAS.keys()) expect(powerText({ level, era })).not.toMatch(/undefined|NaN|\.$/);
  });
  it('tell of countries that rise and fall', () => {
    const s = createMatch(
      {
        speed: 'blitz',
        seats: [{ kind: 'human', name: 'Ann', civ: 'rome' }],
        world: { type: 'earth', size: 'small' },
        rules: { ...DEFAULT_RULES, power: true },
      },
      seededRng(2),
    );
    const view = viewFor(s, 0);
    const other = view.players.find((p) => p.seat)!;
    const news = (seat: number, from: 1 | 4, to: 1 | 4) =>
      newsFor({ type: 'power', turn: 12, seat, from, to }, view)!;
    expect(news(0, 1, 4)).toMatchObject({ tone: 'good', text: expect.stringMatching(/a superpower/) });
    expect(news(0, 4, 1)).toMatchObject({
      tone: 'bad',
      text: expect.stringMatching(/a local power.*leaving/),
    });
    expect(news(other.seat, 1, 4).text).toMatch(/ is now a superpower\.$/);
    expect(news(other.seat, 4, 1).text).toMatch(/ is no longer a superpower\.$/);
  });
});
