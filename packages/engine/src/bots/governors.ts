/** Which governors a bot appoints, and to which cities. */
import { GOVERNOR_IDS, type GovernorId, governorDef, type Post } from '../content/governors.ts';
import { distance } from '../hex.ts';
import type { ViewCity } from '../types.ts';
import { cityWorth, percentOf, worth } from './cities.ts';
import type { Mind } from './mind.ts';

/** A governor who has served a while is only sent elsewhere for a city this much better. */
const BETTER = 1.8;

/** Rough value per turn of what a governor does for a city. */
function postWorth(m: Mind, city: ViewCity, post: Post): number {
  const { yields, surplus, making } = city.own!;
  const kind = making?.split(':')[0];
  const helped = post.making?.[(kind === 'district' ? 'building' : kind) as 'unit'] ?? 0;
  const near = m.foeCities.some((c) => distance(m.view.grid, c.at, city.at) <= 8);
  return (
    cityWorth(m, city, post.gains ?? {}, (near ? 0.5 : 0.08) * m.manner.defence) +
    worth(m, percentOf(city, post.percent)) +
    (Math.max(0, surplus) * (post.growth ?? 0) * 1.6) / 100 +
    (yields.production * helped * 1.5) / 100 +
    (post.vigilance ?? 0) * 0.03
  );
}

export function placeGovernors(m: Mind, leaving?: string): void {
  const { governors, offices } = m.view.you;
  const cities = m.myCities.filter((c) => !c.own!.small && c.id !== leaving);
  const home = new Set(cities.map((c) => c.id));
  const taken = new Set(governors.flatMap((g) => (g.city && home.has(g.city) ? [g.city] : [])));
  let free = offices - governors.length;
  const value = (id: GovernorId, c: ViewCity) => m.guess(postWorth(m, c, governorDef(id).ranks[1]));
  const best = (ids: readonly GovernorId[]) =>
    ids
      .flatMap((id) =>
        cities.filter((c) => !taken.has(c.id)).map((c) => ({ id, city: c.id, v: value(id, c) })),
      )
      .sort((a, b) => b.v - a.v)[0];
  const send = (pick: { id: GovernorId; city: string }) => {
    m.add({ type: 'appoint', governor: pick.id, city: pick.city });
    taken.add(pick.city);
  };

  for (const g of governors) {
    const now = cities.find((c) => c.id === g.city);
    const pick = best([g.id]);
    if (!pick || (now && (g.from > m.view.turn || pick.v < value(g.id, now) * BETTER + 2))) continue;
    if (now) taken.delete(now.id);
    send(pick);
  }
  let open = GOVERNOR_IDS.filter((id) => !governors.some((g) => g.id === id));
  for (; free > 0; free--) {
    const pick = best(open);
    if (!pick) return;
    send(pick);
    open = open.filter((id) => id !== pick.id);
  }
}
