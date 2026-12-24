/** The game server's front door: checks who is asking, then passes the request to the right match. */
import { DEFAULT_WORLD, parseWorld, randomId, secureRng } from '@strata/engine';
import { cleanName, isCiv, isSpeed } from '@strata/match';
import { whoIs } from './auth.ts';
import type { Env } from './env.ts';
import type { Reply } from './match-object.ts';

export { MatchObject } from './match-object.ts';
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

const STATUS: Record<string, number> = { 'not-found': 404, 'not-a-member': 404, 'bad-request': 400 };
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
  const { pathname } = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (pathname === '/api/health') return json({ ok: true });

  const route = /^\/api\/matches(?:\/([a-z0-9]{12})(?:\/(join|start|act|live))?)?$/.exec(pathname);
  if (!route) return fail('not-found', 404);
  const uid = await whoIs(request, env);
  if (!uid) return fail('sign-in-needed', 401);
  const user = env.USERS.getByName(uid);
  const [, id, verb] = route;

  if (request.method === 'GET') {
    if (!id) {
      const ids = await user.matches();
      const found = await Promise.all(ids.map((m) => env.MATCHES.getByName(m).summary(uid)));
      return json({ matches: found.filter((m) => m !== null) });
    }
    const match = env.MATCHES.getByName(id);
    if (!verb) return answer(await match.look(uid));
    if (verb !== 'live' || request.headers.get('Upgrade') !== 'websocket') return fail('not-found', 404);
    const headers = new Headers(request.headers);
    headers.set('X-Strata-User', uid);
    return match.fetch(new Request(request, { headers }));
  }

  if (request.method !== 'POST' || verb === 'live') return fail('not-found', 404);
  const body = await readBody(request);
  if (!body) return fail('bad-request', 400);

  if (!id || verb === 'join') {
    const name = cleanName(body.name);
    const civ = body.civ ?? null;
    if (!name || (civ !== null && !isCiv(civ))) return fail('bad-request', 400);
    const matchId = id ?? randomId(secureRng(), MATCH_ID_LENGTH);
    const match = env.MATCHES.getByName(matchId);
    if (!id && !isSpeed(body.speed)) return fail('bad-request', 400);
    // Apps from before there was a choice of map do not send one.
    const world = body.world === undefined ? DEFAULT_WORLD : parseWorld(body.world);
    if (!world) return fail('bad-request', 400);
    const reply =
      isSpeed(body.speed) && !id
        ? await match.create(matchId, uid, name, civ, body.speed, world)
        : await match.join(uid, name, civ);
    if (reply.result.ok) await user.addMatch(matchId);
    return answer(reply);
  }
  const match = env.MATCHES.getByName(id);
  if (verb === 'start') return answer(await match.start(uid));
  if (verb === 'act')
    return answer(await match.act(uid, { id: body.id, turn: body.turn, action: body.action }));
  return fail('not-found', 404);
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
