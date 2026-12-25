/**
 * The advisor: what a player could build, study or watch out for, and why. It thinks like a careful bot, and
 * like every bot it is given a `View` and nothing else, so it cannot know more than the player does. It only
 * suggests. Nothing here changes a match, and the app says it in words (`guide/advice.ts`).
 */
import type { Mood } from '../cities.ts';
import { holdsSea, lowAt } from '../climate.ts';
import { BUILDINGS } from '../content/buildings.ts';
import type { CrisisEra, CrisisKind } from '../content/crises.ts';
import { DISASTERS, type DisasterKind } from '../content/disasters.ts';
import { districtDef } from '../content/districts.ts';
import { DRIFT_STEPS } from '../content/drift.ts';
import type { TechId } from '../content/techs.ts';
import { YIELD_KEYS, type Yields } from '../content/terrain.ts';
import { UNITS, type UnitTypeId } from '../content/units.ts';
import type { VictoryId } from '../content/victories.ts';
import { WONDERS, type WonderDef } from '../content/wonders.ts';
import type { Bond } from '../diplomacy.ts';
import { distance } from '../hex.ts';
import { isIdleCity } from '../roles.ts';
import { firstStep, parseItem, slotOf } from '../rules.ts';
import type { Item, View, ViewCity, ViewUnit } from '../types.ts';
import { isSeat, RAIDERS } from '../world/owners.ts';
import { itemUses, type Project, percentOf, rankProjects, type Use, worth } from './cities.ts';
import { nearlyAdmired, nearlyOnMars } from './deals.ts';
import { stormy } from './disasters.ts';
import { createMind, type Mind } from './mind.ts';
import { assess, type Needs } from './production.ts';
import { rankResearch, type TechUse, techWorth } from './research.ts';
import { commandSettlers, findSites, goodSites, type Site, separateSites } from './settling.ts';
import { countryValues } from './society.ts';
import { projectSite } from './victory.ts';

/** Why a city should make something. */
export type BuildReason =
  /** Enemies near it are stronger than its guards. */
  | { why: 'threat' }
  | { why: 'unguarded' }
  | { why: 'pirates' }
  | { why: 'space' }
  /** Good free land, and how far away it is. */
  | { why: 'settle'; at: number; away: number }
  | { why: 'work'; tiles: number }
  | { why: 'lead'; soldiers: number }
  | { why: 'army'; have: number; want: number; war: boolean }
  /** What a building, district or wonder is good for here. */
  | { why: 'use'; use: Exclude<Use, 'cost' | 'output'> }
  | { why: 'output'; of: keyof Yields }
  /** A step towards a goal, a head start or a great deed. */
  | { why: 'feat' }
  | { why: 'town' };
export interface BuildAdvice {
  city: string;
  /** Best first. Empty if nothing would pay for itself. */
  picks: { item: Item; cost: number; reasons: BuildReason[] }[];
}

export type StudyReason =
  | TechUse
  /** On the way to what the player works towards. */
  | { for: 'goal'; tech: TechId }
  | { for: 'head-start' }
  | { for: 'next'; tech: TechId };
export interface StudyAdvice {
  tech: TechId;
  cost: number;
  reasons: StudyReason[];
}

export interface SettleAdvice {
  unit: string;
  /** Where to found the city. The Settler may be there already. */
  at: number;
  away: number;
  /** Where to send it now. Short of the place itself if the straight way there is dangerous. */
  to: number;
  /** The land is nothing special, but there is no better within reach. */
  poor: boolean;
}

/** Something to watch out for. */
export type Danger =
  /** The same enemies may be near several cities. */
  | { kind: 'enemies'; cities: string[]; at: number; count: number; strongest: UnitTypeId; exposed: boolean }
  | { kind: 'ships'; city: string; at: number; count: number; pirates: boolean }
  | { kind: 'camp'; city: string; at: number; away: number }
  /** Cities with no soldier in or near them. */
  | { kind: 'unguarded'; cities: string[]; at: number }
  /** Someone who cannot fight, where they may be caught. */
  | { kind: 'alone'; units: string[]; at: number }
  | { kind: 'wounded'; unit: string; at: number }
  | { kind: 'fallout'; units: string[]; at: number }
  /** What lies in its way: units outside cities, and cities. */
  | {
      kind: 'disaster';
      disaster: DisasterKind;
      strikes: number;
      units: string[];
      cities: string[];
      at: number;
    }
  | { kind: 'leaving'; city: string; at: number; to: number; turns: number }
  | { kind: 'unhappy'; city: string; at: number; mood: Mood }
  | { kind: 'plague'; city: string; at: number }
  | { kind: 'crisis'; crisis: CrisisKind; era: CrisisEra; starts: number }
  | { kind: 'folk'; unit: string; at: number; patience: number }
  | { kind: 'sea'; tiles: number; at: number; rises: number }
  | { kind: 'broke'; turns: number }
  | { kind: 'winning'; seat: number; how: VictoryId; lands?: number }
  | { kind: 'treaty'; seat: number; pact: Bond; until: number };
/** 3 needs an answer this turn, 2 soon, and 1 is good to know. */
export type Warning = Danger & { level: 1 | 2 | 3 };

export interface Advice {
  danger: Warning[];
  settle: SettleAdvice[];
  build: BuildAdvice[];
  study: StudyAdvice[];
}

const MOST = 3;
/** Enemies this close to a city are on their way to it. */
const NEAR = 4;
const CAMP_NEAR = 5;
/** Soldiers in worse health than this should not meet an enemy. */
const WEAK = 40;
/** A city this many times slower than the best one leaves work for the whole country to others. */
const SLOW = 2.5;
/** Turns ahead that the end of a treaty is worth a word. */
const SOON = 3;

/** Weighs everything the same way every time, so asking twice gives the same answer. */
const steady = () => 0.5;

/** `cities` are cities to think about as well, besides those with nothing to do. */
export function adviseFor(view: View, cities: readonly string[] = []): Advice {
  const out: Advice = { danger: [], settle: [], build: [], study: [] };
  if (view.ending || !view.players[view.seat]!.alive) return out;
  const m = createMind(view, steady, 'advise');
  out.danger = lookOut(m);
  out.study = adviseStudy(m);
  const sites = findSites(m);
  // Counted before any Settler is sent on its way in the advisor's own copy of the match.
  const idle = commandSettlers(m, sites);
  const good = goodSites(sites);
  for (const [unit, at] of m.sites) {
    // Orders were given only in the advisor's own copy, so nobody has moved.
    const u = m.mine.find((o) => o.id === unit)!;
    // The server takes the shortest way, wherever that leads.
    const risky = m.reach(u, at)?.some((i) => m.perilous.has(i));
    const to = risky && u.order?.do === 'move' ? u.order.to : at;
    const poor = !good.some((s) => s.at === at);
    out.settle.push({ unit, at, away: distance(view.grid, u.at, at), to, poor });
  }
  out.build = adviseBuild(m, good, idle, new Set(cities));
  return out;
}

function adviseBuild(m: Mind, sites: Site[], idle: number, asked: ReadonlySet<string>): BuildAdvice[] {
  const { view } = m;
  const needs = assess(m, sites, idle);
  const space = needs.poor ? null : projectSite(m);
  const full = m.myCities.filter((c) => !c.own!.small);
  const quiet = full.filter((c) => isIdleCity(view, c));
  const busy = full.filter((c) => asked.has(c.id) && !quiet.includes(c));
  /** Wonders and other work under way, by the city that is at it. */
  const making = new Map(m.myCities.map((c) => [c.id, c.own!.making]));
  const plan = (item: Item | null | undefined, n: number) => {
    const { unit } = parseItem(item ?? ('' as Item));
    if (!unit) return;
    needs.tally(unit, n);
    // Bots leave this count to the rules, which know only what has been begun.
    if (UNITS[unit].role === 'general') needs.count.generals += n;
  };
  needs.count.generals =
    m.mine.filter((u) => UNITS[u.type].role === 'general').length +
    m.myCities.filter((c) => c.own!.making === 'unit:general').length;
  return [...quiet, ...busy].map((city) => {
    const now = making.get(city.id);
    // What it makes now is weighed against the rest, as if it had not begun.
    plan(now, -1);
    making.delete(city.id);
    const mission = now && parseItem(now).project ? { city, item: now } : space;
    const picks = picksFor(m, city, needs, sites, mission, new Set(making.values()));
    const chosen = now ?? picks[0]?.item;
    plan(chosen, 1);
    if (chosen) making.set(city.id, chosen);
    return { city: city.id, picks };
  });
}

function picksFor(
  m: Mind,
  city: ViewCity,
  needs: Needs,
  sites: readonly Site[],
  space: ReturnType<typeof projectSite>,
  underWay: ReadonlySet<Item | null>,
): BuildAdvice['picks'] {
  const { grid } = m.view;
  const { count, armyGoal, poor } = needs;
  const own = city.own!;
  const cost = new Map(own.options.map((o) => [o.item, o.cost]));
  const picks: BuildAdvice['picks'] = [];
  const add = (item: Item, ...reasons: BuildReason[]) => {
    const price = cost.get(item);
    if (price === undefined || own.queue.includes(item) || picks.some((p) => p.item === item)) return;
    picks.push({ item, cost: price, reasons });
  };

  const best = Math.max(...m.myCities.map((c) => c.own!.yields.production));
  const slow = own.yields.production * SLOW < best;
  const soldier = needs.soldier(city);
  const exposed = needs.exposed(city);
  if (soldier && exposed) add(soldier, { why: 'threat' });
  if (space?.city === city) add(space.item, { why: 'space' });
  if (soldier && !needs.guard(city) && count.soldiers < m.myCities.length) add(soldier, { why: 'unguarded' });
  if (!slow && needs.wantsSettler(city)) {
    const site = separateSites(m, sites, MOST).sort(
      (a, b) => distance(grid, a.at, city.at) - distance(grid, b.at, city.at),
    )[0];
    if (site) add('unit:settler', { why: 'settle', at: site.at, away: distance(grid, site.at, city.at) });
  }
  if (!slow && needs.wantsWorker(city)) add('unit:worker', { why: 'work', tiles: needs.jobs });
  if (!slow && needs.wantsGeneral(city)) add('unit:general', { why: 'lead', soldiers: m.army.length });
  if (
    !slow &&
    !poor &&
    !count.navy &&
    m.foes.some((f) => f.owner === RAIDERS && UNITS[f.type].domain === 'sea')
  ) {
    const ship = own.options
      .map((o) => ({ item: o.item, type: parseItem(o.item).unit }))
      .filter(({ type }) => type && UNITS[type].domain === 'sea' && UNITS[type].kind === 'military')
      .sort((a, b) => UNITS[b.type!].strength - UNITS[a.type!].strength)[0];
    if (ship) add(ship.item, { why: 'pirates' });
  }
  const more: BuildReason = {
    why: 'army',
    // Not those who are only suggested for another city.
    have: m.army.length,
    want: Math.ceil(armyGoal),
    war: m.atWar.size > 0,
  };
  const short = !slow && soldier && count.soldiers < armyGoal && !(poor && !m.atWar.size);
  if (short && m.atWar.size) add(soldier, more);

  const wonders = [...underWay].filter((i) => i?.startsWith('wonder:')).length;
  const projects = rankProjects(m, city, {
    wonders: wonders < needs.wonderRoom && needs.mayWonder(city),
    upkeep: !poor,
    taken: underWay,
  });
  const build = (list: readonly Project[]) => {
    for (const p of list) if (picks.length < MOST) add(p.item, ...projectReasons(m, city, p));
  };
  build(projects.slice(0, 1));
  if (short) add(soldier, more);
  build(projects.slice(1));
  return picks.slice(0, MOST);
}

/** The one or two things that make a building, district or wonder worth it. */
function projectReasons(m: Mind, city: ViewCity, { item, feat, asked }: Project): BuildReason[] {
  const { cost: _, output = 0, ...uses } = itemUses(m, city, item);
  const all: { v: number; r: BuildReason }[] = [
    { v: output, r: { why: 'output', of: mainYield(m, city, item) } },
    ...(Object.entries(uses) as [Exclude<Use, 'cost' | 'output'>, number][]).map(([use, v]) => ({
      v,
      r: { why: 'use', use } as const,
    })),
    { v: feat, r: { why: 'feat' } },
    { v: asked, r: { why: 'town' } },
  ];
  return leading(all);
}

/** What it mostly gives more of, going by what that is worth. */
function mainYield(m: Mind, city: ViewCity, item: Item): keyof Yields {
  const { building, district, wonder } = parseItem(item);
  if (district) {
    const { main, gains } = districtDef(district);
    return YIELD_KEYS.find((k) => k === main) ?? most((k) => worth(m, { [k]: gains[k] ?? 0 }));
  }
  const def: Partial<WonderDef> = building ? BUILDINGS[building] : WONDERS[wonder!];
  const parts = [
    def.yields,
    percentOf(city, def.percent),
    def.everywhere,
    percentOf(city, def.everywherePercent),
  ];
  return most((k) => parts.reduce((sum, p) => sum + worth(m, { [k]: p?.[k] ?? 0 }), 0));
}
const most = (value: (k: keyof Yields) => number): keyof Yields =>
  YIELD_KEYS.reduce((a, b) => (value(b) > value(a) ? b : a));

/** The strongest reason, and the next one if it matters nearly as much. */
function leading<T>(all: readonly { v: number; r: T }[]): T[] {
  const [first, second] = all.filter(({ v }) => v > 0).sort((a, b) => b.v - a.v);
  if (!first) return [];
  return second && second.v >= first.v * 0.4 ? [first.r, second.r] : [first.r];
}

function adviseStudy(m: Mind): StudyAdvice[] {
  const { you, speed, tree } = m.view;
  if (!you.choices.length) return [];
  const price = countryValues(m);
  const step = you.goal && firstStep(you.goal, you.techs, speed, tree);
  const ranked = rankResearch(m);
  // The player's own goal comes before anything the advisor would rather study.
  ranked.sort((a, b) => Number(b.tech === step) - Number(a.tech === step));
  return ranked.slice(0, MOST).map(({ tech, next }) => {
    const uses: { v: number; r: TechUse }[] = [];
    techWorth(m, tech, price, (r, v) => uses.push({ v, r }));
    const reasons: StudyReason[] = [];
    if (you.goal && tech === step && tech !== you.goal) reasons.push({ for: 'goal', tech: you.goal });
    reasons.push(...leading(uses).slice(0, next ? 1 : 2));
    if (next) reasons.push({ for: 'next', tech: next });
    if (you.feats.starts.includes(tech)) reasons.push({ for: 'head-start' });
    return { tech, cost: you.choices.find((c) => c.tech === tech)!.cost, reasons };
  });
}

/** Everything a player should know before ending the turn, most pressing first. */
function lookOut(m: Mind): Warning[] {
  const out: Warning[] = [];
  const add = (level: Warning['level'], danger: Danger) => out.push({ ...danger, level });
  aroundCities(m, add);
  aroundUnits(m, add);
  fromNature(m, add);
  atHome(m, add);
  abroad(m, add);
  return out.sort((a, b) => b.level - a.level);
}
type Add = (level: Warning['level'], danger: Danger) => void;

function aroundCities(m: Mind, add: Add): void {
  const { view } = m;
  const { grid } = view;
  const needs = assess(m, [], 0);
  const paid = new Set(view.camps.filter((c) => c.truce !== undefined || c.job).map((c) => c.at));
  const camps = view.tiles.flatMap((t, i) => (t?.camp && !paid.has(i) ? [i] : []));
  const bare: ViewCity[] = [];
  /** Enemies at the gates, by the strongest of them and by whether the guards hold. */
  const groups = new Map<
    string,
    { first: ViewUnit; exposed: boolean; cities: string[]; foes: Set<string> }
  >();
  for (const city of m.myCities) {
    const near = m.foes.filter(
      (f) => UNITS[f.type].kind === 'military' && distance(grid, f.at, city.at) <= NEAR,
    );
    const land = near.filter((f) => UNITS[f.type].domain === 'land');
    const ships = near.filter((f) => UNITS[f.type].domain === 'sea');
    const exposed = needs.exposed(city);
    if (land.length) {
      const [first] = [...land].sort((a, b) => UNITS[b.type].strength - UNITS[a.type].strength);
      const key = `${first!.id} ${exposed}`;
      const group = groups.get(key) ?? { first: first!, exposed, cities: [], foes: new Set() };
      group.cities.push(city.id);
      for (const f of land) group.foes.add(f.id);
      groups.set(key, group);
    } else if (!needs.guard(city)) bare.push(city);
    if (ships.length)
      add(2, {
        kind: 'ships',
        city: city.id,
        at: ships[0]!.at,
        count: ships.length,
        pirates: ships.every((f) => f.owner === RAIDERS),
      });
  }
  for (const { first, exposed, cities, foes } of groups.values())
    add(exposed ? 3 : 2, {
      kind: 'enemies',
      cities,
      at: first.at,
      count: foes.size,
      strongest: first.type,
      exposed,
    });
  for (const at of camps) {
    const near = m.myCities.map((c) => ({ c, d: distance(grid, c.at, at) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d <= CAMP_NEAR) add(1, { kind: 'camp', city: near.c.id, at, away: near.d });
  }
  if (bare.length)
    add(m.atWar.size ? 2 : 1, { kind: 'unguarded', cities: bare.map((c) => c.id), at: bare[0]!.at });
}

function aroundUnits(m: Mind, add: Add): void {
  const { view } = m;
  const { grid } = view;
  const storm = stormy(view);
  const soldiers = new Set(m.army.map((u) => u.at));
  const alone: ViewUnit[] = [];
  for (const u of m.mine) {
    if (m.cityAt.has(u.at)) continue;
    const { kind } = UNITS[u.type];
    if (kind !== 'military') {
      // Storms and eruptions have a warning of their own.
      if (m.perilous.has(u.at) && !storm.has(u.at) && !soldiers.has(u.at)) alone.push(u);
    } else if (u.hp < WEAK && slotOf(u) !== 'air' && m.foes.some((f) => distance(grid, f.at, u.at) <= 3))
      add(2, { kind: 'wounded', unit: u.id, at: u.at });
  }
  if (alone.length) add(2, { kind: 'alone', units: alone.map((u) => u.id), at: alone[0]!.at });
  const hot = m.mine.filter((u) => view.tiles[u.at]?.x);
  if (hot.length) add(3, { kind: 'fallout', units: hot.map((u) => u.id), at: hot[0]!.at });
}

function fromNature(m: Mind, add: Add): void {
  const { view } = m;
  for (const { kind, tiles, strikes } of view.disasters ?? []) {
    const there = new Set(tiles);
    const harm = DISASTERS[kind].harm[1];
    const units = harm ? m.mine.filter((u: ViewUnit) => there.has(u.at) && !m.cityAt.has(u.at)) : [];
    const cities = m.myCities.filter((c) => there.has(c.at) || tiles.some((i) => view.tiles[i]?.c === c.id));
    if (!units.length && !cities.length) continue;
    add(units.length && strikes === view.turn ? 3 : units.length ? 2 : 1, {
      kind: 'disaster',
      disaster: kind,
      strikes,
      units: units.map((u) => u.id),
      cities: cities.map((c) => c.id),
      at: units[0]?.at ?? cities[0]!.at,
    });
  }
  const { climate } = view;
  if (climate && climate.rises !== null) {
    const dry = new Set(m.myCities.filter((c) => !holdsSea(c.own!)).map((c) => c.id));
    const centres = new Set(m.myCities.map((c) => c.at));
    const low = view.tiles.flatMap((t, i) =>
      t?.c && dry.has(t.c) && !t.fl && !centres.has(i) && lowAt(view, i) === climate.sea + 1 ? [i] : [],
    );
    if (low.length) add(2, { kind: 'sea', tiles: low.length, at: low[0]!, rises: climate.rises });
  }
  const crisis = view.crises?.now;
  if (crisis && crisis.starts > view.turn)
    add(1, { kind: 'crisis', crisis: crisis.kind, era: crisis.era, starts: crisis.starts });
  for (const c of m.myCities)
    if (c.own!.ill && !c.own!.ill.helped) add(3, { kind: 'plague', city: c.id, at: c.at });
  for (const u of view.units)
    if (u.folk?.host && u.folk.waiting && view.you.plan.welcome[u.id] === undefined)
      add(u.folk.patience <= 1 ? 3 : 2, { kind: 'folk', unit: u.id, at: u.at, patience: u.folk.patience });
}

function atHome(m: Mind, add: Add): void {
  for (const { id: city, at, own } of m.myCities) {
    const { mood } = own!.happiness;
    if (mood !== 'unhappy' && mood !== 'unrest') continue;
    const { drift } = own!;
    if (drift?.lure) {
      const turns = Math.max(1, Math.ceil((drift.need - drift.n) / DRIFT_STEPS[mood]));
      add(turns <= SOON ? 3 : 2, { kind: 'leaving', city, at, to: drift.to, turns });
    } else add(mood === 'unrest' ? 2 : 1, { kind: 'unhappy', city, at, mood });
  }
  const { gold, income } = m.view.you;
  if (income.gold < 0) {
    const turns = Math.max(0, Math.floor(gold / -income.gold));
    if (turns <= m.view.turnLimit - m.view.turn)
      add(turns <= SOON ? 3 : turns <= 12 ? 2 : 1, { kind: 'broke', turns });
  }
}

function abroad(m: Mind, add: Add): void {
  const { view } = m;
  for (const p of view.players) {
    if (p.seat === view.seat || !p.alive || !p.met) continue;
    for (const { kind, until } of p.pacts ?? [])
      if (until !== undefined && until - view.turn < SOON)
        add(1, { kind: 'treaty', seat: p.seat, pact: kind, until });
    const { race } = p;
    if (!race || p.outOfRace || !isSeat(p.seat)) continue;
    const { lands } = race;
    if (view.wins.includes('science') && nearlyOnMars(p))
      add(lands === undefined ? 2 : 3, {
        kind: 'winning',
        seat: p.seat,
        how: 'science',
        ...(lands === undefined ? {} : { lands }),
      });
    if (view.wins.includes('culture') && nearlyAdmired(m, p))
      add(2, { kind: 'winning', seat: p.seat, how: 'culture' });
    if (view.council?.leader === p.seat && view.council.next !== null)
      add(2, { kind: 'winning', seat: p.seat, how: 'diplomacy' });
  }
}
