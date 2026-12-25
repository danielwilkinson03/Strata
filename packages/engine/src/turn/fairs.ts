/** World's Fairs and Olympic Games: work given as the turn ends, medals, and the start of the next event. */
import { tell } from '../combat.ts';
import type { FairMedal } from '../content/fairs.ts';
import { type FairPlace, helpFor, medalMarks, nextFair, type OpenFair, partyTurns } from '../fairs.ts';
import { type Rng, shuffle } from '../rng.ts';
import type { City, GameState } from '../types.ts';
import { cityReport } from './economy.ts';

/** The least an event expects of a country in a turn, however little it makes. */
const LEAST_BASE = 5;
const round1 = (n: number): number => Math.round(n * 10) / 10;

/** `given` is the production each seat set aside this turn. */
export function resolveFairs(state: GameState, given: readonly number[], rng: Rng): void {
  const { open } = state.fairs;
  if (open) {
    for (const p of state.players)
      if (p.alive && given[p.seat]) {
        const work = given[p.seat]! * (1 + helpFor(state, p.seat, open.fair) / 100);
        open.work[p.seat] = round1(open.work[p.seat]! + work);
      }
    if (state.turn >= open.until) close(state, open, rng);
  }
  if (!state.fairs.open) begin(state);
}

function close(state: GameState, open: OpenFair, rng: Rng): void {
  // Chance settles a tie, so that no seat has an edge.
  const entries = shuffle(rng, state.players)
    .filter((p) => p.alive && open.work[p.seat]! > 0)
    .sort((a, b) => open.work[b.seat]! - open.work[a.seat]!);
  let gold = true;
  const places = entries.map(({ seat }): FairPlace => {
    const work = open.work[seat]!;
    const marks = medalMarks(open, seat);
    let medal: FairMedal | null = work >= marks.silver ? 'silver' : work >= marks.bronze ? 'bronze' : null;
    // Gold goes to the first one with enough work of their own for silver.
    if (medal === 'silver' && gold) {
      medal = 'gold';
      gold = false;
    }
    return { seat, work, medal };
  });
  // Someone who won gold with less work than another still stands above them.
  places.sort((a, b) => Number(b.medal === 'gold') - Number(a.medal === 'gold'));
  state.fairs.held.push({ fair: open.fair, turn: state.turn, places });
  state.fairs.open = null;
  const winner = places.find((x) => x.medal === 'gold')?.seat;
  for (const p of state.players) {
    p.giving = 0;
    const medal = places.find((x) => x.seat === p.seat)?.medal ?? null;
    if (medal) p.society.medals.push({ fair: open.fair, medal, until: state.turn + partyTurns(state.speed) });
    const known = winner !== undefined && (winner === p.seat || p.met.includes(winner));
    tell(state, p.seat, {
      type: 'fair-over',
      fair: open.fair,
      medal,
      ...(winner === undefined ? {} : { winner: known ? winner : null }),
    } as never);
  }
}

/**
 * What a city could make in a turn. Taking people off the land for one turn must not make medals cheaper, so
 * it counts as if everyone worked there, unless its engineers make more.
 */
const ableToMake = (state: GameState, city: City): number =>
  Math.max(...[city, { ...city, specialists: {} }].map((c) => cityReport(state, c).yields.production));

/** What an event expects of a country, going by what its cities could make in a turn. */
const baseFor = (able: number): number => Math.max(LEAST_BASE, round1(able));

/** Whoever comes back with a town while an event is open starts afresh, and is measured by that town. */
export function rejoinFair(state: GameState, seat: number, city: City): void {
  state.players[seat]!.giving = 0;
  const { open } = state.fairs;
  if (!open) return;
  open.base[seat] = baseFor(ableToMake(state, city));
  open.work[seat] = 0;
}

function begin(state: GameState): void {
  const next = nextFair(state);
  if (next?.since !== state.turn + 1) return;
  const base = state.players.map(() => 0);
  for (const c of Object.values(state.cities))
    if (state.players[c.owner]) base[c.owner]! += ableToMake(state, c);
  state.fairs.open = {
    ...next,
    base: base.map(baseFor),
    work: base.map(() => 0),
  };
  for (const p of state.players)
    if (p.alive) tell(state, p.seat, { type: 'fair-open', fair: next.fair, until: next.until } as never);
}
