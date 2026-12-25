/** Changes to reputation, promises, embargoes and public statements, all made as a turn ends. */
import { tell } from '../combat.ts';
import { DEEDS, type DeedId } from '../content/deeds.ts';
import { parseVow, sameVote, type VowKey } from '../content/vows.ts';
import { allied, dealTurns } from '../diplomacy.ts';
import { deedsOf, deedTurns, hears, type Vow, vowBetween, wordTurns } from '../standing.ts';
import type { GameEvent, GameState } from '../types.ts';
import { nextCouncil } from '../victory.ts';
import { inRace } from '../world/owners.ts';

type News = GameEvent extends infer E ? (E extends unknown ? Omit<E, 'turn'> : never) : never;
/** Tells everyone who has met both countries, and the `third` one if the news is about that too. */
export function announce(state: GameState, a: number, b: number, event: News, third = a): void {
  for (const { alive, seat } of state.players) {
    const party = seat === a || seat === b;
    if (alive && hears(state, seat, a, b) && (party || hears(state, seat, a, third)))
      tell(state, seat, event as never);
  }
}

export function recordDeed(state: GameState, by: number, to: number | null, what: DeedId): void {
  // A good deed counts once for each country it was done for, so two friends cannot pile them up.
  // The same goes for rumours: another one only keeps the first alive.
  if (DEEDS[what].trust > 0 || what === 'rumour')
    state.deeds = state.deeds.filter((d) => d.by !== by || d.to !== to || d.what !== what);
  // Two launches in one turn are one deed.
  if (state.deeds.some((d) => d.by === by && d.to === to && d.what === what && d.turn === state.turn)) return;
  state.deeds.push({ by, to, what, turn: state.turn });
}

/** What `by` did no longer gives `seat` a reason for war. Others may still have theirs. */
export function spendReasons(state: GameState, seat: number, by: number): void {
  for (const d of deedsOf(state, by, seat)) if (!d.used?.includes(seat)) d.used = [...(d.used ?? []), seat];
}
/** The past no longer counts as a reason for war between two countries. */
export function settleScores(state: GameState, a: number, b: number): void {
  spendReasons(state, a, b);
  spendReasons(state, b, a);
}

// ---- Promises ----

/** The turn of the vote a promise is about, null if there is no such vote ahead, or undefined for other promises. */
export function voteTurn(state: GameState, what: VowKey): number | null | undefined {
  const { kind, law } = parseVow(what);
  if (kind === 'elect') return nextCouncil(state);
  if (kind !== 'vote') return undefined;
  const { agenda } = state.laws;
  return agenda && agenda.turn >= state.turn && agenda.laws.includes(law!) ? agenda.turn : null;
}

/** Whether a country is able to make this promise. Only its own side counts. */
export function canPromise(state: GameState, seat: number, to: number, what: VowKey): boolean {
  if (vowBetween(state, seat, to, what) || voteTurn(state, what) === null) return false;
  // The same vote can be promised to several countries, but only for the same side.
  if (state.vows.some((v) => v.by === seat && v.what !== what && sameVote(v.what, what))) return false;
  const { kind, on } = parseVow(what);
  if (on === undefined) return true;
  const known = (on === seat || state.players[seat]!.met.includes(on)) && state.players[on]!.alive;
  if (kind === 'elect') return known && inRace(state, on);
  return on !== seat && on !== to && known && !allied(state, seat, on);
}

export function makeVow(state: GameState, by: number, to: number, what: VowKey): void {
  const until = voteTurn(state, what) ?? state.turn + dealTurns(state.speed);
  state.vows.push({ by, to, what, since: state.turn, until });
  const { kind, on } = parseVow(what);
  if (kind === 'embargo') startEmbargo(state, by, on!);
  if (kind !== 'no-spies') return;
  for (const spy of state.players[by]!.spies) {
    const there = (city: string | null | undefined) => !!city && state.cities[city]?.owner === to;
    const id = spy.city!;
    if (spy.next && spy.next !== 'home' && there(spy.next.city)) spy.next = null;
    // At once, or a mission that is due this very turn could break the promise.
    if (there(spy.city)) {
      Object.assign(spy, { city: null, mission: null, due: null });
      if (spy.next === 'home') spy.next = null;
      tell(state, by, { type: 'spy-home', city: state.cities[id]!.name } as never);
    }
  }
}

export function breakVow(state: GameState, vow: Vow): void {
  state.vows = state.vows.filter((v) => v !== vow);
  recordDeed(state, vow.by, vow.to, 'broke-promise');
  tellOfVow(state, vow, false);
}

/** Settles promises about something that was just decided. `kept` says how, or null for all others. */
export function keepWord(state: GameState, kept: (v: Vow) => boolean | null): void {
  for (const v of [...state.vows]) {
    const how = kept(v);
    if (how === null) continue;
    // A promise ends with either country. Nobody can keep or break it any more.
    if (!state.players[v.by]!.alive || !state.players[v.to]!.alive) {
      state.vows = state.vows.filter((x) => x !== v);
      continue;
    }
    if (!how) {
      breakVow(state, v);
      continue;
    }
    state.vows = state.vows.filter((x) => x !== v);
    recordDeed(state, v.by, v.to, 'kept-promise');
    tellOfVow(state, v, true);
  }
}

const tellOfVow = (state: GameState, { by, to, what }: Vow, kept: boolean): void =>
  announce(state, by, to, { type: 'promise', by, to, what, kept }, parseVow(what).on);

// ---- Embargoes ----

function startEmbargo(state: GameState, by: number, on: number): void {
  if (state.embargoes.some((e) => e.by === by && e.on === on)) return;
  state.embargoes.push({ by, on, since: state.turn });
  announce(state, by, on, { type: 'embargo', by, on, start: true });
}

/**
 * Ends the deals for goods that this turn's embargoes stop. Treaties are left as they are. When two countries
 * refuse each other in the same turn, both broke the deal: which seat comes first must not matter.
 */
function endClosedDeals(state: GameState): void {
  const { flows } = state;
  for (const { by, on } of state.embargoes.filter((e) => e.since === state.turn)) {
    const between = (f: { from: number; to: number }) =>
      (f.from === by && f.to === on) || (f.from === on && f.to === by);
    // A deal that includes goods ends as a whole.
    const ended = new Set(flows.filter((f) => between(f) && f.resource).map((f) => f.since));
    if (!ended.size) continue;
    state.flows = state.flows.filter((f) => !between(f) || !ended.has(f.since));
    recordDeed(state, by, on, 'broke-deal');
    tell(state, by, { type: 'deal-broken', seat: on, byMe: true } as never);
    tell(state, on, { type: 'deal-broken', seat: by, byMe: false } as never);
  }
}

/** Carries out what was planned this turn, then lets go of what has run its course. */
export function resolveStanding(state: GameState): void {
  const { players, turn } = state;
  for (const p of players) {
    if (!p.alive) continue;
    for (const on of Object.keys(p.plan.words).map(Number)) {
      if (!players[on]!.alive) continue;
      const say = p.plan.words[on]!;
      const before = state.statements.find((w) => w.by === p.seat && w.on === on);
      const since = before?.say === say ? before.since : turn;
      state.statements = state.statements.filter((w) => w !== before);
      state.statements.push({ by: p.seat, on, say, since, until: turn + wordTurns(state.speed) });
      announce(state, p.seat, on, { type: 'statement', by: p.seat, on, say });
    }
    for (const on of Object.keys(p.plan.embargo).map(Number)) {
      if (!players[on]!.alive) continue;
      if (p.plan.embargo[on]) {
        // They may have become allies this very turn.
        if (!allied(state, p.seat, on)) startEmbargo(state, p.seat, on);
        continue;
      }
      if (!state.embargoes.some((e) => e.by === p.seat && e.on === on)) continue;
      state.embargoes = state.embargoes.filter((e) => e.by !== p.seat || e.on !== on);
      announce(state, p.seat, on, { type: 'embargo', by: p.seat, on, start: false });
      for (const v of state.vows.filter((v) => v.by === p.seat && v.what === `embargo:${on}`))
        breakVow(state, v);
    }
  }
  endClosedDeals(state);
  const alive = (seat: number | undefined) => seat === undefined || players[seat]!.alive;
  state.vows = state.vows.filter((v) => alive(v.by) && alive(v.to) && alive(parseVow(v.what).on));
  for (const v of state.vows.filter((v) => v.until <= turn)) {
    recordDeed(state, v.by, v.to, 'kept-promise');
    tellOfVow(state, v, true);
  }
  state.vows = state.vows.filter((v) => v.until > turn);
  state.embargoes = state.embargoes.filter((e) => alive(e.by) && alive(e.on));
  state.statements = state.statements.filter((w) => w.until > turn && alive(w.by) && alive(w.on));
  // A real player may come back after a defeat, and is then still known for what they did.
  const remembered = (seat: number) => alive(seat) || players[seat]!.kind === 'human';
  state.deeds = state.deeds.filter(
    (d) => remembered(d.by) && turn + 1 - d.turn < deedTurns(d.what, state.speed),
  );
}
