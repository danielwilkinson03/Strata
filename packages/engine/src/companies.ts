/**
 * Companies: who may found one, how large it is and what it earns. These rules only read the match, so the
 * server, the bots and the app all get the same answers. `turn/companies.ts` changes them as a turn ends.
 *
 * How much of a luxury exists is counted from the map, in use or not. So a monopoly depends only on what its
 * own country does, and a player's share never gives away what others have found or built.
 */
import {
  BUYER_GOLD,
  COMPANY_COST,
  COMPANY_GROWTH,
  COMPANY_SOURCES,
  COMPANY_TECHS,
  companyDef,
  GOOD_IDS,
  type GoodId,
  MARKET_GOLD,
  MONOPOLY,
} from './content/companies.ts';
import type { SpeedId } from './content/speeds.ts';
import type { TechId } from './content/techs.ts';
import { addYields, noYields, type Yields } from './content/terrain.ts';
import { districtsOf } from './districts.ts';
import { scaled } from './rules.ts';
import { ownSources, type Sources } from './supply.ts';
import { heldByEnemy } from './turn/siege.ts';
import type { ActionError, City, GameState, Player, View, ViewCity } from './types.ts';
import { isSeat } from './world/owners.ts';

export interface Company {
  by: number;
  good: GoodId;
  /** The city it is run from, which gets what it earns. */
  city: string;
  since: number;
  /** Turns it has done business. */
  grown: number;
  /** It held a monopoly as the last turn ended. */
  sole?: true;
  /** It had too few sources to do business as the last turn ended. */
  idle?: true;
}
/** What a player decided about a company this turn. */
export type CompanyPlan =
  { do: 'found'; city: string; gold: number } | { do: 'move'; city: string } | { do: 'close' };

/** What a player is shown of one of their companies. */
export interface CompanyReport extends Omit<Company, 'by'> {
  /** From 1 to `LARGEST_COMPANY`. */
  size: number;
  /** Turns of business until it is larger, or null if it cannot grow. */
  next: number | null;
  /** Sources in use on the country's own land, and all there are in the world. */
  sources: number;
  world: number;
  /** Other countries that receive the luxury from this one. */
  buyers: number;
  /** Its home city has a working Market Quarter. */
  market: boolean;
  /** What it adds to its home city, before the city's percentages. */
  yields: Yields;
}

export const companySize = (grown: number, speed: SpeedId): number =>
  COMPANY_GROWTH.filter((t) => t === 0 || grown >= scaled(t, speed)).length;
export const companyRoom = (techs: readonly TechId[]): number =>
  COMPANY_TECHS.filter((t) => techs.includes(t)).length;
/** `nth` counts from 0. */
export const companyCost = (nth: number, speed: SpeedId): number => scaled(COMPANY_COST * (nth + 1), speed);
export const isMonopoly = (sources: number, world: number): boolean => sources * 2 > world;

export function companyYields(
  c: Pick<CompanyReport, 'good' | 'size' | 'sources' | 'buyers' | 'market'> & { sole?: boolean },
): Yields {
  const out = noYields();
  if (c.sources < COMPANY_SOURCES) return out;
  const times = c.sole ? MONOPOLY : 1;
  const { extra } = companyDef(c.good);
  for (let n = 0; n < c.size * times; n++) addYields(out, extra);
  out.gold += c.sources * (1 + c.size) * times;
  out.gold += (c.buyers * BUYER_GOLD + (c.market ? c.size * MARKET_GOLD : 0)) * times;
  return out;
}

/** All sources of a luxury in the world, whether anyone uses them or not. */
export const worldSupply = (state: Pick<GameState, 'tiles'>, good: GoodId): number =>
  state.tiles.reduce((n, t) => n + Number(t.r === good), 0);

/** Like everything else in a district, this stops while an enemy stands there. */
export function hasMarket(state: GameState, city: City): boolean {
  const held = heldByEnemy(state, city.owner);
  return districtsOf(state, city).some((d) => d.id === 'market' && d.runs && !held.has(d.at));
}

export function reportOf(
  state: GameState,
  c: Company,
  have: Sources = ownSources(state, c.by),
): CompanyReport {
  const { by, ...rest } = c;
  const size = companySize(c.grown, state.speed);
  const until = COMPANY_GROWTH[size];
  const home = state.cities[c.city];
  const facts = {
    ...rest,
    size,
    next: until === undefined ? null : scaled(until, state.speed) - c.grown,
    sources: have[c.good] ?? 0,
    world: worldSupply(state, c.good),
    // Independent towns borrow for nothing, so they buy nothing.
    buyers: new Set(
      state.flows.filter((f) => f.from === by && f.resource === c.good && isSeat(f.to)).map((f) => f.to),
    ).size,
    market: home?.owner === by && hasMarket(state, home),
  };
  return { ...facts, yields: companyYields(facts) };
}

export const companiesOf = (state: Pick<GameState, 'companies'>, seat: number): Company[] =>
  state.companies.filter((c) => c.by === seat);

/** What a country's companies bring each of its cities. */
export function companyGains(state: GameState, seat: number): Map<string, Yields> {
  const out = new Map<string, Yields>();
  const mine = companiesOf(state, seat);
  if (!mine.length) return out;
  const have = ownSources(state, seat);
  for (const c of mine)
    out.set(c.city, addYields(out.get(c.city) ?? noYields(), reportOf(state, c, have).yields));
  return out;
}

/** Luxuries a country has in use but no company for yet, with its share of the world's supply. */
export function openGoods(
  state: GameState,
  seat: number,
): { good: GoodId; sources: number; world: number }[] {
  const have = ownSources(state, seat);
  const taken = new Set(companiesOf(state, seat).map((c) => c.good));
  return GOOD_IDS.filter((good) => have[good] && !taken.has(good)).map((good) => ({
    good,
    sources: have[good]!,
    world: worldSupply(state, good),
  }));
}

type Plans = Player['plan']['companies'];
/** Companies a country will have once the turn ends, and what the next one would cost now. */
export function companyCount(
  state: Pick<GameState, 'companies' | 'speed'>,
  seat: number,
  plans: Plans,
): { used: number; cost: number } {
  const have = companiesOf(state, seat).length;
  const chosen = Object.values(plans);
  const founding = chosen.filter((c) => c.do === 'found').length;
  return {
    used: have + founding - chosen.filter((c) => c.do === 'close').length,
    cost: companyCost(have + founding, state.speed),
  };
}

/** Whether a player may decide this, apart from having the gold for it. */
export function checkCompany(
  state: GameState,
  seat: number,
  good: GoodId,
  want: { do: 'found' | 'move'; city: string } | { do: 'close' } | null,
): ActionError | null {
  const p = state.players[seat]!;
  const others = { ...p.plan.companies };
  delete others[good];
  const { used } = companyCount(state, seat, others);
  const room = companyRoom(p.techs);
  const mine = companiesOf(state, seat).find((c) => c.good === good);
  // Keeping one that was to close takes its place back, which may have been given to another by now.
  if (mine && want?.do !== 'close' && p.plan.companies[good]?.do === 'close' && used > room) return 'no-room';
  if (!want) return null;
  if (want.do !== 'close' && state.cities[want.city]?.owner !== seat) return 'not-yours';
  if (want.do !== 'found') return mine ? null : 'not-allowed';
  if (mine || !room || (ownSources(state, seat)[good] ?? 0) < COMPANY_SOURCES) return 'not-allowed';
  return used >= room ? 'no-room' : null;
}

/** A player's own cities, best place to run a company from first: where most is added to gold. */
export function companyHomes(
  view: Pick<View, 'cities' | 'grid' | 'tiles'>,
): { city: ViewCity; market: boolean }[] {
  return view.cities
    .filter((c) => c.own)
    .map((city) => {
      const market = districtsOf(view, city).some((d) => d.id === 'market' && d.runs);
      return { city, market, v: (market ? 13 : 10) * Math.max(10, 100 + city.own!.percent.gold) };
    })
    .sort((a, b) => b.v - a.v)
    .map(({ city, market }) => ({ city, market }));
}
