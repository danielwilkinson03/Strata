import { env, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import type { GameState } from '@strata/engine';
import type { Hall, MatchUpdate, Update } from '@strata/match';
import { expect, it, vi } from 'vitest';
import { aboutToWin } from '../../engine/test/helpers.ts';
import type { Env } from '../src/env.ts';

const bindings = env as unknown as Env;

async function call(who: string | null, path: string, body?: unknown) {
  const response = await exports.default.fetch(
    new Request(`http://localhost/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: who ? { Authorization: `Bearer dev.${who}` } : {},
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
  const data = (await response.json()) as {
    error?: string;
    update: Update;
    hall: Hall;
    people: { id: string; name: string }[];
  };
  return { status: response.status, ...data };
}
const hall = () => bindings.FAME.getByName('everyone');
const known = () => runInDurableObject(hall(), (o) => o.results().map((r) => r.result.id));

async function newMatch(...names: string[]): Promise<string> {
  const { update } = await call('owner', '/matches', { name: 'Owner', speed: 'blitz' });
  for (const name of names) await call(name, `/matches/${update.id}/join`, { name });
  await call('owner', `/matches/${update.id}/start`, {});
  return update.id;
}
/** Plays the last turn of a match. */
async function finish(id: string, ...names: string[]): Promise<void> {
  const turn = await runInDurableObject(bindings.MATCHES.getByName(id), (o) => {
    const { game } = (o as unknown as { room: { game: GameState } }).room;
    aboutToWin(game);
    return game.turn;
  });
  for (const who of ['owner', ...names]) {
    const action = { type: 'confirm' };
    expect((await call(who, `/matches/${id}/act`, { id: `last-${who}-turn`, turn, action })).status).toBe(
      200,
    );
  }
}

it('remembers a finished match once, shows it to friends alone, and gives nothing away', async () => {
  const id = await newMatch('ann', 'ben');
  expect((await call('ann', '/fame')).hall).toEqual({ friends: [], records: [], matches: [], total: 0 });
  await finish(id, 'ann', 'ben');
  await vi.waitFor(async () => expect(await known()).toEqual([id]), { timeout: 5000, interval: 10 });

  const after = (await call('ann', `/matches/${id}`)).update as MatchUpdate;
  expect(after.view.ending).toBeTruthy();
  const shown = await call('ann', '/fame');
  expect(shown.hall.total).toBe(1);
  expect(shown.hall.friends.map((f) => f.name).sort()).toEqual(['Owner', 'ann', 'ben']);
  const [match] = shown.hall.matches;
  expect(match!.players.map((p) => p.score)).toEqual(
    match!.players.map(
      (p) => after.view.ending!.scores[after.view.players.findIndex((o) => o.civ === p.civ)],
    ),
  );
  expect(match!.players.flatMap((p) => p.medals)).toHaveLength(after.view.medals!.length);
  expect(match!.players.filter((p) => p.you).map((p) => p.name)).toEqual(['ann']);
  expect(JSON.stringify(shown.hall)).not.toMatch(new RegExp(`${id}|dev:|uid|@`));

  // Looking again, and leaving the finished match, change nothing.
  await call('ann', `/matches/${id}/leave`, {});
  expect((await call('ann', '/fame')).hall).toEqual(shown.hall);

  expect((await call(null, '/fame')).status).toBe(401);
  expect((await call('stranger', '/fame')).error).toBe('not-invited');
  expect((await call('ann', '/fame', {})).status).toBe(404);
  const { people } = await call('owner', '/people');
  await call('owner', `/people/${people.find((p) => p.name === 'ben')!.id}`, { removed: true });
  expect((await call('ben', '/fame')).error).toBe('not-invited');
  expect((await call('ann', '/fame')).hall.friends.map((f) => f.name).sort()).toEqual(['Owner', 'ann']);
});

it('asks a match again for a result that got lost, even if another match is damaged', async () => {
  const id = await newMatch('cat');
  const broken = await newMatch('cat');
  await finish(id, 'cat');
  await vi.waitFor(async () => expect(await known()).toContain(id), { timeout: 5000, interval: 10 });
  await runInDurableObject(hall(), (_, state) => {
    state.storage.sql.exec('DELETE FROM results');
  });
  await runInDurableObject(bindings.MATCHES.getByName(broken), (o) => {
    Object.assign(o, {
      outcome: () => {
        throw new Error('Damaged on purpose');
      },
    });
  });
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect((await call('cat', '/fame')).hall.total).toBe(1);
  expect(log).toHaveBeenCalled();
  log.mockRestore();
  expect(await known()).toEqual([id]);
});
