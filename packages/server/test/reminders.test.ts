import { TURN_LIMIT_MS } from '@strata/engine';
import type { Summary } from '@strata/match';
import { describe, expect, it } from 'vitest';
import {
  type Choices,
  DEFAULT_CHOICES,
  type Heard,
  plan,
  readAlertChange,
  readChoices,
} from '../src/reminders.ts';

const HOUR = 3_600_000;
const at = (time: string) => Date.parse(`2026-06-10T${time}Z`);
const NEW: Heard = { about: null, since: 0, last: 0 };
const match = (over: Partial<Summary> = {}): Summary => ({
  id: 'aaaaaaaaaaaa',
  seat: 0,
  status: 'playing',
  speed: 'quick',
  players: ['Ann', 'Ben', 'Cat'],
  turn: 7,
  turnLimit: 160,
  yourMove: true,
  away: false,
  deadline: at('09:00') + TURN_LIMIT_MS,
  ...over,
});

/** Follows the plan the way the server's alarm does, and lists what was sent and when. */
function follow(s: Summary, choices: Choices, start: number, heard = NEW) {
  const sent: { hour: number; title: string; body: string }[] = [];
  let now: number | null = start;
  for (let i = 0; now !== null; i++) {
    if (i > 50) throw new Error('The reminders never stop');
    const step = plan(s, heard, choices, now);
    if (step.note) sent.push({ hour: (now - start) / HOUR, ...step.note });
    if (step.next !== null) expect(step.next).toBeGreaterThan(now);
    heard = step.heard;
    now = step.next;
  }
  return { sent, heard };
}
const hours = (r: { sent: { hour: number }[] }) => r.sent.map((n) => n.hour);

describe('when to remind', () => {
  it('announces a turn at once, then repeats until the time is up', () => {
    const all = follow(match(), DEFAULT_CHOICES, at('09:00'));
    expect(hours(all)).toEqual([0, 1, 3, 6, 9, 11]);
    expect(all.sent[0]).toMatchObject({
      title: 'Turn 7: your move',
      body: 'You have 12 hours to play. Your match with Ben and Cat.',
    });
    expect(all.sent.at(-1)!.title).toBe('1 hour left for turn 7');
    expect(hours(follow(match(), { on: true, hours: [2, 11] }, at('09:00')))).toEqual([0, 2, 11]);
    expect(hours(follow(match(), { on: true, hours: [] }, at('09:00')))).toEqual([0]);
    expect(hours(follow(match({ deadline: null }), { on: true, hours: [] }, at('09:00')))).toEqual([0]);
  });

  it('says nothing to a player who has confirmed, left or been knocked out', () => {
    for (const s of [match({ yourMove: false }), match({ away: true, status: 'finished' })])
      expect(plan(s, NEW, DEFAULT_CHOICES, at('10:00'))).toMatchObject({ note: null, next: null });
  });

  it('does not repeat itself when asked twice, but speaks up for the next turn', () => {
    const { heard } = plan(match(), NEW, DEFAULT_CHOICES, at('09:00'));
    expect(plan(match(), heard, DEFAULT_CHOICES, at('09:00') + 5).note).toBeNull();
    const next = match({ turn: 8, deadline: at('09:01') + TURN_LIMIT_MS });
    expect(plan(next, heard, DEFAULT_CHOICES, at('09:01')).note?.title).toBe('Turn 8: your move');
  });

  it('sends at the same hours into a turn, whatever the time of day', () => {
    for (const start of ['00:00', '03:30', '14:00', '22:15'])
      expect(
        hours(follow(match({ deadline: at(start) + TURN_LIMIT_MS }), DEFAULT_CHOICES, at(start))),
      ).toEqual([0, 1, 3, 6, 9, 11]);
  });

  it('rarely mentions a paused match, and then stops', () => {
    const paused = follow(match({ deadline: null }), DEFAULT_CHOICES, at('09:00'));
    expect(hours(paused)).toEqual([0, 24, 72, 168]);
    expect(paused.sent[0]!.body).toBe('Your match with Ben and Cat is paused at turn 7.');
    // Someone came back, so the same turn has a time limit again.
    expect(plan(match(), paused.heard, DEFAULT_CHOICES, at('09:00')).note?.title).toBe('Turn 7: your move');
  });

  it('says once that a match is over', () => {
    const over = match({ status: 'finished', yourMove: false, deadline: null });
    expect(follow(over, DEFAULT_CHOICES, at('09:00')).sent).toMatchObject([
      { hour: 0, title: 'The match is over' },
    ]);
  });
});

it('understands choices saved before reminder hours could be picked', () => {
  const quiet = { from: 22, to: 8 };
  expect(readChoices(null)).toEqual({ on: true, hours: [1, 3, 6, 9, 11] });
  expect(readChoices({ on: false, pace: 'few', quiet, zone: 'UTC' })).toEqual({
    on: false,
    hours: [1, 3, 6, 9, 11],
  });
  expect(readChoices({ on: true, pace: 'last', quiet, zone: 'UTC' })).toEqual({ on: true, hours: [11] });
  expect(readChoices({ on: true, pace: 'hourly', quiet, zone: 'UTC' }).hours).toHaveLength(11);
  expect(readChoices({ on: true, hours: [] })).toEqual({ on: true, hours: [] });
});

it('refuses choices that make no sense', () => {
  for (const bad of [
    { on: 'yes' },
    { hours: 3 },
    { hours: [0] },
    { hours: [12] },
    { hours: [1.5] },
    { hours: ['3'] },
    { hours: Array(12).fill(1) },
    { phone: 'a b' },
    { forget: 'x'.repeat(500) },
    { test: 1 },
  ])
    expect(readAlertChange(bad)).toBeNull();
  expect(readAlertChange({ hours: [9, 2, 9], extra: 1 })).toEqual({ hours: [2, 9] });
});
