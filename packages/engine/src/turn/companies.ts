/** Companies as a turn ends: founding, moving, growing, and winning or losing a monopoly. */
import { tell } from '../combat.ts';
import {
  type Company,
  checkCompany,
  companiesOf,
  companyCount,
  companyRoom,
  companySize,
  isMonopoly,
  worldSupply,
} from '../companies.ts';
import { COMPANY_GROWTH, COMPANY_SOURCES, type GoodId } from '../content/companies.ts';
import { scaled } from '../rules.ts';
import { hears } from '../standing.ts';
import { ownSources } from '../supply.ts';
import type { ActionError, City, GameEvent, GameState } from '../types.ts';
import { freeGold } from './service.ts';

type Want = { do: 'found' | 'move'; city: string } | { do: 'close' } | null;

/** Notes what a player decided about one luxury. Nothing happens before the turn ends. */
export function planCompany(state: GameState, seat: number, good: GoodId, want: Want): ActionError | null {
  const error = checkCompany(state, seat, good, want);
  if (error) return error;
  const { plan } = state.players[seat]!;
  const before = plan.companies;
  const rest = { ...before };
  delete rest[good];
  plan.companies = {};
  // Prices go up with each company, so those still to come are priced again in their order.
  for (const [id, p] of Object.entries(rest) as [GoodId, NonNullable<(typeof rest)[GoodId]>][])
    plan.companies[id] =
      p.do === 'found' ? { ...p, gold: companyCount(state, seat, plan.companies).cost } : p;
  if (want?.do === 'found') {
    const gold = companyCount(state, seat, plan.companies).cost;
    const units = Object.values(state.units).filter((u) => u.owner === seat);
    if (freeGold(state.players[seat]!, units, state.speed) < gold) {
      plan.companies = before;
      return 'too-poor';
    }
    plan.companies[good] = { do: 'found', city: want.city, gold };
  } else if (want?.do === 'move') plan.companies[good] = { do: 'move', city: want.city };
  else if (want) plan.companies[good] = { do: 'close' };
  return null;
}

/** Takes the money first thing as a turn ends, before upkeep or robbers can swallow it. */
export function payCompanies(state: GameState): void {
  for (const p of state.players)
    for (const [good, c] of Object.entries(p.plan.companies) as [GoodId, { do: string; gold?: number }][]) {
      if (c.do !== 'found' || !c.gold) continue;
      if (p.alive && p.gold >= c.gold) {
        p.gold = Math.round((p.gold - c.gold) * 10) / 10;
        continue;
      }
      delete p.plan.companies[good];
      if (p.alive) tell(state, p.seat, { type: 'unpaid', what: 'company', gold: c.gold } as never);
    }
}

/** Tells everyone who has met a country. */
function announce(state: GameState, seat: number, event: Omit<GameEvent, 'turn'>): void {
  for (const p of state.players) if (hears(state, p.seat, seat, null)) tell(state, p.seat, event);
}

const homeFor = (state: GameState, seat: number): City | undefined => {
  const mine = Object.values(state.cities).filter((c) => c.owner === seat);
  return mine.find((c) => c.capital) ?? mine.sort((a, b) => b.size - a.size)[0];
};

/** A company whose city has fallen or was handed over flees to another one, and loses a size on the way. */
export function rehouseCompanies(state: GameState): void {
  state.companies = state.companies.filter((c) => {
    if (state.cities[c.city]?.owner === c.by) return true;
    const to = homeFor(state, c.by);
    if (!to) return false;
    const size = companySize(c.grown, state.speed);
    c.grown = scaledStart(state, Math.max(1, size - 1));
    c.city = to.id;
    tell(state, c.by, {
      type: 'company-fled',
      good: c.good,
      city: to.name,
      shrank: size > 1,
      at: to.at,
    } as never);
    return true;
  });
}
/** Turns of business with which a company of this size begins. */
const scaledStart = (state: GameState, size: number): number =>
  size > 1 ? scaled(COMPANY_GROWTH[size - 1]!, state.speed) : 0;

/** Runs before the economy, so a company founded this turn already earns something. */
export function resolveCompanies(state: GameState): void {
  rehouseCompanies(state);
  for (const p of state.players) {
    const { companies: plans } = p.plan;
    const have = ownSources(state, p.seat);
    for (const [good, plan] of Object.entries(plans) as [GoodId, NonNullable<(typeof plans)[GoodId]>][]) {
      const c = companiesOf(state, p.seat).find((o) => o.good === good);
      if (plan.do === 'close') state.companies = state.companies.filter((o) => o !== c);
      if (plan.do === 'move' && c && state.cities[plan.city]?.owner === p.seat) c.city = plan.city;
    }
    for (const [good, plan] of Object.entries(plans) as [GoodId, NonNullable<(typeof plans)[GoodId]>][]) {
      if (plan.do !== 'found') continue;
      const city = state.cities[plan.city];
      const room = companiesOf(state, p.seat).length < companyRoom(p.techs);
      if (p.alive && city?.owner === p.seat && room && (have[good] ?? 0) >= COMPANY_SOURCES) {
        state.companies.push({ by: p.seat, good, city: city.id, since: state.turn, grown: 0 });
        for (const o of state.players)
          if (hears(state, o.seat, p.seat, null))
            tell(state, o.seat, {
              type: 'company',
              good,
              seat: p.seat,
              ...(o === p ? { city: city.name, at: city.at } : {}),
            } as never);
        continue;
      }
      p.gold = Math.round((p.gold + plan.gold) * 10) / 10;
      tell(state, p.seat, { type: 'company-failed', good, gold: plan.gold } as never);
    }
    for (const c of companiesOf(state, p.seat)) run(state, c, have[c.good] ?? 0);
  }
}

/** One turn of business. */
function run(state: GameState, c: Company, sources: number): void {
  const at = state.cities[c.city]!.at;
  const works = sources >= COMPANY_SOURCES;
  if (!works && !c.idle) tell(state, c.by, { type: 'company-idle', good: c.good, at } as never);
  if (works) delete c.idle;
  else c.idle = true;
  if (works && c.since < state.turn) {
    const size = companySize(c.grown, state.speed);
    c.grown += 1;
    const now = companySize(c.grown, state.speed);
    if (now > size) tell(state, c.by, { type: 'company-grew', good: c.good, size: now, at } as never);
  }
  const sole = works && isMonopoly(sources, worldSupply(state, c.good));
  if (sole === !!c.sole) return;
  if (sole) c.sole = true;
  else delete c.sole;
  announce(state, c.by, { type: 'monopoly', good: c.good, seat: c.by, on: sole } as never);
}
