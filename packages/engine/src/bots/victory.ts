/** How a bot goes for the early victories, and tries to keep others from them. */
import { parseItem } from '../rules.ts';
import type { Item, ViewCity, ViewPlayer } from '../types.ts';
import { promised } from './council.ts';
import type { Mind } from './mind.ts';

/** The city that should work on the next space project, if one can be started and nobody is at it. */
export function projectSite(m: Mind): { city: ViewCity; item: Item } | null {
  if (m.myCities.some((c) => c.own!.making?.startsWith('project:'))) return null;
  const best = [...m.myCities].sort((a, b) => b.own!.yields.production - a.own!.yields.production)[0];
  const item = best?.own?.options.find((o) => parseItem(o.item).project)?.item;
  return item ? { city: best!, item } : null;
}

/** How much a bot would like to see this country lead the World Council. */
function regard(m: Mind, p: ViewPlayer): number {
  const { view } = m;
  const { council } = view;
  const votes = p.race?.votes ?? 0;
  // Votes are only worth something together, so friends gather behind whoever has the most.
  const share = (votes / Math.max(1, council!.needed)) * 4;
  // Being elected a second time ends the match, so that takes a real friend.
  const again = council!.leader === p.seat ? 2 : 0;
  if (p.seat === view.seat) return 3 + share + again;
  if (p.atWar) return -5;
  const has = (kind: string) => p.pacts?.some((x) => x.kind === kind);
  return (
    (has('alliance') ? 2.5 : 0) +
    (has('research') ? 0.5 : 0) +
    (has('borders') ? 0.5 : 0) +
    (p.flows?.some((f) => !f.mine) ? 0.5 : 0) +
    share -
    again
  );
}

export function voteForLeader(m: Mind): void {
  const { view } = m;
  if (view.council?.next !== view.turn) return;
  // Not voting keeps a promise by itself.
  if (promised(m).some((v) => v.kind === 'elect')) return;
  const best = view.players
    .filter((p) => p.alive && p.met && !p.outOfRace)
    .map((p) => ({ seat: p.seat, value: regard(m, p) }))
    .sort((a, b) => b.value - a.value)[0];
  if (best) m.add({ type: 'vote', seat: best.seat });
}
