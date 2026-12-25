/** The World Council's votes on rules, counted as a turn ends. */
import { tell } from '../combat.ts';
import { LAW_IDS, LAWS, type LawId } from '../content/laws.ts';
import { UNITS } from '../content/units.ts';
import { parseVow } from '../content/vows.ts';
import { isAnnounced, type LawResult, lawOn, nextSession, PROPOSALS } from '../laws.ts';
import { followList } from '../queue.ts';
import { type Rng, shuffle } from '../rng.ts';
import { parseItem } from '../rules.ts';
import type { GameState, Player } from '../types.ts';
import { votesOf } from '../victory.ts';
import { keepWord } from './standing.ts';

/**
 * What a country votes for. Whoever promised a vote and did not vote at all keeps the promise, so nobody breaks
 * their word by being away for a turn.
 */
function voteOn(state: GameState, p: Player, law: LawId): boolean | null {
  const chosen = p.plan.laws[law];
  if (chosen !== undefined) return chosen;
  const vow = state.vows.find((v) => v.by === p.seat && parseVow(v.what).law === law);
  return vow ? parseVow(vow.what).yes! : null;
}

/** Counts the votes if the council meets this turn, and says in good time what the next meeting is about. */
export function resolveLaws(state: GameState, rng: Rng): void {
  const { agenda } = state.laws;
  if (agenda && agenda.turn <= state.turn) {
    state.laws.last = { turn: state.turn, results: agenda.laws.map((law) => count(state, law)) };
    state.laws.agenda = null;
  }
  if (!state.laws.agenda) propose(state, rng);
}

function count(state: GameState, law: LawId): LawResult {
  const votes = state.players
    .filter((p) => p.alive)
    .map((p) => ({ seat: p.seat, yes: voteOn(state, p, law), count: votesOf(state, p.seat) }));
  const sum = (yes: boolean) => votes.reduce((n, v) => n + (v.yes === yes ? v.count : 0), 0);
  const repeal = lawOn(state, law);
  // A tie leaves everything as it is.
  const passed = sum(true) > sum(false);
  if (passed) {
    if (repeal) state.laws.active = state.laws.active.filter((l) => l.law !== law);
    else state.laws.active.push({ law, since: state.turn });
    if (law === 'no-nukes' && !repeal) stopNukes(state);
  }
  for (const p of state.players) tell(state, p.seat, { type: 'law', law, repeal, passed } as never);
  keepWord(state, (v) => {
    const { law: about, yes } = parseVow(v.what);
    return about === law ? votes.find((x) => x.seat === v.by)?.yes === yes : null;
  });
  return { law, repeal, passed, votes };
}

/** Work on nuclear weapons stops. What is done of it is kept, in case the ban ends one day. */
function stopNukes(state: GameState): void {
  for (const c of Object.values(state.cities)) {
    const unit = c.making && parseItem(c.making).unit;
    if (!unit || !UNITS[unit].nuke) continue;
    c.making = null;
    followList(state, c);
  }
}

/** Chance picks the proposals, so nobody has a hand in what comes up. Laws in force can come up to be ended. */
function propose(state: GameState, rng: Rng): void {
  const turn = nextSession(state);
  if (turn === null || !isAnnounced(state, turn)) return;
  const before = state.laws.last?.results.map((r) => r.law) ?? [];
  const share = turn / state.turnLimit;
  const fit = LAW_IDS.filter(
    (id) =>
      share >= LAWS[id].from &&
      !before.includes(id) &&
      (id !== 'free-towns' || state.towns.length > 0) &&
      (id !== 'carbon-tax' || !!state.climate) &&
      // Where there are none, a ban would change nothing.
      (id !== 'no-nukes' || state.rules.nukes),
  );
  const picked = shuffle(rng, fit).slice(0, PROPOSALS);
  if (!picked.length) return;
  const laws = LAW_IDS.filter((id) => picked.includes(id));
  state.laws.agenda = { turn, laws };
  for (const p of state.players)
    if (p.alive) tell(state, p.seat, { type: 'agenda', laws, on: turn } as never);
}
