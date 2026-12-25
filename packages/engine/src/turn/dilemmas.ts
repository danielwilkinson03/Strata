/** Dilemmas as a turn ends: answers take effect, earlier ones come back, and new ones reach those they fit. */
import { tell } from '../combat.ts';
import type { DilemmaId, Gives } from '../content/dilemmas.ts';
import {
  answerDef,
  answerTurns,
  boonsOn,
  defaultAnswer,
  echoTurns,
  fittingDilemmas,
  gainOf,
  type Occasion,
  partOf,
  twiceFor,
} from '../dilemmas.ts';
import { featCounter } from '../feats.ts';
import { type Rng, randomInt } from '../rng.ts';
import { eraOf } from '../rules.ts';
import type { GameState, Player } from '../types.ts';
import { raise } from '../world/asks.ts';

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function resolveDilemmas(state: GameState, rng: Rng): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    p.society.boons = boonsOn(p.society.boons, state.turn + 1);
    // Before this turn's answer, so that nothing can come back on the turn it began.
    comeBack(state, p);
    settle(state, p);
    arrive(state, p, rng);
  }
}

interface From extends Occasion {
  id: DilemmaId;
  answer: string;
  era: number;
}

/** Hands out what an answer brings. Gold it takes was paid when it was chosen. */
function give(
  state: GameState,
  p: Player,
  from: From,
  gives: Gives | undefined,
  later: boolean,
  twice: boolean,
) {
  const gain = gainOf(gives, from.era, state.speed, twice);
  p.gold = round1(p.gold + Math.max(0, gain.gold ?? 0));
  p.spareScience = round1(p.spareScience + (gain.science ?? 0));
  p.society.culture = round1(p.society.culture + (gain.culture ?? 0));
  // It is culture the country made, so it also helps to hold out against the culture of others.
  p.society.total = round1(p.society.total + (gain.culture ?? 0));
  p.society.faith = round1(p.society.faith + (gain.faith ?? 0));
  if (gain.towns) for (const t of state.towns) if (t.met.includes(p.seat)) raise(t, p.seat, gain.towns);
  if (gain.turns)
    p.society.boons.push({ id: from.id, answer: from.answer, later, until: state.turn + gain.turns });
}

const occasion = ({ city, seat }: Occasion): Occasion => ({ city, ...(seat === undefined ? {} : { seat }) });

function comeBack(state: GameState, p: Player): void {
  const { fate } = p;
  const due = fate.coming.filter((e) => e.due <= state.turn);
  if (!due.length) return;
  fate.coming = fate.coming.filter((e) => e.due > state.turn);
  const count = featCounter(state, p.seat);
  for (const e of due) {
    const def = answerDef(e.id, e.answer);
    const twice = twiceFor(def, state.speed);
    const doubled = !!twice && count(twice.feat) >= twice.n;
    give(state, p, e, def.later?.gives, true, doubled);
    tell(state, p.seat, {
      type: 'dilemma-back',
      dilemma: e.id,
      answer: e.answer,
      era: e.era,
      ...occasion(e),
      ...(doubled ? { twice: true } : {}),
    });
  }
}

function settle(state: GameState, p: Player): void {
  const { fate } = p;
  const { open } = fate;
  if (!open || (!open.answer && state.turn < open.until)) return;
  const answer = open.answer ?? defaultAnswer(open.id);
  const def = answerDef(open.id, answer);
  give(state, p, { ...open, answer }, def.now, false, false);
  if (def.later)
    fate.coming.push({
      id: open.id,
      answer,
      era: open.era,
      ...occasion(open),
      due: state.turn + echoTurns(def.later.after, state.speed),
    });
  fate.past.push({ id: open.id, answer, ...occasion(open), turn: state.turn });
  fate.open = null;
  tell(state, p.seat, {
    type: 'dilemma-settled',
    dilemma: open.id,
    answer,
    era: open.era,
    ...occasion(open),
    ...(open.answer ? {} : { alone: true }),
  });
}

/** Everyone meets as many as everyone else, at about the same time. Which one, and on which turn, is chance. */
function arrive(state: GameState, p: Player, rng: Rng): void {
  const { fate } = p;
  const now = partOf(state.turn + 1, state.turnLimit);
  if (fate.open || !now || now.part <= fate.part) return;
  const left = now.by - state.turn;
  if (left > 1 && rng() >= 1 / left) return;
  const fitting = fittingDilemmas(state, p.seat);
  let roll = rng() * fitting.reduce((sum, f) => sum + f.weight, 0);
  const chosen = fitting.find((f) => {
    roll -= f.weight;
    return roll < 0;
  });
  // Nothing fits yet, so it is tried again next turn.
  if (!chosen) return;
  const { id, cities, seats } = chosen;
  fate.part = now.part;
  fate.open = {
    id,
    era: eraOf(p.techs),
    city: cities[randomInt(rng, cities.length)]!.name,
    ...(seats.length ? { seat: seats[randomInt(rng, seats.length)]! } : {}),
    until: state.turn + answerTurns(state.speed),
    answer: null,
    paid: 0,
  };
  tell(state, p.seat, { type: 'dilemma', dilemma: id, ...occasion(fate.open) });
}
