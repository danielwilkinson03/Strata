/** Changes to reputation, promises, embargoes and public statements, all made as a turn ends. */
import { tell } from '../combat.ts';
import { DEEDS, type DeedId } from '../content/deeds.ts';
import { parseVow, type VowKey } from '../content/vows.ts';
import { allied, dealTurns } from '../diplomacy.ts';
import { deedTurns, hears, type Vow, vowBetween, wordTurns } from '../standing.ts';
import type { GameEvent, GameState } from '../types.ts';

type News = GameEvent extends infer E ? (E extends unknown ? Omit<E, 'turn'> : never) : never;
/** Tells everyone who has met both countries. */
export function announce(state: GameState, a: number, b: number, event: News): void {
  for (const p of state.players)
    if (p.alive && hears(state, p.seat, a, b)) tell(state, p.seat, event as never);
}

export function recordDeed(state: GameState, by: number, to: number | null, what: DeedId): void {
  // A good deed counts once for each country it was done for, so two friends cannot pile them up.
  if (DEEDS[what].trust > 0)
    state.deeds = state.deeds.filter((d) => d.by !== by || d.to !== to || d.what !== what);
  // Two launches in one turn are one deed.
  if (state.deeds.some((d) => d.by === by && d.to === to && d.what === what && d.turn === state.turn)) return;
  state.deeds.push({ by, to, what, turn: state.turn });
}

/** The past no longer counts as a reason for war between two countries. */
export function settleScores(state: GameState, a: number, b: number): void {
  for (const d of state.deeds) if ((d.by === a && d.to === b) || (d.by === b && d.to === a)) d.used = true;
}

// ---- Promises ----

/** Whether a country is able to make this promise. Only its own side counts. */
export function canPromise(state: GameState, seat: number, to: number, what: VowKey): boolean {
  if (vowBetween(state, seat, to, what)) return false;
  const { on } = parseVow(what);
  if (on === undefined) return true;
  const known = state.players[seat]!.met.includes(on) && state.players[on]!.alive;
  return on !== seat && on !== to && known && !allied(state, seat, on);
}

export function makeVow(state: GameState, by: number, to: number, what: VowKey): void {
  state.vows.push({ by, to, what, since: state.turn, until: state.turn + dealTurns(state.speed) });
  const { kind, on } = parseVow(what);
  if (kind === 'embargo') startEmbargo(state, by, on!);
  if (kind !== 'no-spies') return;
  for (const spy of state.players[by]!.spies) {
    const there = (city: string | null | undefined) => !!city && state.cities[city]?.owner === to;
    if (spy.next && spy.next !== 'home' && there(spy.next.city)) spy.next = null;
    if (there(spy.city)) spy.next = 'home';
  }
}

export function breakVow(state: GameState, vow: Vow): void {
  state.vows = state.vows.filter((v) => v !== vow);
  recordDeed(state, vow.by, vow.to, 'broke-promise');
  announce(state, vow.by, vow.to, {
    type: 'promise',
    by: vow.by,
    to: vow.to,
    what: vow.what,
    kept: false,
  });
}

// ---- Embargoes ----

/** Ends all trade in goods and money for goods between two countries. Treaties are left as they are. */
function startEmbargo(state: GameState, by: number, on: number): void {
  if (state.embargoes.some((e) => e.by === by && e.on === on)) return;
  state.embargoes.push({ by, on, since: state.turn });
  announce(state, by, on, { type: 'embargo', by, on, start: true });
  const between = (f: { from: number; to: number }) =>
    (f.from === by && f.to === on) || (f.from === on && f.to === by);
  // A deal that includes goods ends as a whole.
  const ended = new Set(state.flows.filter((f) => between(f) && f.resource).map((f) => f.since));
  if (!ended.size) return;
  state.flows = state.flows.filter((f) => !between(f) || !ended.has(f.since));
  recordDeed(state, by, on, 'broke-deal');
  tell(state, by, { type: 'deal-broken', seat: on, byMe: true } as never);
  tell(state, on, { type: 'deal-broken', seat: by, byMe: false } as never);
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
  const alive = (seat: number | undefined) => seat === undefined || players[seat]!.alive;
  state.vows = state.vows.filter((v) => alive(v.by) && alive(v.to) && alive(parseVow(v.what).on));
  for (const v of state.vows.filter((v) => v.until <= turn)) {
    recordDeed(state, v.by, v.to, 'kept-promise');
    announce(state, v.by, v.to, { type: 'promise', by: v.by, to: v.to, what: v.what, kept: true });
  }
  state.vows = state.vows.filter((v) => v.until > turn);
  state.embargoes = state.embargoes.filter((e) => alive(e.by) && alive(e.on));
  state.statements = state.statements.filter((w) => w.until > turn && alive(w.by) && alive(w.on));
  state.deeds = state.deeds.filter((d) => alive(d.by) && turn + 1 - d.turn < deedTurns(d.what, state.speed));
}
