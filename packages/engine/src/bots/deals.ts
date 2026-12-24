/** Treaties and trade: which offers a bot takes up, and what it offers others. */
import { PACTS, type PactDef, type PactId } from '../content/pacts.ts';
import { type ResourceId, resourceDef } from '../content/terrain.ts';
import { type Deal, dealTurns, knowsPact, noTerms, type Terms } from '../diplomacy.ts';
import type { ViewPlayer } from '../types.ts';
import { wantsPeace } from './diplomacy.ts';
import type { Mind } from './mind.ts';

/** What one source is worth in gold a turn: a luxury cheers every city, and an army needs its iron. */
function sourceValue(m: Mind, r: ResourceId, have: number): number {
  const { kind } = resourceDef(r);
  if (kind === 'food') return 0;
  if (kind === 'luxury') return have ? 0.2 : 1 + m.myCities.length * 0.5;
  const { supply, techs } = m.view.you;
  const known = !resourceDef(r).revealedBy || techs.includes(resourceDef(r).revealedBy!);
  const short = (supply[r]?.used ?? 0) >= (supply[r]?.have ?? 0);
  return !known ? 0.2 : short ? 4 : have > 1 ? 0.8 : 2;
}

/** What terms are worth in gold, to receive or to give up. */
function termsValue(m: Mind, t: Terms, giving: boolean): number {
  const turns = dealTurns(m.view.speed);
  const { sources } = m.view.you;
  // A promise to pay later may be broken, so it is worth less than gold in hand.
  let sum = t.gold + t.income * turns * (giving ? 0.9 : 0.4);
  for (const r of t.resources) {
    const have = (sources[r] ?? 0) - (giving ? 1 : 0);
    sum += sourceValue(m, r, have) * turns * (giving ? 1.1 : 0.9);
  }
  // Something real and unique is not sold for small change.
  return sum + t.treasures.length * (giving ? 700 : 250) * m.pace;
}

/** What a treaty is worth in gold. Below zero, the bot would rather not. */
function pactValue(m: Mind, p: ViewPlayer, id: PactId): number {
  const { view, manner } = m;
  const scale = view.you.era + 2;
  const mine = view.players[view.seat]!.score ?? 1;
  const ratio = (p.score ?? mine) / Math.max(1, mine);
  if (id === 'peace') return wantsPeace(m, p) ? 400 * m.pace : -60 * scale * manner.war;
  if (nearlyWon(m, p)) return -500;
  if (id === 'borders') return 8 * scale * (1.4 - manner.war * 0.5);
  // Science helps whoever is behind to catch up.
  if (id === 'research') return 12 * scale * (ratio > 1.5 ? 0.4 : 1);
  const enemies = p.wars?.length ?? 0;
  const shared = p.wars?.some((s) => m.atWar.has(s)) ? 1 : 0;
  // A strong friend is worth having. A weak one, or one with many enemies, only brings trouble.
  return 10 * scale * (ratio - 0.8 + shared * 1.5 - enemies * 0.6 - (manner.war - 1) * 0.4);
}

/** Whether everyone can see that this country is about to win. */
export const nearlyWon = (m: Mind, p: ViewPlayer): boolean =>
  !!p.race &&
  (p.race.lands !== undefined ||
    p.race.projects.length >= 3 ||
    // A culture victory also takes a late technology. Nobody can tell who has it, so this goes by the date.
    (p.race.favourites >= 3 && m.progress > 0.65));

export function runDeals(m: Mind): void {
  const { view, rng } = m;
  // The best offer first, in case there is only gold for one.
  const offers = view.players
    .flatMap((p) => (p.proposal && p.alive ? [{ p, value: dealValue(m, p, p.proposal) }] : []))
    .sort((a, b) => b.value - a.value);
  for (const { p, value } of offers) {
    const deal = p.proposal!;
    const allowed = deal.pacts.every((id) => canAgree(m, p, id)) && deal.take.gold <= m.gold;
    const has = deal.take.resources.every((r) => (view.you.goods[r] ?? 0) > 0);
    const affordable = deal.take.income <= Math.max(0, view.you.income.gold);
    if (!allowed || !has || !affordable || m.guess(value) <= 0) continue;
    m.add({ type: 'accept', seat: p.seat, on: true });
    m.gold -= deal.take.gold;
    m.talking.add(p.seat);
  }
  // A new idea now and then. Anyone who just turned one down is left alone for a while.
  if (rng() > (0.12 / m.pace) * m.manner.trade) return;
  const open = view.players.filter(
    (p) =>
      p.seat !== view.seat &&
      p.alive &&
      p.met &&
      !p.atWar &&
      !p.sent &&
      !p.proposal &&
      !view.you.events.some((e) => e.type === 'deal-refused' && e.seat === p.seat),
  );
  const p = open[Math.floor(rng() * open.length)];
  const deal = p && idea(m, p);
  if (!deal) return;
  m.add({ type: 'propose', seat: p.seat, deal });
  m.gold -= deal.give.gold;
  m.talking.add(p.seat);
}

const dealValue = (m: Mind, p: ViewPlayer, d: Deal): number =>
  termsValue(m, d.give, false) -
  termsValue(m, d.take, true) +
  d.pacts.reduce((sum, id) => sum + pactValue(m, p, id), 0);

function canAgree(m: Mind, p: ViewPlayer, id: PactId): boolean {
  const { players, you } = m.view;
  const now = p.pacts?.find((x) => x.kind === id);
  if (now) return now.until !== undefined;
  const { most }: PactDef = PACTS[id];
  const count = players.filter((o) => o.pacts?.some((x) => x.kind === id)).length;
  return knowsPact(you.techs, id) && (!most || count < most);
}

function idea(m: Mind, p: ViewPlayer): Deal | null {
  const { view, rng } = m;
  const pacts = (['alliance', 'research', 'borders'] as const).filter(
    (id) => canAgree(m, p, id) && m.guess(pactValue(m, p, id)) > 0,
  );
  if (pacts.length && rng() < 0.6)
    return { give: noTerms(), take: noTerms(), pacts: [pacts[Math.floor(rng() * pacts.length)]!] };

  const { sources, goods, income } = view.you;
  const theirs = new Set(view.tiles.flatMap((t) => (t?.r && t.o === p.seat ? [t.r] : [])));
  const wanted = [...theirs]
    .filter((r) => !sources[r])
    .map((r) => ({ r, v: sourceValue(m, r, 0) }))
    .sort((a, b) => b.v - a.v)[0];
  if (!wanted || wanted.v < 1) return null;
  const spare = (Object.keys(goods) as ResourceId[]).filter(
    (r) => resourceDef(r).kind === 'luxury' && goods[r]! > 1 && !theirs.has(r),
  )[0];
  const take = { ...noTerms(), resources: [wanted.r] };
  if (spare) return { give: { ...noTerms(), resources: [spare] }, take, pacts: [] };
  const price = Math.ceil(wanted.v * 0.7);
  return income.gold > price * 2 ? { give: { ...noTerms(), income: price }, take, pacts: [] } : null;
}
