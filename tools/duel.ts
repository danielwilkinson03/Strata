/**
 * Bots of two kinds play each other in the same matches, taking turns at each seat, to see which is better.
 * Usage: npm run duel -- <a> <b> [speed] [matches] [map] [first match]
 * `a` and `b` are difficulty levels, or the folder of another copy of this repository, to compare its bots.
 * Those play at Hard, unless a level follows: ../old@normal.
 */
import { resolve } from 'node:path';
import {
  applyAction,
  createMatch,
  type Difficulty,
  nextStep,
  runStep,
  type SpeedId,
  scoreOf,
  seededRng,
  type View,
  viewFor,
  type World,
} from '@strata/engine';
import { planTurn } from '../packages/engine/src/bots/index.ts';

type Planner = typeof planTurn;
const [a = 'hard', b = 'normal', speed = 'quick', matches = '4', map = 'continents', first = '1'] =
  process.argv.slice(2);
let planning = 0;
let slowest = 0;
let refused = 0;
let planned = 0;

async function planner(name: string): Promise<Planner> {
  const [folder, level] = name.includes('/') ? name.split('@') : [null, name];
  const plan: Planner = folder
    ? (await import(resolve(folder, 'packages/engine/src/bots/index.ts'))).planTurn
    : planTurn;
  return (view, rng, mode) => plan({ ...view, bots: (level ?? 'hard') as Difficulty } as View, rng, mode);
}
const sides = [await planner(a), await planner(b)] as const;
const total = [0, 0];
const seats = [0, 0];
const wins = [0, 0];
const fallen = [0, 0];

for (let n = Number(first); n < Number(first) + Number(matches); n++) {
  const rng = seededRng(n * 7919);
  const s = createMatch(
    { speed: speed as SpeedId, seats: [], world: { type: map, size: 'standard' } as World },
    rng,
  );
  const side = (seat: number) => (seat + n) % 2;
  for (let step = nextStep(s); step; step = nextStep(s)) {
    if (step.do === 'resolve') {
      runStep(s, step, rng);
      continue;
    }
    const { seat } = step;
    const view = viewFor(s, seat);
    const t = performance.now();
    const plan = sides[side(seat)]!(view, rng, 'play');
    const took = performance.now() - t;
    if (!side(seat)) {
      planning += took;
      slowest = Math.max(slowest, took);
      planned += plan.length;
    }
    for (const action of plan) {
      const r = applyAction(s, seat, s.turn, action);
      if (!r.ok && !side(seat)) refused++;
    }
    s.players[seat]!.confirmed = true;
  }
  const scores = s.players.map((p) => scoreOf(s, p));
  scores.forEach((score, seat) => {
    total[side(seat)]! += score;
    seats[side(seat)]! += 1;
    if (!s.players[seat]!.alive) fallen[side(seat)]! += 1;
  });
  wins[side(s.ending!.winner)]! += 1;
  console.log(
    `#${n}: ${scores.map((x, i) => `${side(i) ? 'b' : 'a'} ${s.players[i]!.civ} ${x}`).join(', ')}`,
  );
}
for (const i of [0, 1] as const)
  console.log(
    `${i ? `b ${b}` : `a ${a}`}: average score ${Math.round(total[i]! / seats[i]!)}, won ${wins[i]} of ${matches}, knocked out ${fallen[i]} of ${seats[i]}`,
  );
console.log(
  `a planned ${planned} actions, ${refused} refused, ${Math.round(planning)} ms in all, slowest ${slowest.toFixed(1)} ms`,
);
