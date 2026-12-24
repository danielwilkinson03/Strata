import { env, evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import type { GameEvent } from '@strata/engine';
import { type ChatMessage, type ChatNews, EVERYONE, type MatchUpdate } from '@strata/match';
import { describe, expect, it, vi } from 'vitest';
import { CHANGES_PER_MINUTE } from '../src/chat.ts';
import type { Env } from '../src/env.ts';

const bindings = env as unknown as Env;
const PATIENCE = { timeout: 5000, interval: 10 };

async function call(who: string, path: string, body?: unknown) {
  const response = await exports.default.fetch(
    new Request(`http://localhost/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer dev.${who}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
  const data = (await response.json()) as { error?: string; chat: ChatNews; update: MatchUpdate };
  return { status: response.status, ...data };
}
async function newMatch(...names: string[]): Promise<string> {
  for (const name of names) await bindings.PEOPLE.getByName('everyone').admit(`dev:${name}`, name);
  const { update } = await call(names[0]!, '/matches', { name: names[0], speed: 'blitz' });
  for (const name of names.slice(1)) await call(name, `/matches/${update.id}/join`, { name });
  await call(names[0]!, `/matches/${update.id}/start`, {});
  return update.id;
}
let count = 0;
const say = (who: string, match: string, to: number, text: string, id = `request-${++count}`) =>
  call(who, `/matches/${match}/chat`, { do: 'say', id, to, text });
const chat = (who: string, match: string, request: object) => call(who, `/matches/${match}/chat`, request);

/** Collects what one phone hears about the chat. */
async function listen(who: string, match: string): Promise<ChatNews[]> {
  const response = await exports.default.fetch(
    new Request(`http://localhost/api/matches/${match}/live`, {
      headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': `strata, dev.${who}` },
    }),
  );
  expect(response.status).toBe(101);
  const got: ChatNews[] = [];
  response.webSocket!.addEventListener('message', (e) => {
    const { chat } = JSON.parse(e.data as string) as { chat?: ChatNews };
    if (chat) got.push(chat);
  });
  response.webSocket!.accept();
  await vi.waitFor(() => expect(got).toHaveLength(1), PATIENCE);
  expect(got[0]!.all).toBe(true);
  return got;
}
const texts = (news: ChatNews[]) => news.flatMap((n) => n.messages ?? []).map((m) => m.text);
/** Long enough to notice something that should not have come. */
const wait = () => new Promise((done) => setTimeout(done, 50));

describe('chat', () => {
  it('brings a message to everyone it is for, and leaves no trace of a private one with others', async () => {
    const id = await newMatch('ann', 'ben', 'cat');
    const [ann, ben, cat] = [await listen('ann', id), await listen('ben', id), await listen('cat', id)];
    expect((await say('ann', id, EVERYONE, '  Good   luck! ')).chat.messages![0]).toMatchObject({
      from: 0,
      to: EVERYONE,
      text: 'Good luck!',
    });
    await vi.waitFor(() => {
      for (const phone of [ann, ben, cat]) expect(texts(phone)).toEqual(['Good luck!']);
    }, PATIENCE);

    const secret = (await say('ann', id, 1, 'Let us attack Cat')).chat.messages![0]!;
    await vi.waitFor(() => expect(texts(ben)).toHaveLength(2), PATIENCE);
    await chat('ben', id, { do: 'mark', message: secret.id, mark: '👍' });
    await chat('ben', id, { do: 'seen', message: secret.id });
    await wait();
    expect(cat).toHaveLength(2);
    // Nothing helps Cat to find out that it exists: not guessing its name, and not opening the match again.
    for (const request of [
      { do: 'mark', message: secret.id, mark: '👍' },
      { do: 'delete', message: secret.id },
      { do: 'seen', message: secret.id },
      { do: 'earlier', message: secret.id },
    ]) {
      const reply = await chat('cat', id, request);
      const missing = await chat('cat', id, { ...request, message: '0-nothing-here' });
      expect(reply).toEqual(missing);
      expect(reply).toMatchObject({ status: 404, error: 'not-found' });
    }
    expect(JSON.stringify(await listen('cat', id))).not.toContain('attack');
    expect(JSON.stringify(await call('cat', `/matches/${id}`))).not.toContain('attack');
    // It never becomes part of the match either, where bots or backups would meet it.
    const saved = await bindings.MATCHES.getByName(id).backup();
    expect(JSON.stringify(saved)).not.toContain('attack');
  });

  it('reaches phones that were already open in the lobby', async () => {
    for (const name of ['uma', 'vic']) await bindings.PEOPLE.getByName('everyone').admit(`dev:${name}`, name);
    const { id } = (await call('uma', '/matches', { name: 'uma', speed: 'blitz' })).update;
    await call('vic', `/matches/${id}/join`, { name: 'vic' });
    const response = await exports.default.fetch(
      new Request(`http://localhost/api/matches/${id}/live`, {
        headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': 'strata, dev.vic' },
      }),
    );
    const got: ChatNews[] = [];
    response.webSocket!.addEventListener('message', (e) => {
      const { chat } = JSON.parse(e.data as string) as { chat?: ChatNews };
      if (chat) got.push(chat);
    });
    response.webSocket!.accept();
    await call('uma', `/matches/${id}/start`, {});
    await vi.waitFor(() => expect(got).toMatchObject([{ all: true, messages: [] }]), PATIENCE);
  });

  it('works after confirming and changes nothing about the turn', async () => {
    const id = await newMatch('dee', 'eli');
    await call('dee', `/matches/${id}/act`, { id: 'confirm-dee', turn: 1, action: { type: 'confirm' } });
    const before = (await call('dee', `/matches/${id}`)).update;
    expect((await say('dee', id, EVERYONE, 'Your turn, Eli')).status).toBe(200);
    expect((await call('dee', `/matches/${id}`)).update).toEqual(before);
    expect(before.view.you.confirmed).toBe(true);
  });

  it('always names the sender by their account, and shuts out strangers', async () => {
    const id = await newMatch('fay', 'gus');
    const forged = await chat('gus', id, {
      do: 'say',
      id: 'forged-message',
      to: EVERYONE,
      text: 'I give up',
      from: 0,
      seat: 0,
    });
    expect(forged.chat.messages![0]!.from).toBe(1);
    await bindings.PEOPLE.getByName('everyone').admit('dev:hal', 'hal');
    expect(await say('hal', id, EVERYONE, 'Hello')).toMatchObject({ status: 404, error: 'not-found' });
    expect((await say('nobody', id, EVERYONE, 'Hello')).error).toBe('not-invited');
    const lobby = (await call('fay', '/matches', { name: 'fay', speed: 'quick' })).update.id;
    expect((await say('fay', lobby, EVERYONE, 'Hello')).error).toBe('not-started');
  });

  it('refuses what makes no sense', async () => {
    const id = await newMatch('ivy', 'jan');
    for (const request of [
      { do: 'say', id: 'bad-request-1', to: EVERYONE, text: ' \u200B\u202E ' },
      { do: 'say', id: 'bad-request-1', to: EVERYONE, text: 'x'.repeat(501) },
      { do: 'say', id: 'bad-request-1', to: EVERYONE, text: 7 },
      { do: 'say', id: 'short', to: EVERYONE, text: 'Hello' },
      // Yourself, a bot, and nobody at all.
      { do: 'say', id: 'bad-request-1', to: 0, text: 'Hello' },
      { do: 'say', id: 'bad-request-1', to: 2, text: 'Hello' },
      { do: 'say', id: 'bad-request-1', to: 101, text: 'Hello' },
      { do: 'mute', seat: 3, on: true },
      { do: 'mark', message: '0-something', mark: '<b>' },
      { do: 'shout' },
      {},
    ])
      expect((await chat('ivy', id, request)).error, JSON.stringify(request)).toBe('bad-request');
  });

  it('saves a repeated message once, and keeps everything when the server restarts', async () => {
    const id = await newMatch('kim', 'lou');
    await say('kim', id, 1, 'Peace?', 'the-same-request');
    await say('kim', id, 1, 'Peace?', 'the-same-request');
    // The same request id from someone else is another message.
    await say('lou', id, 0, 'Peace!', 'the-same-request');
    await chat('lou', id, { do: 'mark', message: '0-the-same-request', mark: '❤️' });
    await chat('lou', id, { do: 'mute', seat: 0, on: true });
    await evictDurableObject(bindings.MATCHES.getByName(id));
    const [all] = await listen('lou', id);
    expect(all!.messages).toMatchObject([
      { from: 0, to: 1, text: 'Peace?', marks: { 1: '❤️' } },
      { from: 1, to: 0, text: 'Peace!', marks: {} },
    ]);
    expect(all!.muted).toEqual([0]);
    // Being muted is not something the other player can see.
    const [kim] = await listen('kim', id);
    expect(kim!.muted).toEqual([]);
  });

  it('erases a message its author deletes, for everyone, and nobody else can', async () => {
    const id = await newMatch('mia', 'ned');
    const ned = await listen('ned', id);
    const { id: message } = (await say('mia', id, EVERYONE, 'A slip of the tongue')).chat.messages![0]!;
    await chat('ned', id, { do: 'mark', message, mark: '😂' });
    expect((await chat('ned', id, { do: 'delete', message })).error).toBe('not-found');
    expect((await chat('mia', id, { do: 'delete', message })).status).toBe(200);
    await vi.waitFor(
      () => expect(ned.at(-1)!.messages).toMatchObject([{ id: message, text: null, marks: {} }]),
      PATIENCE,
    );
    expect((await chat('ned', id, { do: 'mark', message, mark: '😂' })).error).toBe('not-found');
    await runInDurableObject(bindings.MATCHES.getByName(id), (_, state) => {
      expect(JSON.stringify(state.storage.sql.exec('SELECT * FROM chat').toArray())).not.toContain('slip');
    });
  });

  it('passes on a reaction to news only to those who heard the same news', async () => {
    const id = await newMatch('oli', 'pam', 'quin');
    const wonder = { type: 'wonder-built', turn: 1, wonder: 'pyramids', seat: null } as unknown as GameEvent;
    await runInDurableObject(bindings.MATCHES.getByName(id), (object) => {
      const { room } = object as unknown as { room: { game: { players: { events: GameEvent[] }[] } } };
      const { players } = room.game;
      for (const p of players.slice(0, 3)) p.events.push(wonder);
      players[0]!.events.push({ type: 'war', turn: 1, seat: 1, byMe: true });
      players[1]!.events.push({ type: 'war', turn: 1, seat: 0, byMe: false });
    });
    const [oli, pam, quin] = [await listen('oli', id), await listen('pam', id), await listen('quin', id)];
    await chat('pam', id, { do: 'cheer', topic: '1.wonder.pyramids', mark: '😮' });
    await vi.waitFor(() => {
      for (const phone of [oli, pam, quin])
        expect(phone.at(-1)!.cheers).toEqual([{ topic: '1.wonder.pyramids', by: 1, mark: '😮' }]);
    }, PATIENCE);
    await chat('oli', id, { do: 'cheer', topic: '1.war.0-1', mark: '😡' });
    await vi.waitFor(() => expect(pam.at(-1)!.cheers![0]!.topic).toBe('1.war.0-1'), PATIENCE);
    await wait();
    expect(quin).toHaveLength(2);
    // Quin must not learn of the war by trying, or by opening the match again.
    const guess = await chat('quin', id, { do: 'cheer', topic: '1.war.0-1', mark: '👍' });
    expect(guess).toEqual(await chat('quin', id, { do: 'cheer', topic: '1.war.0-2', mark: '👍' }));
    expect(guess.error).toBe('not-found');
    const [again] = await listen('quin', id);
    expect(again!.cheers).toEqual([{ topic: '1.wonder.pyramids', by: 1, mark: '😮' }]);
    await chat('pam', id, { do: 'cheer', topic: '1.wonder.pyramids', mark: null });
    expect((await listen('quin', id))[0]!.cheers).toEqual([]);
  });

  it('sends a page at a time, and never lets one player flood the match', async () => {
    const id = await newMatch('ros', 'sam');
    let refused = '';
    let accepted = 0;
    for (; !refused && accepted < 200; accepted++)
      refused = (await say('ros', id, EVERYONE, `Message ${accepted}`)).error ?? '';
    expect(refused).toBe('too-fast');
    // Up to twice as many if a new minute began in between.
    expect(accepted - 1).toBeGreaterThanOrEqual(CHANGES_PER_MINUTE);
    expect((await say('sam', id, EVERYONE, 'Stop it')).status).toBe(200);
    const all: ChatMessage[] = (await listen('sam', id))[0]!.messages!;
    expect(all).toHaveLength(40);
    expect(all.at(-1)!.text).toBe('Stop it');
    const earlier = (await chat('sam', id, { do: 'earlier', message: all[0]!.id })).chat.messages!;
    const last = accepted - 1 - 39;
    expect(earlier.at(-1)!.text).toBe(`Message ${last - 1}`);
  });
});
