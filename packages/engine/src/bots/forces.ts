/** How the bot uses ships, aircraft, nuclear weapons, upgrades and promotions. */

import { terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { lawOn } from '../laws.ts';
import { type Preview, previewFight } from '../preview.ts';
import { rangeOf } from '../strength.ts';
import { CITY_AIR_SPACE, rebaseRange } from '../turn/air.ts';
import { perkChoices, upgradeOffer } from '../turn/service.ts';
import type { ViewUnit } from '../types.ts';
import { closest, type Mind } from './mind.ts';
import { explore } from './scouting.ts';

const middle = ([a, b]: readonly [number, number]): number => (a + b) / 2;
/** Damage beyond what the target has left is wasted. */
const worth = (p: Preview): number =>
  Math.min(middle(p.dealt), p.target.city?.hp ?? p.target.unit!.hp) * (p.target.city ? 0.8 : 1) +
  (p.wins ? 60 : 0) -
  middle(p.taken) * 0.9 -
  (p.risky ? 40 : 0);

/** What a shot would do. A march still under way must not count, or it would look like an attack on foot. */
const previewShot = (m: Mind, u: ViewUnit, at: number): Preview | null =>
  previewFight(m.view, { ...u, order: null }, at, m.enemies);

/** The best shot a unit has from where it stands, or null. */
export function bestShot(m: Mind, u: ViewUnit): number | null {
  const range = rangeOf(u);
  if (!range || !m.enemies.size) return null;
  const spots = new Set(
    [...m.foes, ...m.foeCities]
      .map((x) => x.at)
      .filter((at) => m.view.tiles[at]?.v && distance(m.view.grid, u.at, at) <= range),
  );
  let best: { at: number; v: number } | null = null;
  for (const at of spots) {
    const p = previewShot(m, u, at);
    if (!p || (p.target.city && p.target.city.hp <= 0)) continue;
    const v = worth(p);
    if (!best || v > best.v) best = { at, v };
  }
  return best && best.v > 5 ? best.at : null;
}

/** Shoots, and lowers the health the bot expects its target to have left, so others pick a better one. */
export function shoot(m: Mind, u: ViewUnit, at: number): void {
  const p = previewShot(m, u, at);
  m.order(u, { do: 'shoot', to: at });
  if (p && m.skill.teamwork) expectDamage(m, p);
}

export function expectDamage(m: Mind, { target, dealt }: Preview): void {
  // Expecting a little less than average means few attacks count on a shot that falls short.
  const damage = dealt[0] * 0.7 + dealt[1] * 0.3;
  if (target.city) target.city.hp = Math.max(0, target.city.hp - damage);
  const { unit } = target;
  if (!unit) return;
  unit.hp -= damage;
  if (unit.hp > 0) return;
  for (const list of [m.foes, m.view.units]) list.splice(list.indexOf(unit), 1);
}

/** Whether walking into this enemy is a good trade. */
export function goodAttack(m: Mind, u: ViewUnit, at: number): boolean {
  const p = previewFight(m.view, { ...u, order: { do: 'move', to: at } }, at, m.enemies);
  return !!p && !p.risky && (p.wins || middle(p.dealt) >= middle(p.taken) * 0.9);
}

export function commandShips(m: Mind, ships: readonly ViewUnit[]): void {
  const { view, go } = m;
  for (const u of ships) {
    if (!m.free(u)) continue;
    if (UNITS[u.type].carries) {
      sailCarrier(m, u);
      continue;
    }
    const shot = bestShot(m, u);
    if (shot !== null) {
      shoot(m, u, shot);
      continue;
    }
    if (u.hp < 45) {
      const port = [...m.myCities]
        .filter(
          (c) => c.at !== u.at && !view.units.some((o) => o.at === c.at && UNITS[o.type].domain === 'sea'),
        )
        .sort((a, b) => distance(view.grid, a.at, u.at) - distance(view.grid, b.at, u.at))[0];
      if (m.myCities.some((c) => c.at === u.at) || !port || !go(u, port.at)) m.dig(u);
      continue;
    }
    const prey = m.foes
      .filter((x) => distance(view.grid, u.at, x.at) <= 5 && !m.foeCities.some((c) => c.at === x.at))
      .filter((x) => goodAttack(m, u, x.at))
      .sort((a, b) => distance(view.grid, u.at, a.at) - distance(view.grid, u.at, b.at))[0];
    if (prey && go(u, prey.at)) continue;
    if (m.target && distance(view.grid, u.at, m.target.at) <= 20) {
      const reach = Math.max(1, rangeOf(u));
      const near = disc(view.grid, m.target.at, reach).filter((i) => view.tiles[i]?.t === 'coast');
      if (!near.includes(u.at) && near.some((i) => go(u, i))) continue;
    }
    const frontier = explore(m, u);
    if (frontier === null || !go(u, frontier)) m.dig(u);
  }
}

/** Keeps a carrier close enough for its aircraft to strike, and well away from anything that could hit it. */
function sailCarrier(m: Mind, u: ViewUnit): void {
  const { grid, tiles } = m.view;
  const danger = (at: number, reach: number) =>
    m.foes.some((x) => UNITS[x.type].kind === 'military' && distance(grid, x.at, at) <= reach) ||
    m.foeCities.some((c) => distance(grid, c.at, at) <= 3);
  if (u.hp < 60 || !m.target) {
    const port = closest(
      m.view,
      m.myCities.filter((c) => neighbours(grid, c.at).some((i) => terrainDef(tiles[i]?.t ?? 'plains').water)),
      u.at,
    );
    if (!port || port.at === u.at || m.claimed.has(port.at) || !m.go(u, port.at)) m.dig(u);
    return;
  }
  const { at } = m.target;
  const d = distance(grid, u.at, at);
  if (d >= 4 && d <= 6 && !danger(u.at, 2)) {
    m.dig(u);
    return;
  }
  const spots = disc(grid, at, 6)
    .filter((i) => distance(grid, i, at) >= 4 && terrainDef(tiles[i]?.t ?? 'plains').water)
    .filter((i) => m.canStand(u, i) && !danger(i, 2))
    .sort((a, b) => distance(grid, a, u.at) - distance(grid, b, u.at));
  if (!spots.slice(0, 4).some((i) => m.go(u, i))) m.dig(u);
}

export function commandAircraft(m: Mind, planes: readonly ViewUnit[]): void {
  const { view, order, rng } = m;
  const parked = new Map<number, number>();
  for (const u of view.units)
    if (u.owner === view.seat && UNITS[u.type].domain === 'air')
      parked.set(u.at, (parked.get(u.at) ?? 0) + 1);
  for (const u of planes) {
    if (UNITS[u.type].nuke) {
      if (m.free(u)) launch(m, u);
      continue;
    }
    if (!m.free(u)) continue;
    const guard = () => {
      if (UNITS[u.type].guardsAir) {
        if (u.order?.do !== 'patrol') order(u, { do: 'patrol' });
      } else order(u, { do: 'wait' });
    };
    if (u.hp < 55) {
      order(u, { do: 'wait' });
      continue;
    }
    const shot = UNITS[u.type].role === 'bomber' || rng() < 0.5 ? bestShot(m, u) : null;
    if (shot !== null) {
      shoot(m, u, shot);
      continue;
    }
    // Move up to the city or carrier closest to the fighting.
    const { target } = m;
    const bases = [
      ...m.myCities.map((c) => ({ at: c.at, room: CITY_AIR_SPACE })),
      ...m.ships
        .filter((s) => UNITS[s.type].carries && !m.cityAt.has(s.at))
        .map((s) => ({ at: s.at, room: UNITS[s.type].carries! })),
    ];
    const base =
      target &&
      bases
        .filter((c) => c.at !== u.at && (parked.get(c.at) ?? 0) < c.room)
        .filter((c) => distance(view.grid, c.at, u.at) <= rebaseRange(u))
        .filter((c) => distance(view.grid, c.at, target.at) + 2 < distance(view.grid, u.at, target.at))
        .sort((a, b) => distance(view.grid, a.at, target.at) - distance(view.grid, b.at, target.at))[0];
    if (base) {
      parked.set(base.at, (parked.get(base.at) ?? 0) + 1);
      order(u, { do: 'move', to: base.at });
    } else guard();
  }
}

/** Only against big cities, only in play, and never where it would touch a country at peace. */
function launch(m: Mind, u: ViewUnit): void {
  const { view } = m;
  const nuke = UNITS[u.type].nuke!;
  const hold = () => m.order(u, { do: 'wait' });
  if (m.mode === 'cover' || lawOn(view, 'no-nukes') || m.rng() > 0.3) {
    hold();
    return;
  }
  const safe = (at: number) =>
    disc(view.grid, at, nuke.blast + 1).every((i) => {
      const o = view.tiles[i]?.o;
      return (
        (o === undefined || m.enemies.has(o)) &&
        !view.units.some((x) => x.at === i && !m.enemies.has(x.owner)) &&
        !view.cities.some((c) => c.at === i && !m.enemies.has(c.owner))
      );
    });
  const best = m.foeCities
    .filter((c) => c.size >= 8 && distance(view.grid, u.at, c.at) <= nuke.range && safe(c.at))
    .sort((a, b) => b.size - a.size)[0];
  if (best) m.order(u, { do: 'nuke', to: best.at });
  else hold();
}

/** Spends spare gold on better equipment. Returns the units that are busy with it this turn. */
export function improveForces(m: Mind, units: readonly ViewUnit[]): Set<string> {
  const busy = new Set<string>();
  if (m.mode === 'cover') return busy;
  const { view } = m;
  let budget = m.gold * 0.8 * m.skill.spending;
  for (const u of units) {
    const choices = u.pick ? [] : perkChoices({ type: u.type, xp: u.xp ?? 0, perks: u.perks });
    // The first ones suit attackers best. A few units learn something else, so an army is not all alike.
    const steady = m.skill.teamwork && m.rng() < 0.6;
    const perk = choices[steady ? 0 : Math.floor(m.rng() * Math.min(3, choices.length))];
    if (perk) m.add({ type: 'promote', unit: u.id, perk });
    if (u.order && u.order.do !== 'fortify' && u.order.do !== 'patrol') continue;
    const offer = upgradeOffer(view, u);
    if (!offer?.affordable || offer.cost > budget) continue;
    if ([u.at, ...neighbours(view.grid, u.at)].some((i) => m.foes.some((x) => x.at === i))) continue;
    budget -= offer.cost;
    busy.add(u.id);
    m.order(u, { do: 'upgrade', into: offer.to });
  }
  return busy;
}
