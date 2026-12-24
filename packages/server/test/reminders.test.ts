import { TURN_LIMIT_MS } from '@strata/engine';
import type { Summary } from '@strata/match';
import { describe, expect, it } from 'vitest';
import {
  changeChoices,
  type Heard,
  plan,
  readAlertChange,
  readChoices,
  type SavedChoices,
} from '../src/reminders.ts';

const HOUR = 3_600_000;
const at = (time: string) => Date.parse(`2026-06-10T${time}Z`);
const USUAL = readChoices(null);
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
  waitingFor: [],
  away: false,
  holidayUntil: null,
  night: null,
  deadline: at('09:00') + TURN_LIMIT_MS,
  ...over,
});

/** Follows the plan the way the server's alarm does, and lists what was sent and when. */
function follow(s: Summary, choices: SavedChoices, start: number, heard = NEW) {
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
  it('announces each turn of a match night once, with the time there is', () => {
    const night = match({ night: 5, deadline: at('09:05') });
    const all = follow(night, readChoices({ hours: [1, 11] }), at('09:00'));
    expect(hours(all)).toEqual([0]);
    expect(all.sent[0]).toMatchObject({
      title: 'Turn 7: your move',
      body: 'Match night: you have 5 minutes to play. Your match with Ben and Cat.',
    });
    // One that could not go out in time is dropped rather than sent about a turn that is over.
    expect(hours(follow(night, USUAL, at('09:06')))).toEqual([]);
  });

  it('announces a turn at once, then repeats until the time is up', () => {
    const all = follow(match(), USUAL, at('09:00'));
    expect(hours(all)).toEqual([0, 1, 3, 6, 9, 11]);
    expect(all.sent[0]).toMatchObject({
      title: 'Turn 7: your move',
      body: 'You have 12 hours to play. Your match with Ben and Cat.',
    });
    expect(all.sent.at(-1)!.title).toBe('1 hour left for turn 7');
    expect(hours(follow(match(), readChoices({ hours: [2, 11] }), at('09:00')))).toEqual([0, 2, 11]);
    expect(hours(follow(match(), readChoices({ hours: [] }), at('09:00')))).toEqual([0]);
    expect(hours(follow(match({ deadline: null }), readChoices({ hours: [] }), at('09:00')))).toEqual([0]);
  });

  it('says nothing to a player who has confirmed, left or been knocked out', () => {
    for (const s of [match({ yourMove: false }), match({ away: true, status: 'finished' })])
      expect(plan(s, NEW, USUAL, at('10:00'))).toMatchObject({ note: null, next: null });
  });

  it('does not repeat itself when asked twice, but speaks up for the next turn', () => {
    const { heard } = plan(match(), NEW, USUAL, at('09:00'));
    expect(plan(match(), heard, USUAL, at('09:00') + 5).note).toBeNull();
    const next = match({ turn: 8, deadline: at('09:01') + TURN_LIMIT_MS });
    expect(plan(next, heard, USUAL, at('09:01')).note?.title).toBe('Turn 8: your move');
  });

  it('sends at the same hours into a turn, whatever the time of day', () => {
    for (const start of ['00:00', '03:30', '14:00', '22:15'])
      expect(hours(follow(match({ deadline: at(start) + TURN_LIMIT_MS }), USUAL, at(start)))).toEqual([
        0, 1, 3, 6, 9, 11,
      ]);
  });

  it('rarely mentions a paused match, and then stops', () => {
    const paused = follow(match({ deadline: null }), USUAL, at('09:00'));
    expect(hours(paused)).toEqual([0, 24, 72, 168]);
    expect(paused.sent[0]!.body).toBe('Your match with Ben and Cat is paused at turn 7.');
    // Someone came back, so the same turn has a time limit again.
    expect(plan(match(), paused.heard, USUAL, at('09:00')).note?.title).toBe('Turn 7: your move');
  });

  it('says once that a match is over', () => {
    const over = match({ status: 'finished', yourMove: false, deadline: null });
    expect(follow(over, USUAL, at('09:00')).sent).toMatchObject([{ hour: 0, title: 'The match is over' }]);
  });

  it('leaves out a reminder that would follow a late notification closely', () => {
    // The phone could not be reached for the first 58 minutes.
    const late = plan(match(), NEW, USUAL, at('09:58'));
    expect(late.next).toBe(at('12:00'));
    expect(plan(match(), late.heard, USUAL, at('10:01')).note).toBeNull();
  });

  it('counts a newly chosen hour only from now on, and still delivers the ones chosen before', () => {
    const heard = { ...plan(match(), NEW, USUAL, at('09:00')).heard, last: at('12:00') };
    const passed = changeChoices(USUAL, { hours: [1, 3, 4, 8] }, at('13:30'));
    expect(plan(match(), heard, passed, at('13:30'))).toMatchObject({ note: null, next: at('17:00') });
    // Hour 6 is due but has not reached the phone yet. Changing another hour must not lose it.
    const other = changeChoices(USUAL, { hours: [1, 2, 3, 6] }, at('15:05'));
    expect(plan(match(), heard, other, at('15:10')).note?.title).toBe('6 hours left for turn 7');
    // By the next turn every chosen hour counts.
    const next = match({ turn: 8, deadline: at('20:00') + TURN_LIMIT_MS });
    expect(hours(follow(next, passed, at('20:00'), heard))).toEqual([0, 1, 3, 4, 8]);
  });
});

it('understands choices saved before reminder hours could be picked', () => {
  const quiet = { from: 22, to: 8 };
  // Off meant off before there were messages.
  expect(readChoices({ on: false }).chat).toBe(false);
  expect(readChoices({ on: false, chat: true }).chat).toBe(true);
  expect(readChoices(null)).toMatchObject({ chat: true, on: true, hours: [1, 3, 6, 9, 11] });
  expect(readChoices({ on: false, pace: 'few', quiet, zone: 'UTC' })).toMatchObject({
    on: false,
    hours: [1, 3, 6, 9, 11],
  });
  expect(readChoices({ on: true, pace: 'last', quiet, zone: 'UTC' })).toMatchObject({
    on: true,
    hours: [11],
  });
  expect(readChoices({ on: true, pace: 'hourly', quiet, zone: 'UTC' }).hours).toHaveLength(11);
  expect(readChoices({ on: true, hours: [] })).toMatchObject({ on: true, hours: [] });
});

it('refuses choices that make no sense', () => {
  for (const bad of [
    { on: 'yes' },
    { pace: 'last' },
    { quiet: null },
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
