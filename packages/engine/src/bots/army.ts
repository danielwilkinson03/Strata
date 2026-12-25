/** How the bot leads its soldiers: guarding cities, shooting first, and gathering before it attacks. */
import { terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { isWreckable } from '../districts.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Preview, previewFight } from '../preview.ts';
import { isWalled, movesOf, rangeOf } from '../strength.ts';
import type { ViewCity, ViewUnit } from '../types.ts';
import { sworn } from './council.ts';
import { bestShot, expectDamage, goodAttack, shoot } from './forces.ts';
import { fortAt, frontOf } from './forts.ts';
import { closest, type Mind } from './mind.ts';
import { explore } from './scouting.ts';
import { asking, keepWatch } from './towns.ts';

const middle = ([a, b]: readonly [number, number]): number => (a + b) / 2;
export const powerOfUnit = (u: ViewUnit): number =>
  Math.max(UNITS[u.type].strength, UNITS[u.type].ranged?.strength ?? 0) * (0.5 + u.hp / 200);
const isSoldier = (u: ViewUnit): boolean =>
  UNITS[u.type].kind === 'military' && UNITS[u.type].domain === 'land';

/** Who stays home. Every city gets one guard, and a city in danger as many as it takes. */
export function assignGuards(m: Mind): Map<string, ViewCity> {
  const { grid } = m.view;
  const homes = new Map<string, ViewCity>();
  const danger = new Map(
    m.myCities.map((c) => [
      c.id,
      m.foes
        .filter((f) => isSoldier(f) && distance(grid, f.at, c.at) <= 5)
        .reduce((sum, f) => sum + powerOfUnit(f), 0),
    ]),
  );
  const pool = [...m.army];
  const post = (c: ViewCity, reach: number): ViewUnit | undefined => {
    const near = closest(
      m.view,
      pool.filter((u) => distance(grid, u.at, c.at) <= reach),
      c.at,
    );
    if (!near) return undefined;
    pool.splice(pool.indexOf(near), 1);
    homes.set(near.id, c);
    return near;
  };
  const cities = [...m.myCities].sort((a, b) => danger.get(b.id)! - danger.get(a.id)! || b.size - a.size);
  // While there is a war to win, cities deep inside the country can do without a guard.
  const quiet = (c: ViewCity) =>
    m.skill.teamwork &&
    m.atWar.size > 0 &&
    !danger.get(c.id) &&
    !c.own!.drift?.n &&
    !m.view.cities.some((o) => !o.own && m.view.players[o.owner] && distance(grid, o.at, c.at) <= 8);
  for (const c of cities) {
    if (quiet(c)) continue;
    let held = 0;
    const need = m.skill.teamwork ? danger.get(c.id)! * 0.9 * Math.sqrt(m.manner.defence) : 0;
    for (let first = true; first || held < need; first = false) {
      const u = post(c, first ? 10 : 6);
      if (!u) break;
      held += powerOfUnit(u);
    }
  }
  return homes;
}

/** The enemy city worth marching on: close, weak and valuable. */
export function chooseTarget(m: Mind): ViewCity | undefined {
  const { grid } = m.view;
  if (!m.myCities.length) return undefined;
  /** What the coalition this country is in is after comes first. */
  const aimOf = (c: ViewCity) => {
    const pact = sworn(m, c.owner);
    return !pact ? 0 : pact.city === c.id ? 10 : pact.city ? 0 : 3;
  };
  const value = (c: ViewCity) => {
    const d = Math.min(...m.myCities.map((o) => distance(grid, o.at, c.at)));
    if (!m.skill.teamwork) return -d;
    const guards = m.foes
      .filter((f) => distance(grid, f.at, c.at) <= 2)
      .reduce((sum, f) => sum + UNITS[f.type].strength, 0);
    const scale = 20 + 14 * m.view.you.era;
    return (
      c.size * 0.4 +
      (c.capital ? 3 : 0) +
      aimOf(c) +
      (c.wonders?.length ?? 0) * 2 +
      // A city already worn down is worth finishing.
      (1 - c.hp / c.maxHp) * 6 +
      (m.view.tiles[c.at]?.v && c.hp < c.maxHp * 0.35 ? 6 : 0) -
      (c.maxHp - 100) * 0.03 -
      (guards / scale) * 1.5 -
      d
    );
  };
  return [...m.foeCities].map((c) => ({ c, v: value(c) })).sort((a, b) => b.v - a.v)[0]?.c;
}

export function commandArmy(m: Mind, homes: ReadonlyMap<string, ViewCity>): void {
  const { view, rng, foes, target } = m;
  const { grid, tiles } = view;
  /** Towns that have a soldier on the way or beside them, and camps they worry about. */
  const posts = new Set<number>();
  const dreaded = new Set(asking(m, 'camp').map((t) => t.ask.at));
  const ready = () => m.army.filter((u) => m.free(u));

  // Shots land before anyone moves, so they come first, and the rest attack whoever is left.
  for (const u of ready().sort((a, b) => rangeOf(b) - rangeOf(a))) {
    const shot = bestShot(m, u);
    if (shot !== null) shoot(m, u, shot);
  }
  const strike = m.army.filter((u) => !homes.has(u.id));
  if (m.skill.teamwork) {
    if (target) storm(target, false);
    // Ships, aircraft and allies wear down other cities too. Whoever is close enough walks in.
    for (const c of m.foeCities) if (c !== target && tiles[c.at]?.v && c.hp < c.maxHp * 0.5) storm(c, true);
  }

  const garrison = keepFort(strike);
  for (const u of ready()) {
    if (u.id === garrison?.u.id) {
      if (u.at === garrison.at || !m.go(u, garrison.at)) m.dig(u);
      continue;
    }
    const home = homes.get(u.id);
    const under = tiles[u.at]!;
    if (isWreckable(under) && under.o !== undefined && m.atWar.has(under.o) && (u.hp < 80 || rng() < 0.35)) {
      m.order(u, { do: 'pillage' });
      continue;
    }
    if (u.hp < 45) {
      if (!m.skill.teamwork || !retreat(u)) m.dig(u);
      continue;
    }
    if (hunt(u, home)) continue;
    if (!home && flank(u)) continue;
    if (home) {
      if (u.at === home.at) m.dig(u);
      else if (m.claimed.has(home.at) || !m.go(u, home.at)) m.dig(u);
      continue;
    }
    if (target && strike.length >= 3 && march(u, target)) continue;
    if (escort(u)) continue;
    const camp = nearCamp(u);
    if (camp !== undefined && m.go(u, camp)) continue;
    if (keepWatch(m, u, posts)) continue;
    const frontier = explore(m, u);
    if (frontier !== null && m.go(u, frontier)) continue;
    if (!m.skill.teamwork || !wait(u)) m.dig(u);
  }

  /** Attacks an enemy in reach, if that is a good trade. */
  function hunt(u: ViewUnit, home: ViewCity | undefined): boolean {
    if (rangeOf(u)) return false;
    const moves = movesOf(u);
    const prey = foes
      .filter(
        (f) => distance(grid, u.at, f.at) <= (home ? Math.max(2, moves - 1) : m.skill.teamwork ? moves : 4),
      )
      .filter((f) => !home || distance(grid, f.at, home.at) <= 4)
      .filter((f) => !m.cityAt.has(f.at) && UNITS[f.type].domain === 'land')
      .filter((f) => !terrainDef(tiles[f.at]?.t ?? 'plains').water)
      .filter((f) => goodAttack(m, u, f.at))
      .map((f) => ({ f, v: f.hp + distance(grid, u.at, f.at) * 12 - (isSoldier(f) ? 0 : 60) }))
      .sort((a, b) => a.v - b.v)
      .slice(0, 3);
    for (const { f } of prey) {
      if (!m.go(u, f.at)) continue;
      const p = isSoldier(f) && distance(grid, u.at, f.at) <= moves && preview(u, f.at);
      if (p && m.skill.teamwork) expectDamage(m, p);
      return true;
    }
    return false;
  }
  /** Walks round to the far side of an enemy a friend already faces, so that both can strike together next. */
  function flank(u: ViewUnit): boolean {
    if (!m.skill.teamwork || rangeOf(u) || u.hp < 70) return false;
    const near = foes.filter(
      (f) =>
        isSoldier(f) &&
        !m.cityAt.has(f.at) &&
        !(tiles[f.at] && isWalled(tiles[f.at]!, f.owner)) &&
        distance(grid, u.at, f.at) <= movesOf(u) + 1,
    );
    for (const f of near) {
      const friends = m.army.filter(
        (x) => x !== u && x.order?.do !== 'move' && distance(grid, x.at, f.at) === 1,
      );
      if (
        !friends.length ||
        friends.some((x) => distance(grid, x.at, u.at) > 1 && distance(grid, u.at, f.at) === 1)
      )
        continue;
      // Never into the arms of a second enemy.
      const spot = neighbours(grid, f.at)
        .filter((i) => friends.some((x) => distance(grid, x.at, i) > 1) && m.canStand(u, i))
        .filter((i) => !terrainDef(tiles[i]!.t).water)
        .filter((i) => !foes.some((x) => x !== f && isSoldier(x) && distance(grid, x.at, i) <= 1))
        .find((i) => m.arrives(u, i));
      if (spot !== undefined && m.go(u, spot)) return true;
    }
    return false;
  }
  function preview(u: ViewUnit, at: number): Preview | null {
    return previewFight(view, { ...u, order: { do: 'move', to: at } }, at, m.enemies);
  }

  /**
   * Everyone near the city goes in at once, if together they can take it or at least break its walls. A city
   * can only fight off so many at a time, so an attack by many costs each of them far less.
   */
  function storm(city: ViewCity, onlyToTake: boolean): void {
    const able = ready()
      .filter((u) => !rangeOf(u) && u.hp >= 35)
      .filter((u) => m.arrives(u, city.at))
      .filter((u) => !homes.has(u.id) || distance(grid, u.at, city.at) <= 2)
      .flatMap((u) => {
        const p = preview(u, city.at);
        return p?.target.city ? [{ u, dealt: p.dealt[0] * 0.7 + p.dealt[1] * 0.3, taken: p.taken[1] }] : [];
      })
      .sort((a, b) => b.dealt - a.dealt);
    const total = able.reduce((sum, x) => sum + x.dealt, 0);
    const share = Math.sqrt(able.length);
    const fall = total >= city.hp;
    const group = fall ? able : able.filter((x) => x.taken / share < x.u.hp - 20);
    if (!able.length || (!fall && onlyToTake)) return;
    if (!fall && (group.length < 4 || total < city.hp * 0.4)) return;
    let left = city.hp;
    for (const { u, dealt } of group) {
      // A few more than it takes, in case luck is against them.
      if (left <= -city.hp * 0.3 - 10) break;
      if (m.go(u, city.at)) left -= dealt;
    }
  }

  /** Towards the enemy city: archers and siege weapons to within range, soldiers to its gates. */
  function march(u: ViewUnit, city: ViewCity): boolean {
    const d = distance(grid, u.at, city.at);
    const range = rangeOf(u);
    if (m.skill.teamwork && d <= 7 && d > Math.max(2, range)) {
      // Wait just out of reach until enough of the army has caught up.
      const here = strike.filter((x) => distance(grid, x.at, city.at) <= 7);
      const force = here.reduce((sum, x) => sum + middle(siegePreview(x, city)?.dealt ?? [0, 0]), 0);
      if ((force * 2 < city.hp || here.length < 4) && here.length < strike.length * 0.75) {
        m.dig(u);
        return true;
      }
    }
    if (range) {
      if (d <= range) {
        m.dig(u);
        return true;
      }
      const spot = disc(grid, city.at, range).find(
        (i) => distance(grid, i, city.at) === range && m.canStand(u, i),
      );
      return spot !== undefined && m.go(u, spot);
    }
    if (d > 1) {
      // Soldiers fill the ring around the city, which also stops it from repairing itself.
      const gate = m.skill.teamwork
        ? disc(grid, city.at, 1)
            .filter((i) => i !== city.at && m.canStand(u, i) && !terrainDef(tiles[i]!.t).water)
            .sort((a, b) => distance(grid, a, u.at) - distance(grid, b, u.at))
            .find((i) => m.reach(u, i)?.length)
        : undefined;
      return m.go(u, gate ?? city.at);
    }
    const p = preview(u, city.at);
    if (p && !p.risky && u.hp > 55 && (p.wins || middle(p.dealt) >= middle(p.taken) * 0.9))
      return m.go(u, city.at);
    if (!m.skill.teamwork && city.hp < city.maxHp * 0.35) return m.go(u, city.at);
    m.dig(u);
    return true;
  }
  /** What a unit would do to the city from where it wants to stand. */
  function siegePreview(u: ViewUnit, city: ViewCity): Preview | null {
    return rangeOf(u) ? previewFight(view, { ...u, order: null }, city.at, m.enemies) : preview(u, city.at);
  }

  /** Back to the nearest city to recover, if enemies are close enough to finish the unit off. */
  function retreat(u: ViewUnit): boolean {
    if (m.cityAt.get(u.at)?.own) return false;
    if (!foes.some((f) => isSoldier(f) && distance(grid, f.at, u.at) <= 3)) return false;
    const home = closest(view, m.myCities, u.at);
    if (!home || distance(grid, home.at, u.at) > 8) return false;
    const spot = disc(grid, home.at, 1).find((i) => m.canStand(u, i));
    return spot !== undefined && m.go(u, spot);
  }

  /** Walks with a settler on its way, so that nobody can simply take it. */
  function escort(u: ViewUnit): boolean {
    if (!m.skill.teamwork || rangeOf(u)) return false;
    const to = m.convoys.find((at) => distance(grid, u.at, at) <= 5 && !m.escorted.has(at));
    if (to === undefined) return false;
    m.escorted.add(to);
    if (to === u.at) m.dig(u);
    else if (!m.go(u, to)) return false;
    return true;
  }

  /** A raider camp close enough to home to be worth clearing. */
  function nearCamp(u: ViewUnit): number | undefined {
    if (u.hp < 70) return undefined;
    return disc(grid, u.at, 8).find(
      (i) =>
        tiles[i]?.camp &&
        !m.claimed.has(i) &&
        !view.camps.some((c) => c.at === i && (c.truce !== undefined || c.job)) &&
        (dreaded.has(i) || m.myCities.some((c) => distance(grid, c.at, i) <= 10)) &&
        !foes.some((f) => f.at === i && UNITS[f.type].strength > UNITS[u.type].strength * 1.2),
    );
  }

  /** One soldier holds the fort at the front, unless every one is needed to attack. */
  function keepFort(able: readonly ViewUnit[]): { u: ViewUnit; at: number } | null {
    const front = m.skill.teamwork && (!target || able.length > 4) ? frontOf(m) : null;
    const at = front && fortAt(m, front.city);
    if (at === null || at === undefined) return null;
    const u = closest(
      view,
      able.filter(
        (x) =>
          m.free(x) && x.hp >= 45 && distance(grid, x.at, at) <= 10 && (x.at === at || m.canStand(x, at)),
      ),
      at,
    );
    return u ? { u, at } : null;
  }

  /** With nothing else to do, stands near the border with the closest neighbour, ready for either side to act. */
  function wait(u: ViewUnit): boolean {
    const front = frontOf(m)?.city;
    if (!front) return false;
    if (distance(grid, u.at, front.at) <= 3) return false;
    const spot = disc(grid, front.at, 2).find(
      (i) => tiles[i]?.o === view.seat && !terrainDef(tiles[i]!.t).water && m.canStand(u, i),
    );
    return spot !== undefined && m.go(u, spot);
  }
}
