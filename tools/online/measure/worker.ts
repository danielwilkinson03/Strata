/** Lets measure.mjs play turns on the real match code, without sign-in but behind a one-time key. */
import type { MatchObject } from '../../../packages/server/src/match-object.ts';

export { MatchObject } from '../../../packages/server/src/match-object.ts';

interface Env {
  MATCHES: DurableObjectNamespace<MatchObject>;
  KEY?: string;
}
const ME = 'measure';

export default {
  async fetch(request, env): Promise<Response> {
    if (!env.KEY || request.headers.get('X-Key') !== env.KEY) return new Response(null, { status: 404 });
    const { pathname } = new URL(request.url);
    const match = env.MATCHES.getByName('match');
    if (pathname === '/new') {
      await match.create('measure', ME, 'Measure', null, 'quick');
      return Response.json((await match.start(ME)).update);
    }
    const { turn, actions } = (await request.json()) as { turn: number; actions: unknown[] };
    for (const [n, action] of actions.entries())
      await match.act(ME, { id: `measure-${turn}-${n}`, turn, action });
    return Response.json((await match.look(ME)).update);
  },
} satisfies ExportedHandler<Env>;
