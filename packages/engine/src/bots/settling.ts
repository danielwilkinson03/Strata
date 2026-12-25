/** Where to found cities, how settlers get there safely, and what workers build. */

import { bestRoad } from '../content/roads.ts';
import { ABILITIES } from '../content/strengths.ts';
import { IMPROVEMENTS, type ImprovementId, resourceDef, terrainDef } from '../content/terrain.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { canPave, linkBetween, missingLinks, networkOf, roadsIn } from '../roads.ts';
import { CITY_SPACING, canImprove, tileYields } from '../rules.ts';
import type { View, ViewUnit } from '../types.ts';
import { buildForts } from './forts.ts';
import type { Mind } from './mind.ts';

export interface Site {
  at: number;
  value: number;
}
/** Land worth less than this is not worth a city. */
const GOOD_ENOUGH = 20;
/** How far from home a settler usually goes. */
export const NEARBY = 14;

/** Every known tile that could hold a city, with how good the land around it is. */
export const findSites = (m: Mind): Map<number, number> => siteValues(m.view);
/** The same for any player's view. The app colours its map of city places by it. */
export function siteValues(
  view: Pick<View, 'grid' | 'tiles' | 'cities' | 'players' | 'seat' | 'you'>,
): Map<number, number> {
  const { grid, tiles } = view;
  const out = new Map<number, number>();
  const tooClose = new Set(view.cities.flatMap((c) => disc(grid, c.at, CITY_SPACING - 1)));
  // Founding fails where a city the bot has not seen stands too close. It learns that from the news.
  const refused = new Set(
    view.you.events.flatMap((e) => (e.type === 'found-failed' ? disc(grid, e.at, 1) : [])),
  );
  const owned = new Set(tiles.flatMap((t) => (t?.o === view.seat && t.r ? [t.r] : [])));
  /** More of these makes a company richer, and may bring a monopoly. */
  const trading = new Set<string>(view.you.companies.own.map((c) => c.good));
  const worth = tiles.map((t) => {
    if (!t || (t.o !== undefined && t.o !== view.seat)) return 0;
    const y = tileYields(t, view.you.techs, ABILITIES[view.players[view.seat]!.civ].effects.land);
    const r = t.r && resourceDef(t.r);
    const treasure = !r ? 0 : r.kind === 'food' ? 1.5 : trading.has(t.r!) ? 3.5 : owned.has(t.r!) ? 1.5 : 4;
    return y.food * 1.2 + y.production * 1.6 + y.gold * 0.5 + y.science * 0.8 + y.culture * 0.5 + treasure;
  });
  tiles.forEach((t, i) => {
    if (!t || tooClose.has(i) || refused.has(i) || (t.o !== undefined && t.o !== view.seat)) return;
    const terrain = terrainDef(t.t);
    if (terrain.water || terrain.impassable || t.t === 'snow' || t.fl) return;
    let sum = t.rv ? 2 : 0;
    // The ring next to the city is its own from the first day. The rest takes time to claim.
    for (const n of disc(grid, i, 2)) sum += worth[n]! * (distance(grid, n, i) < 2 ? 1.25 : 0.85);
    out.set(i, sum);
  });
  return out;
}

export const goodSites = (sites: ReadonlyMap<number, number>): Site[] =>
  [...sites].map(([at, value]) => ({ at, value })).filter((s) => s.value > GOOD_ENOUGH);

/** Sites near home with room for one city each, best first, that no settler is heading for. */
export function separateSites(m: Mind, sites: readonly Site[], most: number): Site[] {
  const { grid } = m.view;
  const out: Site[] = [];
  for (const s of [...sites].sort((a, b) => b.value - a.value)) {
    if (out.length >= most) break;
    if (m.spokenFor.has(s.at) || out.some((o) => distance(grid, o.at, s.at) < CITY_SPACING)) continue;
    if (m.myCities.some((c) => distance(grid, c.at, s.at) <= NEARBY)) out.push(s);
  }
  return out;
}

const inDanger = (m: Mind, at: number): boolean => m.skill.teamwork && m.perilous.has(at);

/** Steps away from danger, towards home if possible. Returns whether it found anywhere better. */
export function flee(m: Mind, u: ViewUnit): boolean {
  const { grid } = m.view;
  const safe = [...neighbours(grid, u.at)]
    .filter((i) => m.canStand(u, i) && !inDanger(m, i))
    .sort((a, b) => homeward(a) - homeward(b));
  function homeward(i: number): number {
    return Math.min(99, ...m.myCities.map((c) => distance(grid, c.at, i)));
  }
  return safe.some((i) => m.go(u, i));
}

/** Sends settlers on their way. Returns how many found nowhere to go, so that nobody trains more of them. */
export function commandSettlers(m: Mind, sites: ReadonlyMap<number, number>): number {
  const { grid } = m.view;
  const best = goodSites(sites);
  const avoid = m.skill.teamwork && m.myCities.length ? m.perilous : undefined;
  // Two cities cannot stand this close, so two settlers should not head for the same area.
  const taken = m.spokenFor;
  const claimSite = (at: number) => {
    for (const i of disc(grid, at, CITY_SPACING - 1)) taken.add(i);
  };
  let idle = 0;
  let settled = m.myCities.length > 0;
  const settlers = m.mine.filter((u) => u.type === 'settler');
  // Whoever stands best makes the first city, and the others leave that to it.
  if (!settled) settlers.sort((a, b) => (sites.get(b.at) ?? 0) - (sites.get(a.at) ?? 0));
  // Those the player has sent somewhere keep their place.
  for (const u of settlers)
    if (!m.free(u) && (u.order?.do === 'move' || u.order?.do === 'found'))
      claimSite(u.order.do === 'move' ? u.order.to : u.at);
  for (const u of settlers) {
    if (!m.free(u)) continue;
    const others = new Set(settled ? [] : settlers.filter((o) => o !== u).map((o) => o.at));
    const here = taken.has(u.at) ? null : (sites.get(u.at) ?? null);
    if (settled && inDanger(m, u.at) && !m.cityAt.has(u.at) && flee(m, u)) continue;
    // The first city matters most and every lost turn hurts, so settle close to the start.
    const pick = (range: number) =>
      best
        .filter(
          (s) =>
            !taken.has(s.at) &&
            !others.has(s.at) &&
            !m.claimed.has(s.at) &&
            distance(grid, u.at, s.at) <= range,
        )
        .filter((s) => !settled || !inDanger(m, s.at))
        .map((s) => ({ ...s, v: s.value - distance(grid, u.at, s.at) * (settled ? m.skill.haste : 4) }))
        .sort((a, b) => b.v - a.v)
        .slice(0, 6)
        .find((s) => s.at === u.at || m.reach(u, s.at, avoid));
    // With more to come, a turn saved is worth more than a slightly better place.
    const atOnce = !settled && settlers.length > 1 && (here ?? 0) > GOOD_ENOUGH;
    const site = atOnce
      ? undefined
      : (pick(settled ? NEARBY : 2) ?? (settled ? pick(NEARBY * 2) : undefined));
    if (here !== null && (!site || site.at === u.at || here >= site.v)) {
      m.order(u, { do: 'found' });
      claimSite(u.at);
      m.sites.set(u.id, u.at);
    } else if (site && m.sneak(u, site.at)) {
      claimSite(site.at);
      m.sites.set(u.id, site.at);
      if (u.order?.do === 'move') m.convoys.push(u.order.to);
    } else {
      idle++;
      if (!m.cityAt.has(u.at) && m.myCities.some((c) => m.sneak(u, c.at))) continue;

      m.order(u, { do: 'wait' });
    }
    settled = true;
  }
  return idle;
}

interface Job {
  at: number;
  /** Null where there is something to dig up. */
  what: ImprovementId | null;
  bonus: number;
}
/** Work for workers, as far as the bot cares about it. */
export function jobsLeft(m: Mind): Job[] {
  const { view } = m;
  return view.tiles.flatMap((t, at): Job[] => {
    if (!t || m.cityAt.has(at)) return [];
    // Buried at home, or not far off in land that nobody owns.
    if (t.dig && (t.o === view.seat || (t.o === undefined && nearHome(m, at, 8))))
      return [{ at, what: null, bonus: 4 }];
    if (t.o !== view.seat) return [];
    // A farm makes way when a later discovery reveals something more useful under it.
    const resource = t.r && resourceDef(t.r);
    if (t.i && !resource?.improvement) return [];
    const what = KINDS.find((k) => canImprove(t, k, view.you.techs));
    if (!what) return [];
    const bonus = !resource ? 0 : resource.kind === 'strategic' ? 5 : resource.kind === 'luxury' ? 4 : 2;
    return [{ at, what, bonus }];
  });
}
const nearHome = (m: Mind, at: number, within: number): boolean =>
  m.myCities.some((c) => distance(m.view.grid, c.at, at) <= within);
/** Forts are placed with care, in `forts.ts`. */
const KINDS = (Object.keys(IMPROVEMENTS) as ImprovementId[]).filter((k) => k !== 'fort');

export function commandWorkers(m: Mind, view: View = m.view): void {
  const workers = m.mine.filter((u) => u.type === 'worker' && m.free(u));
  if (!workers.length) return;
  const avoid = m.skill.teamwork ? m.perilous : undefined;
  const jobs = jobsLeft(m).filter((j) => !inDanger(m, j.at));
  buildForts(m, workers);
  joinCities(m, workers, jobs.length);
  for (const u of workers) {
    if (!m.free(u)) continue;
    if (u.order && ['improve', 'dig', 'road'].includes(u.order.do) && !inDanger(m, u.at)) continue;
    if (inDanger(m, u.at) && !m.cityAt.has(u.at) && flee(m, u)) continue;
    let improving = 0;
    let digging = 0;
    const job = jobs
      .filter((j) => !m.claimed.has(j.at) && (!m.occupied.has(j.at) || j.at === u.at))
      .map((j) => ({ ...j, d: distance(view.grid, u.at, j.at) - j.bonus }))
      .sort((a, b) => a.d - b.d)
      // Looking for a way is slow, so only the nearest few of each kind are tried.
      .filter((j) => (j.what ? ++improving <= 4 : ++digging <= 2))
      .find((j) => j.at === u.at || m.reach(u, j.at, avoid));
    if (!job) m.order(u, { do: 'wait' });
    else if (job.at === u.at) {
      m.order(u, job.what ? { do: 'improve', what: job.what } : { do: 'dig' });
      m.claimed.add(u.at);
    } else if (m.sneak(u, job.at)) m.claimed.add(job.at);
  }
}

/** Cities further apart than this are left to traders. */
const ROAD_REACH = 12;

/** Sends a Worker or two to join the cities by road, and later by rail, while the others improve the land. */
function joinCities(m: Mind, workers: readonly ViewUnit[], jobs: number): void {
  const { view } = m;
  const { grid } = view;
  const crew = 1 + Math.floor(m.myCities.length / 6);
  let wanted =
    Math.min(crew, jobs ? workers.length - 1 : workers.length) -
    workers.filter((u) => u.order?.do === 'road').length;
  if (wanted <= 0) return;
  const grade = bestRoad(view.you.techs);
  if (!grade) return;
  const net = roadsIn(view);
  const idle = workers.filter((u) => !u.order || u.order.do === 'move' || u.order.do === 'wait');
  // Where a road is or could be. A road that would have to cross the sea or a neighbour's land is no use.
  const usable = view.tiles.map(
    (t, i) =>
      !!t && (m.cityAt.get(i)?.owner === view.seat || (t.rd ?? 0) >= grade || canPave(t, view.seat, grade)),
  );
  const ground = networkOf(
    grid,
    usable.map((ok) => (ok ? { rd: 1 } : null)),
  );
  const avoid = m.skill.teamwork ? m.perilous : undefined;
  let tries = 0;
  for (const { from, to } of missingLinks(view)) {
    if (wanted <= 0 || tries >= 3) return;
    if (distance(grid, from.at, to.at) > ROAD_REACH) return;
    if (!linkBetween(ground, from.at, to.at)) continue;
    tries++;
    const ends = [from.at, to.at] as const;
    const near = (u: ViewUnit) => Math.min(...ends.map((e) => distance(grid, e, u.at)));
    const u = idle
      .filter((w) => m.free(w) && !inDanger(m, w.at) && near(w) <= ROAD_REACH)
      .sort((a, b) => near(a) - near(b))[0];
    if (!u) continue;
    const start = ends.findIndex((e) => e === u.at || linkBetween(net, e, u.at) >= grade);
    if (start >= 0) {
      const end = ends[1 - start]!;
      const path = m.reach(u, end, avoid, true);
      if (!path?.length || !path.every((i) => usable[i])) continue;
      m.order(u, { do: 'road', to: end });
    } else if (
      !m.sneak(u, distance(grid, ends[0], u.at) <= distance(grid, ends[1], u.at) ? ends[0] : ends[1])
    )
      continue;
    wanted--;
  }
}
