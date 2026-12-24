import { env, evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import type { Summary } from '@strata/match';
import { expect, it } from 'vitest';
import type { Env } from '../src/env.ts';
import { forWidget } from '../src/widget.ts';

const bindings = env as unknown as Env;
const people = () => bindings.PEOPLE.getByName('everyone');

async function ask(pass: string, path: string, body?: unknown) {
  const response = await exports.default.fetch(
    new Request(`http://localhost/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${pass}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
  // biome-ignore lint/suspicious/noExplicitAny: each test checks the parts it uses
  return { status: response.status, ...((await response.json()) as any) };
}
const call = (who: string, path: string, body?: unknown) => ask(`dev.${who}`, path, body);
const look = (key: string) => ask(`widget.${key}`, '/widget');
const keyFor = async (who: string): Promise<string> => (await call(who, '/widget', {})).key;

async function newMatch(...names: string[]): Promise<string> {
  await people().admit(`dev:${names[0]}`, names[0]!);
  const { update } = await call(names[0]!, '/matches', { name: names[0], speed: 'blitz' });
  for (const name of names.slice(1)) await call(name, `/matches/${update.id}/join`, { name });
  await call(names[0]!, `/matches/${update.id}/start`, {});
  return update.id;
}

const summary = (over: Partial<Summary> = {}): Summary => ({
  id: 'aaaaaaaaaaaa',
  seat: 0,
  status: 'playing',
  speed: 'quick',
  players: ['Ann', 'Ben', 'Cat'],
  turn: 7,
  turnLimit: 160,
  yourMove: true,
  waitingFor: ['Ben'],
  away: false,
  holidayUntil: null,
  night: null,
  deadline: 1000,
  ...over,
});

it('shows whose turn it is, and changes as soon as a turn is confirmed', async () => {
  const id = await newMatch('ann', 'ben');
  const key = await keyFor('ann');
  const before = await look(key);
  expect(before.matches).toEqual([
    { id, title: 'ben', status: 'Your move', turn: 1, yourMove: true, deadline: expect.any(Number) },
  ]);
  expect(before.matches[0].deadline).toBeGreaterThan(before.at);
  const confirm = { id: 'confirm-ann-1', turn: 1, action: { type: 'confirm' } };
  await call('ann', `/matches/${id}/act`, confirm);
  expect((await look(key)).matches).toMatchObject([{ status: 'Waiting for ben', yourMove: false }]);
  expect((await look(await keyFor('ben'))).matches).toMatchObject([{ status: 'Your move', title: 'ann' }]);
});

it('gives a key that opens nothing but the widget, and only to friends', async () => {
  const id = await newMatch('cat');
  const key = await keyFor('cat');
  for (const [path, body] of [
    ['/matches'],
    [`/matches/${id}`],
    ['/alerts'],
    ['/people'],
    ['/widget', {}],
    [`/matches/${id}/act`, { id: 'confirm-cat-1', turn: 1, action: { type: 'confirm' } }],
  ] as const)
    expect((await ask(`widget.${key}`, path, body)).status).toBe(401);
  expect((await call('cat', '/widget')).status).toBe(401);
  for (const bad of ['', 'x', 'a'.repeat(32), `${key}a`]) expect((await look(bad)).status).toBe(401);
  expect(await call('stranger', '/widget', {})).toMatchObject({ status: 403, error: 'not-invited' });
  expect((await call('cat', '/widget', { forget: 5 })).status).toBe(400);
  // Reading the database would not give anyone a key.
  await runInDurableObject(people(), (_, state) => {
    expect(JSON.stringify(state.storage.sql.exec('SELECT * FROM widgets').toArray())).not.toContain(key);
  });
});

it('stops at signing out, at removal, and for the oldest of many phones', async () => {
  await newMatch('dan');
  await newMatch('eve');
  const [dan, eve] = [await keyFor('dan'), await keyFor('eve')];
  // Nobody can cancel another player's widget.
  await call('eve', '/widget', { forget: dan });
  expect((await look(dan)).status).toBe(200);
  await call('dan', '/widget', { forget: dan });
  expect((await look(dan)).status).toBe(401);

  const later: string[] = [];
  for (let i = 0; i < 10; i++) later.push(await keyFor('eve'));
  expect((await look(eve)).status).toBe(401);
  expect((await look(later[0]!)).status).toBe(200);

  const { id } = (await people().list('')).find((p) => p.name === 'eve')!;
  await people().setRemoved(id, true, 'dev:owner');
  expect((await look(later[9]!)).status).toBe(401);
  await people().setRemoved(id, false, 'dev:owner');
  expect((await look(later[9]!)).status).toBe(401);
});

it('still shows the other matches when one cannot be opened', async () => {
  const good = await newMatch('fay');
  const bad = await newMatch('fay');
  const key = await keyFor('fay');
  const match = bindings.MATCHES.getByName(bad);
  await runInDurableObject(match, (_, state) => {
    state.storage.sql.exec("UPDATE saved SET value = 'damaged' WHERE key = 'state'");
  });
  await evictDurableObject(match);
  expect((await look(key)).matches.map((m: { id: string }) => m.id)).toEqual([good]);
});

it('puts the most urgent match first and leaves out what is over', () => {
  const shown = forWidget([
    summary({ id: 'lobby', status: 'lobby', turn: 0, yourMove: false, deadline: null }),
    summary({ id: 'over', status: 'finished', yourMove: false }),
    summary({ id: 'left', away: true, yourMove: false }),
    summary({ id: 'done', yourMove: false, waitingFor: ['Ben', 'Cat'] }),
    summary({ id: 'holiday', yourMove: false, holidayUntil: 9, deadline: 1500 }),
    summary({ id: 'paused', deadline: null }),
    summary({ id: 'late', deadline: 2000 }),
    summary({ id: 'soon', players: ['Ann'] }),
  ]);
  expect(shown.map((m) => [m.id, m.title, m.status, m.deadline])).toEqual([
    ['soon', 'Only bots', 'Your move', 1000],
    ['late', 'Ben and Cat', 'Your move', 2000],
    ['paused', 'Ben and Cat', 'Your move', null],
    ['done', 'Ben and Cat', 'Waiting for Ben and Cat', 1000],
    ['holiday', 'Ben and Cat', 'A bot is playing for you', 1500],
    ['lobby', 'Ben and Cat', 'Waiting to start', null],
  ]);
});
