import {
  type Advice,
  adviseFor,
  createMatch,
  nextStep,
  runStep,
  seededRng,
  type View,
  viewFor,
  type Warning,
} from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { buildReason, studyReasons, warningText } from '../src/guide/advice.ts';
import { whereTo } from '../src/screens/game/Advisor.tsx';

const BAD = /undefined|null|NaN|\[object|\b1 (tiles|turns|units|soldiers)\b/;

/** Everything the advisor would say, in full. */
function said(view: View, a: Advice): string[] {
  return [
    ...a.danger.flatMap((w) => Object.values(warningText(view, w))),
    ...a.build.flatMap((b) => {
      const city = view.cities.find((c) => c.id === b.city)!;
      return b.picks.flatMap((p) => p.reasons.map((r) => buildReason(city, p.item, r)));
    }),
    ...a.study.map((t) => studyReasons(t.reasons)),
  ];
}

describe('the advisor', () => {
  it('says everything in whole sentences, all through a match', () => {
    const rng = seededRng(6);
    const s = createMatch({ speed: 'blitz', seats: [] }, rng);
    const lines = new Set<string>();
    for (let step = nextStep(s); step; step = nextStep(s)) {
      if (step.do === 'bot' && step.seat === s.turn % 5 && s.turn % 4 === 0) {
        const view = viewFor(s, step.seat);
        const cities = view.cities.filter((c) => c.own).map((c) => c.id);
        for (const line of said(view, adviseFor(view, cities))) lines.add(line);
      }
      if (s.turn > 88) break;
      runStep(s, step, rng);
    }
    expect(lines.size).toBeGreaterThan(60);
    for (const line of lines) {
      expect(line).not.toMatch(BAD);
      expect(line.charAt(0)).toBe(line.charAt(0).toUpperCase());
    }
  }, 60_000);

  it('puts reasons of the same kind in one sentence', () => {
    expect(
      studyReasons([
        { for: 'building', id: 'library' },
        { for: 'building', id: 'market' },
        { for: 'head-start' },
      ]),
    ).toBe('Your cities can then build: Library or Market. You have already earned a head start on it.');
  });

  it('has words and a place to go for every warning', () => {
    const s = createMatch({ speed: 'standard', seats: [{ kind: 'human', name: 'Ann' }] }, seededRng(4));
    const view = viewFor(s, 0);
    const unit = view.units.find((u) => u.owner === 0)!.id;
    const all: Warning[] = [
      { level: 3, kind: 'enemies', cities: ['c'], at: 1, count: 1, strongest: 'archer', exposed: true },
      { level: 2, kind: 'enemies', cities: ['c', 'd'], at: 1, count: 2, strongest: 'archer', exposed: false },
      { level: 2, kind: 'ships', city: 'c', at: 1, count: 2, pirates: true },
      { level: 1, kind: 'camp', city: 'c', at: 1, away: 1 },
      { level: 1, kind: 'unguarded', cities: ['a', 'b', 'c', 'd'], at: 1 },
      { level: 2, kind: 'alone', units: [unit], at: 1 },
      { level: 2, kind: 'alone', units: [unit, unit], at: 1 },
      { level: 2, kind: 'wounded', unit, at: 1 },
      { level: 3, kind: 'fallout', units: [unit], at: 1 },
      { level: 3, kind: 'disaster', disaster: 'flood', strikes: 1, units: [unit], cities: ['c'], at: 1 },
      { level: 2, kind: 'leaving', city: 'c', at: 1, to: 1, turns: 1 },
      { level: 1, kind: 'unhappy', city: 'c', at: 1, mood: 'unrest' },
      { level: 3, kind: 'plague', city: 'c', at: 1 },
      { level: 1, kind: 'crisis', crisis: 'plague', era: 1, starts: 9 },
      { level: 2, kind: 'folk', unit, at: 1, patience: 1 },
      { level: 2, kind: 'sea', tiles: 1, at: 1, rises: 4 },
      { level: 3, kind: 'broke', turns: 0 },
      { level: 3, kind: 'winning', seat: 1, how: 'science', lands: 9 },
      { level: 1, kind: 'winning', seat: 1, how: 'science' },
      { level: 2, kind: 'winning', seat: 1, how: 'culture' },
      { level: 2, kind: 'winning', seat: 1, how: 'diplomacy' },
      { level: 1, kind: 'treaty', seat: 1, pact: 'truce', until: 2 },
      { level: 1, kind: 'treaty', seat: 1, pact: 'alliance', until: 2 },
    ];
    for (const w of all) {
      const { title, advice } = warningText(view, w);
      expect(`${title} ${advice}`, w.kind).not.toMatch(BAD);
      expect(advice.endsWith('.'), w.kind).toBe(true);
      expect(whereTo(view, w), w.kind).toBeTruthy();
    }
  });
});
