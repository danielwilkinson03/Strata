/** Getting out of the way of a disaster that strikes as this turn ends. */
import { DISASTERS } from '../content/disasters.ts';
import { distance, neighbours } from '../hex.ts';
import type { View } from '../types.ts';
import type { Mind } from './mind.ts';

/** Harm worth losing a turn over. */
const WORTH_LEAVING = 30;
/** Enemies this close matter more, whether they threaten us or we are besieging them. */
const FOE_NEAR = 3;

/** Tiles where a unit will be hurt as this turn ends. */
export const stormy = (view: View): Set<number> =>
  new Set(
    (view.disasters ?? []).flatMap((d) =>
      d.strikes === view.turn && DISASTERS[d.kind].harm[1] >= WORTH_LEAVING ? d.tiles : [],
    ),
  );

/** Moves soldiers and ships off threatened ground, into a city if one is next to them. */
export function takeShelter(m: Mind): void {
  if (!m.skill.foresight) return;
  const { grid } = m.view;
  const danger = stormy(m.view);
  if (!danger.size) return;
  for (const u of [...m.army, ...m.ships]) {
    if (!danger.has(u.at) || m.cityAt.has(u.at) || !m.free(u)) continue;
    if ([...m.foes, ...m.foeCities].some((f) => distance(grid, f.at, u.at) <= FOE_NEAR)) continue;
    const mine = (i: number) => Number(m.cityAt.get(i)?.owner === m.view.seat);
    neighbours(grid, u.at)
      .filter((i) => (mine(i) || !danger.has(i)) && m.canStand(u, i))
      .sort((a, b) => mine(b) - mine(a))
      .some((i) => m.go(u, i));
  }
}
