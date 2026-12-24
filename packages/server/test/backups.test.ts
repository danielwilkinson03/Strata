import { env, evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import type { MatchUpdate, Update } from '@strata/match';
import { exportPKCS8, generateKeyPair } from 'jose';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminToken, backupKey, openKeys, seal, unseal } from '../src/backup-key.ts';
import { keep, type Status } from '../src/backup-object.ts';
import type { Env } from '../src/env.ts';

const bindings = env as unknown as Env;
const KEY = await backupKey('test signing key');

/** Stands in for Google: signs the server in and keeps documents the way Firestore does. */
class FakeGoogle {
  docs = new Map<string, Record<string, never>>();
  mode: 'working' | 'no-database' | 'down' | 'open' = 'working';
  commits = 0;
  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.hostname === 'oauth2.googleapis.com')
      return Response.json({ access_token: 'google-token', expires_in: 3600 });
    expect(url.hostname).toBe('firestore.googleapis.com');
    if (this.mode === 'down') return new Response('{"error":{"status": "UNAVAILABLE"}}', { status: 503 });
    if (this.mode === 'no-database')
      return new Response('The database (default) does not exist for project strata-test', { status: 404 });
    if (!request.headers.has('Authorization') && this.mode !== 'open')
      return new Response('{}', { status: 403 });
    const path = decodeURIComponent(url.pathname).replace('/v1/', '');
    if (path.endsWith(':commit')) {
      this.commits++;
      const { writes } = await request.json<{ writes: { update?: never; delete?: string }[] }>();
      for (const w of writes) {
        if (w.delete) this.docs.delete(w.delete);
        else this.docs.set((w.update as unknown as { name: string }).name, structuredClone(w.update!));
      }
      return Response.json({});
    }
    if (path.endsWith('/shelves')) {
      const all = [...this.docs.keys()].filter((k) => k.startsWith(path) && !k.includes('/copies/')).sort();
      const from = Number(url.searchParams.get('pageToken') ?? 0);
      const to = from + Number(url.searchParams.get('pageSize'));
      return Response.json({
        documents: all.slice(from, to).map((k) => this.docs.get(k)),
        ...(to < all.length ? { nextPageToken: String(to) } : {}),
      });
    }
    const doc = this.docs.get(path);
    return doc ? Response.json(doc) : new Response('Document not found', { status: 404 });
  };
  get copies() {
    return [...this.docs.keys()].filter((k) => k.includes('/copies/'));
  }
}

let google: FakeGoogle;
let clock = Date.now();
let account = '';
const keeper = () => bindings.BACKUPS.getByName('everything');

beforeAll(async () => {
  const { privateKey } = await generateKeyPair('RS256', { extractable: true });
  account = JSON.stringify({
    project_id: 'strata-test',
    client_email: 'server@strata-test.invalid',
    private_key: await exportPKCS8(privateKey),
  });
});
beforeEach(async () => {
  google = new FakeGoogle();
  await wipe(bindings.PEOPLE.getByName('everyone'));
  vi.stubGlobal('fetch', google.fetch);
  // A real one would keep a wiped database from closing until it runs out.
  vi.spyOn(AbortSignal, 'timeout').mockReturnValue(new AbortController().signal);
  vi.spyOn(Date, 'now').mockImplementation(() => clock);
  await runInDurableObject(keeper(), async (object, state) => {
    Object.assign((object as unknown as { env: Env }).env, {
      BACKUP_KEY: KEY,
      FIREBASE_SERVICE_ACCOUNT: account,
    });
    state.storage.sql.exec('DELETE FROM items; DELETE FROM notes');
  });
  Object.assign(bindings, { BACKUP_KEY: KEY, FIREBASE_SERVICE_ACCOUNT: account });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Answer = {
  update: Update;
  matches: { id: string }[];
  problems: string[];
  state: string;
  people: number;
};
async function call(who: string, path: string, body?: unknown) {
  const response = await exports.default.fetch(
    new Request(`http://localhost/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${who}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
  const data = await response.json<Answer>();
  return { status: response.status, ...data };
}
const viewOf = (r: { update: Update }) => (r.update as MatchUpdate).view;

async function newMatch(...names: string[]): Promise<string> {
  await bindings.PEOPLE.getByName('everyone').admit(`dev:${names[0]}`, names[0]!);
  const { update } = await call(`dev.${names[0]}`, '/matches', { name: names[0], speed: 'blitz' });
  for (const name of names.slice(1)) await call(`dev.${name}`, `/matches/${update.id}/join`, { name });
  await call(`dev.${names[0]}`, `/matches/${update.id}/start`, {});
  return update.id;
}
const act = (
  who: string,
  id: string,
  turn: number,
  action: object,
  key = `${who}-${turn}-${Math.random()}`,
) => call(`dev.${who}`, `/matches/${id}/act`, { id: key.replace('.', ''), turn, action });
const confirm = (who: string, id: string, turn: number) => act(who, id, turn, { type: 'confirm' });

/** Lets time pass and the keeper of backups do what is due. */
async function later(ms = 31_000): Promise<void> {
  clock += ms;
  await runDurableObjectAlarm(keeper());
}
async function automation(chore: string, body: object = {}) {
  return call(await adminToken(KEY), `/backups/${chore}`, body);
}
/** Wipes one of the live server's databases, as a disaster would. */
async function wipe(stub: DurableObjectStub): Promise<void> {
  await runInDurableObject(stub as never, async (_, state: DurableObjectState) => {
    const names = state.storage.sql
      .exec<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\'",
      )
      .toArray();
    for (const { name } of names) state.storage.sql.exec(`DROP TABLE ${name}`);
    await state.storage.deleteAlarm();
  });
  await evictDurableObject(stub as never);
}
const settled = () => new Promise((done) => setTimeout(done, 20));

describe('backups', () => {
  it('copies each change out within a minute, encrypted, with nothing readable in it', async () => {
    const id = await newMatch('ann', 'ben');
    await confirm('ann', id, 1);
    await confirm('ben', id, 1);
    await settled();
    await later();
    expect(await automation('status')).toMatchObject({ state: 'ok', problems: [], matches: 1, waiting: 0 });
    expect(google.copies).toHaveLength(2);
    const filed = JSON.stringify([...google.docs]);
    for (const secret of [id, 'ann', 'dev:', 'rome', 'blitz', '"turn"']) expect(filed).not.toContain(secret);
    // Nothing new, so nothing more is sent.
    const { commits } = google;
    await later(7 * 3_600_000);
    expect(google.commits).toBe(commits);
  });

  it('puts back a lost match exactly, with everyone in it', async () => {
    const id = await newMatch('cat', 'dan');
    for (const who of ['cat', 'dan']) await confirm(who, id, 1);
    await act('cat', id, 2, { type: 'confirm' }, 'cat-turn-two');
    const before = {
      cat: await call('dev.cat', `/matches/${id}`),
      dan: await call('dev.dan', `/matches/${id}`),
    };
    await settled();
    await later();

    await wipe(bindings.MATCHES.getByName(id));
    for (const who of ['cat', 'dan']) await wipe(bindings.USERS.getByName(`dev:${who}`));
    await wipe(bindings.PEOPLE.getByName('everyone'));
    await wipe(keeper());
    await runInDurableObject(keeper(), (object) => {
      Object.assign((object as unknown as { env: Env }).env, {
        BACKUP_KEY: KEY,
        FIREBASE_SERVICE_ACCOUNT: account,
      });
    });
    expect((await call('dev.cat', '/matches')).matches).toEqual([]);
    expect((await automation('check')).problems).toContain(
      '2 backups belong to matches the live server does not know',
    );

    clock += 20 * 3_600_000;
    expect(await automation('restore')).toMatchObject({ restored: 1, failed: 0, next: null });
    for (const who of ['cat', 'dan'] as const) {
      expect((await call(`dev.${who}`, '/matches')).matches).toMatchObject([{ id }]);
      expect(viewOf(await call(`dev.${who}`, `/matches/${id}`))).toEqual(viewOf(before[who]));
    }
    // The time the server was away does not count against anyone.
    const { deadline } = (await call('dev.dan', `/matches/${id}`)).update as MatchUpdate;
    expect(deadline! - clock).toBe(12 * 3_600_000);
    // An action the app sends again is recognised, and a confirmed turn stays confirmed.
    expect((await act('cat', id, 2, { type: 'confirm' }, 'cat-turn-two')).status).toBe(200);
    expect((await confirm('cat', id, 2)).status).toBe(409);
    await confirm('dan', id, 2);
    expect(viewOf(await call('dev.cat', `/matches/${id}`)).turn).toBe(3);
  });

  it('never winds back a match that still works', async () => {
    const id = await newMatch('eve');
    await settled();
    await later();
    await confirm('eve', id, 1);
    expect(viewOf(await call('dev.eve', `/matches/${id}`)).turn).toBe(2);
    expect(await automation('restore')).toMatchObject({ restored: 0, kept: 1, failed: 0 });
    expect(viewOf(await call('dev.eve', `/matches/${id}`)).turn).toBe(2);
  });

  it('replaces a damaged match from its last good copy, and keeps the damaged one aside', async () => {
    const id = await newMatch('fay');
    await settled();
    await later();
    const { commits } = google;
    const stub = bindings.MATCHES.getByName(id);
    await runInDurableObject(stub, (_, state) => {
      state.storage.sql.exec("UPDATE saved SET value = '{broken' WHERE key = 'state'");
    });
    await evictDurableObject(stub);
    await keeper().changed(id);
    await later();
    expect(google.commits).toBe(commits);
    expect((await automation('status')).problems).toEqual(['1 matches cannot be opened']);
    expect(await automation('restore')).toMatchObject({ restored: 1, failed: 0 });
    expect(viewOf(await call('dev.fay', `/matches/${id}`)).turn).toBe(1);
    await runInDurableObject(stub, (_, state) => {
      const aside = state.storage.sql.exec("SELECT value FROM saved WHERE key = 'damaged-state'").one();
      expect(aside.value).toBe('{broken');
    });
    await settled();
    await later();
    expect((await automation('status')).state).toBe('ok');
  });

  it('keeps going when the backup database is missing or down, without holding up play', async () => {
    google.mode = 'no-database';
    const id = await newMatch('gus');
    await settled();
    await later();
    expect(await automation('status')).toMatchObject({ state: 'off', lastMinutes: null });
    await confirm('gus', id, 1);
    expect(viewOf(await call('dev.gus', `/matches/${id}`)).turn).toBe(2);
    google.mode = 'down';
    await later(3_600_000);
    const status = (await automation('status')) as unknown as Status;
    expect(status.state).toBe('problem');
    expect(status.problems).toContain('The backup database cannot be reached');
    google.mode = 'working';
    await later(3_600_000);
    expect(await automation('status')).toMatchObject({ state: 'ok', waiting: 0, matches: 1 });
  });

  it('finds a change nobody reported', async () => {
    const id = await newMatch('hal');
    await settled();
    await runInDurableObject(keeper(), (_, state) => {
      state.storage.sql.exec('DELETE FROM items');
    });
    await later(7 * 3_600_000);
    expect(await automation('status')).toMatchObject({ matches: 1 });
    expect(id).toHaveLength(12);
  });

  it('does not replace the friends list with a shorter one', async () => {
    await newMatch('ida', 'jon');
    await settled();
    await later();
    await wipe(bindings.PEOPLE.getByName('everyone'));
    await bindings.PEOPLE.getByName('everyone').admit('dev:new', 'New');
    await settled();
    await later();
    expect((await automation('status')).problems).toEqual(['1 friends list has lost people']);
    expect((await automation('restore')).people).toBeGreaterThanOrEqual(2);
    expect(await bindings.PEOPLE.getByName('everyone').standing('dev:ida')).toBe('friend');
    expect(await bindings.PEOPLE.getByName('everyone').standing('dev:new')).toBe('friend');
  });

  it('keeps a removed person out after a restore', async () => {
    const people = bindings.PEOPLE.getByName('everyone');
    await people.admit('dev:kit', 'Kit');
    const kit = (await people.list('')).find((p) => p.name === 'Kit')!;
    await people.setRemoved(kit.id, true, 'dev:owner');
    await settled();
    await later();
    await wipe(people);
    await automation('restore');
    expect(await people.standing('dev:kit')).toBe('removed');
  });

  it('proves each day that a restore works, and notices an altered or readable backup', async () => {
    await newMatch('lea');
    await settled();
    await later();
    expect(await automation('check')).toMatchObject({ state: 'ok', rehearsed: 2, problems: [] });
    await runInDurableObject(bindings.MATCHES.getByName('restore-rehearsal'), (_, state) => {
      expect(state.storage.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'saved'").toArray()).toEqual(
        [],
      );
    });
    for (const k of google.copies) {
      const doc = google.docs.get(k) as unknown as { fields: { data: { bytesValue: string } } };
      const { data } = doc.fields;
      const at = data.bytesValue.length - 8;
      data.bytesValue = `${data.bytesValue.slice(0, at)}${data.bytesValue[at] === 'A' ? 'B' : 'A'}${data.bytesValue.slice(at + 1)}`;
    }
    expect((await automation('check')).problems).toContain('A backup could not be restored');
    google.mode = 'open';
    expect((await automation('check')).problems).toContain('The backup database is open to strangers');
  });

  it('answers only our own automation, and gives it counts, never anything about a match', async () => {
    const id = await newMatch('mia');
    await settled();
    await later();
    for (const who of ['dev.mia', 'dev.owner', KEY, ''])
      for (const chore of ['status', 'check', 'restore'])
        expect((await call(who, `/backups/${chore}`, {})).status).toBe(404);
    expect((await call(await adminToken(KEY), '/backups/status')).status).toBe(404);
    for (const chore of ['status', 'check', 'restore'])
      expect(JSON.stringify(await automation(chore))).not.toMatch(new RegExp(`${id}|mia|dev:`));
  });
});

describe('how backups are kept', () => {
  it('keeps recent turns and every tenth, and little of a finished match', () => {
    let versions: number[] = [];
    for (let turn = 0; turn <= 300; turn++) versions = keep(versions, turn, false).kept;
    expect(versions).toHaveLength(29 + 20);
    expect(versions).toContain(150);
    expect(versions.at(-1)).toBe(300);
    expect(keep(versions, 300, false).out).toEqual([]);
    const over = keep(versions, 301, true);
    expect(over.kept).toEqual([299, 300, 301]);
    expect(over.out).toHaveLength(47);
  });

  it('opens only with the right key, in the right place', async () => {
    const [keys, others] = [await openKeys(KEY), await openKeys(await backupKey('another'))];
    const sealed = await seal(keys, 'a/1', 'hello');
    expect(await unseal(keys, 'a/1', sealed)).toBe('hello');
    await expect(unseal(keys, 'a/2', sealed)).rejects.toThrow();
    await expect(unseal(others, 'a/1', sealed)).rejects.toThrow();
    // The secret is pasted by hand, so line breaks in it must not change the key.
    expect(await backupKey(' test signing\nkey')).toBe(await backupKey('testsigningkey'));
  });
});
