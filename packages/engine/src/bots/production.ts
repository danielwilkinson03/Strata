/** What each city makes next: guards, settlers, workers, an army that fits the times, or something to build. */
import { UNITS, type UnitTypeId } from '../content/units.ts';
import { generalsAllowed } from '../generals.ts';
import { distance } from '../hex.ts';
import { parseItem } from '../rules.ts';
import type { Item, ViewCity } from '../types.ts';
import { bestProject } from './cities.ts';
import type { Mind } from './mind.ts';
import { jobsLeft, type Site, separateSites } from './settling.ts';
import { projectSite } from './victory.ts';

const punch = (id: UnitTypeId): number =>
  Math.max(UNITS[id].strength, (UNITS[id].ranged?.strength ?? 0) * 0.95);

/** How many cities this bot would like by now. */
export const wantedCities = (m: Mind): number =>
  Math.round((5 + m.progress * 18) * m.skill.growth * m.manner.settling);

/** How many soldiers this bot would like: more at war, near rivals, and for leaders who like armies. */
export function wantedArmy(m: Mind): number {
  const { view, myCities, manner } = m;
  const border = myCities.filter((c) =>
    view.cities.some((o) => !o.own && view.players[o.owner] && distance(view.grid, o.at, c.at) <= 9),
  ).length;
  const calm = 1 + myCities.length * 0.8 + border * 0.6;
  // When the match is nearly over, a new soldier comes too late to matter.
  const late = m.progress > 0.95 ? 0.6 : 1;
  return calm * manner.army * late * (m.atWar.size ? 1.7 : 1);
}

/** What the country has and still needs, and what each city should see to first. */
export interface Needs {
  count: Record<
    'settlers' | 'workers' | 'soldiers' | 'siege' | 'navy' | 'wings' | 'carriers' | 'nukes' | 'generals',
    number
  >;
  /** Counts a unit that a city begins, or with -1 one it will not make after all. */
  tally(type: UnitTypeId, n?: number): void;
  armyGoal: number;
  /** Too little gold for anything that costs upkeep. */
  poor: boolean;
  /** Tiles that wait for a Worker. */
  jobs: number;
  /** How many wonders may be under way at once. */
  wonderRoom: number;
  /** The strength of enemies near a city, and of soldiers near enough to defend it. */
  threat(city: ViewCity): number;
  guard(city: ViewCity): number;
  exposed(city: ViewCity): boolean;
  soldier(city: ViewCity): Item | null;
  wantsSettler(city: ViewCity): boolean;
  wantsGeneral(city: ViewCity): boolean;
  wantsWorker(city: ViewCity): boolean;
  /** Whether the city is strong and safe enough to take on a wonder. */
  mayWonder(city: ViewCity): boolean;
}

export function assess(m: Mind, sites: readonly Site[], idle: number): Needs {
  const { view, myCities, skill, manner, progress, atWar, foes } = m;
  const { grid } = view;
  const count = {
    settlers: 0,
    workers: 0,
    soldiers: 0,
    siege: 0,
    navy: 0,
    wings: 0,
    carriers: 0,
    nukes: 0,
    generals: 0,
  };
  const tally = (type: UnitTypeId, n = 1) => {
    const { domain, role, kind } = UNITS[type];
    if (type === 'settler') count.settlers += n;
    else if (type === 'worker') count.workers += n;
    else if (kind !== 'military' || role === 'recon') return;
    else if (role === 'general') count.generals += n;
    else if (role === 'missile') count.nukes += n;
    else if (role === 'carrier') count.carriers += n;
    else if (domain === 'sea') count.navy += n;
    else if (domain === 'air') count.wings += n;
    else {
      count.soldiers += n;
      if (role === 'siege') count.siege += n;
    }
  };
  for (const u of m.mine) tally(u.type);
  for (const c of myCities) {
    const { unit } = parseItem(c.own!.making ?? ('' as Item));
    if (unit) tally(unit);
  }
  const wantCities = wantedCities(m);
  const settlersAtOnce = idle ? 0 : skill.teamwork ? 1 + Math.floor((myCities.length * skill.growth) / 3) : 1;
  // Settlers already on their way have a place of their own, so only new ones need one of these.
  const places = count.settlers + separateSites(m, sites, settlersAtOnce).length;
  const poor = view.you.income.gold < 1 && view.you.gold < 150;
  const jobs = jobsLeft(m).length;
  const strongest = Math.max(0, ...myCities.map((c) => c.own!.yields.production));
  const can = (city: ViewCity, i: Item) => city.own!.options.some((o) => o.item === i);

  function threat(city: ViewCity): number {
    return foes
      .filter((f) => UNITS[f.type].domain === 'land' && distance(grid, f.at, city.at) <= 4)
      .reduce((sum, f) => sum + UNITS[f.type].strength, 0);
  }
  function guard(city: ViewCity): number {
    return m.army
      .filter((u) => distance(grid, u.at, city.at) <= 2)
      .reduce((sum, u) => sum + UNITS[u.type].strength, 0);
  }
  function exposed(city: ViewCity): boolean {
    const t = threat(city);
    return t > 0 && t > guard(city) * 1.2;
  }

  /** Mostly front-line soldiers, some siege weapons to open cities, and a few crews once planes fly. */
  function bestSoldier(city: ViewCity): Item | null {
    const planes = foes.some((u) => UNITS[u.type].domain === 'air');
    return (
      city
        .own!.options.flatMap(({ item, cost }) => {
          const { unit } = parseItem(item);
          if (!unit) return [];
          const { role, domain, kind } = UNITS[unit];
          if (kind !== 'military' || domain !== 'land' || role === 'recon') return [];
          const wanted =
            role === 'siege'
              ? !exposed(city) && count.siege < count.soldiers * (skill.teamwork ? 0.4 : 0.25)
                ? 1.6
                : 0.5
              : role === 'antiair'
                ? planes
                  ? 1.1
                  : 0.5
                : 1;
          // Strength wins fights, but two cheaper soldiers are often worth more than one costly one.
          return [{ item, v: m.guess((punch(unit) * wanted) / cost ** 0.25) }];
        })
        .sort((a, b) => b.v - a.v)[0]?.item ?? null
    );
  }

  return {
    count,
    tally,
    armyGoal: wantedArmy(m),
    poor,
    jobs,
    // One wonder at a time for each few cities, where it can be finished soonest.
    wonderRoom: Math.max(1, Math.round((myCities.length / 5) * manner.wonders)),
    threat,
    guard,
    exposed,
    soldier: bestSoldier,
    wantsSettler: (city) =>
      can(city, 'unit:settler') &&
      count.settlers < Math.min(settlersAtOnce, places) &&
      myCities.length + count.settlers < wantCities &&
      progress < 0.75 &&
      city.own!.happiness.total >= -1,
    // A general is worth it once there is an army to lead. Whoever likes war trains one sooner.
    wantsGeneral: (city) =>
      can(city, 'unit:general') &&
      count.generals < generalsAllowed(view.you.era) &&
      !exposed(city) &&
      !poor &&
      count.soldiers >= (atWar.size ? 4 : 6 / manner.war),
    wantsWorker: (city) =>
      can(city, 'unit:worker') &&
      count.workers < Math.min(Math.ceil(myCities.length * 0.8), Math.ceil(jobs / 3)) &&
      progress < 0.92,
    mayWonder: (city) => !exposed(city) && city.own!.yields.production >= strongest * 0.7,
  };
}

export function chooseProduction(m: Mind, sites: readonly Site[], idle: number): Map<string, Item> {
  const { view, myCities, rng, skill, atWar, foes } = m;
  const { grid } = view;
  const needs = assess(m, sites, idle);
  const { count, tally, armyGoal, poor, wonderRoom, exposed, guard } = needs;
  /** What its cities are making now. The same wonder is never begun twice. */
  const underWay = new Set(myCities.map((c) => c.own!.making));
  let wonders = myCities.filter((c) => c.own!.making?.startsWith('wonder:')).length;
  const started = new Map<string, Item>();

  const space = m.mode === 'play' && !poor ? projectSite(m) : null;

  for (const city of myCities) {
    const { making } = city.own!;
    // The strongest city drops everything for the way to Mars. Its other work is kept for later.
    if (city === space?.city && !exposed(city)) {
      started.set(city.id, space.item);
      m.add({ type: 'produce', city: city.id, item: space.item });
      continue;
    }
    // Whatever a city is making is dropped only when enemies are at the gate.
    if (making && !(m.mode === 'play' && skill.teamwork && exposed(city) && !making.startsWith('unit:')))
      continue;
    const item = choose(city);
    if (!item || item === making) continue;
    const { unit } = parseItem(item);
    if (unit) tally(unit);
    if (item.startsWith('wonder:')) wonders++;
    started.set(city.id, item);
    underWay.add(item);
    m.add({ type: 'produce', city: city.id, item });
  }
  return started;

  function choose(city: ViewCity): Item | null {
    const soldier = needs.soldier(city);
    if (soldier && (exposed(city) || (guard(city) === 0 && count.soldiers < myCities.length))) return soldier;
    if (needs.wantsSettler(city)) return 'unit:settler';
    if (needs.wantsGeneral(city)) return 'unit:general';
    if (needs.wantsWorker(city)) return 'unit:worker';
    if (soldier && count.soldiers < armyGoal && !(poor && !atWar.size) && rng() < 0.6) return soldier;
    const special = poor ? null : chooseSpecial(city);
    if (special) return special;
    const project = bestProject(m, city, {
      wonders: wonders < wonderRoom && needs.mayWonder(city),
      upkeep: !poor,
      taken: underWay,
    });
    if (project) return project.item;
    return soldier && count.soldiers < armyGoal * 1.5 && !poor ? soldier : null;
  }

  /** Ships, aircraft, carriers and nuclear weapons, once the army at home is in order. */
  function chooseSpecial(city: ViewCity): Item | null {
    if (count.soldiers < myCities.length) return null;
    const { options } = city.own!;
    const best = (fits: (id: UnitTypeId) => boolean): Item | undefined =>
      options
        .flatMap(({ item }) => {
          const { unit } = parseItem(item);
          return unit && fits(unit) ? [{ item, v: m.guess(punch(unit)) }] : [];
        })
        .sort((a, b) => b.v - a.v)[0]?.item;
    const ship = best((id) => UNITS[id].domain === 'sea' && !UNITS[id].carries);
    // Pirates about are a reason for a warship or two, even in peacetime.
    const pirates = foes.some((f) => !view.players[f.owner] && UNITS[f.type].domain === 'sea') ? 1 : 0;
    const fleet = 1 + pirates + myCities.length * (atWar.size ? 0.45 : 0.25);
    if (ship && count.navy < fleet && rng() < 0.4) return ship;
    // A carrier needs aircraft to carry, warships beside it and an enemy that bases at home cannot reach.
    const carrier = best((id) => !!UNITS[id].carries);
    if (carrier && count.wings >= 2 && count.navy >= 1 && count.carriers < Math.floor(count.wings / 2)) {
      const far = m.foeCities.some((c) => myCities.every((o) => distance(grid, o.at, c.at) > 7));
      if (count.carriers === 0 ? rng() < (far ? 0.6 : 0.15) : far && rng() < 0.2) return carrier;
    }
    const plane = best((id) => UNITS[id].domain === 'air' && !UNITS[id].nuke);
    if (plane && count.wings < 1 + myCities.length * (atWar.size ? 0.7 : 0.35) && rng() < 0.5) return plane;
    const bomb = best((id) => !!UNITS[id].nuke);
    return bomb && atWar.size && count.nukes < 1 && rng() < 0.12 ? bomb : null;
  }
}
