import { bury, tell } from '../combat.ts';
import { CIVS } from '../content/civs.ts';
import { ABILITIES } from '../content/strengths.ts';
import { IMPROVEMENTS, terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance } from '../hex.ts';
import { type Rng, randomId, shuffle } from '../rng.ts';
import { CITY_SPACING, canImprove, foodNeeded, scaled } from '../rules.ts';
import type { GameState, Unit } from '../types.ts';

const canFoundAt = (state: GameState, u: Unit): boolean => {
  const tile = state.tiles[u.at]!;
  const terrain = terrainDef(tile.t);
  if (terrain.water || terrain.impassable || (tile.o !== undefined && tile.o !== u.owner)) return false;
  return Object.values(state.cities).every((c) => distance(state.grid, c.at, u.at) >= CITY_SPACING);
};

/** New cities, in random order, so two settlers claiming the same area are settled by chance. */
export function resolveFounding(state: GameState, rng: Rng): void {
  for (const u of shuffle(rng, Object.values(state.units))) {
    if (u.order?.do !== 'found') continue;
    if (!canFoundAt(state, u)) {
      u.order = null;
      tell(state, u.owner, { type: 'found-failed', at: u.at } as never);
      continue;
    }
    const p = state.players[u.owner]!;
    const used = new Set(Object.values(state.cities).map((c) => c.name));
    const names = CIVS[p.civ].cities;
    const name = names.find((n) => !used.has(n)) ?? nextName(names[0]!, used);
    const id = randomId(rng);
    const { founding } = ABILITIES[p.civ];
    const first = !Object.values(state.cities).some((c) => c.owner === p.seat);
    state.cities[id] = {
      id,
      name,
      owner: p.seat,
      at: u.at,
      size: 1,
      hp: 100,
      food: Math.round((foodNeeded(1, state.speed) * (founding?.food ?? 0)) / 100),
      culture: 0,
      claimed: 0,
      making: null,
      queue: [],
      stock: {},
      buildings: founding?.building ? [founding.building] : [],
      wonders: [],
      people: [],
      specialists: {},
      trade: null,
      route: null,
      ...(first ? { capital: true as const } : {}),
    };
    for (const t of disc(state.grid, u.at, 1)) {
      const tile = state.tiles[t]!;
      if (tile.o === undefined || tile.o === p.seat) {
        tile.o = p.seat;
        tile.c ??= id;
      }
    }
    state.tiles[u.at]!.c = id;
    delete state.tiles[u.at]!.f;
    delete state.tiles[u.at]!.i;
    delete state.units[u.id];
    tell(state, p.seat, { type: 'founded', city: name, at: u.at } as never);
  }
}

function nextName(base: string, used: Set<string>): string {
  for (let n = 2; ; n++) if (!used.has(`New ${base} ${n}`)) return `New ${base} ${n}`;
}

export function resolveWork(state: GameState): void {
  for (const u of Object.values(state.units)) {
    if (u.order?.do === 'disband') {
      bury(state, u);
      continue;
    }
    if (u.order?.do === 'wait') u.order = null;
    if (u.order?.do !== 'improve') continue;
    const tile = state.tiles[u.at]!;
    const what = u.order.what;
    const techs = state.players[u.owner]!.techs;
    const inCity = Object.values(state.cities).some((c) => c.at === u.at);
    if (
      tile.o !== u.owner ||
      inCity ||
      !canImprove(tile, what, techs) ||
      !UNITS[u.type].can?.includes('improve')
    ) {
      u.order = null;
      continue;
    }
    if (tile.w?.i !== what) tile.w = { i: what, left: scaled(IMPROVEMENTS[what].turns, state.speed) };
    tile.w.left -= 1;
    if (tile.w.left <= 0) {
      tile.i = what;
      delete tile.w;
      u.order = null;
    }
  }
}
