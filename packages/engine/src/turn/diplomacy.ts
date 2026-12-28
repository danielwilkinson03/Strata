import { tell } from '../combat.ts';
import type { DeedId } from '../content/deeds.ts';
import type { PactId } from '../content/pacts.ts';
import { type Bond, noticeTurns, pactBetween, partnersOf, truceTurns } from '../diplomacy.ts';
import { type Rng, shuffle } from '../rng.ts';
import { atWar, scoreOf, warKey } from '../rules.ts';
import { type Vow, vowBetween, warDeed } from '../standing.ts';
import type { GameState, Plan } from '../types.ts';
import { winners } from '../victory.ts';
import { takesTurn } from '../world/leads.ts';
import { inRace, isSeat } from '../world/owners.ts';
import { resolveCoalitions } from './coalitions.ts';
import { sendProposals } from './deals.ts';
import { announce, breakVow, recordDeed, resolveStanding, spendReasons } from './standing.ts';

export const newPlan = (): Plan => ({
  declare: [],
  peace: [],
  gifts: {},
  aid: [],
  deals: {},
  accept: {},
  leave: [],
  words: {},
  embargo: {},
  join: {},
  laws: {},
  pledged: 0,
  pilgrims: null,
  companies: {},
  vote: null,
  names: {},
  camps: {},
  hire: [],
  stay: {},
  welcome: {},
  roles: {},
  governors: {},
  parks: {},
  lead: null,
});

/** Starts a treaty, or keeps one that was about to end. */
export function startPact(state: GameState, a: number, b: number, kind: Bond, until?: number): void {
  const pair: [number, number] = [Math.min(a, b), Math.max(a, b)];
  state.pacts = state.pacts.filter((p) => p !== pactBetween(state, a, b, kind));
  state.pacts.push({ kind, pair, since: state.turn, ...(until === undefined ? {} : { until }) });
}

export function makePeace(state: GameState, a: number, b: number): void {
  if (!atWar(state, a, b)) return;
  delete state.wars[warKey(a, b)];
  delete state.players[a]!.offers[b];
  delete state.players[b]!.offers[a];
  startPact(state, a, b, 'truce', state.turn + truceTurns(state.speed));
  tell(state, a, { type: 'peace', seat: b } as never);
  tell(state, b, { type: 'peace', seat: a } as never);
}

/** Makes two countries known to each other, and tells whoever did not know the other yet. */
export function meet(state: GameState, a: number, b: number): void {
  for (const [me, them] of [
    [a, b],
    [b, a],
  ] as const) {
    if (state.players[me]!.met.includes(them)) continue;
    state.players[me]!.met.push(them);
    tell(state, me, { type: 'met', seat: them } as never);
  }
}

/** War ends every treaty, promise, trade and offer between two countries. */
export function goToWar(state: GameState, a: number, b: number): void {
  // An alliance can bring in a country nobody had met, and only those who have met can make peace.
  meet(state, a, b);
  state.wars[warKey(a, b)] = state.turn;
  state.pacts = state.pacts.filter((p) => !(p.pair.includes(a) && p.pair.includes(b)));
  const between = (x: { from: number; to: number }) => [x.from, x.to].every((s) => s === a || s === b);
  state.flows = state.flows.filter((f) => !between(f));
  state.vows = state.vows.filter((v) => !between({ from: v.by, to: v.to }));
}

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
      if (p.offers[seat] !== undefined || other.plan.peace.includes(p.seat)) makePeace(state, p.seat, seat);
      else {
        other.offers[p.seat] = turn;
        tell(state, seat, { type: 'peace-offer', seat: p.seat } as never);
      }
    }
  declareWars(state);
  resolveCoalitions(state);
  endPacts(state);
  resolveStanding(state);
  sendProposals(state);
  for (const p of players) {
    const offered = players.reduce((sum, o) => sum + (o.proposals[p.seat]?.give.gold ?? 0), 0);
    // Deals are paid before the next income arrives, so what they cost must still be there by then.
    const due = state.flows.reduce(
      (sum, f) => sum + (f.from === p.seat && f.until > turn ? (f.gold ?? 0) : 0),
      0,
    );
    const pledged = offered + due;
    p.plan = { ...newPlan(), pledged };
    for (const seat of Object.keys(p.offers).map(Number)) if (p.offers[seat]! < turn) delete p.offers[seat];
  }
}

/** What the world will say about a declaration of war. */
function remember(state: GameState, by: number, on: number, how: DeedId, vow: Vow | undefined): void {
  // Each reason is good for one war.
  if (how === 'just-war') spendReasons(state, by, on);
  if (vow) breakVow(state, vow);
  recordDeed(state, by, on, how);
  announce(state, by, on, { type: 'attacked', by, on, how });
}

/** Every declaration counts at once, and so does the help of allies, whoever declared first. */
function declareWars(state: GameState): void {
  const { players } = state;
  const declared = players.flatMap((p) =>
    p.plan.declare
      .filter(isSeat)
      .filter(
        (seat) =>
          p.alive &&
          players[seat]!.alive &&
          !atWar(state, p.seat, seat) &&
          !pactBetween(state, p.seat, seat, 'truce') &&
          !pactBetween(state, p.seat, seat, 'alliance'),
      )
      .map((seat) => ({
        by: p.seat,
        on: seat,
        allies: partnersOf(state, seat, 'alliance'),
        // Judged before any of these wars begin, so that one declaration cannot excuse another.
        how: warDeed(state, p.seat, seat),
        vow: vowBetween(state, p.seat, seat, 'no-war'),
      })),
  );
  for (const { by, on, how, vow } of declared) remember(state, by, on, how, vow);
  for (const { by, on } of declared) {
    const fresh = !atWar(state, by, on);
    if (fresh) goToWar(state, by, on);
    tell(state, by, { type: 'war', seat: on, byMe: true } as never);
    tell(state, on, { type: 'war', seat: by, byMe: false } as never);
  }
  for (const { by, on, allies } of declared)
    for (const ally of allies) {
      if (!players[ally]!.alive || atWar(state, by, ally)) continue;
      // An ally of both sides stays out of it, and so does one who has just made peace with the attacker.
      if ((['alliance', 'truce'] as const).some((kind) => pactBetween(state, by, ally, kind))) continue;
      // Attacking a friend of theirs is no way around a promise to leave them alone.
      const vow = vowBetween(state, by, ally, 'no-war');
      if (vow) breakVow(state, vow);
      goToWar(state, by, ally);
      tell(state, ally, { type: 'ally-war', ally: on, seat: by } as never);
      tell(state, by, { type: 'war', seat: ally, byMe: false } as never);
    }
}

/** Gives notice for treaties a side wants to leave, and drops those that have run out. */
function endPacts(state: GameState): void {
  const until = state.turn + noticeTurns(state.speed);
  for (const p of state.players)
    for (const { seat, pact } of p.plan.leave) {
      const found = pactBetween(state, p.seat, seat, pact);
      if (!found || found.until !== undefined) continue;
      found.until = until;
      for (const [me, them] of [
        [p.seat, seat],
        [seat, p.seat],
      ] as const)
        tell(state, me, { type: 'pact-ending', pact, seat: them, byMe: me === p.seat, until } as never);
    }
  const alive = (seat: number) => state.players[seat]!.alive;
  state.pacts = state.pacts.filter((p) => {
    if (!p.pair.every(alive)) return false;
    if (p.until === undefined || p.until > state.turn) return true;
    const [a, b] = p.pair;
    tell(state, a, { type: 'pact-ended', pact: p.kind, seat: b } as never);
    tell(state, b, { type: 'pact-ended', pact: p.kind, seat: a } as never);
    return false;
  });
}

/** Treaties a deal sets up. Peace waits for the end of the turn, because the fighting has already been ordered. */
export const isBond = (id: PactId): id is Exclude<PactId, 'peace'> => id !== 'peace';

/**
 * Whether every real player has fallen and has nothing left to choose. Bots never wait for anyone, so without
 * an ending they could go on playing each other for ever.
 */
const deserted = ({ players }: GameState): boolean => {
  const people = players.filter((p) => p.kind === 'human');
  return people.length > 0 && !people.some(takesTurn);
};

export function checkEnding(state: GameState, elected: number | null, rng: Rng): void {
  // Someone who leads a town cannot win, unless there is no country left at all.
  const standing = state.players.filter((p) => p.alive);
  const countries = standing.filter((p) => inRace(state, p.seat));
  const alive = countries.length ? countries : standing.length ? standing : state.players;
  const scores = state.players.map((p) => scoreOf(state, p));
  // A tied score goes to the more advanced country, and after that to chance, never to a seat.
  const best = (among: typeof alive) =>
    shuffle(rng, among).reduce((a, b) =>
      (scores[b.seat]! - scores[a.seat]! || b.techs.length - a.techs.length) > 0 ? b : a,
    ).seat;
  const early = winners(state, elected);
  // Whoever is the only one left has won, even with no more than a town.
  if (countries.length === 1 || standing.length === 1)
    state.ending = { reason: 'conquest', winner: alive[0]!.seat, scores };
  else if (early.length) {
    const winner = best(alive.filter((p) => early.some((w) => w.seat === p.seat)));
    state.ending = { reason: early.find((w) => w.seat === winner)!.how, winner, scores };
  } else if (state.turn >= state.turnLimit && deserted(state))
    state.ending = { reason: 'time', winner: best(alive), scores };
  if (state.ending) for (const p of state.players) tell(state, p.seat, { type: 'finished' } as never);
}
