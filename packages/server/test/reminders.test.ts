import { TURN_LIMIT_MS } from '@strata/engine';
import type { Summary } from '@strata/match';
import { describe, expect, it } from 'vitest';
import {
  type Choices,
  DEFAULT_CHOICES,
  type Heard,
  plan,
  quietUntil,
  readAlertChange,
} from '../src/reminders.ts';

const HOUR = 3_600_000;
const at = (time: string) => Date.parse(`2026-06-10T${time}Z`);
const ALWAYS: Choices = { ...DEFAULT_CHOICES, quiet: null };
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
    const all = follow(match(), ALWAYS, at('09:00'));
    expect(hours(all)).toEqual([0, 1, 3, 6, 9, 11]);
    expect(all.sent[0]).toMatchObject({
      title: 'Turn 7: your move',
      body: 'Your match with Ben and Cat has a new turn. You have 12 hours.',
    });
    expect(all.sent.at(-1)!.title).toBe('1 hour left for turn 7');
    expect(hours(follow(match(), { ...ALWAYS, pace: 'last' }, at('09:00')))).toEqual([0, 11]);
    expect(hours(follow(match(), { ...ALWAYS, pace: 'hourly' }, at('09:00')))).toHaveLength(12);
  });

  it('says nothing to a player who has confirmed, left or been knocked out', () => {
    for (const s of [match({ yourMove: false }), match({ away: true, status: 'finished' })])
      expect(plan(s, NEW, ALWAYS, at('10:00'))).toMatchObject({ note: null, next: null });
  });

  it('does not repeat itself when asked twice, but speaks up for the next turn', () => {
    const { heard } = plan(match(), NEW, ALWAYS, at('09:00'));
    expect(plan(match(), heard, ALWAYS, at('09:00') + 5).note).toBeNull();
    const next = match({ turn: 8, deadline: at('09:01') + TURN_LIMIT_MS });
    expect(plan(next, heard, ALWAYS, at('09:01')).note?.title).toBe('Turn 8: your move');
  });

  it('waits for quiet hours to end, then sends one notification rather than all it held back', () => {
    const late = match({ deadline: at('21:30') + TURN_LIMIT_MS });
    // 21:30 to 09:30, quiet from 22:00 to 08:00. The next would be at 08:30, which is far enough from 08:00.
    const night = follow(late, DEFAULT_CHOICES, at('21:30'));
    expect(hours(night)).toEqual([0, 10.5, 11]);
    const asleep = match({ deadline: at('23:00') + TURN_LIMIT_MS });
    const morning = follow(asleep, DEFAULT_CHOICES, at('23:00'));
    expect(morning.sent[0]).toMatchObject({ hour: 9, title: 'Turn 7: your move' });
    expect(hours(morning)).toEqual([9, 11]);
  });

  it('rarely mentions a paused match, and then stops', () => {
    const paused = follow(match({ deadline: null }), ALWAYS, at('09:00'));
    expect(hours(paused)).toEqual([0, 24, 72, 168]);
    expect(paused.sent[0]!.body).toBe('Your match with Ben and Cat is paused at turn 7.');
    // Someone came back, so the same turn has a time limit again.
    expect(plan(match(), paused.heard, ALWAYS, at('09:00')).note?.title).toBe('Turn 7: your move');
  });

  it('says once that a match is over', () => {
    const over = match({ status: 'finished', yourMove: false, deadline: null });
    expect(follow(over, ALWAYS, at('09:00')).sent).toMatchObject([{ hour: 0, title: 'The match is over' }]);
  });
});

describe('quiet hours', () => {
  it("follow the player's own clock", () => {
    const choices = { ...DEFAULT_CHOICES, zone: 'America/New_York' };
    // 02:30 UTC in June is 22:30 in New York.
    expect(quietUntil(choices, at('02:30'))).toBe(at('12:00'));
    expect(quietUntil(choices, at('12:00'))).toBeNull();
    expect(quietUntil(choices, at('01:59'))).toBeNull();
    expect(quietUntil({ ...choices, quiet: { from: 1, to: 5 } }, at('06:15'))).toBe(at('09:00'));
  });

  it('can never cover a whole turn', () => {
    expect(readAlertChange({ quiet: { from: 20, to: 7 } })).toEqual({ quiet: { from: 20, to: 7 } });
    expect(readAlertChange({ quiet: { from: 20, to: 8 } })).toBeNull();
    expect(readAlertChange({ quiet: { from: 8, to: 8 } })).toBeNull();
  });
});

it('refuses choices that make no sense', () => {
  for (const bad of [
    { on: 'yes' },
    { pace: 'toString' },
    { quiet: { from: 22.5, to: 8 } },
    { quiet: 'late' },
    { zone: 'Nowhere/Atlantis' },
    { phone: 'a b' },
    { forget: 'x'.repeat(500) },
    { test: 1 },
  ])
    expect(readAlertChange(bad)).toBeNull();
  expect(readAlertChange({ zone: 'Europe/London', extra: 1 })).toEqual({ zone: 'Europe/London' });
});
