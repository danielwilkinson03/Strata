/** Where a bot puts forts, and who goes to stand in them. */
import { featureDef, terrainDef } from '../content/terrain.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { canImprove, mayBuild } from '../rules.ts';
import type { ViewCity, ViewUnit } from '../types.ts';
import type { Mind } from './mind.ts';

/** A rival city this close makes a border worth guarding. */
const CLOSE = 9;
/** How far from its city a fort may stand. */
const REACH = 3;

/** The own city nearest to a rival, and that rival's city. */
export function frontOf(m: Mind): { city: ViewCity; rival: ViewCity; d: number } | null {
  const { view } = m;
  const rivals = view.cities.filter((c) => !c.own && view.players[c.owner]?.alive);
  let best: { city: ViewCity; rival: ViewCity; d: number } | null = null;
  for (const city of m.myCities)
    for (const rival of rivals) {
      const d = distance(view.grid, city.at, rival.at);
      if (!best || d < best.d) best = { city, rival, d };
    }
  return best;
}

/** The country's own fort near a city, if it has one. */
export function fortAt(m: Mind, city: ViewCity): number | undefined {
  const { grid, tiles, seat } = m.view;
  return disc(grid, city.at, REACH).find((i) => tiles[i]?.i === 'fort' && tiles[i].o === seat);
}

/**
 * The best place for a fort between the front city and its rival, or null if there is one or no need.
 * One that a Worker had to leave half built comes first.
 */
function fortSite(m: Mind): number | null {
  const { view } = m;
  const { grid, tiles } = view;
  const front = frontOf(m);
  if (!front || front.d > CLOSE) return null;
  const { city, rival } = front;
  const near = (i: number) => distance(grid, i, city.at);
  if (fortAt(m, city) !== undefined) return null;
  const begun = disc(grid, city.at, REACH).find((i) => tiles[i]?.w?.i === 'fort' && tiles[i].o === view.seat);
  if (begun !== undefined) return begun;
  let best: { at: number; v: number } | null = null;
  tiles.forEach((t, at) => {
    if (!t || near(at) < 2 || near(at) > REACH || t.o !== view.seat) return;
    // Fields, mines and anything worth digging up matter more.
    if (t.i || t.w || t.r || t.dig || !mayBuild(t, view.seat, 'fort')) return;
    if (!canImprove(t, 'fort', view.you.techs) || distance(grid, at, rival.at) >= front.d) return;
    // Closing a pass between mountains or water is worth most, and high or wooded ground helps too.
    const shut = neighbours(grid, at).filter((n) => {
      const def = terrainDef(tiles[n]?.t ?? 'plains');
      return def.water || def.impassable;
    }).length;
    const rough = t.h || (t.f && featureDef(t.f).rough) ? 2 : 0;
    const v = shut + rough + (t.rv ? 1 : 0) - distance(grid, at, rival.at);
    if (!best || v > best.v) best = { at, v };
  });
  return (best as { at: number } | null)?.at ?? null;
}

/** Sends one Worker to build a fort at the front, once there is a second to look after the land. */
export function buildForts(m: Mind, workers: readonly ViewUnit[]): void {
  // Players choose the places for their own forts.
  if (m.mode !== 'play' || !m.skill.teamwork || workers.length < 2) return;
  if (!m.view.you.techs.includes('masonry')) return;
  if (workers.some((u) => u.order?.do === 'improve' && u.order.what === 'fort')) return;
  const at = fortSite(m);
  if (at === null || m.perilous.has(at) || m.claimed.has(at)) return;
  const near = (u: ViewUnit) => distance(m.view.grid, u.at, at);
  const u = workers
    .filter((w) => m.free(w) && !['improve', 'dig', 'road'].includes(w.order?.do ?? ''))
    .sort((a, b) => near(a) - near(b))[0];
  if (!u || near(u) > 8) return;
  if (u.at === at) {
    m.order(u, { do: 'improve', what: 'fort' });
    m.claimed.add(at);
  } else m.sneak(u, at);
}
