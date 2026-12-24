/** Where to found cities, how settlers get there safely, and what workers build. */
import { IMPROVEMENTS, type ImprovementId, resourceDef, terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { CITY_SPACING, canImprove, tileYields } from '../rules.ts';
import type { View, ViewUnit } from '../types.ts';
import type { Mind } from './mind.ts';

export interface Site {
  at: number;
  value: number;
}
/** Land worth less than this is not worth a city. */
const GOOD_ENOUGH = 20;

/** Every known tile that could hold a city, with how good the land around it is. */
export function findSites(m: Mind): Map<number, number> {
  const { view } = m;
  const { grid, tiles } = view;
  const out = new Map<number, number>();
  const tooClose = new Set(view.cities.flatMap((c) => disc(grid, c.at, CITY_SPACING - 1)));
  // Settlers of others in sight may well take the place first.
  const owned = new Set(tiles.flatMap((t) => (t?.o === view.seat && t.r ? [t.r] : [])));
  const worth = tiles.map((t) => {
    if (!t || (t.o !== undefined && t.o !== view.seat)) return 0;
    const y = tileYields(t, view.you.techs);
    const r = t.r && resourceDef(t.r);
    const treasure = !r ? 0 : r.kind === 'food' ? 1.5 : owned.has(t.r!) ? 1.5 : 4;
    return y.food * 1.3 + y.production * 1.2 + y.gold * 0.5 + y.science * 0.8 + y.culture * 0.5 + treasure;
  });
  tiles.forEach((t, i) => {
    if (!t || tooClose.has(i) || (t.o !== undefined && t.o !== view.seat)) return;
    const terrain = terrainDef(t.t);
    if (terrain.water || terrain.impassable || t.t === 'snow') return;
    let sum = t.rv ? 2 : 0;
    // The ring next to the city is its own from the first day. The rest takes time to claim.
    for (const n of disc(grid, i, 2)) sum += worth[n]! * (distance(grid, n, i) < 2 ? 1.25 : 0.85);
    out.set(i, sum);
  });
  return out;
}

export const goodSites = (sites: ReadonlyMap<number, number>): Site[] =>
  [...sites].map(([at, value]) => ({ at, value })).filter((s) => s.value > GOOD_ENOUGH);

/** Whether an enemy in sight could catch someone unarmed standing here. */
export const inDanger = (m: Mind, at: number, reach = 2): boolean =>
  m.foes.some(
    (f) =>
      UNITS[f.type].kind === 'military' &&
      UNITS[f.type].domain === 'land' &&
      distance(m.view.grid, f.at, at) <= reach,
  );

/** Steps away from danger, towards home if possible. Returns whether it found anywhere better. */
function flee(m: Mind, u: ViewUnit): boolean {
  const { grid } = m.view;
  const safe = [...neighbours(grid, u.at)]
    .filter((i) => m.canStand(u, i) && !inDanger(m, i))
    .sort((a, b) => homeward(a) - homeward(b));
  function homeward(i: number): number {
    return Math.min(99, ...m.myCities.map((c) => distance(grid, c.at, i)));
  }
  return safe.some((i) => m.go(u, i));
}

export function commandSettlers(m: Mind, sites: ReadonlyMap<number, number>): void {
  const { grid } = m.view;
  const best = goodSites(sites);
  for (const u of m.mine) {
    if (u.type !== 'settler' || !m.free(u)) continue;
    const settled = m.myCities.length > 0;
    const here = sites.get(u.at) ?? null;
    if (m.skill.teamwork && settled && inDanger(m, u.at) && !m.cityAt.has(u.at) && flee(m, u)) continue;
    // The first city matters most and every lost turn hurts, so settle close to the start.
    const range = settled ? 14 : 2;
    const site = best
      .filter((s) => !m.claimed.has(s.at) && distance(grid, u.at, s.at) <= range)
      .filter((s) => !settled || !m.skill.teamwork || !inDanger(m, s.at, 3))
      .map((s) => ({ ...s, v: s.value - distance(grid, u.at, s.at) * (settled ? 1.2 : 4) }))
      .sort((a, b) => b.v - a.v)
      .slice(0, 6)
      .find((s) => s.at === u.at || m.reach(u, s.at));
    if (here !== null && (!site || site.at === u.at || here >= site.v)) m.order(u, { do: 'found' });
    else if (site) m.go(u, site.at);
    else if (settled && !m.cityAt.has(u.at) && m.myCities.some((c) => m.go(u, c.at))) continue;
    else m.order(u, { do: 'wait' });
  }
}

/** Land a worker could still improve, as far as the bot cares about it. */
export function jobsLeft(m: Mind): { at: number; what: ImprovementId; bonus: number }[] {
  const { view } = m;
  return view.tiles.flatMap((t, at) => {
    if (!t || t.o !== view.seat || m.cityAt.has(at)) return [];
    // A farm makes way when a later discovery reveals something more useful under it.
    const resource = t.r && resourceDef(t.r);
    if (t.i && !resource?.improvement) return [];
    const what = KINDS.find((k) => canImprove(t, k, view.you.techs));
    if (!what) return [];
    const bonus = !resource ? 0 : resource.kind === 'strategic' ? 5 : resource.kind === 'luxury' ? 4 : 2;
    return [{ at, what, bonus }];
  });
}
const KINDS = Object.keys(IMPROVEMENTS) as ImprovementId[];

export function commandWorkers(m: Mind, view: View = m.view): void {
  const workers = m.mine.filter((u) => u.type === 'worker' && m.free(u));
  if (!workers.length) return;
  const jobs = jobsLeft(m).filter((j) => !m.skill.teamwork || !inDanger(m, j.at));
  for (const u of workers) {
    if (u.order?.do === 'improve' && !(m.skill.teamwork && inDanger(m, u.at))) continue;
    if (m.skill.teamwork && inDanger(m, u.at) && !m.cityAt.has(u.at) && flee(m, u)) continue;
    const job = jobs
      .filter((j) => !m.claimed.has(j.at) && (!m.occupied.has(j.at) || j.at === u.at))
      .map((j) => ({ ...j, d: distance(view.grid, u.at, j.at) - j.bonus }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 4)
      .find((j) => j.at === u.at || m.reach(u, j.at));
    if (!job) m.order(u, { do: 'wait' });
    else if (job.at === u.at) {
      m.order(u, { do: 'improve', what: job.what });
      m.claimed.add(u.at);
    } else m.go(u, job.at);
  }
}
