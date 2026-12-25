import type { GameEvent } from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { type ChatMessage, cleanMessage, EVERYONE, topicOf, unread } from '../src/index.ts';

describe('messages', () => {
  it('keeps every language and emoji, and drops what hides or turns text around', () => {
    expect(cleanMessage('Привет 👨‍👩‍👧 ¡olé!\n再见')).toBe('Привет 👨‍👩‍👧 ¡olé! 再见');
    expect(cleanMessage('safe\u202Eevil\u0007')).toBe('safeevil');
    for (const bad of ['', '   ', '\u200D', '\u0301', null, {}, 'x'.repeat(501)])
      expect(cleanMessage(bad)).toBeNull();
  });
  it('counts what is new in each conversation, without muted players and deleted messages', () => {
    const m = (at: number, from: number, to: number, text: string | null = 'Hi'): ChatMessage => ({
      id: `${at}`,
      at,
      from,
      to,
      text,
      marks: {},
    });
    const all = [m(1, 1, EVERYONE), m(2, 1, 0), m(3, 0, 1), m(4, 2, EVERYONE), m(5, 1, 0, null), m(6, 1, 0)];
    expect(unread(all, 0, [], {})).toEqual(
      new Map([
        [EVERYONE, 2],
        [1, 2],
      ]),
    );
    expect(unread(all, 0, [2], { [EVERYONE]: 1, 1: 2 })).toEqual(new Map([[1, 1]]));
  });
});

describe('news to react to', () => {
  it('has one name for both sides, and does not give away a builder', () => {
    const topic = (seat: number, e: object) => topicOf({ turn: 9, ...e } as GameEvent, seat);
    expect(topic(3, { type: 'war', seat: 1, byMe: true })).toBe(
      topic(1, { type: 'war', seat: 3, byMe: false }),
    );
    expect(topic(0, { type: 'ally-war', ally: 2, seat: 1 })).toBe(
      topic(1, { type: 'war', seat: 0, byMe: false }),
    );
    expect(topic(0, { type: 'took-city', city: 'Rome', from: 1, at: 7 })).toBe(
      topic(1, { type: 'lost-city', city: 'Rome', to: 0, at: 7 }),
    );
    expect(topic(0, { type: 'wonder-built', wonder: 'pyramids', seat: 2 })).toBe(
      topic(1, { type: 'wonder-built', wonder: 'pyramids', seat: null }),
    );
    expect(topic(0, { type: 'age', seat: 2, kind: 'golden', era: 3 })).toBe(
      topic(2, { type: 'age', seat: 2, kind: 'golden', era: 3 }),
    );
    expect(topic(2, { type: 'age', seat: 2, kind: 'steady', era: 3 })).toBeNull();
    expect(topic(0, { type: 'learned', tech: 'writing' })).toBeNull();
  });
});
