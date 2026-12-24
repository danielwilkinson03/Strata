import { env, evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Env } from '../src/env.ts';
import { told } from './told.ts';

const bindings = env as unknown as Env;
const PHONE = (who: string) => `phone-of-${who}`;
interface Sent {
  fid: string;
  notification: { title: string; body: string };
  data: { match: string; about?: string };
  android: { notification: { channel_id: string; tag: string } };
  apns: { headers: Record<string, string> };
  webpush: { headers: Record<string, string> };
}
let sent: Sent[] = [];
/** What Google answers for a phone, when it is not a plain yes. */
let trouble: Record<string, { status: number; body: object }> = {};

beforeEach(() => {
  sent = [];
  trouble = {};
  current = '';
  const real = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === 'https://oauth2.googleapis.com/token')
      return Response.json({ access_token: 'pass', expires_in: 3600 });
    if (url !== 'https://fcm.googleapis.com/v1/projects/test/messages:send') return real(input, init);
    const { message } = JSON.parse(init!.body as string) as { message: Sent };
    const bad = trouble[message.fid];
    if (bad) return Response.json(bad.body, { status: bad.status });
    sent.push(message);
    return Response.json({ name: 'sent' });
  });
});
afterEach(() => vi.restoreAllMocks());

async function call(who: string, path: string, body?: unknown) {
  const response = await exports.default.fetch(
    new Request(`http://localhost/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer dev.${who}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
  // biome-ignore lint/suspicious/noExplicitAny: each test checks the parts it uses
  return { status: response.status, ...((await response.json()) as any) };
}
const user = (who: string) => bindings.USERS.getByName(`dev:${who}`);
/** The match the current test is about. */
let current = '';
/** Runs what each player's account has due right now. */
async function deliver(...names: string[]) {
  if (current) await told(bindings, current);
  for (const name of names) await finish(name);
}
/** The account's alarm may already be running by itself, so this waits until nothing is due any more. */
async function finish(name: string) {
  await runDurableObjectAlarm(user(name));
  for (let i = 0; i < 200; i++) {
    const due = await runInDurableObject(
      user(name),
      (_, state) =>
        state.storage.sql
          .exec(
            'SELECT 1 FROM (SELECT next FROM watched UNION ALL SELECT next FROM chats) WHERE next <= ?',
            Date.now(),
          )
          .toArray().length,
    );
    if (due === 0) return;
    await new Promise((next) => setTimeout(next, 10));
  }
  throw new Error('The account never finished');
}
const to = (who: string) => sent.filter((m) => m.fid === PHONE(who));
const confirm = (who: string, id: string, turn: number) =>
  call(who, `/matches/${id}/act`, { id: `confirm-${who}-${turn}`, turn, action: { type: 'confirm' } });

/** Starts a match. Everyone's phone is registered. */
async function newMatch(...names: string[]): Promise<string> {
  for (const name of names) {
    await bindings.PEOPLE.getByName('everyone').admit(`dev:${name}`, name);
    expect((await call(name, '/alerts', { phone: PHONE(name) })).status).toBe(200);
  }
  const { update } = await call(names[0]!, '/matches', { name: names[0], speed: 'blitz' });
  for (const name of names.slice(1)) await call(name, `/matches/${update.id}/join`, { name });
  await call(names[0]!, `/matches/${update.id}/start`, {});
  current = update.id;
  return update.id;
}
/** Makes a player's next look due now, as if the time had passed. */
const hurry = (who: string) =>
  runInDurableObject(user(who), async (_, state) => {
    state.storage.sql.exec('UPDATE watched SET next = 1, last = 1 WHERE next IS NOT NULL');
    await state.storage.setAlarm(Date.now() + 60_000);
  });

it('tells everyone about each new turn once, on their own phone', async () => {
  const id = await newMatch('ann', 'ben');
  await deliver('ann', 'ben');
  expect(sent).toHaveLength(2);
  expect(to('ann')[0]).toMatchObject({
    notification: {
      title: 'Turn 1: your move',
      body: 'You have 12 hours to play. Your match with ben.',
    },
    data: { match: id },
    // An iPhone that was switched off must not hear about a turn that is over.
    apns: { headers: { 'apns-collapse-id': id } },
  });
  const seconds = Number(to('ann')[0]!.webpush.headers.TTL);
  expect(seconds).toBeGreaterThan(0);
  expect(seconds).toBeLessThanOrEqual(12 * 3600);
  const until = Number(to('ann')[0]!.apns.headers['apns-expiration']);
  expect(Math.abs(until - Date.now() / 1000 - seconds)).toBeLessThan(60);
  await call('ann', `/matches/${id}`);
  await deliver('ann', 'ben');
  expect(sent).toHaveLength(2);
  await confirm('ann', id, 1);
  await confirm('ben', id, 1);
  await deliver('ann', 'ben');
  expect(to('ann').at(-1)!.notification.title).toBe('Turn 2: your move');
  expect(sent).toHaveLength(4);
});

it('reminds only those who have not confirmed, and says nothing about what others did', async () => {
  const id = await newMatch('cat', 'dan');
  await deliver('cat', 'dan');
  await confirm('cat', id, 1);
  await hurry('cat');
  await hurry('dan');
  sent = [];
  await deliver('cat', 'dan');
  // Real time has not moved, so there are still 12 hours left.
  expect(sent.map((m) => [m.fid, m.notification])).toEqual([
    [
      PHONE('dan'),
      {
        title: '12 hours left for turn 1',
        body: 'Your match with cat is waiting for you. When time runs out, a bot finishes your turn.',
      },
    ],
  ]);
});

it('still tells a player if the server stopped before it could', async () => {
  const id = await newMatch('eve');
  await deliver('eve');
  sent = [];
  const match = bindings.MATCHES.getByName(id);
  await runInDurableObject(match, async (object) => {
    const broken = object as unknown as { telling: boolean };
    // Stops the match just before it tells anyone, as a crash would.
    broken.telling = true;
  });
  await confirm('eve', id, 1);
  await finish('eve');
  expect(sent).toEqual([]);
  await evictDurableObject(match);
  expect(await runDurableObjectAlarm(match)).toBe(true);
  await deliver('eve');
  expect(to('eve').map((m) => m.notification.title)).toEqual(['Turn 2: your move']);
});

it('waits longer each time when a turn cannot finish, and tells the others when one account fails', async () => {
  const id = await newMatch('jo', 'kit');
  await deliver('jo', 'kit');
  sent = [];
  const match = bindings.MATCHES.getByName(id);
  await runInDurableObject(match, async (object, state) => {
    const inside = object as unknown as {
      room: { advance(): boolean; act(uid: string, r: object): unknown };
      env: Env;
      alarm(): Promise<void>;
    };
    const { advance } = inside.room;
    inside.room.advance = () => {
      throw new Error('test: the turn cannot finish');
    };
    for (const who of ['jo', 'kit'])
      inside.room.act(`dev:${who}`, { id: `confirm-${who}`, turn: 1, action: { type: 'confirm' } });
    await inside.alarm();
    expect(await state.storage.getAlarm()).toBeGreaterThan(Date.now() + 3_000);
    inside.room.advance = advance;

    const real = inside.env;
    const USERS = {
      getByName: (uid: string) => {
        if (uid === 'dev:jo') throw new Error('test: this account is not answering');
        return real.USERS.getByName(uid);
      },
    } as unknown as Env['USERS'];
    inside.env = { ...real, USERS };
    await inside.alarm();
    inside.env = real;
    // Books another try for the one it missed, long before the turn runs out.
    expect(await state.storage.getAlarm()).toBeLessThan(Date.now() + 5 * 60_000);
  });
  await finish('kit');
  expect(sent.map((m) => m.fid)).toEqual([PHONE('kit')]);
  await runDurableObjectAlarm(match);
  await deliver('jo');
  expect(sent.map((m) => m.fid)).toEqual([PHONE('kit'), PHONE('jo')]);
});

it('sends a notification once, even if two alarms overlap', async () => {
  await newMatch('pia');
  await deliver('pia');
  await hurry('pia');
  sent = [];
  await runInDurableObject(user('pia'), (object) => Promise.all([object.alarm(), object.alarm()]));
  expect(to('pia')).toHaveLength(1);
});

it('moves the next reminder when the hours change, without sending one at once', async () => {
  await newMatch('liv');
  await deliver('liv');
  sent = [];
  const next = () =>
    runInDurableObject(user('liv'), (_, state) => {
      const row = state.storage.sql.exec<{ next: number | null }>('SELECT next FROM watched').one();
      return row.next === null ? null : Math.round((row.next - Date.now()) / 3_600_000);
    });
  expect(await next()).toBe(1);
  // As if the turn started five hours ago, so that hour 4 has already gone by.
  await runInDurableObject(bindings.MATCHES.getByName(current), (object) => {
    const { room } = object as unknown as { room: { meta: { deadline: number } } };
    room.meta.deadline -= 5 * 3_600_000;
  });
  await runInDurableObject(user('liv'), (_, state) => {
    state.storage.sql.exec("UPDATE watched SET about = '1.' || (substr(about, 3) - 18000000)");
  });
  expect((await call('liv', '/alerts', { hours: [8, 4] })).alerts.hours).toEqual([4, 8]);
  await finish('liv');
  expect(await next()).toBe(3);
  await call('liv', '/alerts', { hours: [] });
  await finish('liv');
  expect(await next()).toBeNull();
  expect(sent).toEqual([]);
});

it('keeps trying while Google is unreachable, and forgets phones without the app', async () => {
  await newMatch('fin');
  trouble[PHONE('fin')] = { status: 503, body: {} };
  await deliver('fin');
  expect(sent).toEqual([]);
  trouble = {};
  await runInDurableObject(user('fin'), async (_, state) => {
    const { next } = state.storage.sql.exec<{ next: number }>('SELECT next FROM watched').one();
    expect(next).toBeGreaterThan(Date.now() + 5 * 60_000);
    state.storage.sql.exec('UPDATE watched SET next = 1');
    await state.storage.setAlarm(Date.now() + 60_000);
  });
  await deliver('fin');
  expect(to('fin')[0]!.notification.title).toBe('Turn 1: your move');

  const gone = { error: { code: 404, details: [{ errorCode: 'UNREGISTERED' }] } };
  trouble[PHONE('fin')] = { status: 404, body: gone };
  await hurry('fin');
  await deliver('fin');
  await runInDurableObject(user('fin'), (_, state) => {
    expect(state.storage.sql.exec('SELECT id FROM phones').toArray()).toEqual([]);
  });
});

it('respects being switched off, signing out and leaving the match', async () => {
  const id = await newMatch('gil', 'hal');
  await deliver('gil', 'hal');
  sent = [];
  expect((await call('gil', '/alerts', { on: false })).alerts).toMatchObject({ on: false, ready: true });
  await call('hal', '/alerts', { forget: PHONE('hal') });
  await hurry('gil');
  await hurry('hal');
  await deliver('gil', 'hal');
  expect(sent).toEqual([]);
  await call('gil', '/alerts', { on: true });
  await call('gil', `/matches/${id}/leave`, {});
  await hurry('gil');
  await deliver('gil');
  expect(sent).toEqual([]);
});

it('sends nothing for the last player once someone else uses the phone', async () => {
  await newMatch('moe', 'nat');
  await deliver('moe', 'nat');
  sent = [];
  // Moe never signed out properly, and Nat now uses the same phone.
  await call('nat', '/alerts', { phone: PHONE('moe') });
  await hurry('moe');
  await deliver('moe');
  expect(sent).toEqual([]);
});

it('keeps retrying a match that cannot be opened when its time is up', async () => {
  const id = await newMatch('oz');
  await deliver('oz');
  const match = bindings.MATCHES.getByName(id);
  await runInDurableObject(match, (_, state) => {
    state.storage.sql.exec("UPDATE saved SET value = 'damaged' WHERE key = 'state'");
  });
  await evictDurableObject(match);
  expect(await runDurableObjectAlarm(match)).toBe(true);
  await runInDurableObject(match, async (_, state) => {
    expect(await state.storage.getAlarm()).toBeGreaterThan(Date.now());
  });
});

it('tells a player about unread messages, without saying who wrote or what', async () => {
  const id = await newMatch('ros', 'sam', 'tia');
  await deliver('ros', 'sam', 'tia');
  sent = [];
  const say = (n: number, to: number) =>
    call('ros', `/matches/${id}/chat`, { do: 'say', id: `message-${n}`, to, text: 'Attack at dawn' });
  /** Makes the wait before a notification end now. */
  const look = async (who: string) => {
    // The match passes it on just after answering.
    await vi.waitFor(
      () =>
        runInDurableObject(user(who), async (_, state) => {
          const { sql } = state.storage;
          expect(sql.exec('SELECT 1 FROM chats WHERE next IS NOT NULL').toArray()).toHaveLength(1);
          sql.exec('UPDATE chats SET next = 1');
          await state.storage.setAlarm(Date.now() + 60_000);
        }),
      { timeout: 5000, interval: 10 },
    );
    await finish(who);
  };
  expect((await say(1, 1)).status).toBe(200);
  await look('sam');
  expect(sent).toHaveLength(1);
  expect(to('sam')[0]).toMatchObject({
    notification: {
      title: 'New message',
      body: 'There is something new to read in your match with ros and tia.',
    },
    data: { match: id, about: 'chat' },
    // Never takes the place of the reminder to play.
    android: { notification: { channel_id: 'messages', tag: `chat-${id}` } },
  });
  // One is enough until Sam has looked.
  await say(2, 1);
  await look('sam');
  expect(sent).toHaveLength(1);
  await call('sam', `/matches/${id}/chat`, { do: 'seen', message: '0-message-2' });
  await say(3, 1);
  await look('sam');
  expect(sent).toHaveLength(2);
  // Tia muted Ros, and Sam switched messages off.
  await call('tia', `/matches/${id}/chat`, { do: 'mute', seat: 0, on: true });
  await call('sam', `/matches/${id}/chat`, { do: 'seen', message: '0-message-3' });
  expect((await call('sam', '/alerts', { chat: false })).alerts).toMatchObject({ on: true, chat: false });
  await say(4, -1);
  await look('sam');
  expect(sent).toHaveLength(2);
  await runInDurableObject(user('tia'), (_, state) => {
    expect(state.storage.sql.exec('SELECT * FROM chats').toArray()).toEqual([]);
  });
});

it('sends a test on request, and keeps choices private to friends', async () => {
  expect((await call('stranger', '/alerts')).status).toBe(403);
  expect((await call('stranger', '/alerts', { phone: PHONE('stranger') })).status).toBe(403);
  await bindings.PEOPLE.getByName('everyone').admit('dev:ida', 'ida');
  expect((await call('ida', '/alerts')).alerts).toEqual({
    on: true,
    hours: [1, 3, 6, 9, 11],
    chat: true,
    ready: true,
  });
  expect((await call('ida', '/alerts', { hours: [12] })).status).toBe(400);
  await call('ida', '/alerts', { phone: PHONE('ida'), test: true });
  await runInDurableObject(user('ida'), (_, state) => {
    state.storage.sql.exec("UPDATE choices SET value = '1' WHERE key = 'test'");
  });
  await deliver('ida');
  expect(to('ida').map((m) => m.notification.title)).toEqual(['Notifications work']);
});
