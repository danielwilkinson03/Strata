/**
 * Nuclear weapons. All of them launch at once, so losing a base does not stop a launch already ordered.
 * Countries at peace with whoever launched are never hurt: a player cannot aim at what they can see of
 * them, and anything they could not see is spared.
 */
import { bury, tell } from '../combat.ts';
import { UNITS } from '../content/units.ts';
import { wreckDistrict } from '../districts.ts';
import { disc, distance } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import { atWar, cityMaxHp, isMilitary, unitsAt } from '../rules.ts';
import type { GameState, Unit } from '../types.ts';
import { inTruce } from '../world/truces.ts';
import { callFor } from './coalitions.ts';
import { recordDeed } from './standing.ts';

export const FALLOUT_TURNS = 10;
const FALLOUT_HARM = 10;

export function resolveNukes(state: GameState, rng: Rng): void {
  const launches = Object.values(state.units).flatMap((u) => {
    if (u.order?.do !== 'nuke') return [];
    const to = u.order.to;
    u.order = null;
    const { nuke } = UNITS[u.type];
    return nuke && distance(state.grid, u.at, to) <= nuke.range
      ? [{ u, to, blast: nuke.blast, stopped: isStopped(state, u.owner, to, rng) }]
      : [];
  });
  for (const { u } of launches) delete state.units[u.id];
  for (const { u, to, blast, stopped } of shuffle(rng, launches)) {
    recordDeed(state, u.owner, null, 'nuke');
    callFor(state, u.owner);
    const touched = new Set([u.owner]);
    const cityHit = Object.values(state.cities).find((c) => c.at === to);
    const owner = state.tiles[to]!.o ?? cityHit?.owner;
    if (owner !== undefined && atWar(state, owner, u.owner)) touched.add(owner);
    if (!stopped) for (const seat of explode(state, u, to, blast, rng)) touched.add(seat);
    // The whole world hears that a nuclear weapon was used, but only those involved learn where.
    for (const p of state.players)
      if (touched.has(p.seat) || p.met.includes(u.owner))
        tell(state, p.seat, {
          type: 'nuke',
          by: u.owner,
          stopped,
          ...(touched.has(p.seat) ? { at: to } : {}),
        } as never);
  }
}

/** Each enemy missile defence close enough gets one try. */
function isStopped(state: GameState, by: number, to: number, rng: Rng): boolean {
  return Object.values(state.units).some((g) => {
    const { stopsNukes, guardsAir } = UNITS[g.type];
    if (!stopsNukes || !guardsAir || !atWar(state, by, g.owner)) return false;
    return distance(state.grid, g.at, to) <= guardsAir.range && rng() < stopsNukes;
  });
}

/** Returns the seats that lost something. */
function explode(state: GameState, by: Unit, to: number, blast: number, rng: Rng): Set<number> {
  const hurt = new Map<number, { units: number; hurt: number; land: number; city?: string }>();
  const loss = (seat: number) => {
    if (!hurt.has(seat)) hurt.set(seat, { units: 0, hurt: 0, land: 0 });
    return hurt.get(seat)!;
  };
  const fair = (owner: number | undefined) =>
    owner === undefined || owner === by.owner || atWar(state, owner, by.owner);
  for (const at of disc(state.grid, to, blast)) {
    const near = 1 - distance(state.grid, at, to) / (blast + 1);
    const city = Object.values(state.cities).find((c) => c.at === at);
    if (!fair(state.tiles[at]!.o) || (city && !fair(city.owner))) continue;
    for (const u of unitsAt(state, at)) {
      if (!state.units[u.id] || !fair(u.owner) || inTruce(state, u, by.owner)) continue;
      u.hp -= isMilitary(u) ? Math.round(45 + 60 * near + rng() * 15) : 100;
      if (u.hp > 0) loss(u.owner).hurt += 1;
      else {
        loss(u.owner).units += 1;
        bury(state, u);
      }
    }
    if (city) {
      city.size = Math.max(1, Math.round(city.size * (1 - 0.55 * near)));
      city.hp = Math.max(0, Math.round(city.hp - cityMaxHp(state, city) * 0.9 * near));
      city.buildings = city.buildings.filter(() => rng() > 0.35 * near);
      city.hp = Math.min(city.hp, cityMaxHp(state, city));
      loss(city.owner).city = city.name;
    }
    const tile = state.tiles[at]!;
    if (unitsAt(state, at).some((u) => !fair(u.owner))) continue;
    if (tile.o !== undefined && !city) loss(tile.o).land += 1;
    delete tile.w;
    delete tile.i;
    if (tile.q) wreckDistrict(state, tile, 3);
    if (!city) delete tile.rd;
    delete tile.f;
    if (!city && !tile.n && tile.t !== 'ocean' && tile.t !== 'coast' && tile.t !== 'mountain')
      tile.x = FALLOUT_TURNS;
  }
  for (const [seat, l] of hurt) tell(state, seat, { type: 'nuke-loss', at: to, ...l } as never);
  return new Set(hurt.keys());
}

/** Fallout harms whoever stays in it, and fades. */
export function resolveFallout(state: GameState): void {
  if (!state.tiles.some((t) => t.x)) return;
  for (const u of Object.values(state.units))
    if (state.tiles[u.at]!.x) {
      u.hp -= FALLOUT_HARM;
      if (u.hp > 0) continue;
      tell(state, u.owner, { type: 'nuke-loss', at: u.at, units: 1 } as never);
      bury(state, u);
    }
  for (const t of state.tiles)
    if (t.x) {
      t.x -= 1;
      if (!t.x) delete t.x;
    }
}
