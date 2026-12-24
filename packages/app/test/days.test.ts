import { describe, expect, it } from 'vitest';
import { dayOf, daysAway, lastDay, untilText } from '../src/online/days.ts';
import { nightNews } from '../src/online/Night.tsx';

describe('days away', () => {
  const now = new Date(2026, 11, 30, 15).getTime();
  it('run from the start of the first day to the end of the last', () => {
    const days = daysAway('2026-12-31', '2027-01-03', now)!;
    expect(days.from).toBe(new Date(2026, 11, 31).getTime());
    expect(days.to).toBe(new Date(2027, 0, 4).getTime());
    expect([dayOf(days.from), lastDay(days.to)]).toEqual(['2026-12-31', '2027-01-03']);
    expect(untilText(days.to)).toContain('3');
    expect(daysAway('2026-12-30', '2026-12-30', now)!.from).toBeLessThan(now);
  });
  it('must be complete, in order and not over', () => {
    for (const [first, last] of [
      ['', '2027-01-03'],
      ['2027-01-03', ''],
      ['2027-01-03', '2027-01-02'],
      ['2026-12-01', '2026-12-29'],
    ] as const)
      expect(daysAway(first, last, now)).toBeNull();
  });
});

it('tells players when a match night begins and ends', () => {
  const night = { id: 'x', minutes: 5, on: false, agreed: [0], asked: [1], until: 0 };
  expect(nightNews(null, night)).toBeNull();
  expect(nightNews(night, { ...night, on: true })).toContain('5 minutes');
  expect(nightNews({ ...night, on: true }, null)).toContain('12 hours');
  expect(nightNews(night, null)).toContain('called off');
});
