/** One ruler following another, in every country on the same turn. */
import { tell } from '../combat.ts';
import { RULERS } from '../content/rulers.ts';
import { heirsOf, nextSuccession, quarterOf } from '../rulers.ts';
import { heirNotice } from '../society.ts';
import type { GameState, Player } from '../types.ts';

export function resolveRulers(state: GameState): void {
  const next = nextSuccession(state.turn, state.turnLimit);
  if (next === null) return;
  const players = state.players.filter((p) => p.alive);
  if (state.turn < next) {
    if (state.turn + heirNotice(state.speed) === next)
      for (const p of players) tell(state, p.seat, { type: 'heirs', on: next } as never);
    return;
  }
  for (const p of players) crown(state, p);
}

/** Someone who was without a country when rulers changed gets theirs as they come back. */
export function catchUpRuler(state: GameState, p: Player): void {
  const { turn, turnLimit } = state;
  // On a turn that brings new rulers to everyone, theirs comes along with the rest.
  if (nextSuccession(turn, turnLimit) === turn) return;
  const last = p.society.reigns.at(-1);
  if (last && last.stage < quarterOf(turn, turnLimit)) crown(state, p);
}

function crown(state: GameState, p: Player): void {
  const s = p.society;
  const was = s.reigns.at(-1)?.ruler;
  const ruler = s.heir ?? heirsOf(p.civ, s.reigns)[0];
  if (!ruler) return;
  s.reigns.push({ ruler, stage: quarterOf(state.turn + 1, state.turnLimit), from: state.turn + 1 });
  s.heir = null;
  // A bot goes by the name of whoever leads its country.
  if (p.kind === 'bot' && was && p.name === RULERS[was].name) p.name = RULERS[ruler].name;
  for (const o of state.players)
    if (o === p || (o.alive && o.met.includes(p.seat)))
      tell(state, o.seat, { type: 'ruler', seat: p.seat, ruler, ...(was ? { was } : {}) } as never);
}
