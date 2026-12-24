/** Offers between countries, and what is delivered because of them. */

import { tell } from '../combat.ts';
import { PACTS, type PactId } from '../content/pacts.ts';
import type { ResourceId } from '../content/terrain.ts';
import {
  allied,
  type Deal,
  dealIncome,
  dealTurns,
  type Flow,
  isEmptyDeal,
  knowsPact,
  pactBetween,
  partnersOf,
  type Terms,
} from '../diplomacy.ts';
import { type Rng, shuffle } from '../rng.ts';
import { atWar } from '../rules.ts';
import { goodsOf, ownSources, type Sources } from '../supply.ts';
import type { ActionError, GameState } from '../types.ts';
import { knownTile } from '../view.ts';
import { isBond, startPact } from './diplomacy.ts';
import { cityReport, upkeep, WEALTH_RATE } from './economy.ts';
import { freeGold } from './service.ts';
import { arrangeTreasures } from './society.ts';

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Whether a country has everything it would hand over. */
function canDeliver(state: GameState, seat: number, t: Terms): boolean {
  const have = t.resources.length ? goodsOf(state, seat) : {};
  return (
    t.resources.every((r) => (have[r] ?? 0) > 0) &&
    t.treasures.every((id) => state.treasures[id]?.owner === seat)
  );
}

/** Whether a country may sign these treaties with another, as far as its own side goes. */
function canSign(state: GameState, seat: number, other: number, pacts: readonly PactId[]): boolean {
  const { techs } = state.players[seat]!;
  return pacts.every((id) => {
    if (id === 'peace') return true;
    const now = pactBetween(state, seat, other, id);
    // One that is about to end may be renewed.
    if (now) return now.until !== undefined;
    const { most } = PACTS[id];
    return knowsPact(techs, id) && (!most || partnersOf(state, seat, id).length < most);
  });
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
  if (atWar(state, seat, to) !== deal.pacts.includes('peace')) return 'not-allowed';
  // What another country keeps in its museums and stores is its own business, so nobody can ask for it.
  if (deal.take.treasures.length) return 'not-allowed';
  if (!canSign(state, seat, to, deal.pacts) || !canDeliver(state, seat, deal.give)) return 'not-allowed';
  if (deal.take.resources.length) {
    const seen = knownGoods(state, seat, to);
    if (deal.take.resources.some((r) => !seen.has(r))) return 'not-allowed';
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
  if (!canSign(state, seat, from, deal.pacts) || !canDeliver(state, seat, deal.take)) return 'not-allowed';
  if (deal.take.income && deal.take.income > earnings(state, seat)) return 'too-poor';
  const free = freeGold(p, ownUnits(state, seat), state.speed) + (p.plan.accept[from] ?? 0);
  return deal.take.gold > free ? 'too-poor' : null;
}

/**
 * Pays what running deals ask, then settles the offers made last turn. This happens first when a turn ends,
 * so upkeep or a raid can never swallow gold that was already promised. Returns the pairs that make peace,
 * which happens once the fighting ordered for this turn is over.
 */
export function resolveDeals(state: GameState, rng: Rng): [number, number][] {
  payFlows(state);
  const peace: [number, number][] = [];
  const agreed: { from: number; to: number; deal: Deal }[] = [];
  for (const p of state.players) {
    for (const from of Object.keys(p.proposals).map(Number)) {
      if (p.plan.accept[from] !== undefined && p.alive && state.players[from]!.alive)
        agreed.push({ from, to: p.seat, deal: p.proposals[from]! });
      else tell(state, from, { type: 'deal-refused', seat: p.seat } as never);
    }
    p.proposals = {};
  }
  // Two deals may need the same gold or goods, so chance decides which goes first.
  for (const { from, to, deal } of shuffle(rng, agreed)) {
    const done = carryOut(state, from, to, deal);
    if (done && deal.pacts.includes('peace')) peace.push([from, to]);
    tell(state, from, { type: done ? 'deal' : 'deal-failed', seat: to } as never);
    tell(state, to, { type: done ? 'deal' : 'deal-failed', seat: from } as never);
  }
  return peace;
}

/** Does all of a deal or none of it. */
function carryOut(state: GameState, from: number, to: number, deal: Deal): boolean {
  const [a, b] = [state.players[from]!, state.players[to]!];
  // Nobody can take payment and attack in the same breath.
  if (a.plan.declare.includes(to) || b.plan.declare.includes(from)) return false;
  if (a.gold < deal.give.gold || b.gold < deal.take.gold) return false;
  if (!canDeliver(state, from, deal.give) || !canDeliver(state, to, deal.take)) return false;
  if (!canSign(state, from, to, deal.pacts) || !canSign(state, to, from, deal.pacts)) return false;
  if (atWar(state, from, to) !== deal.pacts.includes('peace')) return false;
  const until = state.turn + dealTurns(state.speed);
  for (const [giver, taker, terms] of [
    [a, b, deal.give],
    [b, a, deal.take],
  ] as const) {
    giver.gold = round1(giver.gold - terms.gold);
    taker.gold = round1(taker.gold + terms.gold);
    const flow = { from: giver.seat, to: taker.seat, since: state.turn, until };
    if (terms.income) state.flows.push({ ...flow, gold: terms.income });
    for (const resource of terms.resources) state.flows.push({ ...flow, resource });
    for (const id of terms.treasures) {
      state.treasures[id] = { owner: taker.seat, city: null };
      tell(state, taker.seat, { type: 'treasure', treasure: id } as never);
    }
    if (terms.treasures.length) arrangeTreasures(state, taker.seat);
  }
  for (const id of deal.pacts)
    if (isBond(id)) {
      startPact(state, from, to, id);
      tell(state, from, { type: 'pact', pact: id, seat: to } as never);
      tell(state, to, { type: 'pact', pact: id, seat: from } as never);
      if (id === 'alliance') recallSpies(state, from, to);
    }
  return true;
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
  state.flows = state.flows.filter(
    (f) => f.until >= state.turn && players[f.from]!.alive && players[f.to]!.alive,
  );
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
