import {
  applyAction,
  BELIEFS,
  BUILDINGS,
  CIVS,
  createMatch,
  ERAS,
  type GameEvent,
  GOVERNMENTS,
  IMPROVEMENTS,
  NATURAL_WONDERS,
  nextStep,
  PEOPLE,
  POLICIES,
  RESOURCES,
  runStep,
  seededRng,
  TECH_IDS,
  TECHS,
  TOWNS,
  TREASURES,
  techDef,
  UNITS,
  viewFor,
  WONDERS,
} from '@strata/engine';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildBook, search } from '../src/guide/book.ts';
import { newEra, newsSince, visit } from '../src/guide/recap.ts';
import { learned, readTips, TIPS, tipFor } from '../src/guide/tips.ts';
import { firstStep, layoutTree, pathTo } from '../src/guide/tree.ts';
import { timeLeft } from '../src/screens/game/shared.ts';
import { undecided } from '../src/screens/game/undecided.ts';
import { cleanSettings, DEFAULTS } from '../src/settings.ts';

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
      civ: CIVS,
      natural: NATURAL_WONDERS,
      town: TOWNS,
      government: GOVERNMENTS,
      policy: POLICIES,
      belief: BELIEFS,
      person: PEOPLE,
      treasure: TREASURES,
    };
    for (const [kind, table] of Object.entries(tables))
      for (const id of Object.keys(table)) expect([...book.keys()]).toContain(`${kind}:${id}`);
    for (const e of ERAS) expect(book.has(`era:${e.id}`)).toBe(true);
  });
  it('has no dead links or blank pages', () => {
    for (const e of book.values()) {
      expect(e.name && e.brief, e.id).toBeTruthy();
      for (const [label, to] of e.links)
        for (const id of to) expect(book.has(id), `${e.id} ${label} ${id}`).toBe(true);
    }
  });
  it('finds entries by name first, ignoring capitals and accents', () => {
    expect(search(book, 'ÁRCH')[0]!.name).toMatch(/^Arch/);
    expect(search(book, 'borders').some((e) => e.id.startsWith('guide:'))).toBe(true);
    expect(search(book, '  ')).toEqual([]);
    expect(search(book, 'zzzz')).toEqual([]);
  });
});

describe('the technology tree', () => {
  const tree = layoutTree();
  it('gives every technology its own place, after everything it needs', () => {
    expect(tree.spots.size).toBe(TECH_IDS.length);
    const places = new Set<string>();
    for (const s of tree.spots.values()) {
      expect(s.row).toBeGreaterThanOrEqual(0);
      expect(s.row).toBeLessThan(tree.rows);
      places.add(`${s.col},${s.row}`);
      for (const n of techDef(s.tech).needs) expect(tree.spots.get(n)!.col).toBeLessThan(s.col);
    }
    expect(places.size).toBe(TECH_IDS.length);
  });
  it('keeps eras apart', () => {
    for (const s of tree.spots.values()) {
      const era = tree.eras.find((e) => e.era === techDef(s.tech).era)!;
      expect(s.col >= era.from && s.col < era.from + era.width).toBe(true);
    }
  });
  it('can always say what to study first for a far-off goal', () => {
    for (const goal of TECH_IDS) {
      const known = ['agriculture'] as const;
      const path = pathTo(goal, known);
      if (goal === 'agriculture') expect(path).toEqual([]);
      else {
        expect(path.at(-1)).toBe(goal);
        expect(path).toContain(firstStep(goal, known, 'standard'));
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
      '0 min',
      '0 min',
    ]);
  });
  it('says what is still undecided before a turn ends early', () => {
    const s = newMatch();
    expect(undecided(viewFor(s, 0))).toHaveLength(2);
    applyAction(s, 0, 1, { type: 'research', tech: 'mining' });
    for (const u of Object.values(s.units))
      if (u.owner === 0) applyAction(s, 0, 1, { type: 'order', unit: u.id, order: { do: 'wait' } });
    expect(undecided(viewFor(s, 0))).toEqual([]);
  });
});
