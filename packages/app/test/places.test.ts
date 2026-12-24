import {
  createMatch,
  type GameEvent,
  nextStep,
  PLACE_NAMES,
  runStep,
  seededRng,
  type View,
  viewFor,
} from '@strata/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { middleOf, placeLabels } from '../src/map/places.ts';
import { creditOf, nameOf } from '../src/screens/game/Places.tsx';
import { newsFor } from '../src/text.ts';

let view: View;
beforeAll(() => {
  const rng = seededRng(12);
  const s = createMatch({ speed: 'quick', seats: [] }, rng);
  while (s.turn < 25) runStep(s, nextStep(s)!, rng);
  view = viewFor(s, 0);
});

describe('names on the map', () => {
  it('are drawn for every place whose name is known, and for no other', () => {
    const named = view.places.filter((p) => p.name);
    expect(named.length).toBeGreaterThan(2);
    expect(
      placeLabels(view)
        .map((l) => l.text)
        .sort(),
    ).toEqual(named.map(nameOf).sort());
    for (const p of view.places) expect(p.tiles).toContain(middleOf(view, p));
  });

  it('say who found a place, as far as the player can know', () => {
    const at = { id: 'a', kind: 'river' as const, tiles: [5] };
    expect(creditOf(view, { ...at, name: 'Nile', by: 0, found: 3 })).toMatch(/^Your people .* turn 3$/);
    expect(creditOf(view, { ...at, name: 'Nile', found: 0 })).toMatch(/^Found before/);
    expect(creditOf(view, { ...at, name: 'Nile', real: true })).toMatch(/not met/);
    expect(creditOf(view, at)).toMatch(/^Named by a country you have not met/);
    expect(nameOf(at)).toBe('River');
  });

  it('appear in the news as they are called now', () => {
    const [first, second] = PLACE_NAMES.egypt.river as [string, string];
    const place = { id: 'a', kind: 'river' as const, tiles: [5], name: second, by: 0, found: 3 };
    const event: GameEvent = { turn: 3, type: 'place', place: 'a', kind: 'river', name: first, at: 5 };
    expect(newsFor(event, { ...view, places: [place] })!.text).toContain(`the ${second} River`);
    expect(newsFor(event, { ...view, places: [place] })!.text).not.toContain('Tap');
    const open = { ...place, options: [second, first] };
    expect(newsFor(event, { ...view, places: [open] })!.text).toContain('Tap');
  });
});
