import { type ChatMessage, EVERYONE } from '@strata/match';
import { describe, expect, it } from 'vitest';
import { conversation, merge, NO_CHAT, waitingIn } from '../src/chat/store.ts';

const m = (at: number, from: number, to = EVERYONE, more: Partial<ChatMessage> = {}): ChatMessage => ({
  id: `message-${at}`,
  at,
  from,
  to,
  text: `Text ${at}`,
  marks: {},
  ...more,
});

describe('messages on the phone', () => {
  it('keeps the newest version when answers arrive out of order', () => {
    let s = merge(NO_CHAT, { messages: [m(1, 0, EVERYONE, { text: null })], seen: { 1: 9 } }, 20, 0);
    s = merge(s, { messages: [m(1, 0)], seen: {} }, 10, 0);
    expect(s.messages).toEqual([m(1, 0, EVERYONE, { text: null })]);
    expect(s.seen).toEqual({ 1: 9 });
    s = merge(s, { cheers: [{ topic: 't', by: 1, mark: null }] }, 30, 0);
    s = merge(s, { cheers: [{ topic: 't', by: 1, mark: '👍' }] }, 25, 0);
    expect(s.cheers.t ?? {}).toEqual({});
  });
  it('starts afresh when a connection opens, but keeps what was sent after', () => {
    let s = merge(NO_CHAT, { messages: [m(1, 1)] }, 10, 0);
    s = merge(s, { messages: [m(3, 0)] }, 30, 0);
    s = merge(s, { all: true, messages: [m(2, 1)], cheers: [], muted: [], seen: {} }, 20, 0);
    expect(s.messages.map((x) => x.at)).toEqual([2, 3]);
    expect(s.more).toEqual([]);
    const full = Array.from({ length: 40 }, (_, i) => m(i + 1, 1, 0));
    expect(merge(s, { all: true, messages: full }, 40, 0).more).toEqual([1]);
  });
  it('leaves out a changed message from before a gap, until the player asks for it', () => {
    const page = Array.from({ length: 40 }, (_, i) => m(i + 61, 1));
    const s = merge(NO_CHAT, { all: true, messages: page }, 200, 0);
    const reacted = { messages: [m(20, 1, EVERYONE, { marks: { 2: '👍' } })] };
    expect(merge(s, reacted, 210, 0).messages).toHaveLength(40);
    expect(merge(s, reacted, 210, 0, true).messages).toHaveLength(41);
  });
  it('hides muted players and does not count them', () => {
    const s = merge(NO_CHAT, { all: true, messages: [m(1, 1), m(2, 2), m(3, 1, 0)], muted: [1] }, 5, 0);
    expect(conversation(s, 0, EVERYONE).map((x) => x.from)).toEqual([2]);
    expect(waitingIn(s, 0)).toEqual(new Map([[EVERYONE, 1]]));
  });
});
