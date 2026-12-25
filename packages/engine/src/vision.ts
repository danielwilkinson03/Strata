import { UNITS } from './content/units.ts';
import { partnersOf } from './diplomacy.ts';
import { disc, distance } from './hex.ts';
import { cityMaxHp } from './rules.ts';
import { digTurns } from './society.ts';
import { sightOf } from './strength.ts';
import type { City, CityGlimpse, GameState, Site, TileMemory, Unit } from './types.ts';
import { isSeat, isTown, ledFriends, townOf } from './world/owners.ts';

export const glimpse = (state: GameState, c: City): CityGlimpse => ({
  id: c.id,
  name: c.name,
  owner: c.owner,
  size: c.size,
  hp: c.hp,
  maxHp: cityMaxHp(state, c),
  ...(c.capital ? { capital: true as const } : {}),
  ...(c.wonders.length ? { wonders: [...c.wonders] } : {}),
});

/** Tiles a seat can see right now: around its units and cities, across its own land, and what allies see. */
export function visibleTo(state: GameState, seat: number): Uint8Array {
  const seen = new Uint8Array(state.tiles.length);
  const eyes = new Set([seat, ...partnersOf(state, seat, 'alliance')]);
  for (const u of Object.values(state.units))
    if (eyes.has(u.owner)) for (const t of disc(state.grid, u.at, sightOf(u))) seen[t] = 1;
  for (const c of Object.values(state.cities))
    if (eyes.has(c.owner)) {
      for (const t of disc(state.grid, c.at, 2)) seen[t] = 1;
      // Traders bring back news of the city they visit.
      const end = c.route ? state.cities[c.route] : undefined;
      if (end) seen[end.at] = 1;
    }
  state.tiles.forEach((t, i) => {
    if (t.o !== undefined && eyes.has(t.o)) for (const n of disc(state.grid, i, 1)) seen[n] = 1;
  });
  // Allied towns share what they see around them.
  for (const t of state.towns) {
    const city = state.cities[t.city];
    if (t.ally !== null && eyes.has(t.ally) && city?.owner === t.owner)
      for (const n of disc(state.grid, city.at, 3)) seen[n] = 1;
  }
  for (const eye of eyes)
    for (const { city } of ledFriends(state, eye))
      for (const n of disc(state.grid, state.cities[city]!.at, 3)) seen[n] = 1;
  // Only the country a spy works for sees what the spy sees. Allies are not told.
  const own = state.players[seat];
  for (const spy of own?.alive ? own.spies : []) {
    const city = spy.city ? state.cities[spy.city] : undefined;
    if (city) for (const n of disc(state.grid, city.at, 2)) seen[n] = 1;
  }
  return seen;
}

const SONAR_RANGE = 3;

/** Whether a seat can see a unit, given the tiles it can see. Submarines hide unless something is close. */
export function seesUnit(state: GameState, seat: number, u: Unit, seen: Uint8Array): boolean {
  if (u.owner === seat) return true;
  if (!seen[u.at]) return false;
  if (!UNITS[u.type].hidden) return true;
  const near = (at: number, range: number) => distance(state.grid, at, u.at) <= range;
  return (
    Object.values(state.units).some(
      (o) => o.owner === seat && near(o.at, UNITS[o.type].sonar ? SONAR_RANGE : 1),
    ) || Object.values(state.cities).some((c) => c.owner === seat && near(c.at, 1))
  );
}

/** Tiles with something buried. The list is replaced whenever a site is dug up, so this can be kept with it. */
const buriedAt = new WeakMap<readonly Site[], Set<number>>();
function buried(sites: readonly Site[]): Set<number> {
  let at = buriedAt.get(sites);
  if (!at) {
    at = new Set(sites.map((s) => s.at));
    buriedAt.set(sites, at);
  }
  return at;
}

function remember(state: GameState, seat: number, i: number, cities: Map<number, City>): void {
  const t = state.tiles[i]!;
  const m: TileMemory = {};
  if (t.f) m.f = t.f;
  if (t.i) m.i = t.i;
  if (t.o !== undefined) m.o = t.o;
  if (t.x) m.x = t.x;
  if (t.dr) m.dr = t.dr;
  if (t.rs) m.rs = t.rs;
  if (t.rd) m.rd = t.rd;
  if (t.q) m.q = t.q;
  if (t.qw) m.qw = 1;
  const city = cities.get(i);
  if (city) m.city = glimpse(state, city);
  if (state.camps.some((c) => c.at === i)) m.camp = 1;
  if (state.finds.some((f) => f.at === i)) m.e = 1;
  const { known } = state.players[seat]!;
  if (state.sites && buried(state.sites).has(i)) m.s = (known[i] || undefined)?.s ?? digTurns(state.speed);
  known[i] = m;
}

/**
 * Puts unknown land on a player's map from an old chart, and returns how much there was. A chart shows the
 * lie of the land and nothing that people have done since, or it would give away countries out of sight.
 */
export function chart(state: GameState, seat: number, tiles: readonly number[]): number {
  const { known } = state.players[seat]!;
  const fresh = tiles.filter((i) => !known[i]);
  for (const i of fresh) {
    const { f } = state.tiles[i]!;
    known[i] = {
      ...(f ? { f } : {}),
      ...(state.sites && buried(state.sites).has(i) ? { s: digTurns(state.speed) } : {}),
    };
  }
  return fresh.length;
}

export const citiesByTile = (state: GameState): Map<number, City> =>
  new Map(Object.values(state.cities).map((c) => [c.at, c]));

/** Marks what a unit sees as it passes. */
export function reveal(
  state: GameState,
  seat: number,
  at: number,
  sight: number,
  cities = citiesByTile(state),
): void {
  for (const t of disc(state.grid, at, sight)) remember(state, seat, t, cities);
}

/** Updates every player's memory and list of known rivals. Call after anything changes on the map. */
export function syncVision(state: GameState): void {
  const cities = citiesByTile(state);
  for (const p of state.players) {
    if (!p.alive) continue;
    const seen = visibleTo(state, p.seat);
    for (let i = 0; i < seen.length; i++) if (seen[i]) remember(state, p.seat, i, cities);
    const meet = (seat: number, at: number) => {
      if (isTown(seat)) {
        const town = townOf(state, seat);
        if (!town || town.met.includes(p.seat)) return;
        town.met.push(p.seat);
        p.events.push({ turn: state.turn, type: 'town-met', town: town.id, at });
      }
      if (!isSeat(seat)) return;
      const other = state.players[seat]!;
      if (seat === p.seat || p.met.includes(seat) || !other.alive) return;
      p.met.push(seat);
      p.events.push({ turn: state.turn, type: 'met', seat });
      if (!other.met.includes(p.seat)) {
        other.met.push(p.seat);
        other.events.push({ turn: state.turn, type: 'met', seat: p.seat });
      }
    };
    for (const u of Object.values(state.units))
      if (!isTown(u.owner) && seesUnit(state, p.seat, u, seen)) meet(u.owner, u.at);
    for (const c of Object.values(state.cities)) if (seen[c.at]) meet(c.owner, c.at);
  }
}
