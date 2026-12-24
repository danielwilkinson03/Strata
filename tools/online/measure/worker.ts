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
      return Response.json((await match.start(ME)).result);
    }
    const turn = Number(pathname.slice(1));
    const { update } = await match.act(ME, {
      id: `measure-${turn}`,
      turn,
      action: { type: 'confirm' },
    });
    return Response.json({ turn: update?.kind === 'match' ? update.view.turn : null });
  },
} satisfies ExportedHandler<Env>;
