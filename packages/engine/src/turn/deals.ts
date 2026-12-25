/** Offers between countries, and what is delivered because of them. */

import { tell } from '../combat.ts';
import { PACTS, type PactId } from '../content/pacts.ts';
import type { ResourceId } from '../content/terrain.ts';
import { parseVow, sameVote, type VowKey } from '../content/vows.ts';
import {
  allied,
  type Deal,
  dealIncome,
  dealTurns,
  type Flow,
  isEmptyDeal,
  knowsPact,
  MOST_CEDED,
  pactBetween,
  partnersOf,
  type Terms,
} from '../diplomacy.ts';
import { type Rng, shuffle } from '../rng.ts';
import { atWar } from '../rules.ts';
import { tradeOpen, vowBetween } from '../standing.ts';
import { goodsOf, loansLast, ownSources, type Sources } from '../supply.ts';
import type { ActionError, GameState } from '../types.ts';
import { knownTile } from '../view.ts';
import { inRace, isSeat, townOf } from '../world/owners.ts';
import { cedeCity } from './capture.ts';
import { marches } from './coalitions.ts';
import { isBond, makePeace, startPact } from './diplomacy.ts';
import { cityReport, goBroke, upkeep, WEALTH_RATE } from './economy.ts';
import { freeGold } from './service.ts';
import { arrangeTreasures } from './society.ts';
import { canPromise, makeVow, recordDeed, settleScores, voteTurn } from './standing.ts';

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Whether a country has everything it would hand over. */
function canDeliver(state: GameState, seat: number, t: Terms): boolean {
  const have = t.resources.length ? goodsOf(state, seat) : {};
  return (
    t.resources.every((r) => (have[r] ?? 0) > 0) &&
    t.treasures.every((id) => state.treasures[id]?.owner === seat) &&
    canCede(state, seat, t.cities)
  );
}

/** A country keeps its capital, its last city, and the one that guides its Mars expedition. */
function canCede(state: GameState, seat: number, cities: readonly string[]): boolean {
  if (!cities.length) return true;
  const guide = state.players[seat]!.ship?.city;
  const owned = Object.values(state.cities).filter((c) => c.owner === seat).length;
  return (
    cities.length <= MOST_CEDED &&
    cities.length < owned &&
    cities.every((id) => {
      const c = state.cities[id];
      return c?.owner === seat && !c.capital && id !== guide;
    })
  );
}

/** Whether a country may sign these treaties with another, as far as its own side goes. */
function canSign(state: GameState, seat: number, other: number, pacts: readonly PactId[]): boolean {
  const { techs } = state.players[seat]!;
  return pacts.every((id) => {
    if (id === 'peace') return true;
    if (id === 'alliance' && !tradeOpen(state, seat, other)) return false;
    const now = pactBetween(state, seat, other, id);
    // One that is about to end may be renewed.
    if (now) return now.until !== undefined;
    const { most } = PACTS[id];
    return knowsPact(techs, id) && (!most || partnersOf(state, seat, id).length < most);
  });
}

/** Whether someone would have to promise the same vote to both sides of a question. */
const clash = (vows: readonly VowKey[]): boolean =>
  vows.some((a, i) => vows.slice(i + 1).some((b) => sameVote(a, b)));

/** Whether the terms make sense between these two at all. Both sides know everything this asks about. */
function fits(state: GameState, a: number, b: number, deal: Deal): boolean {
  const { give, take } = deal;
  if (atWar(state, a, b) !== deal.pacts.includes('peace')) return false;
  if (clash(give.vows) || clash(take.vows)) return false;
  if ((give.cities.length || take.cities.length) && !deal.pacts.includes('peace')) return false;
  return tradeOpen(state, a, b) || !(give.resources.length || take.resources.length);
}

/** Resources a player can see on another country's land. Asking for anything else would be a guess. */
export function knownGoods(state: GameState, seat: number, other: number): Set<ResourceId> {
  const out = new Set<ResourceId>();
  state.tiles.forEach((_, i) => {
    const t = knownTile(state, seat, i);
    if (t?.r && t.o === other) out.add(t.r);
  });
  return out;
}

const ownUnits = (state: GameState, seat: number) =>
  Object.values(state.units).filter((u) => u.owner === seat);

/** Gold a country makes each turn now, after upkeep and running deals. */
function earnings(state: GameState, seat: number): number {
  let sum = dealIncome(state, seat) - upkeep(state, seat);
  for (const c of Object.values(state.cities)) {
    if (c.owner !== seat) continue;
    const { yields } = cityReport(state, c);
    sum += yields.gold + (c.making ? 0 : yields.production * WEALTH_RATE);
  }
  return sum;
}

/** Checks an offer against what the one who makes it has and knows. */
export function checkProposal(state: GameState, seat: number, to: number, deal: Deal): ActionError | null {
  const p = state.players[seat]!;
  if (!p.met.includes(to) || !state.players[to]?.alive || isEmptyDeal(deal)) return 'not-allowed';
  if (!fits(state, seat, to, deal)) return 'not-allowed';
  // What another country keeps in its museums and stores is its own business, so nobody can ask for it.
  if (deal.take.treasures.length) return 'not-allowed';
  if (!canSign(state, seat, to, deal.pacts) || !canDeliver(state, seat, deal.give)) return 'not-allowed';
  if (deal.take.resources.length) {
    const seen = knownGoods(state, seat, to);
    if (deal.take.resources.some((r) => !seen.has(r))) return 'not-allowed';
  }
  if (!deal.give.vows.every((v) => canPromise(state, seat, to, v))) return 'not-allowed';
  for (const v of deal.take.vows) {
    // Whether they could keep it is for them to say. Anyone may ask about a country they have met.
    const { kind, on } = parseVow(v);
    if (vowBetween(state, to, seat, v) || voteTurn(state, v) === null) return 'not-allowed';
    if (on === undefined) continue;
    if (kind === 'elect') {
      if ((on !== seat && !p.met.includes(on)) || !inRace(state, on)) return 'not-allowed';
      continue;
    }
    if (on === seat || on === to || !p.met.includes(on) || !state.players[on]!.alive) return 'not-allowed';
  }
  // Cities are judged by what the player last saw of them.
  for (const id of deal.take.cities) {
    const seen = p.known.find((k) => k && k.city?.id === id);
    if (!seen || !seen.city || seen.city.owner !== to || seen.city.capital) return 'not-allowed';
  }
  // Nobody can promise more by the turn than the country earns, counting offers that are still open.
  const promised = [p.plan.deals, ...state.players.map((o) => ({ 0: o.proposals[seat] }))]
    .flatMap((d) => Object.values(d))
    .reduce((sum, d) => sum + (d?.give.income ?? 0), 0);
  if (deal.give.income && deal.give.income + promised > earnings(state, seat)) return 'too-poor';
  return deal.give.gold > freeGold(p, ownUnits(state, seat), state.speed) ? 'too-poor' : null;
}

/** Checks whether a country can take up an offer. Only its own side counts: the other may still fail. */
export function checkAccept(state: GameState, seat: number, from: number): ActionError | null {
  const p = state.players[seat]!;
  const deal = p.proposals[from];
  if (!deal) return 'not-allowed';
  if (!fits(state, from, seat, deal)) return 'not-allowed';
  if (!canSign(state, seat, from, deal.pacts) || !canDeliver(state, seat, deal.take)) return 'not-allowed';
  if (!deal.take.vows.every((v) => canPromise(state, seat, from, v))) return 'not-allowed';
  if (deal.take.income && deal.take.income > earnings(state, seat)) return 'too-poor';
  const free = freeGold(p, ownUnits(state, seat), state.speed) + (p.plan.accept[from] ?? 0);
  return deal.take.gold > free ? 'too-poor' : null;
}

/** A deal both sides agreed to. */
export interface Agreed {
  from: number;
  to: number;
  deal: Deal;
}

/**
 * Pays what running deals ask, then settles the offers made last turn. This happens first when a turn ends,
 * so upkeep or a raid can never swallow gold that was already promised. Returns the deals that end a war. The
 * fighting has already been ordered, so those are carried out by `finishPeace` once it is over. Until then
 * their gold is held back from both sides.
 */
export function resolveDeals(state: GameState, rng: Rng): Agreed[] {
  payFlows(state);
  const held: Agreed[] = [];
  const agreed: Agreed[] = [];
  for (const p of state.players) {
    for (const from of Object.keys(p.proposals).map(Number)) {
      if (p.plan.accept[from] !== undefined && p.alive && state.players[from]!.alive)
        agreed.push({ from, to: p.seat, deal: p.proposals[from]! });
      else tell(state, from, { type: 'deal-refused', seat: p.seat } as never);
    }
    p.proposals = {};
  }
  // Two deals may need the same gold or goods, so chance decides which goes first.
  for (const a of shuffle(rng, agreed)) {
    const [giver, taker] = [state.players[a.from]!, state.players[a.to]!];
    // Nobody can take payment and attack in the same breath.
    const attack =
      giver.plan.declare.includes(a.to) ||
      taker.plan.declare.includes(a.from) ||
      marches(state, a.from, a.to) ||
      marches(state, a.to, a.from);
    const poor = giver.gold < a.deal.give.gold || taker.gold < a.deal.take.gold;
    if (attack || poor || !ready(state, a)) {
      report(state, a, 'deal-failed');
      continue;
    }
    pay(state, a, -1);
    if (a.deal.pacts.includes('peace')) held.push(a);
    else carryOut(state, a);
  }
  return held;
}

/** Ends wars as agreed, or gives the gold back if the fighting took away what was promised. */
export function finishPeace(state: GameState, held: readonly Agreed[]): void {
  for (const a of held) {
    if (state.players[a.from]!.alive && state.players[a.to]!.alive && ready(state, a)) {
      makePeace(state, a.from, a.to);
      settleScores(state, a.from, a.to);
      carryOut(state, a);
      continue;
    }
    pay(state, a, 1);
    report(state, a, 'deal-failed');
  }
  // Only now is it clear who is left with too little for this turn's upkeep.
  for (const p of state.players) if (p.alive) goBroke(state, p);
}

const report = (state: GameState, { from, to }: Agreed, type: 'deal' | 'deal-failed'): void => {
  tell(state, from, { type, seat: to } as never);
  tell(state, to, { type, seat: from } as never);
};

/** Takes the gold both sides promised (-1), or gives it back (1). */
function pay(state: GameState, { from, to, deal }: Agreed, sign: 1 | -1): void {
  for (const [seat, terms] of [
    [from, deal.give],
    [to, deal.take],
  ] as const) {
    const p = state.players[seat]!;
    p.gold = round1(p.gold + sign * terms.gold);
  }
}

/** Whether both sides can still do everything but pay. */
const ready = (state: GameState, { from, to, deal }: Agreed): boolean =>
  fits(state, from, to, deal) &&
  canDeliver(state, from, deal.give) &&
  canDeliver(state, to, deal.take) &&
  canSign(state, from, to, deal.pacts) &&
  canSign(state, to, from, deal.pacts) &&
  deal.give.vows.every((v) => canPromise(state, from, to, v)) &&
  deal.take.vows.every((v) => canPromise(state, to, from, v));

/** Does everything a deal says. The gold has already left whoever pays it. */
function carryOut(state: GameState, a: Agreed): void {
  const { from, to, deal } = a;
  const until = state.turn + dealTurns(state.speed);
  for (const [giver, taker, terms] of [
    [from, to, deal.give],
    [to, from, deal.take],
  ] as const) {
    const p = state.players[taker]!;
    p.gold = round1(p.gold + terms.gold);
    const flow = { from: giver, to: taker, since: state.turn, until };
    if (terms.income) state.flows.push({ ...flow, gold: terms.income });
    for (const resource of terms.resources) state.flows.push({ ...flow, resource });
    for (const id of terms.treasures) {
      state.treasures[id] = { owner: taker, city: null };
      tell(state, taker, { type: 'treasure', treasure: id, traded: true } as never);
    }
    if (terms.treasures.length) arrangeTreasures(state, taker);
    for (const id of terms.cities) cedeCity(state, state.cities[id]!, taker);
    for (const v of terms.vows) makeVow(state, giver, taker, v);
  }
  for (const id of deal.pacts)
    if (isBond(id)) {
      startPact(state, from, to, id);
      tell(state, from, { type: 'pact', pact: id, seat: to } as never);
      tell(state, to, { type: 'pact', pact: id, seat: from } as never);
      if (id === 'alliance') recallSpies(state, from, to);
    }
  report(state, a, 'deal');
}

/** Allies do not spy on each other. */
function recallSpies(state: GameState, a: number, b: number): void {
  if (!allied(state, a, b)) return;
  for (const [mine, theirs] of [
    [a, b],
    [b, a],
  ] as const)
    for (const spy of state.players[mine]!.spies) {
      const there = (id: string | undefined | null) => !!id && state.cities[id]?.owner === theirs;
      if (spy.next && spy.next !== 'home' && there(spy.next.city)) spy.next = null;
      if (there(spy.city)) spy.next = 'home';
    }
}

/** Whoever cannot pay or deliver in full breaks everything that was agreed in the same deal. */
function payFlows(state: GameState): void {
  const { players } = state;
  // Goods can also be on loan to an independent town. That is a favour, not a deal, so it ends without a word.
  const there = (owner: number) => (isSeat(owner) ? players[owner]!.alive : !!townOf(state, owner));
  for (const f of state.flows)
    if (f.until < state.turn && isSeat(f.to) && there(f.from) && there(f.to))
      recordDeed(state, f.from, f.to, 'kept-deal');
  state.flows = loansLast(state.flows.filter((f) => f.until >= state.turn && there(f.from) && there(f.to)));
  const broken = new Set<string>();
  const key = (f: { from: number; to: number; since: number }) =>
    `${Math.min(f.from, f.to)}-${Math.max(f.from, f.to)}-${f.since}`;
  const before = players.map((p) => p.gold);
  const goods = new Map<number, Sources>();
  /** Whether this part can be kept, taking it from what the giver has left. */
  const keep = (f: Flow): boolean => {
    // What arrives this turn cannot be passed on until the next, so the order of payments decides nothing.
    if (f.gold) return before[f.from]! >= f.gold;
    if (!goods.has(f.from)) goods.set(f.from, ownSources(state, f.from));
    const left = goods.get(f.from)!;
    if (!left[f.resource!]) return false;
    left[f.resource!]! -= 1;
    return true;
  };
  for (const f of state.flows) {
    if (!keep(f)) {
      if (broken.has(key(f))) continue;
      broken.add(key(f));
      if (!isSeat(f.to)) continue;
      recordDeed(state, f.from, f.to, 'broke-deal');
      tell(state, f.from, { type: 'deal-broken', seat: f.to, byMe: true } as never);
      tell(state, f.to, { type: 'deal-broken', seat: f.from, byMe: false } as never);
      continue;
    }
    if (!f.gold) continue;
    before[f.from]! -= f.gold;
    players[f.from]!.gold = round1(players[f.from]!.gold - f.gold);
    players[f.to]!.gold = round1(players[f.to]!.gold + f.gold);
  }
  if (broken.size) state.flows = state.flows.filter((f) => !broken.has(key(f)));
}

/** Hands over the offers made this turn. They can be taken up during the next one. */
export function sendProposals(state: GameState): void {
  for (const p of state.players)
    for (const to of Object.keys(p.plan.deals).map(Number)) {
      const other = state.players[to]!;
      const deal = p.plan.deals[to]!;
      // The world may have changed since it was written: a war begun this turn makes it pointless.
      if (!p.alive || !other.alive || atWar(state, p.seat, to) !== deal.pacts.includes('peace')) continue;
      other.proposals[p.seat] = deal;
      tell(state, to, { type: 'deal-offer', seat: p.seat } as never);
    }
}
