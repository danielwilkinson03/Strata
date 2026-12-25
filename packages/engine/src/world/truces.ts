/** Who leaves whom alone. Raiders are at war with every country, except where one has paid their camp. */
import { atWar } from '../rules.ts';
import type { Camp, GameState, Unit } from '../types.ts';
import { RAIDERS } from './owners.ts';

/** Whether a camp and a country leave each other alone: it was paid to, or it is working for that country. */
export const isPaid = (camp: Camp, seat: number, turn: number): boolean =>
  (camp.truces?.[seat] ?? 0) >= turn || (camp.job?.by === seat && camp.job.until >= turn);

export const campOf = (state: Pick<GameState, 'camps'>, u: Unit): Camp | undefined =>
  u.camp === undefined ? undefined : state.camps.find((c) => c.at === u.camp);

/** Whether this raider comes from a camp the seat has paid, or only wants to pass. Always false for anyone who is not a raider. */
export function inTruce(state: Pick<GameState, 'camps' | 'turn'>, u: Unit, seat: number): boolean {
  if (u.owner !== RAIDERS) return false;
  // Peoples on the move belong to nobody, and nobody fights them.
  if (u.folk) return true;
  const camp = campOf(state, u);
  return !!camp && isPaid(camp, seat, state.turn);
}

/** Whether two units may fight. `atWar` only knows their owners, and all raiders share one. */
export const mayFight = (state: GameState, a: Unit, b: Unit): boolean =>
  atWar(state, a.owner, b.owner) && !inTruce(state, a, b.owner) && !inTruce(state, b, a.owner);

/** Whether a camp stands here that this seat has paid, so it may not move in. */
export const isPaidCamp = (state: GameState, at: number, seat: number): boolean =>
  state.camps.some((c) => c.at === at && isPaid(c, seat, state.turn));
