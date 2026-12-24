/**
 * The bot player. It receives a View, exactly what a person in its seat would be sent, and returns the same
 * actions a person's app would send. It cannot reach the match itself, so it cannot cheat.
 */
import { techDef } from '../content/techs.ts';
import { IMPROVEMENTS, type ImprovementId, terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import type { Rng } from '../rng.ts';
import { CITY_SPACING, canImprove, enterCost, findPath, parseItem, tileYields } from '../rules.ts';
import type { Action, Item, Order, View, ViewCity, ViewUnit } from '../types.ts';
import { hostile } from '../world/owners.ts';
import { bestProject, manageCities } from './cities.ts';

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
  const army = mine.filter((u) => UNITS[u.type].kind === 'military' && u.type !== 'scout');
  const progress = view.turn / view.turnLimit;
  /** Tiles already promised to a unit this turn, so the bot does not get in its own way. */
  const claimed = new Set<number>();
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
  for (const c of myCities) {
    const p = parseItem(c.own!.making ?? ('' as Item));
    if (p.unit === 'settler') settlers++;
    else if (p.unit === 'worker') workers++;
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
  if (mode === 'play') plan.push(...manageCities(view, started));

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
        return {
          item: o.item,
          power: Math.max(def.strength, (def.ranged?.strength ?? 0) * 0.95) * (0.9 + rng() * 0.2),
        };
      })
      .sort((a, b) => b.power - a.power)[0];
    if (soldier && !guarded && (soldiers < myCities.length || enemies.size)) {
      soldiers++;
      return soldier.item;
    }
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
    if (soldier && soldiers < wantArmy && rng() < 0.6) {
      soldiers++;
      return soldier.item;
    }
    const poor = view.you.income.gold < 1;
    const project = bestProject(view, city, {
      wonders: !wonders && !enemies.size && city.own!.yields.production >= strongest * 0.75,
      upkeep: !poor,
    });
    return project ?? (soldiers < wantArmy * 1.5 && !poor ? (soldier?.item ?? null) : null);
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
      .flatMap((t, i) => {
        if (!t || t.o !== me || cityAt.has(i) || claimed.has(i) || t.i || (occupied.has(i) && i !== u.at))
          return [];
        const what = (Object.keys(IMPROVEMENTS) as ImprovementId[]).find((k) =>
          canImprove(t, k, view.you.techs),
        );
        return what ? [{ i, what, d: distance(grid, u.at, i) - (t.r ? 2 : 0) }] : [];
      })
      .sort((a, b) => a.d - b.d);
    const job = jobs.slice(0, 4).find((j) => j.i === u.at || reach(u, j.i));
    if (!job) order(u, { do: 'wait' });
    else if (job.i === u.at) {
      order(u, { do: 'improve', what: job.what });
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

  for (const u of mine) {
    const def = UNITS[u.type];
    if (def.kind !== 'military' || (u.order && (mode === 'cover' || u.order.do !== 'fortify'))) continue;
    const home = homeOf.get(u.id);
    const inRange = def.ranged
      ? [...foes.map((f) => f.at), ...foeCities.map((c) => c.at)].filter(
          (at) => tiles[at]?.v && distance(grid, u.at, at) <= def.ranged!.range,
        )
      : [];
    if (inRange.length) {
      order(u, { do: 'shoot', to: inRange[0]! });
      continue;
    }
    if (u.hp < 45) {
      if (u.order?.do !== 'fortify') order(u, { do: 'fortify' });
      continue;
    }
    const prey = foes
      .filter((f) => distance(grid, u.at, f.at) <= (home ? 2 : 4) && !cityAt.has(f.at))
      .filter((f) => def.strength * (u.hp / 100 + 0.4) > UNITS[f.type].strength * 0.8)
      .filter((f) => !!terrainDef(tiles[f.at]!.t).water === (def.domain === 'sea'))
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
      if (def.ranged && d > def.ranged.range) {
        const spot = disc(grid, target.at, def.ranged.range).find(
          (i) => distance(grid, i, target.at) === def.ranged!.range && !claimed.has(i) && canEnter(u, i),
        );
        if (spot !== undefined && go(u, spot)) continue;
      } else if (!def.ranged && go(u, target.at)) continue;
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
