import { tell } from '../combat.ts';
import { type Rng, shuffle } from '../rng.ts';
import { atWar, scoreOf, warKey } from '../rules.ts';
import type { GameState } from '../types.ts';
import { isSeat } from '../world/owners.ts';

/**
 * War and peace between countries, chosen this turn. Towns are handled in world/towns.ts.
 * A declaration takes effect as the turn ends, so the other side always has
 * one full turn of warning before anyone can attack. Peace needs both sides: an offer stays open for the
 * following turn.
 */
export function resolveDiplomacy(state: GameState): void {
  const { players, turn } = state;
  for (const p of players)
    for (const seat of p.plan.peace.filter(isSeat)) {
      const other = players[seat]!;
      if (!p.alive || !other.alive || !atWar(state, p.seat, seat)) continue;
      const answered = p.offers[seat] !== undefined || other.plan.peace.includes(p.seat);
      if (answered) {
        delete state.wars[warKey(p.seat, seat)];
        delete p.offers[seat];
        delete other.offers[p.seat];
        tell(state, p.seat, { type: 'peace', seat } as never);
        tell(state, seat, { type: 'peace', seat: p.seat } as never);
      } else {
        other.offers[p.seat] = turn;
        tell(state, seat, { type: 'peace-offer', seat: p.seat } as never);
      }
    }
  for (const p of players)
    for (const seat of p.plan.declare.filter(isSeat)) {
      const other = players[seat]!;
      if (!p.alive || !other.alive || atWar(state, p.seat, seat)) continue;
      state.wars[warKey(p.seat, seat)] = turn;
      tell(state, p.seat, { type: 'war', seat, byMe: true } as never);
      tell(state, seat, { type: 'war', seat: p.seat, byMe: false } as never);
    }
  for (const p of players) {
    p.plan = { declare: [], peace: [], gifts: {} };
    for (const seat of Object.keys(p.offers).map(Number)) if (p.offers[seat]! < turn) delete p.offers[seat];
  }
}

export function checkEnding(state: GameState, rng: Rng): void {
  const alive = state.players.filter((p) => p.alive);
  const scores = state.players.map((p) => scoreOf(state, p));
  if (alive.length === 1) state.ending = { reason: 'conquest', winner: alive[0]!.seat, scores };
  else if (state.turn >= state.turnLimit) {
    // A tied score goes to the more advanced country, and after that to chance, never to a seat.
    const top = shuffle(rng, alive).reduce((a, b) =>
      (scores[b.seat]! - scores[a.seat]! || b.techs.length - a.techs.length) > 0 ? b : a,
    );
    state.ending = { reason: 'time', winner: top.seat, scores };
  }
  if (state.ending) for (const p of state.players) tell(state, p.seat, { type: 'finished' } as never);
}
