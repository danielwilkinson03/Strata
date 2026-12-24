import { tell } from '../combat.ts';
import type { NaturalWonderId } from '../content/natural.ts';
import { eraOf, scaled } from '../rules.ts';
import type { GameState } from '../types.ts';

/**
 * Finding a natural wonder teaches a country something. Everyone who finds it learns the same, however late
 * they come, so nothing is given away about who has been there before.
 */
export function findWonders(state: GameState): void {
  const wonders = state.tiles.flatMap((t, at) => (t.n ? [{ id: t.n as NaturalWonderId, at }] : []));
  for (const p of state.players) {
    if (!p.alive) continue;
    for (const { id, at } of wonders) {
      if (!p.known[at] || p.wonders.includes(id)) continue;
      p.wonders.push(id);
      const science = scaled(15 + 15 * eraOf(p.techs), state.speed);
      p.spareScience = Math.round((p.spareScience + science) * 10) / 10;
      const place = state.places?.find((x) => x.kind === 'wonder' && x.tiles[0] === at);
      const first = place?.by === p.seat && place.found === state.turn;
      tell(state, p.seat, {
        type: 'wonder',
        wonder: id,
        science,
        at,
        ...(first ? { first } : {}),
      } as never);
    }
  }
}
