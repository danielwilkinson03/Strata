import { env, evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import type { MatchUpdate, Update } from '@strata/match';
import { exportPKCS8, generateKeyPair } from 'jose';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminToken, backupKey, labelFor, openKeys, seal, unseal } from '../src/backup-key.ts';
import { BackupObject, keep, type Status } from '../src/backup-object.ts';
import type { Env } from '../src/env.ts';
import { MatchObject } from '../src/match-object.ts';
import { PeopleObject } from '../src/people-object.ts';

const bindings = env as unknown as Env;
const KEY = await backupKey('test signing key');

/** Stands in for Google: signs the server in and keeps documents the way Firestore does. */
class FakeGoogle {
  docs = new Map<string, Record<string, never>>();
  mode: 'working' | 'no-database' | 'down' | 'open' | 'read-only' = 'working';
  /** Turns down writes to this shelf, as for a backup that is too big. */
  refuse: string | null = null;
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
      if (this.mode === 'read-only')
        return new Response('{"error":{"status": "RESOURCE_EXHAUSTED"}}', { status: 429 });
      if (this.refuse && (await request.clone().text()).includes(this.refuse))
        return new Response('{"error":{"status": "INVALID_ARGUMENT"}}', { status: 400 });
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

/** Changes reported to the keeper of backups, which happens just after the player gets an answer. */
let sent = 0;
let arrived = 0;
type Reporter = { tellBackups(): void; store?: { changed: boolean } };
for (const { prototype } of [MatchObject, PeopleObject] as unknown as { prototype: Reporter }[]) {
  const { tellBackups } = prototype;
  prototype.tellBackups = function () {
    // A match only reports when something was saved. The friends list always does.
    if (this.store?.changed ?? true) sent++;
    tellBackups.call(this);
  };
}
const { changed } = BackupObject.prototype;
BackupObject.prototype.changed = async function (id) {
  try {
    await changed.call(this, id);
  } finally {
    arrived++;
  }
};
/** Waits until every report has arrived, however slow the computer is. */
async function reported(): Promise<void> {
  for (let i = 0; arrived < sent; i++) {
    if (i > 1000) throw new Error(`Only ${arrived} of ${sent} changes were reported`);
    await new Promise((next) => setTimeout(next, 5));
  }
}

let google: FakeGoogle;
/** A day ahead, so that no alarm goes off by itself: only `later` makes time pass. */
let clock = Date.now() + 86_400_000;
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
afterEach(async () => {
  try {
    // Otherwise a late report could end up in the next test.
    await reported();
  } finally {
    // One lost report must not fail the tests after this one too.
    arrived = sent;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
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
  await reported();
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
describe('backups', () => {
  it('copies each change out within a minute, encrypted, with nothing readable in it', async () => {
    const id = await newMatch('annabelle1815', 'benedict1791');
    await confirm('annabelle1815', id, 1);
    await confirm('benedict1791', id, 1);
    await later();
    expect(await automation('status')).toMatchObject({ state: 'ok', problems: [], matches: 1, waiting: 0 });
    expect(google.copies).toHaveLength(2);
    // What is readable: everything but the sealed data itself, which is random and can hold any short word.
    const sealed: string[] = [];
    const readable = JSON.stringify([...google.docs], (key, value) => {
      if (key !== 'bytesValue') return value;
      sealed.push(value);
      return '';
    });
    expect(sealed).toHaveLength(2);
    const secrets = [id, 'annabelle1815', 'benedict1791'];
    for (const secret of [...secrets, 'dev:', 'rome', 'blitz', '"turn"'])
      expect(readable).not.toContain(secret);
    // These are too long to turn up by chance. Packing would also hide them, so prove that it is locked as well.
    for (const data of sealed) {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      for (const secret of secrets) expect(atob(data)).not.toContain(secret);
      const unpacked = new Blob([bytes.slice(13)]).stream().pipeThrough(new DecompressionStream('gzip'));
      await expect(new Response(unpacked).text()).rejects.toThrow();
    }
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
    await later();
    await confirm('eve', id, 1);
    expect(viewOf(await call('dev.eve', `/matches/${id}`)).turn).toBe(2);
    expect(await automation('restore')).toMatchObject({ restored: 0, kept: 1, failed: 0 });
    expect(viewOf(await call('dev.eve', `/matches/${id}`)).turn).toBe(2);
  });

  it('replaces a damaged match from its last good copy, and keeps the damaged one aside', async () => {
    const id = await newMatch('fay');
    await later();
    const { commits } = google;
    const stub = bindings.MATCHES.getByName(id);
    await runInDurableObject(stub, (_, state) => {
      state.storage.sql.exec("UPDATE saved SET value = '{broken' WHERE key = 'state'");
    });
    await evictDurableObject(stub);
    // Not through the match, so it is not one of the reports being counted.
    await keeper().changed(id);
    arrived--;
    await later();
    expect(google.commits).toBe(commits);
    expect((await automation('status')).problems).toEqual(['1 matches cannot be opened']);
    expect(await automation('restore')).toMatchObject({ restored: 1, failed: 0 });
    expect(viewOf(await call('dev.fay', `/matches/${id}`)).turn).toBe(1);
    await runInDurableObject(stub, (_, state) => {
      const aside = state.storage.sql.exec("SELECT value FROM saved WHERE key = 'damaged-state'").one();
      expect(aside.value).toBe('{broken');
    });
    await later();
    expect((await automation('status')).state).toBe('ok');
  });

  it('puts a match back with the days away its players have now, not the ones they had then', async () => {
    const id = await newMatch('uma2', 'vic2');
    const days = (n: number) => ({ from: clock - 1000, to: clock + n * 24 * 3_600_000 });
    await call('dev.uma2', '/holiday', { holiday: days(3) });
    await later();
    await call('dev.uma2', '/holiday', { holiday: null });
    const { to } = days(5);
    await call('dev.vic2', '/holiday', { holiday: days(5) });
    await wipe(bindings.MATCHES.getByName(id));
    expect(await automation('restore')).toMatchObject({ restored: 1, failed: 0 });
    expect((await call('dev.uma2', `/matches/${id}`)).update).toMatchObject({
      here: [0],
      holidays: [{ seat: 1, until: to }],
    });
  });

  it('keeps going when the backup database is missing or down, without holding up play', async () => {
    google.mode = 'no-database';
    const id = await newMatch('gus');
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

  it('makes the waiting backups at once when a check finds that the database is back', async () => {
    google.mode = 'no-database';
    await newMatch('zoe');
    await later();
    expect((await automation('check')).state).toBe('off');
    // Reading works again before writing does, which is not enough.
    google.mode = 'read-only';
    expect(await automation('check')).toMatchObject({
      state: 'problem',
      problems: ['The backup database cannot be reached'],
    });
    google.mode = 'working';
    // Two checks at the same time share one round of backups.
    const both = await Promise.all([automation('check'), automation('check')]);
    for (const found of both)
      expect(found).toMatchObject({ state: 'ok', problems: [], matches: 1, waiting: 0 });
    expect(google.copies).toHaveLength(2);
    expect(google.commits).toBe(2);
    // The rest of the check still runs when backups cannot be made.
    google.mode = 'read-only';
    await newMatch('yan');
    await later();
    const damaged = google.copies[0]!;
    google.docs.delete(damaged);
    expect((await automation('check')).problems).toEqual([
      'A backup could not be restored, so a new one is being made',
      'The backup database cannot be reached',
    ]);
  });

  it('finds a change nobody reported', async () => {
    const id = await newMatch('hal');
    await reported();
    await runInDurableObject(keeper(), (_, state) => {
      state.storage.sql.exec('DELETE FROM items');
    });
    await later(7 * 3_600_000);
    expect(await automation('status')).toMatchObject({ matches: 1 });
    expect(id).toHaveLength(12);
  });

  it('does not replace the friends list with a shorter one', async () => {
    await newMatch('ida', 'jon');
    await later();
    await wipe(bindings.PEOPLE.getByName('everyone'));
    await bindings.PEOPLE.getByName('everyone').admit('dev:new', 'New');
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
    await later();
    await wipe(people);
    await automation('restore');
    expect(await people.standing('dev:kit')).toBe('removed');
  });

  it('proves each day that a restore works, and notices an altered or readable backup', async () => {
    await newMatch('lea');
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
    expect((await automation('check')).problems).toContain(
      'A backup could not be restored, so a new one is being made',
    );
    google.mode = 'open';
    expect((await automation('check')).problems).toContain('The backup database is open to strangers');
  });

  it('answers only our own automation, and gives it counts, never anything about a match', async () => {
    const id = await newMatch('mia');
    await later();
    for (const who of ['dev.mia', 'dev.owner', KEY, ''])
      for (const chore of ['status', 'check', 'restore'])
        expect((await call(who, `/backups/${chore}`, {})).status).toBe(404);
    expect((await call(await adminToken(KEY), '/backups/status')).status).toBe(404);
    for (const chore of ['status', 'check', 'restore'])
      expect(JSON.stringify(await automation(chore))).not.toMatch(new RegExp(`${id}|mia|dev:`));
  });
});

describe('when something is wrong with a backup', () => {
  type Sealed = { fields: { data: { bytesValue: string } } };
  const spoil = (path: string) => {
    const { data } = (google.docs.get(path) as unknown as Sealed).fields;
    data.bytesValue = `${data.bytesValue.slice(0, 40)}${data.bytesValue[40] === 'A' ? 'B' : 'A'}${data.bytesValue.slice(41)}`;
  };
  const labelOf = (id: string) => openKeys(KEY).then((keys) => labelFor(keys, id));
  const nextTurn = async (who: string, id: string, turn: number) => {
    await confirm(who, id, turn);
    await later();
  };

  it('files the other matches when one is refused', async () => {
    const bad = await newMatch('ann2');
    await reported();
    clock += 1000;
    await newMatch('ben2');
    await reported();
    google.refuse = await labelOf(bad);
    await later();
    expect(await automation('status')).toMatchObject({
      matches: 1,
      problems: ['1 backups were refused by the backup database'],
    });
    google.refuse = null;
    await later(11 * 60_000);
    expect(await automation('status')).toMatchObject({ state: 'ok', matches: 2 });
  });

  it('makes a damaged or vanished backup again by itself, even for a match nobody plays', async () => {
    const id = await newMatch('cat2');
    await nextTurn('cat2', id, 1);
    // Turn 1 went out together with turn 2, so there is one copy.
    spoil(google.copies.find((k) => k.endsWith('/copies/2'))!);
    expect((await automation('check')).state).toBe('problem');
    await later();
    expect((await automation('check')).state).toBe('ok');
    google.docs.clear();
    expect((await automation('check')).state).toBe('problem');
    await later();
    expect((await automation('check')).state).toBe('ok');
    expect(google.copies).toHaveLength(2);
  });

  it('reports a damaged newest copy, and falls back on the one before it to put a match back', async () => {
    const id = await newMatch('dan2');
    await later();
    await nextTurn('dan2', id, 1);
    spoil(google.copies.find((k) => k.endsWith('/copies/2'))!);
    await wipe(bindings.MATCHES.getByName(id));
    expect(await automation('restore')).toMatchObject({ restored: 1, older: 1, failed: 0 });
    expect(viewOf(await call('dev.dan2', `/matches/${id}`)).turn).toBe(1);
  });

  it('files everything again under a new key and clears out the old, and says when a key is missing', async () => {
    const id = await newMatch('eve2');
    await later();
    const old = [...google.docs.keys()];
    const useKey = async (key: string) => {
      bindings.BACKUP_KEY = key;
      await runInDurableObject(keeper(), (object) => {
        (object as unknown as { env: Env }).env.BACKUP_KEY = key;
      });
    };
    const ask = async (key: string, chore: string) => call(await adminToken(key), `/backups/${chore}`, {});
    const next = await backupKey('next');
    await useKey(next);
    expect(await ask(next, 'restore')).toMatchObject({ locked: 2, restored: 0 });
    await later(7 * 3_600_000);
    expect(old.filter((k) => google.docs.has(k))).toEqual([]);
    expect(google.copies).toHaveLength(2);
    expect((await ask(next, 'check')).state).toBe('ok');
    await useKey(KEY);
    await wipe(keeper());
    await useKey(KEY);
    expect((await automation('check')).problems.join()).toContain('made with another key');
    expect(id).toHaveLength(12);
  });

  it('notices when a finished match is gone', async () => {
    const id = await newMatch('fay2');
    await later();
    await wipe(bindings.MATCHES.getByName(id));
    await later(7 * 3_600_000);
    expect((await automation('status')).problems).toEqual(['1 matches are missing from the live server']);
  });

  it('forgets a lobby once everyone has left it', async () => {
    await bindings.PEOPLE.getByName('everyone').admit('dev:gus2', 'gus2');
    const { update } = await call('dev.gus2', '/matches', { name: 'gus2', speed: 'quick' });
    await later();
    expect(google.copies).toHaveLength(2);
    await call('dev.gus2', `/matches/${update.id}/leave`, {});
    await later();
    expect(google.copies).toHaveLength(1);
    expect((await automation('check')).state).toBe('ok');
  });

  it('gives the seat of someone removed since the backup to a bot', async () => {
    const id = await newMatch('hal2', 'ida2');
    await later();
    await wipe(bindings.MATCHES.getByName(id));
    const people = bindings.PEOPLE.getByName('everyone');
    const ida = (await people.list('')).find((p) => p.name === 'ida2')!;
    await people.setRemoved(ida.id, true, '');
    expect(await automation('restore')).toMatchObject({ restored: 1 });
    expect((await call('dev.hal2', `/matches/${id}`)).update).toMatchObject({ away: [1] });
    // Letting them back in is not undone by an older backup.
    await later();
    await people.setRemoved(ida.id, false, '');
    await automation('restore');
    expect(await people.standing('dev:ida2')).toBe('friend');
  });

  it('leaves a match alone that a newer server saved', async () => {
    const id = await newMatch('jon2');
    await later();
    await nextTurn('jon2', id, 1);
    const stub = bindings.MATCHES.getByName(id);
    const state = () =>
      runInDurableObject(
        stub,
        (_, s) =>
          s.storage.sql.exec<{ value: string }>("SELECT value FROM saved WHERE key = 'state'").one().value,
      );
    await runInDurableObject(stub, (_, s) => {
      s.storage.sql.exec("UPDATE saved SET value = json_set(value, '$.version', 999) WHERE key = 'state'");
    });
    await evictDurableObject(stub);
    const newer = await state();
    expect(await automation('restore')).toMatchObject({ restored: 0, kept: 0, failed: 1 });
    expect(await state()).toBe(newer);
  });

  it('repairs a running match that lost only its state', async () => {
    const id = await newMatch('kit2');
    await later();
    const stub = bindings.MATCHES.getByName(id);
    await runInDurableObject(stub, (_, s) => {
      s.storage.sql.exec("DELETE FROM saved WHERE key = 'state'");
    });
    await evictDurableObject(stub);
    await later(7 * 3_600_000);
    expect((await automation('status')).problems).toEqual(['1 matches cannot be opened']);
    expect(await automation('restore')).toMatchObject({ restored: 1, failed: 0 });
    expect(viewOf(await call('dev.kit2', `/matches/${id}`)).turn).toBe(1);
  });

  it('notices a lost friends list even after everyone has joined again', async () => {
    const people = bindings.PEOPLE.getByName('everyone');
    for (const who of ['lea2', 'mia2']) await people.admit(`dev:${who}`, who);
    const mia = (await people.list('')).find((p) => p.name === 'mia2')!;
    await people.setRemoved(mia.id, true, '');
    await later();
    await wipe(people);
    for (const who of ['lea2', 'mia2', 'new2']) await people.admit(`dev:${who}`, who);
    await later();
    expect((await automation('status')).problems).toEqual(['1 friends list has lost people']);
    expect(await automation('restore')).toMatchObject({ people: 2 });
    expect(await people.standing('dev:mia2')).toBe('removed');
    await later(11 * 60_000);
    expect((await automation('status')).state).toBe('ok');
  });

  it('goes on when one player account cannot be read', async () => {
    let restoreUsers = (): unknown => null;
    const id = await newMatch('nan2', 'oli2');
    await wipe(keeper());
    await runInDurableObject(keeper(), (object) => {
      const { env: own } = object as unknown as { env: Env };
      const real = own.USERS;
      restoreUsers = () => Object.assign(own, { USERS: real });
      const USERS = {
        getByName: (uid: string) =>
          uid === 'dev:oli2' ? { matches: () => Promise.reject(new Error('broken')) } : real.getByName(uid),
      };
      Object.assign(own, { BACKUP_KEY: KEY, FIREBASE_SERVICE_ACCOUNT: account, USERS });
    });
    await keeper().status();
    await later();
    expect(await automation('status')).toMatchObject({
      matches: 1,
      problems: ['1 player accounts could not be read'],
    });
    expect(id).toHaveLength(12);
    restoreUsers();
  });

  it('is content with a server nobody plays on yet', async () => {
    await later();
    expect(await automation('check')).toMatchObject({ state: 'ok', problems: [] });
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
