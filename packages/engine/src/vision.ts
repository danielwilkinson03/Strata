import { UNITS } from './content/units.ts';
import { disc } from './hex.ts';
import { cityMaxHp } from './rules.ts';
import type { City, CityGlimpse, GameState, TileMemory } from './types.ts';
import { isSeat, isTown, townOf } from './world/owners.ts';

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

/** Tiles a seat can see right now: around its units and cities, and across its own land. */
export function visibleTo(state: GameState, seat: number): Uint8Array {
  const seen = new Uint8Array(state.tiles.length);
  for (const u of Object.values(state.units))
    if (u.owner === seat) for (const t of disc(state.grid, u.at, UNITS[u.type].sight)) seen[t] = 1;
  for (const c of Object.values(state.cities))
    if (c.owner === seat) {
      for (const t of disc(state.grid, c.at, 2)) seen[t] = 1;
      // Traders bring back news of the city they visit.
      const end = c.route ? state.cities[c.route] : undefined;
      if (end) seen[end.at] = 1;
    }
  state.tiles.forEach((t, i) => {
    if (t.o === seat) for (const n of disc(state.grid, i, 1)) seen[n] = 1;
  });
  // Allied towns share what they see around them.
  for (const t of state.towns) {
    const city = state.cities[t.city];
    if (t.ally === seat && city?.owner === t.owner) for (const n of disc(state.grid, city.at, 3)) seen[n] = 1;
  }
  return seen;
}

function remember(state: GameState, seat: number, i: number, cities: Map<number, City>): void {
  const t = state.tiles[i]!;
  const m: TileMemory = {};
  if (t.f) m.f = t.f;
  if (t.i) m.i = t.i;
  if (t.o !== undefined) m.o = t.o;
  const city = cities.get(i);
  if (city) m.city = glimpse(state, city);
  if (state.camps.some((c) => c.at === i)) m.camp = 1;
  state.players[seat]!.known[i] = m;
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
    for (const u of Object.values(state.units)) if (seen[u.at] && !isTown(u.owner)) meet(u.owner, u.at);
    for (const c of Object.values(state.cities)) if (seen[c.at]) meet(c.owner, c.at);
  }
}
