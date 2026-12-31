/** The game server's front door: checks who is asking, then passes the request to the right match. */
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_RULES,
  DEFAULT_WORLD,
  isDifficulty,
  parseRules,
  parseVictories,
  parseWorld,
  randomId,
  secureRng,
  VICTORY_IDS,
} from '@strata/engine';
import {
  canFound,
  cleanName,
  hallFor,
  isCiv,
  isSpeed,
  parseChat,
  parseHoliday,
  sameHoliday,
} from '@strata/match';
import { isOwner, whoIs } from './auth.ts';
import { adminToken, sameText } from './backup-key.ts';
import { backups, type Env, fame } from './env.ts';
import type { Reply } from './match-object.ts';
import { readAlertChange } from './reminders.ts';
import { forWidget, isWidgetKey, WIDGET } from './widget.ts';

export { BackupObject } from './backup-object.ts';
export { FameObject } from './fame-object.ts';
export { MatchObject } from './match-object.ts';
export { PeopleObject } from './people-object.ts';
export { UserObject } from './user-object.ts';

const MAX_BODY = 4096;
/** A match's id is also its invitation: long enough that nobody can guess one. */
const MATCH_ID_LENGTH = 12;

const CORS = {
  // Requests carry a sign-in token rather than cookies, so other websites gain nothing from calling this.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST',
  'Access-Control-Max-Age': '86400',
};
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: CORS });
const fail = (error: string, status: number): Response => json({ error }, status);

const STATUS: Record<string, number> = {
  'not-found': 404,
  'not-a-member': 404,
  'bad-request': 400,
  'too-fast': 429,
};
const answer = (r: Reply): Response =>
  r.result.ok
    ? json({ at: r.at, update: r.update })
    : json({ error: r.result.error, at: r.at, update: r.update }, STATUS[r.result.error] ?? 409);

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const body: unknown = JSON.parse(text || '{}');
    return typeof body === 'object' && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function handle(request: Request, env: Env): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (pathname === '/api/health')
    return json({
      ok: true,
      rules: env.RULES_VERSION ?? null,
      release: env.RELEASE ?? null,
      version: env.VERSION || null,
    });
  const chore = /^\/api\/backups\/(status|check|restore)$/.exec(pathname)?.[1];
  if (chore) return manageBackups(request, env, chore);

  // The widget has a key of its own, which opens nothing else.
  const pass = /^Bearer (.*)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (pathname === '/api/widget' && request.method === 'GET') return showWidget(env, pass);

  const route =
    /^\/api\/(?:(alerts|widget)|(people)(?:\/([a-z0-9]{10}))?|matches(?:\/([a-z0-9]{12})(?:\/(join|leave|start|act|chat|live|night))?)?|(holiday)|(fame))$/.exec(
      pathname,
    );
  if (!route) return fail('not-found', 404);
  // An app with other rules could show nonsense or crash, so it is told to update before anything else. It can
  // still sign its phone out of notifications and its widget.
  if (!route[1] && env.RULES_VERSION && searchParams.get('rules') !== env.RULES_VERSION)
    return fail('update-needed', 426);
  const account = await whoIs(request, env);
  if (!account) return fail('sign-in-needed', 401);
  const { uid } = account;
  const owner = isOwner(account, env);
  const people = env.PEOPLE.getByName('everyone');
  const standing = owner ? 'friend' : await people.standing(uid);
  const [, phonePath, peoplePath, person, id, verb, holidayPath, famePath] = route;
  if (peoplePath) return owner ? managePeople(request, env, uid, person) : fail('not-found', 404);

  /** The owner may remove someone while their request is on its way. Removing drops matches it can already see. */
  const dropIfRemoved = async (match: { drop(uid: string): Promise<void> }) => {
    if (!owner && (await people.standing(uid)) === 'removed') await match.drop(uid);
  };

  const listing = request.method === 'GET' && !id && !phonePath && !holidayPath && !famePath;
  if (standing !== 'friend') {
    // Strangers can do two things: learn that they need a code, and join a match with one.
    if (listing) return json({ me: { member: false, owner: false, holiday: null }, matches: [] });
    if (standing === 'removed' || request.method !== 'POST' || verb !== 'join')
      return fail('not-invited', 403);
  }
  const user = env.USERS.getByName(uid);
  if (phonePath === 'widget') {
    const body = request.method === 'POST' ? await readBody(request) : null;
    if (!body || (body.forget !== undefined && !isWidgetKey(body.forget))) return fail('bad-request', 400);
    if (body.forget === undefined) return json({ key: await people.addWidget(uid) });
    await people.dropWidget(body.forget, uid);
    return json({ key: null });
  }
  if (phonePath) {
    if (request.method === 'GET') return json({ alerts: await user.alerts() });
    const change = request.method === 'POST' ? readAlertChange(await readBody(request)) : null;
    if (!change) return fail('bad-request', 400);
    if (change.phone) {
      // Whoever used this phone before must not have their notifications shown to this player.
      const before = await people.claimPhone(change.phone, uid);
      if (before) await env.USERS.getByName(before).changeAlerts({ forget: change.phone });
    }
    return json({ alerts: await user.changeAlerts(change) });
  }

  if (holidayPath) {
    const body = request.method === 'POST' ? await readBody(request) : null;
    const holiday = parseHoliday(body?.holiday, Date.now());
    if (holiday === undefined) return fail('bad-request', 400);
    await user.setHoliday(holiday);
    await shareHoliday(env, uid, await user.matches(100_000));
    return json({ holiday: await user.holiday() });
  }

  if (famePath) {
    if (request.method !== 'GET') return fail('not-found', 404);
    await catchUpFame(env, await user.matches(100_000));
    const [results, names] = await Promise.all([fame(env).results(), people.names()]);
    return json({ hall: hallFor(uid, results, new Map(names.map((p) => [p.uid, p.name]))) });
  }

  if (request.method === 'GET') {
    if (!id) {
      const ids = await user.matches();
      const found = await Promise.all(ids.map((m) => env.MATCHES.getByName(m).summary(uid)));
      return json({
        me: { member: true, owner, holiday: await user.holiday() },
        matches: found.filter((m) => m !== null),
      });
    }
    const match = env.MATCHES.getByName(id);
    if (!verb) return answer(await match.look(uid));
    if (verb !== 'live' || request.headers.get('Upgrade') !== 'websocket') return fail('not-found', 404);
    const headers = new Headers(request.headers);
    headers.set('X-Strata-User', uid);
    const response = await match.fetch(new Request(request, { headers }));
    await dropIfRemoved(match);
    return response;
  }

  if (request.method !== 'POST' || verb === 'live') return fail('not-found', 404);
  const body = await readBody(request);
  if (!body) return fail('bad-request', 400);

  if (!id || verb === 'join') {
    const name = cleanName(body.name);
    const civ = body.civ ?? null;
    if (!name || (civ !== null && !isCiv(civ))) return fail('bad-request', 400);
    // Apps from before there was a choice of ruler do not send one.
    const ruler = body.ruler ?? null;
    if (ruler !== null && !canFound(ruler, civ)) return fail('bad-request', 400);
    const matchId = id ?? randomId(secureRng(), MATCH_ID_LENGTH);
    const match = env.MATCHES.getByName(matchId);
    if (!id && !isSpeed(body.speed)) return fail('bad-request', 400);
    // Apps from before there was a choice of map, bots, ways to win disasters or rules do not send one.
    const world = body.world === undefined ? DEFAULT_WORLD : parseWorld(body.world);
    const bots = body.bots ?? DEFAULT_DIFFICULTY;
    const wins = body.wins === undefined ? VICTORY_IDS : parseVictories(body.wins);
    const disasters = body.disasters ?? true;
    const rules = body.rules === undefined ? DEFAULT_RULES : parseRules(body.rules);
    if (!world || !wins || !rules || !isDifficulty(bots) || typeof disasters !== 'boolean')
      return fail('bad-request', 400);
    const reply =
      isSpeed(body.speed) && !id
        ? await match.create(matchId, uid, name, civ, ruler, body.speed, world, bots, wins, disasters, rules)
        : await match.join(uid, name, civ, ruler);
    if (reply.result.ok) {
      // If this is cut short, joining again finishes it.
      // Coming back to a running match keeps the name already on the friends list.
      if (standing !== 'friend' || reply.update?.kind === 'lobby') await people.admit(uid, name);
      await user.addMatch(matchId);
      if (await user.holiday()) await shareHoliday(env, uid, [matchId]);
      await dropIfRemoved(match);
    }
    return answer(reply);
  }
  const match = env.MATCHES.getByName(id);
  if (verb === 'start') return answer(await match.start(uid));
  if (verb === 'leave') {
    const { result, update } = await match.leave(uid);
    // A running match stays on the list, so that the player can come back to it.
    if (result.ok && !update) await user.removeMatch(id);
    return result.ok ? json({ ok: true }) : fail(result.error, STATUS[result.error] ?? 409);
  }
  if (verb === 'night') return answer(await match.setNight(uid, { id: body.id, change: body.change }));
  if (verb === 'act')
    return answer(await match.act(uid, { id: body.id, turn: body.turn, action: body.action }));
  if (verb === 'chat') {
    const request = parseChat(body);
    if (!request) return fail('bad-request', 400);
    const reply = await match.chat(uid, request);
    return reply.ok
      ? json({ at: reply.at, chat: reply.chat })
      : fail(reply.error, STATUS[reply.error] ?? 409);
  }
  return fail('not-found', 404);
}

/** What a phone's home screen shows: only the player's own matches, and only what everyone in them knows. */
async function showWidget(env: Env, pass: string | undefined): Promise<Response> {
  const key = pass?.startsWith(WIDGET) ? pass.slice(WIDGET.length) : null;
  const people = env.PEOPLE.getByName('everyone');
  const uid = isWidgetKey(key) ? await people.widgetOwner(key) : null;
  if (!uid) return fail('sign-in-needed', 401);
  const ids = await env.USERS.getByName(uid).matches();
  // One match that cannot be opened must not hide the others.
  const found = await Promise.allSettled(ids.map((m) => env.MATCHES.getByName(m).summary(uid)));
  const summaries = found.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
  if (summaries.length === 0 && found.some((r) => r.status === 'rejected')) return fail('server-error', 500);
  return json({ at: Date.now(), matches: forWidget(summaries) });
}

/**
 * Tells matches about a player's days away. If those change meanwhile, it goes round again, so that every match
 * ends up with the newest. If this is cut short, the app asks again.
 */
async function shareHoliday(env: Env, uid: string, matches: string[]): Promise<void> {
  const user = env.USERS.getByName(uid);
  for (;;) {
    const holiday = await user.holiday();
    await Promise.all(matches.map((m) => env.MATCHES.getByName(m).setHoliday(uid, holiday)));
    if (sameHoliday(await user.holiday(), holiday)) return;
  }
}

/** Keeps one visit quick. The next one goes on from there. */
const RESULTS_PER_VISIT = 50;
/** Asks this player's matches for results that never arrived, or that are from before there was a hall of fame. */
async function catchUpFame(env: Env, matches: string[]): Promise<void> {
  const missing = await fame(env).missing(matches);
  await Promise.all(
    missing.slice(0, RESULTS_PER_VISIT).map(async (id) => {
      try {
        const ended = await env.MATCHES.getByName(id).outcome();
        if (ended) await fame(env).record(ended.at, ended.result);
      } catch (error) {
        // One damaged match must not close the hall for everyone.
        console.error('A match could not say how it ended', error);
      }
    }),
  );
}

/** Only ever called for the owner. */
async function managePeople(request: Request, env: Env, owner: string, person?: string): Promise<Response> {
  const people = env.PEOPLE.getByName('everyone');
  if (request.method === 'POST' && person) {
    const body = await readBody(request);
    if (typeof body?.removed !== 'boolean') return fail('bad-request', 400);
    const uid = await people.setRemoved(person, body.removed, owner);
    if (!uid) return fail('not-found', 404);
    if (body.removed)
      await Promise.all(
        (await env.USERS.getByName(uid).matches(100_000)).map((m) => env.MATCHES.getByName(m).drop(uid)),
      );
  } else if (request.method !== 'GET' || person) return fail('not-found', 404);
  return json({ people: await people.list(owner) });
}

/**
 * For our own automation on GitHub, which prints the answers in public. So they hold counts and never anything
 * about a match or a person.
 */
async function manageBackups(request: Request, env: Env, chore: string): Promise<Response> {
  const token = request.headers.get('Authorization') ?? '';
  if (request.method !== 'POST' || !env.BACKUP_KEY) return fail('not-found', 404);
  if (!(await sameText(token, `Bearer ${await adminToken(env.BACKUP_KEY)}`))) return fail('not-found', 404);
  const keeper = backups(env);
  if (chore === 'status') return json(await keeper.status());
  if (chore === 'check') return json(await keeper.check());
  const page = (await readBody(request))?.page;
  return json(await keeper.restoreMissing(typeof page === 'string' ? page : undefined));
}

export default {
  async fetch(request, env): Promise<Response> {
    try {
      return await handle(request, env);
    } catch (error) {
      // Details go to the private server log only.
      console.error('Request failed', error);
      return fail('server-error', 500);
    }
  },
} satisfies ExportedHandler<Env>;
