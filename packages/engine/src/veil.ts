/**
 * Moves and new cities can happen while a turn is still open, but only their own player may know before it ends.
 * This builds the match as one seat may take it to be: whatever others did this turn has not happened yet.
 */
import type { City, GameState, Tile, Unit } from './types.ts';

/** Takes a unit back to where it was when the turn began. */
function before(u: Unit): Unit {
  if (!u.went) return u;
  const { went, ...rest } = u;
  return { ...rest, at: went.from, ...(went.dug ? { dug: went.dug } : {}) };
}

/**
 * The match without what others did in the open turn. Everything else in it is the real thing and not a copy, so a
 * player's own plan can be changed through it. It is only a way of looking: never save it, and never add or remove
 * anything in it.
 */
export function veil(state: GameState, seat: number): GameState {
  const born = Object.values(state.cities).filter((c): c is City & Required<Pick<City, 'born'>> => !!c.born);
  const hidden = born.filter((c) => c.owner !== seat);
  if (!hidden.length && !Object.values(state.units).some((u) => u.went && u.owner !== seat)) return state;

  const units = Object.values(state.units);
  // Settlers go back to their old place in the list, newest first, because its order must not tell anything either.
  for (const { born: b } of [...born].reverse()) units.splice(b.index, 0, b.by);
  const spent = new Set(born.filter((c) => c.owner === seat).map((c) => c.born.by));
  const tiles: Tile[] = hidden.length ? [...state.tiles] : state.tiles;
  for (const { born: b } of hidden) for (const [at, tile] of b.land) tiles[at] = tile;
  return {
    ...state,
    tiles,
    cities: hidden.length
      ? Object.fromEntries(Object.entries(state.cities).filter(([, c]) => !hidden.includes(c as never)))
      : state.cities,
    units: Object.fromEntries(
      units.filter((u) => !spent.has(u)).map((u) => [u.id, u.owner === seat ? u : before(u)]),
    ),
  };
}
