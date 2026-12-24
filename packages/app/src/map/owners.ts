import { CIVS, type View } from '@strata/engine';

const NOBODY = ['#8d8576', '#1c1712'] as const;

/** Main and trim colours of whoever owns something. Owners that are not one of the seats look neutral. */
export function coloursOf(view: Pick<View, 'players'>, owner: number): readonly [string, string] {
  const p = view.players.find((x) => x.seat === owner);
  return p ? CIVS[p.civ].colours : NOBODY;
}
