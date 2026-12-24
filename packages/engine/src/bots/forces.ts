/** How the bot uses ships, aircraft, nuclear weapons, upgrades and promotions. */
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Enemies, type Preview, previewFight } from '../preview.ts';
import type { Rng } from '../rng.ts';
import { rangeOf } from '../strength.ts';
import { CITY_AIR_SPACE, rebaseRange } from '../turn/air.ts';
import { perkChoices, upgradeOffer } from '../turn/service.ts';
import type { Action, Order, View, ViewCity, ViewUnit } from '../types.ts';

export interface Forces {
  view: View;
  rng: Rng;
  mode: 'play' | 'cover';
  /** Gold left after this turn's purchases. */
  gold: number;
  enemies: Enemies;
  foes: readonly ViewUnit[];
  foeCities: readonly ViewCity[];
  myCities: readonly ViewCity[];
  /** The enemy city the army is heading for. */
  target: ViewCity | undefined;
  order: (u: ViewUnit, o: Order) => void;
  go: (u: ViewUnit, to: number) => boolean;
  explore: (u: ViewUnit) => number | null;
  add: (a: Action) => void;
}

const middle = ([a, b]: readonly [number, number]): number => (a + b) / 2;
const worth = (p: Preview): number =>
  middle(p.dealt) * (p.target.city ? 0.8 : 1) +
  (p.wins ? 60 : 0) -
  middle(p.taken) * 0.9 -
  (p.risky ? 40 : 0);

/** The best shot a unit has from where it stands, or null. */
export function bestShot(f: Forces, u: ViewUnit): number | null {
  const range = rangeOf(u);
  if (!range || !f.enemies.size) return null;
  const spots = new Set(
    [...f.foes, ...f.foeCities]
      .map((x) => x.at)
      .filter((at) => f.view.tiles[at]?.v && distance(f.view.grid, u.at, at) <= range),
  );
  let best: { at: number; v: number } | null = null;
  for (const at of spots) {
    const p = previewFight(f.view, u, at, f.enemies);
    if (!p || (p.target.city && p.target.city.hp <= 0)) continue;
    const v = worth(p);
    if (!best || v > best.v) best = { at, v };
  }
  return best && best.v > 5 ? best.at : null;
}

/** Whether walking into this enemy is a good trade. */
export function goodAttack(f: Forces, u: ViewUnit, at: number): boolean {
  const p = previewFight(f.view, { ...u, order: { do: 'move', to: at } }, at, f.enemies);
  return !!p && !p.risky && (p.wins || middle(p.dealt) >= middle(p.taken) * 0.9);
}

export function commandShips(f: Forces, ships: readonly ViewUnit[]): void {
  const { view, order, go } = f;
  for (const u of ships) {
    if (u.order && (f.mode === 'cover' || u.order.do !== 'fortify')) continue;
    const rest = () => {
      if (u.order?.do !== 'fortify') order(u, { do: 'fortify' });
    };
    const shot = bestShot(f, u);
    if (shot !== null) {
      order(u, { do: 'shoot', to: shot });
      continue;
    }
    if (u.hp < 45) {
      const port = [...f.myCities]
        .filter(
          (c) => c.at !== u.at && !view.units.some((o) => o.at === c.at && UNITS[o.type].domain === 'sea'),
        )
        .sort((a, b) => distance(view.grid, a.at, u.at) - distance(view.grid, b.at, u.at))[0];
      if (f.myCities.some((c) => c.at === u.at) || !port || !go(u, port.at)) rest();
      continue;
    }
    const prey = f.foes
      .filter((x) => distance(view.grid, u.at, x.at) <= 5 && !f.foeCities.some((c) => c.at === x.at))
      .filter((x) => goodAttack(f, u, x.at))
      .sort((a, b) => distance(view.grid, u.at, a.at) - distance(view.grid, u.at, b.at))[0];
    if (prey && go(u, prey.at)) continue;
    if (f.target && distance(view.grid, u.at, f.target.at) <= 20) {
      const reach = Math.max(1, rangeOf(u));
      const near = disc(view.grid, f.target.at, reach).filter((i) => view.tiles[i]?.t === 'coast');
      if (!near.includes(u.at) && near.some((i) => go(u, i))) continue;
    }
    const frontier = f.explore(u);
    if (frontier === null || !go(u, frontier)) rest();
  }
}

export function commandAircraft(f: Forces, planes: readonly ViewUnit[]): void {
  const { view, order, rng } = f;
  const parked = new Map<number, number>();
  for (const u of view.units)
    if (u.owner === view.seat && UNITS[u.type].domain === 'air')
      parked.set(u.at, (parked.get(u.at) ?? 0) + 1);
  for (const u of planes) {
    if (UNITS[u.type].nuke) {
      if (!u.order) launch(f, u);
      continue;
    }
    if (u.order && (f.mode === 'cover' || u.order.do !== 'patrol')) continue;
    const guard = () => {
      if (UNITS[u.type].guardsAir) {
        if (u.order?.do !== 'patrol') order(u, { do: 'patrol' });
      } else order(u, { do: 'wait' });
    };
    if (u.hp < 55) {
      order(u, { do: 'wait' });
      continue;
    }
    const shot = UNITS[u.type].role === 'bomber' || rng() < 0.5 ? bestShot(f, u) : null;
    if (shot !== null) {
      order(u, { do: 'shoot', to: shot });
      continue;
    }
    // Move up to the city closest to the fighting.
    const { target } = f;
    const base =
      target &&
      f.myCities
        .filter((c) => c.at !== u.at && (parked.get(c.at) ?? 0) < CITY_AIR_SPACE)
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
function launch(f: Forces, u: ViewUnit): void {
  const { view } = f;
  const nuke = UNITS[u.type].nuke!;
  const hold = () => f.order(u, { do: 'wait' });
  if (f.mode === 'cover' || f.rng() > 0.3) {
    hold();
    return;
  }
  const safe = (at: number) =>
    disc(view.grid, at, nuke.blast + 1).every((i) => {
      const o = view.tiles[i]?.o;
      return (
        (o === undefined || f.enemies.has(o)) &&
        !view.units.some((x) => x.at === i && !f.enemies.has(x.owner)) &&
        !view.cities.some((c) => c.at === i && !f.enemies.has(c.owner))
      );
    });
  const best = f.foeCities
    .filter((c) => c.size >= 8 && distance(view.grid, u.at, c.at) <= nuke.range && safe(c.at))
    .sort((a, b) => b.size - a.size)[0];
  if (best) f.order(u, { do: 'nuke', to: best.at });
  else hold();
}

/** Spends spare gold on better equipment. Returns the units that are busy with it this turn. */
export function improveForces(f: Forces, units: readonly ViewUnit[]): Set<string> {
  const busy = new Set<string>();
  if (f.mode === 'cover') return busy;
  const { view } = f;
  let budget = f.gold * 0.7;
  const used = new Map<string, number>();
  for (const u of units) {
    const choices = u.pick ? [] : perkChoices({ type: u.type, xp: u.xp ?? 0, perks: u.perks });
    const perk = choices[Math.floor(f.rng() * Math.min(3, choices.length))];
    if (perk) f.add({ type: 'promote', unit: u.id, perk });
    if (u.order && u.order.do !== 'fortify' && u.order.do !== 'patrol') continue;
    const offer = upgradeOffer(view, u);
    if (!offer || offer.cost > budget) continue;
    if ([u.at, ...neighbours(view.grid, u.at)].some((i) => f.foes.some((x) => x.at === i))) continue;
    const { resource } = UNITS[offer.to];
    if (resource && resource !== UNITS[u.type].resource) {
      const s = view.you.supply[resource]!;
      const taken = used.get(resource) ?? 0;
      if (s.used + taken >= s.have) continue;
      used.set(resource, taken + 1);
    }
    budget -= offer.cost;
    busy.add(u.id);
    f.order(u, { do: 'upgrade', into: offer.to });
  }
  return busy;
}
