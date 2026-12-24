/** What a bot says about others in public, and whom it refuses to trade with. */
import { shuffle } from '../rng.ts';
import { START_TRUST } from '../standing.ts';
import type { ViewPlayer } from '../types.ts';
import { dislikes, nearlyWon } from './deals.ts';
import type { Mind } from './mind.ts';

/** At most one statement and one change of an embargo a turn, so the news stays worth reading. */
export function runStanding(m: Mind): void {
  const { view, rng } = m;
  const me = view.players[view.seat]!;
  const others = shuffle(rng, view.players).filter((p) => p.seat !== view.seat && p.alive && p.met);
  const chance = (odds: number) => rng() < odds / m.pace;

  for (const p of others) {
    if (m.talking.has(p.seat)) continue;
    const said = me.statements?.find((w) => w.on === p.seat)?.say;
    const friend = p.pacts?.some((x) => x.kind === 'alliance');
    const kept = p.deeds?.some((d) => d.to === view.seat && d.points > 0);
    const bad = !friend && dislikes(m, p);
    const say = bad
      ? 'condemn'
      : (friend || kept) && (p.trust ?? START_TRUST) >= START_TRUST
        ? 'praise'
        : null;
    if (!say || said === say || !chance(say === 'condemn' ? 0.15 : 0.04)) continue;
    m.add({ type: 'statement', seat: p.seat, say });
    break;
  }
  for (const p of others) {
    if (m.talking.has(p.seat)) continue;
    const on = !!me.embargoes?.includes(p.seat);
    const promised = view.players.some((o) => o.vows?.some((v) => v.mine && v.what === `embargo:${p.seat}`));
    const angry = dislikes(m, p) || nearlyWon(m, p);
    if (on === angry || promised || (!on && !cheap(m, p)) || !chance(on ? 0.1 : 0.08)) continue;
    m.add({ type: 'embargo', seat: p.seat, on: !on });
    break;
  }
}

/** Whether stopping trade costs this country nothing it uses now. */
function cheap(m: Mind, p: ViewPlayer): boolean {
  const theirs = new Set(m.view.cities.filter((c) => c.owner === p.seat).map((c) => c.id));
  const trading = m.myCities.some((c) => c.own!.trade && theirs.has(c.own!.trade));
  return !trading && !p.flows?.length && !p.pacts?.some((x) => x.kind === 'alliance');
}
