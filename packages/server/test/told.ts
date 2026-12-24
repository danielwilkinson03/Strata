import { runInDurableObject } from 'cloudflare:test';
import type { Env } from '../src/env.ts';

/** Waits until a match has told its players about the current turn, which it does just after answering. */
export async function told(env: Env, match: string): Promise<void> {
  for (let i = 0; i < 200; i++) {
    const done = await runInDurableObject(env.MATCHES.getByName(match), (object) => {
      const { telling, news } = object as unknown as { telling: boolean; news(): unknown[] };
      return !telling && news.call(object).length === 0;
    });
    if (done) return;
    await new Promise((next) => setTimeout(next, 10));
  }
  throw new Error('The match never told its players');
}
