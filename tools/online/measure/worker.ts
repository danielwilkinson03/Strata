/** Lets measure.mjs play turns on the real match code, without sign-in but behind a one-time key. */
import { DurableObject } from 'cloudflare:workers';
import { DEFAULT_WORLD } from '../../../packages/engine/src/index.ts';
import type { MatchObject } from '../../../packages/server/src/match-object.ts';

export { MatchObject } from '../../../packages/server/src/match-object.ts';

interface Env {
  MATCHES: DurableObjectNamespace<MatchObject>;
  KEY?: string;
}
const ME = 'measure';

/** Stands in for the players' accounts and the keeper of backups, which a match tells about every turn. */
export class Listener extends DurableObject {
  hear(): void {}
  changed(): void {}
}

export default {
  async fetch(request, env): Promise<Response> {
    if (!env.KEY || request.headers.get('X-Key') !== env.KEY) return new Response(null, { status: 404 });
    const { pathname } = new URL(request.url);
    const match = env.MATCHES.getByName('match');
    if (pathname === '/new') {
      // The cleverest bots take the most work. Early victories are off, so that the match lasts to the final turn.
      await match.create('measure', ME, 'Measure', null, null, 'quick', DEFAULT_WORLD, 'hard', [], true);
      return Response.json((await match.start(ME)).update);
    }
    const { turn, actions } = (await request.json()) as { turn: number; actions: unknown[] };
    const refused: unknown[] = [];
    for (const action of actions) {
      const { result } = await match.act(ME, { id: crypto.randomUUID(), turn, action });
      if (!result.ok) refused.push(result.error);
    }
    return Response.json({ ...(await match.look(ME)).update, refused });
  },
} satisfies ExportedHandler<Env>;
