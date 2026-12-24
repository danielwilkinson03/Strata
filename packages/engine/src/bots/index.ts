/**
 * The bot player. It receives a View, exactly what a person in its seat would be sent, and returns the same
 * actions a person's app would send. It cannot reach the match itself, so it cannot cheat.
 */
import { techDef } from '../content/techs.ts';
import { IMPROVEMENTS, type ImprovementId, resourceDef, terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { enemiesOf } from '../preview.ts';
import type { Rng } from '../rng.ts';
import { CITY_SPACING, canImprove, enterCost, findPath, parseItem, tileYields } from '../rules.ts';
import { rangeOf } from '../strength.ts';
import type { Action, Item, Order, View, ViewCity, ViewUnit } from '../types.ts';
import { hostile } from '../world/owners.ts';
import { bestProject, manageCities } from './cities.ts';
import { bestShot, commandAircraft, commandShips, type Forces, goodAttack, improveForces } from './forces.ts';
import { runCountry } from './society.ts';

export type BotPlan = Action[];

/** `cover` finishes a turn for a player who ran out of time: it never starts wars or replaces choices. */
export function planTurn(view: View, rng: Rng, mode: 'play' | 'cover'): BotPlan {
  const plan: BotPlan = [];
  const me = view.seat;
  const { grid, tiles } = view;
  const mine = view.units.filter((u) => u.owner === me);
  const myCities = view.cities.filter((c) => c.own);
  const enemies = new Set(view.players.filter((p) => p.atWar && p.alive).map((p) => p.seat));
  /** Raiders are always fair game, but fighting them is not a reason to raise an army. */
  const foes = view.units.filter((u) => u.owner !== me && hostile(view, u.owner));
  const foeCities = view.cities.filter((c) => enemies.has(c.owner));
  const ofDomain = (domain: 'land' | 'sea' | 'air') =>
    mine.filter((u) => UNITS[u.type].kind === 'military' && UNITS[u.type].domain === domain);
  const army = ofDomain('land').filter((u) => u.type !== 'scout');
  const ships = ofDomain('sea');
  const planes = ofDomain('air');
  const progress = view.turn / view.turnLimit;
  /** Tiles already promised to a unit this turn, so the bot does not get in its own way. */
  const claimed = new Set(
    mine
      .filter((u) => UNITS[u.type].kind === 'civilian' && u.order && u.order.do !== 'move')
      .map((u) => u.at),
  );
  const order = (u: ViewUnit, o: Order) => {
    plan.push({ type: 'order', unit: u.id, order: o });
    if (o.do === 'move') claimed.add(o.to);
  };

  const occupied = new Set(view.units.filter((u) => u.owner !== me).map((u) => u.at));
  const cityAt = new Map(view.cities.map((c) => [c.at, c]));
  const reach = (u: ViewUnit, to: number): number[] | null => {
    const m = { def: UNITS[u.type], techs: view.you.techs };
    return findPath({
      grid,
      tile: (i) => tiles[i] ?? null,
      mover: m,
      from: u.at,
      to,
      ownCity: (i) => cityAt.get(i)?.owner === me,
      blocked: (i) => {
        const c = cityAt.get(i);
        const o = tiles[i]?.o;
        if (occupied.has(i) || (c && c.owner !== me)) return true;
        return (
          o !== undefined && o !== me && !enemies.has(o) && !m.def.crossesBorders && tiles[u.at]?.o !== o
        );
      },
    });
  };
  const go = (u: ViewUnit, to: number): boolean => {
    if (!reach(u, to)?.length) return false;
    order(u, { do: 'move', to });
    return true;
  };

  if (!view.you.research && view.you.choices.length) {
    const value = (c: { tech: (typeof view.you.choices)[number]['tech']; cost: number }) =>
      c.cost * (0.7 + rng() * 0.6) * (techDef(c.tech).era < view.you.era ? 0.8 : 1);
    const pick = view.you.choices.map((c) => ({ c, v: value(c) })).reduce((a, b) => (b.v < a.v ? b : a));
    plan.push({ type: 'research', tech: pick.c.tech });
  }

  // Places worth founding a city, worked out only when there is a settler to send or build.
  const needSites =
    mine.some((u) => u.type === 'settler' && !u.order) || (progress < 0.7 && myCities.length < 8);
  const sites = needSites ? findSites(view) : new Map<number, number>();
  const bestSites = [...sites].map(([at, value]) => ({ at, value })).filter((s) => s.value > 18);

  // Production
  let settlers = mine.filter((u) => u.type === 'settler').length;
  let workers = mine.filter((u) => u.type === 'worker').length;
  let soldiers = army.length;
  let navy = ships.length;
  let wings = planes.length;
  let siege = army.filter((u) => UNITS[u.type].role === 'siege').length;
  for (const c of myCities) {
    const p = parseItem(c.own!.making ?? ('' as Item));
    if (p.unit === 'settler') settlers++;
    else if (p.unit === 'worker') workers++;
    else if (p.unit && UNITS[p.unit].domain === 'sea') navy++;
    else if (p.unit && UNITS[p.unit].domain === 'air') wings++;
    else if (p.unit) soldiers++;
  }
  const wantCities = Math.min(8, 3 + Math.floor(progress * 12));
  // One wonder at a time, in the city best able to finish it.
  let wonders = myCities.filter((c) => c.own!.making?.startsWith('wonder:')).length;
  const strongest = Math.max(0, ...myCities.map((c) => c.own!.yields.production));
  const started = new Map<string, Item>();
  for (const city of myCities) {
    if (city.own!.making) continue;
    const item = chooseItem(city);
    if (!item) continue;
    if (item.startsWith('wonder:')) wonders++;
    started.set(city.id, item);
    plan.push({ type: 'produce', city: city.id, item });
  }
  // Someone else's gold, routes and citizens are not for a stand-in to rearrange.
  if (mode === 'play') plan.push(...manageCities(view, started), ...runCountry(view, rng));

  function chooseItem(city: ViewCity): Item | null {
    const options = city.own!.options;
    const can = (i: Item) => options.some((o) => o.item === i);
    const guarded = army.some((u) => distance(grid, u.at, city.at) <= 1);
    const wantArmy = myCities.length * (enemies.size ? 2.2 : 1.2) + 1;
    const soldier = options
      .filter((o) => {
        const { unit } = parseItem(o.item);
        return unit && unit !== 'scout' && UNITS[unit].kind === 'military' && UNITS[unit].domain === 'land';
      })
      .map((o) => {
        const def = UNITS[parseItem(o.item).unit!];
        // Mostly front-line soldiers, some siege weapons to open cities, and a few crews once planes fly.
        const wanted =
          def.role === 'siege'
            ? siege < soldiers / 4
              ? 1.25
              : 0.5
            : def.role === 'antiair'
              ? foes.some((u) => UNITS[u.type].domain === 'air')
                ? 1.1
                : 0.6
              : 1;
        return {
          item: o.item,
          role: def.role,
          power: Math.max(def.strength, (def.ranged?.strength ?? 0) * 0.95) * wanted * (0.85 + rng() * 0.3),
        };
      })
      .sort((a, b) => b.power - a.power)[0];
    const recruit = () => {
      soldiers++;
      if (soldier!.role === 'siege') siege++;
      return soldier!.item;
    };
    if (soldier && !guarded && (soldiers < myCities.length || enemies.size)) return recruit();
    if (
      settlers === 0 &&
      myCities.length < wantCities &&
      progress < 0.7 &&
      can('unit:settler') &&
      bestSites.length
    ) {
      settlers++;
      return 'unit:settler';
    }
    if (workers < Math.ceil(myCities.length * 0.7) && progress < 0.9 && can('unit:worker')) {
      workers++;
      return 'unit:worker';
    }
    if (soldier && soldiers < wantArmy && rng() < 0.6) return recruit();
    const poor = view.you.income.gold < 1;
    const special = poor ? null : chooseSpecial(options);
    if (special) return special;
    const project = bestProject(view, city, {
      wonders: !wonders && !enemies.size && city.own!.yields.production >= strongest * 0.75,
      upkeep: !poor,
    });
    return project ?? (soldier && soldiers < wantArmy * 1.5 && !poor ? recruit() : null);
  }

  /** Ships, aircraft and nuclear weapons, once the army at home is in order. */
  function chooseSpecial(options: readonly { item: Item; cost: number }[]): Item | null {
    if (soldiers < myCities.length) return null;
    const strongest = (domain: 'sea' | 'air') =>
      options
        .flatMap((o) => {
          const { unit } = parseItem(o.item);
          if (!unit) return [];
          const def = UNITS[unit];
          if (def.domain !== domain || def.nuke || def.carries) return [];
          return [
            { item: o.item, v: Math.max(def.strength, def.ranged?.strength ?? 0) * (0.75 + rng() * 0.5) },
          ];
        })
        .sort((a, b) => b.v - a.v)[0]?.item;
    const ship = strongest('sea');
    if (ship && navy < 1 + myCities.length * (enemies.size ? 0.6 : 0.35) && rng() < 0.5) {
      navy++;
      return ship;
    }
    const plane = strongest('air');
    if (plane && wings < 1 + myCities.length * (enemies.size ? 0.9 : 0.5) && rng() < 0.6) {
      wings++;
      return plane;
    }
    const nukes = planes.filter((u) => UNITS[u.type].nuke).length;
    const bomb = options.find((o) => UNITS[parseItem(o.item).unit ?? 'worker'].nuke);
    return bomb && enemies.size && nukes < 1 && rng() < 0.12 ? bomb.item : null;
  }

  // Settlers
  for (const u of mine) {
    if (u.type !== 'settler' || u.order) continue;
    const here = sites.get(u.at) ?? null;
    // The first city matters most and every lost turn hurts, so settle close to the start.
    const range = myCities.length ? 14 : 2;
    const site = bestSites
      .filter((s) => !claimed.has(s.at) && distance(grid, u.at, s.at) <= range)
      .map((s) => ({ ...s, v: s.value - distance(grid, u.at, s.at) * (myCities.length ? 1.2 : 4) }))
      .sort((a, b) => b.v - a.v)
      .slice(0, 6)
      .find((s) => s.at === u.at || reach(u, s.at));
    if (here !== null && (!site || site.at === u.at || here >= site.v)) order(u, { do: 'found' });
    else if (site) go(u, site.at);
    else order(u, { do: 'wait' });
  }

  // Workers
  for (const u of mine) {
    if (u.type !== 'worker' || u.order) continue;
    const jobs = tiles
      .flatMap((t, i): { i: number; what: ImprovementId | null; d: number }[] => {
        if (!t || cityAt.has(i) || claimed.has(i) || (occupied.has(i) && i !== u.at)) return [];
        // Something buried at home, or not far off in land that nobody owns.
        const near = distance(grid, u.at, i);
        if (t.dig && (t.o === me || (t.o === undefined && near <= 8)))
          return [{ i, what: null, d: near - 3 }];
        if (t.o !== me) return [];
        // A farm makes way when a later discovery reveals something more useful under it.
        const resource = t.r && resourceDef(t.r);
        if (t.i && !(resource && resource.improvement)) return [];
        const what = (Object.keys(IMPROVEMENTS) as ImprovementId[]).find((k) =>
          canImprove(t, k, view.you.techs),
        );
        return what
          ? [
              {
                i,
                what,
                d: distance(grid, u.at, i) - (resource ? (resource.kind === 'strategic' ? 5 : 2) : 0),
              },
            ]
          : [];
      })
      .sort((a, b) => a.d - b.d);
    const job = jobs.slice(0, 4).find((j) => j.i === u.at || reach(u, j.i));
    if (!job) order(u, { do: 'wait' });
    else if (job.i === u.at) {
      order(u, job.what ? { do: 'improve', what: job.what } : { do: 'dig' });
      claimed.add(u.at);
    } else go(u, job.i);
  }

  // Soldiers and scouts
  const guards = new Map<string, string>();
  for (const c of myCities) {
    const near = army
      .filter((u) => ![...guards.values()].includes(u.id))
      .sort((a, b) => distance(grid, a.at, c.at) - distance(grid, b.at, c.at))[0];
    if (near && distance(grid, near.at, c.at) <= 10) guards.set(c.id, near.id);
  }
  const homeOf = new Map([...guards].map(([c, u]) => [u, myCities.find((x) => x.id === c)!]));
  const target = foeCities
    .map((c) => ({ c, d: Math.min(...myCities.map((m) => distance(grid, m.at, c.at)), 99) }))
    .sort((a, b) => a.d - b.d)[0]?.c;
  const strike = army.filter((u) => !homeOf.has(u.id));

  const bought = plan.reduce(
    (sum, a) => sum + (a.type === 'buy' ? (myCities.find((c) => c.id === a.city)?.own?.price ?? 0) : 0),
    0,
  );
  const forces: Forces = {
    view,
    rng,
    mode,
    gold: view.you.gold - bought,
    enemies: enemiesOf(view),
    foes,
    foeCities,
    myCities,
    target,
    order,
    go,
    explore,
    add: (a) => plan.push(a),
  };
  const busy = improveForces(forces, [...army, ...ships, ...planes]);
  const free = (u: ViewUnit) => !busy.has(u.id);
  commandShips(forces, ships.filter(free));
  commandAircraft(forces, planes.filter(free));

  for (const u of mine) {
    const def = UNITS[u.type];
    if (def.kind !== 'military' || def.domain !== 'land' || busy.has(u.id)) continue;
    if (u.order && (mode === 'cover' || u.order.do !== 'fortify')) continue;
    const home = homeOf.get(u.id);
    const shot = bestShot(forces, u);
    if (shot !== null) {
      order(u, { do: 'shoot', to: shot });
      continue;
    }
    const under = tiles[u.at]!;
    if (under.i && under.o !== undefined && enemies.has(under.o) && (u.hp < 80 || rng() < 0.35)) {
      order(u, { do: 'pillage' });
      continue;
    }
    if (u.hp < 45) {
      if (u.order?.do !== 'fortify') order(u, { do: 'fortify' });
      continue;
    }
    const prey = foes
      .filter((f) => distance(grid, u.at, f.at) <= (home ? 2 : 4) && !cityAt.has(f.at))
      .filter((f) => !terrainDef(tiles[f.at]!.t).water && UNITS[f.type].domain === 'land')
      .filter((f) => UNITS[f.type].kind === 'civilian' || goodAttack(forces, u, f.at))
      .sort((a, b) => a.hp - b.hp)[0];
    if (prey && !def.ranged && go(u, prey.at)) continue;
    if (home) {
      if (u.at === home.at) {
        if (u.order?.do !== 'fortify') order(u, { do: 'fortify' });
      } else if (claimed.has(home.at) || !go(u, home.at)) order(u, { do: 'fortify' });
      continue;
    }
    if (target && strike.length >= 3 && u.type !== 'scout') {
      const d = distance(grid, u.at, target.at);
      const range = rangeOf(u);
      if (range && d > range) {
        const spot = disc(grid, target.at, range).find(
          (i) => distance(grid, i, target.at) === range && !claimed.has(i) && canEnter(u, i),
        );
        if (spot !== undefined && go(u, spot)) continue;
      } else if (!range) {
        // Close in, and storm the walls once that is survivable. Until then, hold the gates.
        const ready = d > 1 || goodAttack(forces, u, target.at) || target.hp < target.maxHp * 0.35;
        if (ready ? go(u, target.at) : true) {
          if (!ready && u.order?.do !== 'fortify') order(u, { do: 'fortify' });
          continue;
        }
      }
    }
    const camp = u.type === 'scout' ? undefined : nearCamp(u);
    if (camp !== undefined && go(u, camp)) continue;
    const frontier = explore(u);
    if (frontier !== null && go(u, frontier)) continue;
    if (u.type === 'scout' && progress > 0.4 && mode === 'play') order(u, { do: 'disband' });
    else if (u.order?.do !== 'fortify') order(u, { do: 'fortify' });
  }

  if (mode === 'play') {
    diplomacy();
    courtTowns();
  }
  return plan;

  function canEnter(u: ViewUnit, i: number): boolean {
    const t = tiles[i];
    return !!t && !occupied.has(i) && enterCost(t, { def: UNITS[u.type], techs: view.you.techs }) !== null;
  }

  /** A raider camp close enough to home to be worth clearing. */
  function nearCamp(u: ViewUnit): number | undefined {
    if (u.hp < 70) return undefined;
    return disc(grid, u.at, 8).find(
      (i) =>
        tiles[i]?.camp &&
        !claimed.has(i) &&
        myCities.some((c) => distance(grid, c.at, i) <= 10) &&
        !foes.some((f) => f.at === i && UNITS[f.type].strength > UNITS[u.type].strength * 1.2),
    );
  }

  /** Spare gold goes to the town that is closest to becoming a friend or an ally. */
  function courtTowns(): void {
    const purse = view.you.gold - 40;
    const choice = view.towns
      .filter((t) => !t.atWar && t.standing < t.allyAt + 15)
      .sort((a, b) => a.allyAt - a.standing - (b.allyAt - b.standing))[0];
    if (choice && purse >= 25 && rng() < 0.3)
      plan.push({ type: 'gift', town: choice.owner, gold: Math.min(100, Math.floor(purse / 2)) });
  }

  /** The closest place that touches unexplored ground. */
  function explore(u: ViewUnit): number | null {
    const near = disc(grid, u.at, 9).filter(
      (i) => i !== u.at && !claimed.has(i) && canEnter(u, i) && neighbours(grid, i).some((n) => !tiles[n]),
    );
    for (const i of near.slice(0, 3)) if (reach(u, i)) return i;
    return null;
  }

  function diplomacy(): void {
    const power = army.reduce((s, u) => s + UNITS[u.type].strength, 0);
    for (const p of view.players) {
      if (p.seat === me || !p.alive || !p.met) continue;
      if (p.atWar) {
        const tired = strike.length < 2 || rng() < 0.05;
        if (p.offersPeace ? tired || rng() < 0.3 : tired && rng() < 0.15)
          plan.push({ type: 'offer-peace', seat: p.seat, on: true });
        continue;
      }
      if (enemies.size || progress < 0.12 || strike.length < 3) continue;
      const seenArmy = view.units
        .filter((u) => u.owner === p.seat)
        .reduce((s, u) => s + UNITS[u.type].strength, 0);
      const close = view.cities.some(
        (c) => c.owner === p.seat && myCities.some((m) => distance(grid, m.at, c.at) <= 12),
      );
      const ready = strike.filter((u) => u.hp > 70).length >= 3;
      if (close && ready && power > seenArmy * 1.3 && rng() < 0.06)
        plan.push({ type: 'declare-war', seat: p.seat, on: true });
    }
  }
}

/** Every known tile that could hold a city, with how good the land around it is. */
function findSites(view: View): Map<number, number> {
  const { grid, tiles } = view;
  const out = new Map<number, number>();
  const tooClose = new Set(view.cities.flatMap((c) => disc(grid, c.at, CITY_SPACING - 1)));
  const worth = tiles.map((t) => {
    if (!t || (t.o !== undefined && t.o !== view.seat)) return 0;
    const y = tileYields(t, view.you.techs);
    return y.food * 1.3 + y.production * 1.2 + y.gold * 0.5 + (t.r ? 1.5 : 0);
  });
  tiles.forEach((t, i) => {
    if (!t || tooClose.has(i) || (t.o !== undefined && t.o !== view.seat)) return;
    const terrain = terrainDef(t.t);
    if (terrain.water || terrain.impassable || t.t === 'snow') return;
    out.set(
      i,
      disc(grid, i, 2).reduce((sum, n) => sum + worth[n]!, 0),
    );
  });
  return out;
}
