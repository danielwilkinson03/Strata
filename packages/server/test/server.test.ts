import { env, evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import type { MatchUpdate, Update } from '@strata/match';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import { isOwner, verifyFirebase, whoIs } from '../src/auth.ts';
import type { Env } from '../src/env.ts';
import worker from '../src/index.ts';
import config from '../wrangler.jsonc?raw';
import { told } from './told.ts';

/** How long to wait for something that should happen, even on a very busy computer. */
const PATIENCE = { timeout: 5000, interval: 10 };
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
    me: { member: boolean; owner: boolean };
    people: { id: string; name: string; removed: boolean; you: boolean }[];
  };
  return { status: response.status, ...data };
}
const viewOf = (r: { update: Update }) => (r.update as MatchUpdate).view;

/** Everyone in these tests is already on the friends list, except where a test says otherwise. */
const admit = (who: string) => bindings.PEOPLE.getByName('everyone').admit(`dev:${who}`, who);

async function newMatch(...names: string[]): Promise<string> {
  await admit(names[0]!);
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
    await told(bindings, id);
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
    const rules = {
      era: 3,
      nukes: false,
      raiders: true,
      shuffled: true,
      homes: true,
      power: true,
      crises: false,
    };
    await admit('wren');
    const made = await call('wren', '/matches', {
      name: 'Wren',
      speed: 'blitz',
      world,
      bots: 'easy',
      wins: [],
      disasters: false,
      rules,
    });
    expect(made).toMatchObject({
      status: 200,
      update: { kind: 'lobby', world, bots: 'easy', wins: [], disasters: false, rules },
    });
    // An app from before there was a choice sends no rules.
    expect(await call('wren', '/matches', { name: 'Wren', speed: 'blitz' })).toMatchObject({
      status: 200,
      update: { rules: { era: 0, nukes: true, homes: false, power: false, crises: true } },
    });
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
      const got: { at: number; update?: MatchUpdate; chat?: object }[] = [];
      response.webSocket!.addEventListener('message', (e) => {
        got.push(JSON.parse(e.data as string));
      });
      response.webSocket!.accept();
      return got;
    };
    const dee = await open('dee');
    // Long enough to notice a message that should not have come.
    const wait = () => new Promise((done) => setTimeout(done, 50));
    // The match, and what players wrote to each other.
    await vi.waitFor(() => expect(dee).toHaveLength(2), PATIENCE);
    const { units } = viewOf(await call('eli', `/matches/${id}`));
    const mine = units.find((u) => u.owner === 1)!;
    const order = { type: 'order', unit: mine.id, order: { do: 'wait' } };
    expect(
      (await call('eli', `/matches/${id}/act`, { id: 'eli-order-1', turn: 1, action: order })).status,
    ).toBe(200);
    await wait();
    expect(dee).toHaveLength(2);
    // Cloudflare clears a quiet match from memory while phones stay connected. That must not break the silence.
    await evictDurableObject(bindings.MATCHES.getByName(id));
    await call('eli', `/matches/${id}`);
    await wait();
    expect(dee).toHaveLength(2);
    await confirm('eli', id, 1);
    await confirm('dee', id, 1);
    await vi.waitFor(() => expect(dee.at(-1)!.update?.view.turn).toBe(2), PATIENCE);
    expect(dee.every((m) => m.chat || m.update?.view.seat === 0)).toBe(true);
  });
});

describe('the friends list', () => {
  it('lets people in with a match code, and only then', async () => {
    expect(await call('ivy', '/matches')).toMatchObject({
      me: { member: false, owner: false, holiday: null },
      matches: [],
    });
    expect((await call('ivy', '/matches', { name: 'Ivy', speed: 'quick' })).error).toBe('not-invited');
    expect((await call('ivy', '/matches/zzzzzzzzzzzz/join', { name: 'Ivy' })).error).toBe('not-found');
    expect((await call('ivy', '/matches')).me.member).toBe(false);
    const { update } = await call('owner', '/matches', { name: 'Owner', speed: 'quick' });
    expect((await call('ivy', `/matches/${update.id}`)).error).toBe('not-invited');
    expect((await call('ivy', `/matches/${update.id}/join`, { name: 'Ivy' })).status).toBe(200);
    expect(await call('ivy', '/matches')).toMatchObject({
      me: { member: true },
      matches: [{ id: update.id }],
    });
    expect((await call('ivy', '/matches', { name: 'Ivy', speed: 'quick' })).status).toBe(200);
  });

  it('shows the list to the owner alone, without account details', async () => {
    await admit('jan');
    expect((await call('jan', '/people')).status).toBe(404);
    const { people } = await call('owner', '/people');
    expect((await call('jan', `/people/${people[0]!.id}`, { removed: true })).status).toBe(404);
    expect(JSON.stringify(people)).not.toMatch(/dev:|@/);
    const jan = people.find((p) => p.name === 'jan')!;
    expect((await call('owner', `/people/${jan.id}`, { removed: 'yes' })).status).toBe(400);
  });

  it('shuts out a removed person at once, and lets the others play on', async () => {
    const id = await newMatch('kim', 'lou');
    const live = await exports.default.fetch(
      new Request(`${BASE}/api/matches/${id}/live`, {
        headers: { Upgrade: 'websocket', 'Sec-WebSocket-Protocol': 'strata, dev.lou' },
      }),
    );
    let closed = 0;
    live.webSocket!.addEventListener('close', (e) => {
      closed = e.code;
    });
    live.webSocket!.accept();
    const find = async () => (await call('owner', '/people')).people.find((p) => p.name === 'lou')!;
    const lou = await find();
    expect((await call('owner', `/people/${lou.id}`, { removed: true })).status).toBe(200);
    expect((await find()).removed).toBe(true);
    await vi.waitFor(() => expect(closed).toBe(4003), PATIENCE);
    expect((await call('lou', `/matches/${id}`)).error).toBe('not-invited');
    expect((await call('lou', `/matches/${id}/join`, { name: 'lou' })).error).toBe('not-invited');
    expect((await confirm('lou', id, 1)).error).toBe('not-invited');
    await confirm('kim', id, 1);
    expect(viewOf(await call('kim', `/matches/${id}`)).turn).toBe(2);
    // Let back in, they return to their own seat.
    await call('owner', `/people/${lou.id}`, { removed: false });
    expect((await call('lou', `/matches/${id}/join`, { name: 'lou' })).status).toBe(200);
    expect(viewOf(await call('lou', `/matches/${id}`)).seat).toBe(1);
  });

  it('does not let a request already on its way undo a removal', async () => {
    const id = await newMatch('pam', 'quin');
    await call('quin', `/matches/${id}/leave`, {});
    // The first answer is from just before the removal, and the second from just after.
    const answers = ['friend', 'removed'];
    const PEOPLE = {
      getByName: () => ({ standing: async () => answers.shift(), admit: async () => {} }),
    } as unknown as Env['PEOPLE'];
    await worker.fetch(
      new Request(`${BASE}/api/matches/${id}/join`, {
        method: 'POST',
        headers: { Authorization: 'Bearer dev.quin' },
        body: JSON.stringify({ name: 'quin' }),
      }),
      { ...bindings, PEOPLE },
    );
    expect(answers).toEqual([]);
    expect((await call('pam', `/matches/${id}`)).update).toMatchObject({ away: [1] });
  });

  it('never removes the owner', async () => {
    await call('owner', '/matches', { name: 'Owner', speed: 'quick' });
    const me = (await call('owner', '/people')).people.find((p) => p.you)!;
    expect((await call('owner', `/people/${me.id}`, { removed: true })).status).toBe(404);
  });
});

describe('match nights and days away', () => {
  it('starts a match night when both agree, and books the shorter time', async () => {
    const id = await newMatch('nia', 'oli');
    const night = (who: string, change: object, request = `night-${who}-${JSON.stringify(change).length}`) =>
      call(who, `/matches/${id}/night`, { id: request, change });
    const five = { do: 'propose', minutes: 5 };
    expect((await night('nia', { ...five, minutes: 4 })).error).toBe('bad-request');
    expect((await call('nia', `/matches/${id}/night`, {})).error).toBe('bad-request');
    await admit('eve');
    expect((await night('eve', five)).status).toBe(404);
    expect((await night('nia', five, 'proposal-1')).update).toMatchObject({
      night: { on: false, agreed: [0], asked: [1] },
    });
    const begun = (await night('oli', { do: 'agree', night: 'proposal-1' })).update as MatchUpdate;
    expect(begun).toMatchObject({ night: { on: true } });
    expect(begun.deadline! - Date.now()).toBeLessThanOrEqual(5 * 60_000);
    await told(bindings, id);
    await runInDurableObject(bindings.MATCHES.getByName(id), async (_, state) =>
      expect(await state.storage.getAlarm()).toBeLessThanOrEqual(begun.deadline!),
    );
    expect((await night('nia', { do: 'stop', night: 'proposal-1' })).update).toMatchObject({
      night: null,
      deadline: begun.deadline,
    });
  });

  it('plays for someone in all their matches, also ones they join later, until they are back', async () => {
    const day = 24 * 60 * 60_000;
    const one = await newMatch('pat', 'rae');
    const two = await newMatch('sam', 'rae');
    const days = { from: Date.now() - day, to: Date.now() + day };
    expect((await call('zoe', '/holiday', { holiday: days })).error).toBe('not-invited');
    for (const bad of [{}, { holiday: { from: 1, to: 2 } }, { holiday: 'soon' }])
      expect((await call('rae', '/holiday', bad)).error).toBe('bad-request');
    expect((await call('rae', '/holiday', { holiday: days })).status).toBe(200);
    expect((await call('rae', '/matches')).me).toMatchObject({ holiday: days });
    const three = await newMatch('tom', 'rae');
    for (const [id, friend] of [
      [one, 'pat'],
      [two, 'sam'],
      [three, 'tom'],
    ] as const) {
      expect((await call(friend, `/matches/${id}`)).update).toMatchObject({
        waitingFor: [0],
        holidays: [{ seat: 1, until: days.to }],
      });
      expect((await confirm('rae', id, 1)).error).toBe('away');
    }
    expect((await call('pat', '/matches')).me).toMatchObject({ holiday: null });
    // One damaged match must not get in the way of the others.
    const broken = bindings.MATCHES.getByName(three);
    await runInDurableObject(broken, (_, state) => {
      state.storage.sql.exec("UPDATE saved SET value = '{' WHERE key = 'state'");
    });
    await evictDurableObject(broken);
    expect((await call('rae', '/holiday', { holiday: null })).status).toBe(200);
    await confirm('pat', one, 1);
    expect((await call('pat', `/matches/${one}`)).update).toMatchObject({ away: [], waitingFor: [0, 1] });
    expect(await bindings.USERS.getByName('dev:rae').holiday()).toBeNull();
  });
});

describe('leaving', () => {
  it('forgets a lobby, but keeps a running match so the player can come back', async () => {
    await admit('mia');
    const { update } = await call('mia', '/matches', { name: 'mia', speed: 'quick' });
    expect((await call('mia', `/matches/${update.id}/leave`, {})).status).toBe(200);
    expect((await call('mia', '/matches')).matches).toEqual([]);
    const id = await newMatch('mia', 'ned');
    expect((await call('mia', `/matches/${id}/leave`, {})).status).toBe(200);
    expect((await call('mia', '/matches')).matches).toMatchObject([{ id, away: true }]);
    await confirm('ned', id, 1);
    expect((await call('mia', `/matches/${id}/join`, { name: 'Player' })).status).toBe(200);
    const { people } = await call('owner', '/people');
    expect(people.filter((p) => p.name === 'Player')).toEqual([]);
    expect(viewOf(await call('ned', `/matches/${id}`)).turn).toBe(2);
  });
});

describe('keeping people out', () => {
  it('asks an app with other rules to update', async () => {
    const ask = (path: string) =>
      worker.fetch(new Request(`${BASE}/api${path}`, { headers: { Authorization: 'Bearer dev.owner' } }), {
        ...bindings,
        RULES_VERSION: 'abc',
        RELEASE: 'one',
        VERSION: '1.2.0',
      });
    expect((await ask('/matches')).status).toBe(426);
    expect((await ask('/matches?rules=old')).status).toBe(426);
    expect((await ask('/matches?rules=abc')).status).toBe(200);
    expect(await (await ask('/health')).json()).toEqual({
      ok: true,
      rules: 'abc',
      release: 'one',
      version: '1.2.0',
    });
  });

  it('does not set up a database for codes that lead nowhere', async () => {
    await admit('oli');
    await call('oli', '/matches/yyyyyyyyyyyy');
    await call('oli', '/matches/yyyyyyyyyyyy/join', { name: 'Oli' });
    await runInDurableObject(bindings.MATCHES.getByName('yyyyyyyyyyyy'), (_, state) => {
      const tables = state.storage.sql.exec("SELECT name FROM sqlite_master WHERE name = 'saved'").toArray();
      expect(tables).toEqual([]);
    });
  });

  it('needs sign-in, and tells strangers nothing about a match', async () => {
    const id = await newMatch('fay');
    expect((await call(null, `/matches/${id}`)).status).toBe(401);
    await admit('gus');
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
    await admit('hal');
    for (const body of [
      {},
      { name: 'x', speed: 'toString' },
      { name: 'x', speed: 'quick', civ: 'constructor' },
      { name: 'x', speed: 'quick', world: { type: 'moon', size: 'small' } },
      { name: 'x', speed: 'quick', bots: 'unbeatable' },
      { name: 'x', speed: 'quick', wins: ['luck'] },
      { name: 'x', speed: 'quick', disasters: 'often' },
      { name: 'x', speed: 'quick', rules: null },
      { name: 'x', speed: 'quick', rules: { era: 99 } },
      { name: 'x', speed: 'quick', civ: 'rome', ruler: 'constructor' },
      { name: 'x', speed: 'quick', civ: 'rome', ruler: 'solon' },
      // Only someone a country can begin with.
      { name: 'x', speed: 'quick', civ: 'rome', ruler: 'hadrian' },
      { name: 'x', speed: 'quick', ruler: 'trajan' },
    ])
      expect((await call('hal', '/matches', body)).status).toBe(400);
    expect((await call('hal', '/matches', { name: 'x'.repeat(5000), speed: 'quick' })).status).toBe(400);
    expect((await call('hal', '/nothing')).status).toBe(404);
  });

  it('only allows test sign-in on this computer, and never in the published settings', async () => {
    const request = (host: string) =>
      new Request(`https://${host}/api/matches`, { headers: { Authorization: 'Bearer dev.ann' } });
    expect(await whoIs(request('localhost'), { ...bindings, DEV_AUTH: '1' })).toMatchObject({
      uid: 'dev:ann',
    });
    expect(await whoIs(request('strata.example.workers.dev'), { ...bindings, DEV_AUTH: '1' })).toBeNull();
    expect(await whoIs(request('localhost'), { ...bindings, DEV_AUTH: undefined })).toBeNull();
    expect(config).not.toMatch(/"DEV_AUTH"/);
  });

  it('only accepts genuine Google sign-ins for this game', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
    const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256', kid: 'k' }] });
    const token = (
      project: string,
      expires = '1h',
      key: CryptoKey = privateKey,
      by = 'google.com',
      verified = true,
    ) =>
      new SignJWT({
        email: 'Some.One@gmail.com',
        email_verified: verified,
        firebase: { sign_in_provider: by },
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'k' })
        .setSubject('person')
        .setAudience(project)
        .setIssuer(`https://securetoken.google.com/${project}`)
        .setIssuedAt()
        .setExpirationTime(expires)
        .sign(key);
    const forged = (await generateKeyPair('RS256')).privateKey;
    expect(await verifyFirebase(await token('strata'), 'strata', keys)).toEqual({
      uid: 'google:person',
      email: 'Some.One@gmail.com',
    });
    expect(
      await verifyFirebase(await token('strata', '1h', privateKey, 'anonymous'), 'strata', keys),
    ).toBeNull();
    const unverified = await verifyFirebase(
      await token('strata', '1h', privateKey, 'google.com', false),
      'strata',
      keys,
    );
    expect(unverified?.email).toBeNull();
    const owner = (email: string | null, setting?: string) =>
      isOwner({ uid: 'x', email }, { ...bindings, OWNER_EMAIL: setting });
    expect(owner('Some.One@gmail.com', ' someone@Gmail.com\n')).toBe(true);
    expect(owner('some.one@example.com', 'someone@example.com')).toBe(false);
    for (const setting of [undefined, '', ' ']) expect(owner('', setting)).toBe(false);
    expect(owner(null, 'someone@gmail.com')).toBe(false);
    expect(await verifyFirebase(await token('other-app'), 'strata', keys)).toBeNull();
    expect(await verifyFirebase(await token('strata', '-1h'), 'strata', keys)).toBeNull();
    expect(await verifyFirebase(await token('strata', '1h', forged), 'strata', keys)).toBeNull();
    expect(await verifyFirebase('nonsense', 'strata', keys)).toBeNull();
    // Not reaching Google must not look like a bad sign-in, or the app would sign the player out.
    const unreachable = async () => {
      throw new TypeError('fetch failed');
    };
    await expect(verifyFirebase(await token('strata'), 'strata', unreachable)).rejects.toThrow(
      'fetch failed',
    );
  });
});
