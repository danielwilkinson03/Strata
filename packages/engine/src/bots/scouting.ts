/** Exploring the unknown. */
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import type { ViewUnit } from '../types.ts';
import type { Mind } from './mind.ts';

/** The closest place that touches unexplored ground. */
export function explore(m: Mind, u: ViewUnit): number | null {
  const { grid, tiles } = m.view;
  const near = disc(grid, u.at, 9).filter(
    (i) => i !== u.at && m.canStand(u, i) && neighbours(grid, i).some((n) => !tiles[n]),
  );
  for (const i of near.slice(0, 3)) if (m.reach(u, i)) return i;
  return null;
}

/** The closest abandoned settlement in sight that it can get to. */
export function findNear(m: Mind, u: ViewUnit, avoid?: ReadonlySet<number>): number | null {
  const { grid, tiles } = m.view;
  const near = disc(grid, u.at, 12);
  return near.find((i) => tiles[i]?.find && i !== u.at && m.canStand(u, i) && m.reach(u, i, avoid)) ?? null;
}

export function commandScouts(m: Mind): void {
  for (const u of m.mine) {
    if (UNITS[u.type].role !== 'recon' || !m.free(u)) continue;
    if (u.hp < 45) {
      m.dig(u);
      continue;
    }
    const lone = m.foes.find(
      (f) =>
        UNITS[f.type].kind === 'civilian' &&
        !m.cityAt.has(f.at) &&
        distance(m.view.grid, u.at, f.at) <= 3 &&
        !m.foes.some((o) => o.at === f.at && UNITS[o.type].kind === 'military'),
    );
    if (lone && m.go(u, lone.at)) continue;
    const find = findNear(m, u);
    if (find !== null && m.go(u, find)) continue;
    const frontier = explore(m, u);
    if (frontier !== null && m.go(u, frontier)) continue;
    if (m.progress > 0.4 && m.mode === 'play') m.order(u, { do: 'disband' });
    else m.dig(u);
  }
}
