/** Calls to join forces against a threat, and the coalitions that come of them. All of it as a turn ends. */
import {
  type Coalition,
  callAgainst,
  canJoin,
  coalitionPrize,
  coalitionTurns,
  hearsCall,
  joinTurns,
  LEAST_MEMBERS,
} from '../coalitions.ts';
import { tell } from '../combat.ts';
import { pactBetween } from '../diplomacy.ts';
import { atWar } from '../rules.ts';
import type { City, GameState } from '../types.ts';
import { cedeCity } from './capture.ts';
import { goToWar, startPact } from './diplomacy.ts';
import { recordDeed } from './standing.ts';

const alive = (state: GameState, seat: number): boolean => state.players[seat]!.alive;

/** Asks everyone who hears of an attack to join forces. One call at a time against each country. */
export function callFor(state: GameState, against: number, fallen?: { city: City; victim: number }): void {
  if (callAgainst(state, against)) return;
  // Taking a capital is allowed to those the world has sent.
  if (fallen && callAgainst(state, fallen.victim)?.formed) {
    if (callAgainst(state, fallen.victim)!.members.includes(against)) return;
  }
  const c: Coalition = {
    against,
    why: fallen ? 'capital' : 'nuke',
    ...(fallen ? { city: fallen.city.id, victim: fallen.victim } : {}),
    since: state.turn,
    until: state.turn + joinTurns(state.speed),
    formed: false,
    members: [],
  };
  state.coalitions.push(c);
  for (const p of state.players)
    if (p.alive && hearsCall(state, p.seat, c))
      tell(state, p.seat, {
        type: 'call',
        against,
        why: c.why,
        until: c.until,
        ...(fallen ? { victim: fallen.victim, city: fallen.city.name } : {}),
      } as never);
}

/** News for everyone who has heard of it, and for its members. */
function announce(
  state: GameState,
  c: Coalition,
  end: 'formed' | 'lapsed' | 'won' | 'failed',
  gold?: number,
): void {
  for (const { seat } of state.players) {
    const mine = c.members.includes(seat);
    if (!mine && !hearsCall(state, seat, c)) continue;
    tell(state, seat, {
      type: 'coalition',
      against: c.against,
      end,
      mine,
      ...(mine && gold ? { gold } : {}),
    } as never);
  }
}

export function resolveCoalitions(state: GameState): void {
  for (const c of state.coalitions) if (!c.formed) signUp(state, c);
  state.coalitions = state.coalitions.filter((c) => (c.formed ? goesOn(state, c) : staysOpen(state, c)));
}

/** Everyone who knows both sides hears who joined, the threatened country included. */
function signUp(state: GameState, c: Coalition): void {
  for (const p of state.players) {
    const on = p.plan.join[c.against];
    const now = c.members.includes(p.seat);
    if (on === undefined || on === now || (on && !canJoin(state, p.seat, c))) continue;
    c.members = on ? [...c.members, p.seat].sort((a, b) => a - b) : c.members.filter((m) => m !== p.seat);
    for (const o of state.players)
      if (o === p || (o.alive && hearsCall(state, o.seat, c) && o.met.includes(p.seat)))
        tell(state, o.seat, { type: 'joined', seat: p.seat, against: c.against, on } as never);
  }
}

/** Whether what set it off is still true: a capital may be free again before anyone marches. */
const stillHeld = (state: GameState, c: Coalition): boolean =>
  !c.city || state.cities[c.city]?.owner === c.against;

/** Returns false once the call is over. On its last turn, enough members make a coalition. */
function staysOpen(state: GameState, c: Coalition): boolean {
  if (alive(state, c.against) && stillHeld(state, c)) {
    if (state.turn < c.until) return true;
    // Someone who signed up may have become an ally of the other side since then.
    c.members = c.members.filter((m) => canJoin(state, m, c));
    if (c.members.length >= LEAST_MEMBERS) {
      form(state, c);
      return true;
    }
  }
  announce(state, c, 'lapsed');
  return false;
}

/**
 * All members go to war at once. Allies of the other side are not drawn in, and promises to leave it alone no
 * longer count: `goToWar` lets go of them. Members may cross each other's land for as long as it lasts.
 */
function form(state: GameState, c: Coalition): void {
  Object.assign(c, { formed: true, since: state.turn, until: state.turn + coalitionTurns(state.speed) });
  for (const m of c.members)
    for (const o of c.members) {
      const { met } = state.players[m]!;
      if (o === m || met.includes(o)) continue;
      met.push(o);
      tell(state, m, { type: 'met', seat: o } as never);
    }
  announce(state, c, 'formed');
  for (const m of c.members) {
    if (atWar(state, m, c.against)) continue;
    goToWar(state, m, c.against);
    tell(state, m, { type: 'war', seat: c.against, byMe: true } as never);
    tell(state, c.against, { type: 'war', seat: m, byMe: false } as never);
  }
  for (const m of c.members)
    for (const o of c.members)
      if (m < o && !atWar(state, m, o) && !pactBetween(state, m, o, 'borders'))
        startPact(state, m, o, 'borders', c.until);
}

/** Whether a city was taken from the other side since the coalition formed, by one of its members. */
const tookOne = (state: GameState, c: Coalition): boolean =>
  state.deeds.some(
    (d) => d.what === 'took-city' && d.to === c.against && c.members.includes(d.by) && d.turn > c.since,
  );

/** Returns false once it has reached its aim or run out of time or members. */
function goesOn(state: GameState, c: Coalition): boolean {
  if (state.turn === c.since) return true;
  // Whoever makes peace on their own leaves, and gets nothing.
  c.members = c.members.filter(
    (m) => alive(state, m) && (!alive(state, c.against) || atWar(state, m, c.against)),
  );
  const done = !alive(state, c.against) || (c.why === 'capital' ? !stillHeld(state, c) : tookOne(state, c));
  if (done && c.members.length) {
    succeed(state, c);
    return false;
  }
  if (c.members.length && !done && state.turn < c.until) return true;
  announce(state, c, 'failed');
  return false;
}

function succeed(state: GameState, c: Coalition): void {
  const gold = coalitionPrize(state);
  for (const m of c.members) {
    const p = state.players[m]!;
    p.gold = Math.round((p.gold + gold) * 10) / 10;
    recordDeed(state, m, null, 'stood-up');
  }
  announce(state, c, 'won', gold);
  const city = c.city && state.cities[c.city];
  if (!city || c.victim === undefined || !alive(state, c.victim)) return;
  if (c.members.includes(city.owner) && city.owner !== c.victim && !atWar(state, city.owner, c.victim))
    cedeCity(state, city, c.victim);
  const seated = Object.values(state.cities).some((o) => o.owner === c.victim && o.capital);
  if (city.owner === c.victim && !seated) city.capital = true;
}
