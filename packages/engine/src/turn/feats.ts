/** What each country's feats bring as the turn ends: head starts, and goals reached, missed and offered. */
import { tell } from '../combat.ts';
import { AIMS, type AimDef } from '../content/aims.ts';
import type { CountedFeat } from '../content/feats.ts';
import {
  featCounter,
  fittingAims,
  openTasks,
  stageEnd,
  stageToOffer,
  taskOf,
  useHeadStarts,
} from '../feats.ts';
import { type Rng, shuffle } from '../rng.ts';
import type { GameEvent, GameState, Player } from '../types.ts';

/** The feat that a piece of news stands for, if any. */
function featIn(e: GameEvent): CountedFeat | null {
  switch (e.type) {
    // Wearing down a city is not a battle won. Taking one is a feat of its own.
    case 'fight':
      return e.won && !e.lost && e.theirs ? 'battles' : null;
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

export function resolveFeats(state: GameState, rng: Rng): void {
  for (const p of state.players) if (p.alive) resolvePlayer(state, p, rng);
}

function resolvePlayer(state: GameState, p: Player, rng: Rng): void {
  const { feats, seat } = p;
  // However many units join in, it is one battle.
  const fields = new Set<number>();
  for (const e of p.events) {
    const feat = e.turn === state.turn && featIn(e);
    if (e.type === 'fight' && feat) {
      if (fields.has(e.at)) continue;
      fields.add(e.at);
    }
    if (feat) feats.tally[feat] = (feats.tally[feat] ?? 0) + 1;
  }
  const count = featCounter(state, seat);

  const earned = openTasks(p).filter((t) => {
    const { feat, n } = taskOf(t, state.speed)!;
    return count(feat) >= n;
  });
  if (earned.length) {
    for (const t of earned) feats.starts[t] = state.turn;
    feats.waiting.push(...earned);
    useHeadStarts(p, state.speed, state.tree);
    tell(state, seat, { type: 'head-start', techs: earned } as never);
  }

  const { aim, stage } = feats;
  const over = stage >= 0 && state.turn >= stageEnd(stage, state.turnLimit);
  if (aim || over) feats.offer = [];
  if (aim && count(AIMS[aim.id].feat) >= aim.to) {
    p.society.honours.push({ aim: aim.id, stage, turn: state.turn });
    feats.aim = null;
    tell(state, seat, { type: 'aim-reached', aim: aim.id, stage } as never);
  } else if (aim && over) {
    feats.aim = null;
    tell(state, seat, { type: 'aim-missed', aim: aim.id } as never);
  }

  const next = stageToOffer(feats, state.turn, state.turnLimit);
  if (next === null || feats.aim || !count('cities')) return;
  const fitting = shuffle(rng, fittingAims(state, seat, next, count));
  feats.stage = next;
  feats.offer = KINDS.flatMap((kind) => fitting.find((id) => AIMS[id].kind === kind) ?? []);
  tell(state, seat, { type: 'aim-offer' } as never);
}
