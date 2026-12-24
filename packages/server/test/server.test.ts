import { env, evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import type { MatchUpdate, Update } from '@strata/match';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { verifyFirebase, whoIs } from '../src/auth.ts';
import type { Env } from '../src/env.ts';
import config from '../wrangler.jsonc?raw';

const BASE = 'http://localhost';
const bindings = env as unknown as Env;

async function call(who: string | null, path: string, body?: unknown) {
  const response = await exports.default.fetch(
    new Request(`${BASE}/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: who ? { Authorization: `Bearer dev.${who}` } : {},
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
  const data = (await response.json()) as {
    error?: string;
    at: number;
    update: Update;
    matches: { id: string }[];
  };
  return { status: response.status, ...data };
}
const viewOf = (r: { update: Update }) => (r.update as MatchUpdate).view;

async function newMatch(...names: string[]): Promise<string> {
  const { update } = await call(names[0]!, '/matches', { name: names[0], speed: 'blitz' });
  for (const name of names.slice(1))
    expect((await call(name, `/matches/${update.id}/join`, { name })).status).toBe(200);
  expect((await call(names[0]!, `/matches/${update.id}/start`, {})).status).toBe(200);
  return update.id;
}
const confirm = (who: string, id: string, turn: number) =>
  call(who, `/matches/${id}/act`, { id: `confirm-${who}-${turn}`, turn, action: { type: 'confirm' } });

describe('playing online', () => {
  it('runs a match for two people from invitation to the next turn', async () => {
    const id = await newMatch('ann', 'ben');
    expect((await call('ben', '/matches')).matches).toMatchObject([
      { id, status: 'playing', yourMove: true },
    ]);
    await confirm('ann', id, 1);
    expect(viewOf(await call('ann', `/matches/${id}`)).turn).toBe(1);
    // Both last confirmations arriving together must still end the turn exactly once.
    await Promise.all([confirm('ben', id, 1), confirm('ben', id, 1), confirm('ann', id, 1)]);
    expect(viewOf(await call('ann', `/matches/${id}`)).turn).toBe(2);
    expect(
      (await call('ann', `/matches/${id}/act`, { id: 'old-turn-1', turn: 1, action: { type: 'confirm' } }))
        .error,
    ).toBe('wrong-turn');
  });

  it('keeps the match when the server restarts in the middle of ending a turn', async () => {
    const id = await newMatch('cat');
    const stub = bindings.MATCHES.getByName(id);
    // Save the confirmation but stop before the turn is worked out, as a crash would.
    await runInDurableObject(stub, async (object, state) => {
      const { room } = object as unknown as { room: { act(uid: string, r: object): unknown } };
      room.act('dev:cat', { id: 'crash-confirm', turn: 1, action: { type: 'confirm' } });
      await state.storage.setAlarm(Date.now() + 60_000);
    });
    await evictDurableObject(stub);
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const after = viewOf(await call('cat', `/matches/${id}`));
    expect(after.turn).toBe(2);
    expect(after.you.confirmed).toBe(false);
  });

  it('plays on the map that was asked for', async () => {
    const world = { type: 'earth', size: 'small' };
    const made = await call('ivy', '/matches', { name: 'Ivy', speed: 'blitz', world });
    expect(made).toMatchObject({ status: 200, update: { kind: 'lobby', world } });
  });

  it('sends live updates to each player, and stays silent about what rivals are doing', async () => {
    const id = await newMatch('dee', 'eli');
    const open = async (who: string) => {
      const response = await exports.default.fetch(
        new Request(`${BASE}/api/matches/${id}/live`, {
          headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': `strata, dev.${who}` },
        }),
      );
      expect(response.status).toBe(101);
      const got: { at: number; update: MatchUpdate }[] = [];
      response.webSocket!.addEventListener('message', (e) => {
        got.push(JSON.parse(e.data as string));
      });
      response.webSocket!.accept();
      return got;
    };
    const dee = await open('dee');
    const wait = () => new Promise((done) => setTimeout(done, 50));
    await wait();
    expect(dee).toHaveLength(1);
    const { units } = viewOf(await call('eli', `/matches/${id}`));
    const mine = units.find((u) => u.owner === 1)!;
    const order = { type: 'order', unit: mine.id, order: { do: 'wait' } };
    expect(
      (await call('eli', `/matches/${id}/act`, { id: 'eli-order-1', turn: 1, action: order })).status,
    ).toBe(200);
    await wait();
    expect(dee).toHaveLength(1);
    // Cloudflare clears a quiet match from memory while phones stay connected. That must not break the silence.
    await evictDurableObject(bindings.MATCHES.getByName(id));
    await call('eli', `/matches/${id}`);
    await wait();
    expect(dee).toHaveLength(1);
    await confirm('eli', id, 1);
    await confirm('dee', id, 1);
    await wait();
    expect(dee.at(-1)!.update.view.turn).toBe(2);
    expect(dee.every((m) => m.update.view.seat === 0)).toBe(true);
  });
});

describe('keeping people out', () => {
  it('needs sign-in, and tells strangers nothing about a match', async () => {
    const id = await newMatch('fay');
    expect((await call(null, `/matches/${id}`)).status).toBe(401);
    const stranger = await call('gus', `/matches/${id}`);
    const missing = await call('gus', '/matches/zzzzzzzzzzzz');
    expect(stranger).toMatchObject({ status: 404, error: 'not-found', update: null });
    expect({ ...stranger, at: 0 }).toEqual({ ...missing, at: 0 });
    expect(
      (await call('gus', `/matches/${id}/act`, { id: 'intruder-1', turn: 1, action: { type: 'confirm' } }))
        .status,
    ).toBe(404);
    expect((await call('gus', `/matches/${id}/join`, { name: 'Gus' })).error).toBe('already-started');
  });

  it('refuses bad requests', async () => {
    for (const body of [
      {},
      { name: 'x', speed: 'toString' },
      { name: 'x', speed: 'quick', civ: 'constructor' },
      { name: 'x', speed: 'quick', world: { type: 'moon', size: 'small' } },
    ])
      expect((await call('hal', '/matches', body)).status).toBe(400);
    expect((await call('hal', '/matches', { name: 'x'.repeat(5000), speed: 'quick' })).status).toBe(400);
    expect((await call('hal', '/nothing')).status).toBe(404);
  });

  it('only allows test sign-in on this computer, and never in the published settings', async () => {
    const request = (host: string) =>
      new Request(`https://${host}/api/matches`, { headers: { Authorization: 'Bearer dev.ann' } });
    expect(await whoIs(request('localhost'), { ...bindings, DEV_AUTH: '1' })).toBe('dev:ann');
    expect(await whoIs(request('strata.example.workers.dev'), { ...bindings, DEV_AUTH: '1' })).toBeNull();
    expect(await whoIs(request('localhost'), { ...bindings, DEV_AUTH: undefined })).toBeNull();
    expect(config).not.toMatch(/"DEV_AUTH"/);
  });

  it('only accepts genuine Google sign-ins for this game', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
    const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256', kid: 'k' }] });
    const token = (project: string, expires = '1h', key: CryptoKey = privateKey) =>
      new SignJWT({})
        .setProtectedHeader({ alg: 'RS256', kid: 'k' })
        .setSubject('person')
        .setAudience(project)
        .setIssuer(`https://securetoken.google.com/${project}`)
        .setIssuedAt()
        .setExpirationTime(expires)
        .sign(key);
    const forged = (await generateKeyPair('RS256')).privateKey;
    expect(await verifyFirebase(await token('strata'), 'strata', keys)).toBe('google:person');
    expect(await verifyFirebase(await token('other-app'), 'strata', keys)).toBeNull();
    expect(await verifyFirebase(await token('strata', '-1h'), 'strata', keys)).toBeNull();
    expect(await verifyFirebase(await token('strata', '1h', forged), 'strata', keys)).toBeNull();
    expect(await verifyFirebase('nonsense', 'strata', keys)).toBeNull();
  });
});
