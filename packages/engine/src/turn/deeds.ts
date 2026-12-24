/** What each country's deeds bring as the turn ends: head starts, and goals reached, missed and offered. */
import { tell } from '../combat.ts';
import { AIMS, type AimDef } from '../content/aims.ts';
import type { CountedDeed } from '../content/deeds.ts';
import { deedCounter, fittingAims, openTasks, stageAt, stageEnd, taskOf, useHeadStarts } from '../deeds.ts';
import { type Rng, shuffle } from '../rng.ts';
import type { GameEvent, GameState, Player } from '../types.ts';

/** The deed that a piece of news stands for, if any. */
function deedIn(e: GameEvent): CountedDeed | null {
  switch (e.type) {
    case 'fight':
      return e.won && !e.lost ? 'battles' : null;
    case 'camp-cleared':
      return 'camps';
    case 'took-city':
      return 'conquests';
    case 'spy-done':
      return 'missions';
    case 'deal':
      return 'deals';
    default:
      return null;
  }
}

const KINDS: readonly AimDef['kind'][] = ['land', 'mind', 'world'];

export function resolveDeeds(state: GameState, rng: Rng): void {
  for (const p of state.players) if (p.alive) resolvePlayer(state, p, rng);
}

function resolvePlayer(state: GameState, p: Player, rng: Rng): void {
  const { deeds, seat } = p;
  for (const e of p.events) {
    const deed = e.turn === state.turn && deedIn(e);
    if (deed) deeds.tally[deed] = (deeds.tally[deed] ?? 0) + 1;
  }
  const count = deedCounter(state, seat);

  const earned = openTasks(p).filter((t) => {
    const { deed, n } = taskOf(t, state.speed)!;
    return count(deed) >= n;
  });
  if (earned.length) {
    for (const t of earned) deeds.starts[t] = state.turn;
    deeds.waiting.push(...earned);
    useHeadStarts(p, state.speed);
    tell(state, seat, { type: 'head-start', techs: earned } as never);
  }

  const { aim, stage } = deeds;
  const over = stage >= 0 && state.turn >= stageEnd(stage, state.turnLimit);
  if (aim || over) deeds.offer = [];
  if (aim && count(AIMS[aim.id].deed) >= aim.to) {
    p.society.honours.push({ aim: aim.id, stage, turn: state.turn });
    deeds.aim = null;
    tell(state, seat, { type: 'aim-reached', aim: aim.id, stage } as never);
  } else if (aim && over) {
    deeds.aim = null;
    tell(state, seat, { type: 'aim-missed', aim: aim.id } as never);
  }

  const next = stageAt(state.turn + 1, state.turnLimit);
  if (next === null || next <= deeds.stage || !count('cities')) return;
  // A match that began before there were goals, or a country without a city, may join a stage late. With less
  // than half of it left, it waits for the next one.
  const start = next ? stageEnd(next - 1, state.turnLimit) : 0;
  const end = stageEnd(next, state.turnLimit);
  if (end - state.turn < (end - start) / 2) return;
  const fitting = shuffle(rng, fittingAims(state, seat, next, count));
  deeds.stage = next;
  deeds.offer = KINDS.flatMap((kind) => fitting.find((id) => AIMS[id].kind === kind) ?? []);
  tell(state, seat, { type: 'aim-offer' } as never);
}
