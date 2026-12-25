/** Treaties and trade: which offers a bot takes up, and what it offers others. */
import { BUYER_GOLD, COMPANY_SOURCES } from '../content/companies.ts';
import { PACTS, type PactDef, type PactId } from '../content/pacts.ts';
import { type ResourceId, resourceDef } from '../content/terrain.ts';
import { parseVow, type VowKey } from '../content/vows.ts';
import { type Deal, dealTurns, knowsPact, noTerms, type Terms } from '../diplomacy.ts';
import { START_TRUST, tradeOpenIn, WINNING_PROJECTS } from '../standing.ts';
import type { ViewCity, ViewPlayer } from '../types.ts';
import { sworn, wish } from './council.ts';
import { pressure, wantsPeace } from './diplomacy.ts';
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

/** What a city is worth in gold. Nobody parts with one lightly. */
export const cityWorth = (m: Mind, size: number, giving: boolean): number =>
  (giving ? 220 + 60 * size : 150 + 50 * size) * m.pace;

/** What a promise is worth in gold, to be given or to have to keep. */
function vowValue(m: Mind, p: ViewPlayer, vow: VowKey, giving: boolean): number {
  const { view } = m;
  const scale = view.you.era + 2;
  const { kind, on, law, yes } = parseVow(vow);
  // The word of someone who breaks it is worth little.
  const word = (p.trust ?? START_TRUST) / START_TRUST;
  if (kind === 'vote') {
    const want = wish(m, law!) * (yes ? 1 : -1);
    const mine = view.players[view.seat]!.race!.votes;
    // A vote this country would cast anyway is almost free. One against its wishes is not.
    if (giving) return (2 + Math.max(0, -want) * 4) * scale * (mine / 2);
    return Math.max(0, want) * word * scale * 0.6 * ((p.race?.votes ?? 2) / 2);
  }
  if (kind === 'elect') {
    const again = view.council?.leader === on;
    if (on === view.seat) return giving ? 0 : (again ? 60 : 20) * scale * word;
    // Nobody sells the vote that ends the match.
    return giving ? (again ? 100_000 : 30 * scale) : 0;
  }
  if (kind === 'no-war') return giving ? 14 * scale * m.manner.war : 18 * scale * word;
  if (kind === 'no-spies') return (giving ? 8 : 6 * word) * scale;
  const them = m.view.players[on!]!;
  if (!giving) return dislikes(m, them) ? 12 * scale * word : 2 * scale;
  if (them.pacts?.some((x) => x.kind === 'alliance')) return 10_000;
  const theirs = new Set(m.view.cities.filter((c) => c.owner === on).map((c) => c.id));
  const routes = m.myCities.filter((c) => c.own!.route && theirs.has(c.own!.route)).length;
  const lost = routes * 3 * scale * dealTurns(m.view.speed) + (them.flows?.length ?? 0) * 100;
  return them.atWar ? scale : 15 * scale + lost;
}

/** Whether a bot has had enough of a country: it did this one harm, or nobody trusts it any more. */
export function dislikes(m: Mind, p: ViewPlayer): boolean {
  const harm = (p.deeds ?? []).reduce((sum, d) => sum + (d.to === m.view.seat ? d.points : 0), 0);
  return harm <= -12 || (p.trust ?? START_TRUST) < 25;
}

/** Whether a company would earn more once this country buys its goods. */
const newBuyer = (m: Mind, p: ViewPlayer, r: ResourceId): boolean =>
  !p.flows?.some((f) => f.mine && f.resource === r) &&
  m.view.you.companies.own.some((c) => c.good === r && c.sources >= COMPANY_SOURCES);

/** What terms are worth in gold, to receive or to give up. */
function termsValue(m: Mind, p: ViewPlayer, t: Terms, giving: boolean): number {
  const turns = dealTurns(m.view.speed);
  const { sources } = m.view.you;
  // A promise to pay later may be broken, so it is worth less than gold in hand.
  const word = Math.max(0.3, Math.min(1.5, (p.trust ?? START_TRUST) / START_TRUST));
  let sum = t.gold + t.income * turns * (giving ? 0.9 : 0.4 * word);
  for (const v of t.vows) sum += vowValue(m, p, v, giving);
  for (const id of t.cities) {
    const size = m.view.cities.find((c) => c.id === id)?.size ?? p.offered?.find((c) => c.id === id)?.size;
    sum += cityWorth(m, size ?? 1, giving);
  }
  for (const r of t.resources) {
    const have = (sources[r] ?? 0) - (giving ? 1 : 0);
    // A company earns more from every country that takes its goods.
    const sale = giving && newBuyer(m, p, r) ? BUYER_GOLD * 0.7 : 0;
    sum += Math.max(0, sourceValue(m, r, have) - sale) * turns * (giving ? 1.1 : 0.9);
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
  // An army at the gates makes peace worth a city.
  if (id === 'peace') {
    const worst = pressure(m, p);
    return wantsPeace(m, p) || worst > 0.5 ? 500 * m.pace * (1 + worst) : -60 * scale * manner.war;
  }
  if (nearlyWon(m, p)) return -500;
  if (id === 'borders') return 8 * scale * (1.4 - manner.war * 0.5);
  // Science helps whoever is behind to catch up.
  if (id === 'research') return 12 * scale * (ratio > 1.5 ? 0.4 : 1);
  const enemies = p.wars?.length ?? 0;
  const shared = p.wars?.some((s) => m.atWar.has(s)) ? 1 : 0;
  // A strong friend is worth having. A weak one, or one with many enemies, only brings trouble.
  const faith = ((p.trust ?? START_TRUST) - START_TRUST) / 100;
  return 10 * scale * (ratio - 0.8 + faith + shared * 1.5 - enemies * 0.6 - (manner.war - 1) * 0.4);
}

/** Whether everyone can see that this country is about to win. */
export const nearlyWon = (m: Mind, p: ViewPlayer): boolean => nearlyOnMars(p) || nearlyAdmired(m, p);
export const nearlyOnMars = (p: ViewPlayer): boolean =>
  !!p.race && !p.outOfRace && (p.race.lands !== undefined || p.race.projects.length >= WINNING_PROJECTS);
/** A culture victory also takes a late technology. Nobody can tell who has it, so this goes by the date. */
export const nearlyAdmired = (m: Mind, p: ViewPlayer): boolean =>
  !!p.race && !p.outOfRace && p.race.favourites >= 3 && m.progress > 0.65;

export function runDeals(m: Mind): void {
  const { view, rng } = m;
  // The best offer first, in case there is only gold for one.
  const offers = view.players
    .flatMap((p) => (p.proposal && p.alive ? [{ p, value: dealValue(m, p, p.proposal) }] : []))
    .sort((a, b) => b.value - a.value);
  for (const { p, value } of offers) {
    const deal = p.proposal!;
    const allowed = deal.pacts.every((id) => canAgree(m, p, id)) && deal.take.gold <= m.gold;
    const has =
      deal.take.resources.every((r) => (view.you.goods[r] ?? 0) > 0) &&
      (!deal.take.cities.length || deal.take.cities.length < m.myCities.length) &&
      deal.take.cities.every((id) => m.myCities.some((c) => c.id === id && !c.capital));
    const affordable = deal.take.income <= Math.max(0, view.you.income.gold);
    // Those who joined forces do not let themselves be bought off one by one.
    if (deal.pacts.includes('peace') && sworn(m, p.seat) && pressure(m, p) < 0.8) continue;
    if (!allowed || !has || !affordable || m.guess(value) <= 0) continue;
    m.add({ type: 'accept', seat: p.seat, on: true });
    m.gold -= deal.take.gold;
    m.sold.push(...deal.take.vows);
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
  termsValue(m, p, d.give, false) -
  termsValue(m, p, d.take, true) +
  d.pacts.reduce((sum, id) => sum + pactValue(m, p, id), 0);

function canAgree(m: Mind, p: ViewPlayer, id: PactId): boolean {
  const { players, you } = m.view;
  const now = p.pacts?.find((x) => x.kind === id);
  if (now) return now.until !== undefined;
  if (id === 'alliance' && !tradeOpenIn(m.view, m.view.seat, p.seat)) return false;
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

  const favour = askForVote(m, p);
  if (favour && rng() < 0.5) return favour;

  // Neighbours who leave each other alone can both keep a smaller army.
  const vows = (['no-war', 'no-spies'] as const).filter(
    (v) => !p.vows?.some((x) => x.what === v) && vowValue(m, p, v, false) > vowValue(m, p, v, true),
  );
  if (vows[0] && rng() < 0.2 / m.manner.war) {
    const both = { ...noTerms(), vows: [vows[0]] };
    return { give: both, take: { ...both }, pacts: [] };
  }
  if (!tradeOpenIn(view, view.seat, p.seat)) return null;

  const { sources, goods, income } = view.you;
  const theirs = new Set(view.tiles.flatMap((t) => (t?.r && t.o === p.seat ? [t.r] : [])));
  const wanted = [...theirs]
    .filter((r) => !sources[r])
    .map((r) => ({ r, v: sourceValue(m, r, 0) }))
    .sort((a, b) => b.v - a.v)[0];
  if (!wanted || wanted.v < 1) return null;
  const spare = (Object.keys(goods) as ResourceId[])
    .filter((r) => resourceDef(r).kind === 'luxury' && goods[r]! > 1 && !theirs.has(r))
    .sort((a, b) => Number(newBuyer(m, p, b)) - Number(newBuyer(m, p, a)))[0];
  const take = { ...noTerms(), resources: [wanted.r] };
  if (spare) return { give: { ...noTerms(), resources: [spare] }, take, pacts: [] };
  const price = Math.ceil(wanted.v * 0.7);
  return income.gold > price * 2 ? { give: { ...noTerms(), income: price }, take, pacts: [] } : null;
}

/** Gold for a vote on something this country cares about, while there is still time to agree. */
function askForVote(m: Mind, p: ViewPlayer): Deal | null {
  const { view } = m;
  const { agenda } = view.laws;
  // They see the offer next turn, so this is the last chance for it to count.
  if (!agenda || agenda.turn <= view.turn) return null;
  const [best] = agenda.laws
    .map((law) => ({ law, want: wish(m, law) }))
    .sort((a, b) => Math.abs(b.want) - Math.abs(a.want));
  if (!best || Math.abs(best.want) < 6) return null;
  const vow: VowKey = `${best.want > 0 ? 'yes' : 'no'}:${best.law}`;
  if (p.vows?.some((v) => !v.mine && v.what === vow)) return null;
  const gold = Math.floor(Math.min(vowValue(m, p, vow, false) * 0.7, m.gold * 0.4));
  if (gold < 5) return null;
  return { give: { ...noTerms(), gold }, take: { ...noTerms(), vows: [vow] }, pacts: [] };
}

/** What a bot offers to end a war that goes badly, or asks to end one that goes well. */
export function peaceTerms(m: Mind, p: ViewPlayer, winning: boolean): Deal {
  const { view, rng } = m;
  const scale = view.you.era + 2;
  const deal: Deal = { give: noTerms(), take: noTerms(), pacts: ['peace'] };
  const smallest = (list: readonly ViewCity[]) =>
    list.filter((c) => !c.capital).reduce<ViewCity | null>((a, c) => (a && a.size <= c.size ? a : c), null);
  if (winning) {
    // The city that is easiest to give up is the one most likely to be given.
    const city = smallest(view.cities.filter((c) => c.owner === p.seat));
    if (city && rng() < 0.6) deal.take.cities = [city.id];
    else deal.take.income = 2 * scale;
    deal.take.vows = ['no-war'];
    return deal;
  }
  const worst = pressure(m, p);
  const city = smallest(m.myCities);
  if (city && m.myCities.length > 2 && cityWorth(m, city.size, true) < 400 * m.pace * worst)
    deal.give.cities = [city.id];
  else deal.give.gold = Math.max(0, Math.floor(m.gold * 0.4));
  return deal;
}
