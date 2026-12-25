/**
 * Natural disasters. Each one is chosen at least a turn before it strikes, and everyone who can see the place
 * is warned. Where it comes is pure chance: nothing in here looks at who owns the land before choosing.
 * They wound and wreck, but never destroy a unit or take a city.
 */

import { guards } from '../cities.ts';
import { stormier } from '../climate.ts';
import { tell } from '../combat.ts';
import {
  DISASTER_KINDS,
  DISASTER_PACE,
  DISASTERS,
  type DisasterKind,
  DROUGHT_LEAST,
  DROUGHT_TURNS,
  RICHEST_SOIL,
} from '../content/disasters.ts';
import { turnsPlayed } from '../content/matchrules.ts';
import { IMPROVEMENTS, terrainDef } from '../content/terrain.ts';
import { wreckDistrict } from '../districts.ts';
import { disc, distance, neighbours, rowOf } from '../hex.ts';
import { type Rng, randomInt, shuffle } from '../rng.ts';
import { scaled } from '../rules.ts';
import type { GameState, Tile } from '../types.ts';
import { visibleTo } from '../vision.ts';
import { isSeat } from '../world/owners.ts';
import { isVolcano } from '../world/volcanoes.ts';

/** Part of the match that stays calm, so nobody is hit while they still have a single city. */
const CALM_START = 0.05;
/** After a disaster, its surroundings are left alone for this many turns on standard speed. */
const CALM_TURNS = 20;
const CALM_STEPS = 6;
/** Tiles on the map that DISASTER_PACE was set for. */
const STANDARD_TILES = 56 * 36;
const FLOOD_TILES = 6;
/** The least health a disaster leaves a unit or a city. */
const UNIT_FLOOR = 10;
const CITY_FLOOR = 20;
/** Cities smaller than this lose nobody. */
const SMALL_CITY = 4;

const isLand = (t: Tile): boolean => !terrainDef(t.t).water && !terrainDef(t.t).impassable;
/** Flat land beside a river. */
const floods = (t: Tile): boolean => isLand(t) && !t.h && !!t.rv;
const driesOut = (t: Tile): boolean =>
  isLand(t) && !t.rv && t.t !== 'desert' && t.t !== 'snow' && t.f !== 'oasis';

/** How far from the equator a tile lies: 0 there and 1 at the poles. */
const latitude = (state: GameState, i: number): number =>
  Math.abs(rowOf(state.grid, i) / (state.grid.height - 1) - 0.5) * 2;

/** Whether a disaster of this kind can begin here. */
const BEGINS: Record<DisasterKind, (state: GameState, i: number) => boolean> = {
  flood: (s, i) => floods(s.tiles[i]!),
  eruption: (s, i) => isVolcano(s.tiles[i]!),
  drought: (s, i) => driesOut(s.tiles[i]!) && latitude(s, i) < 0.75,
  hurricane: (s, i) => {
    const far = latitude(s, i);
    return s.tiles[i]!.t === 'coast' && far > 0.08 && far < 0.55;
  },
  blizzard: (s, i) => isLand(s.tiles[i]!) && ['tundra', 'snow'].includes(s.tiles[i]!.t),
  sandstorm: (s, i) => s.tiles[i]!.t === 'desert',
};

/** The tiles it will cover. */
function reach(state: GameState, kind: DisasterKind, at: number, rng: Rng): number[] {
  const { grid, tiles } = state;
  const around = (steps: number, fits: (t: Tile) => boolean) =>
    disc(grid, at, steps).filter((i) => fits(tiles[i]!));
  switch (kind) {
    case 'flood': {
      const wet = [at];
      for (const i of wet)
        for (const n of shuffle(rng, neighbours(grid, i)))
          if (wet.length < FLOOD_TILES && !wet.includes(n) && floods(tiles[n]!)) wet.push(n);
      return wet;
    }
    case 'eruption':
      return neighbours(grid, at).filter((i) => tiles[i]!.t !== 'ocean');
    case 'drought':
      return around(2, driesOut);
    case 'hurricane':
      return around(2, (t) => t.t !== 'mountain');
    case 'blizzard':
      return around(2, (t) => isLand(t) && t.t !== 'desert');
    case 'sandstorm':
      return around(2, (t) => t.t === 'desert' || (t.t === 'plains' && isLand(t)));
  }
}

/** Perhaps chooses the next disaster, and warns everyone who can see where it will be. */
export function brewDisasters(state: GameState, rng: Rng): void {
  const d = state.disasters;
  if (!d) return;
  const calm = scaled(CALM_TURNS, state.speed);
  d.past = d.past.filter((p) => p.turn + calm > state.turn);
  if (turnsPlayed(state) + 1 < state.turnLimit * CALM_START) return;
  // A warmer world brings more of some, and adds them on top of the rest.
  const weight = (k: DisasterKind) => DISASTERS[k].weight * stormier(state.climate, DISASTERS[k].warms);
  const usual = DISASTER_KINDS.reduce((sum, k) => sum + DISASTERS[k].weight, 0);
  const now = DISASTER_KINDS.reduce((sum, k) => sum + weight(k), 0);
  const pace = DISASTER_PACE[state.speed] * (state.tiles.length / STANDARD_TILES) * (now / usual);
  if (rng() >= pace) return;

  let roll = rng() * now;
  const kind =
    DISASTER_KINDS.find((k) => {
      roll -= weight(k);
      return roll < 0;
    }) ?? 'flood';
  const quiet = (i: number) =>
    [...d.past, ...d.coming].every((p) => distance(state.grid, p.at, i) > CALM_STEPS);
  const spots = state.tiles.flatMap((_, i) => (BEGINS[kind](state, i) && quiet(i) ? [i] : []));
  if (!spots.length) return;
  const at = spots[randomInt(rng, spots.length)]!;
  const strikes = state.turn + DISASTERS[kind].warning;
  // Nothing would come of a disaster after the match, so nobody is warned of one.
  if (strikes > state.turnLimit) return;
  const tiles = reach(state, kind, at, rng);
  d.coming.push({ kind, at, tiles, strikes });
  for (const p of state.players) {
    if (!p.alive) continue;
    const seen = visibleTo(state, p.seat);
    const spot = [at, ...tiles].find((i) => seen[i]);
    if (spot !== undefined)
      tell(state, p.seat, { type: 'disaster-coming', kind, at: spot, strikes } as never);
  }
}

interface Toll {
  hurt: number;
  land: number;
  soil: number;
  cities: string[];
}

/** Brings the end of every drought a turn closer. Call after the harvest, so a tile that shows 1 still had one bad one. */
export function easeDroughts(state: GameState): void {
  for (const t of state.tiles)
    if (t.dr) {
      t.dr -= 1;
      if (!t.dr) delete t.dr;
    }
}

/** Lets this turn's disasters happen. Call after all movement, so that leaving in time helps. */
export function strikeDisasters(state: GameState, rng: Rng): void {
  const d = state.disasters;
  if (!d) return;
  const due = d.coming.filter((c) => c.strikes <= state.turn);
  if (!due.length) return;
  d.coming = d.coming.filter((c) => c.strikes > state.turn);
  const cities = new Map(Object.values(state.cities).map((c) => [c.at, c]));
  const eyes = state.players.map((p) => (p.alive ? visibleTo(state, p.seat) : null));

  for (const { kind, at, tiles } of due) {
    const def = DISASTERS[kind];
    const tolls = state.players.map((): Toll => ({ hurt: 0, land: 0, soil: 0, cities: [] }));
    const spare: Toll = { hurt: 0, land: 0, soil: 0, cities: [] };
    const toll = (owner: number | undefined) =>
      (owner !== undefined && isSeat(owner) ? tolls[owner] : undefined) ?? spare;
    const struck = new Set(tiles);

    // Units in a city find shelter.
    if (def.harm[1])
      for (const u of Object.values(state.units)) {
        if (!struck.has(u.at) || cities.has(u.at)) continue;
        const harm = def.harm[0] + randomInt(rng, def.harm[1] - def.harm[0] + 1);
        const left = Math.min(u.hp, Math.max(UNIT_FLOOR, u.hp - harm));
        if (left === u.hp) continue;
        u.hp = left;
        toll(u.owner).hurt += 1;
      }

    for (const i of tiles) {
      const tile = state.tiles[i]!;
      const city = cities.get(i);
      const keeper = tile.c ? state.cities[tile.c] : undefined;
      if (keeper && guards(keeper, kind)) continue;
      if (city) {
        const { hp = 0, citizens = 0, food = 0 } = def.city ?? {};
        if (hp) city.hp = Math.min(city.hp, Math.max(CITY_FLOOR, city.hp - hp));
        if (citizens && city.size >= SMALL_CITY) city.size -= citizens;
        if (food) city.food = Math.round(city.food * (1 - food) * 10) / 10;
        if (def.city) toll(city.owner).cities.push(city.name);
      }
      if (!isLand(tile)) continue;
      if (kind === 'drought') {
        tile.dr = Math.max(DROUGHT_LEAST, scaled(DROUGHT_TURNS, state.speed));
        toll(tile.o).land += 1;
        continue;
      }
      if (tile.q && !tile.qw && rng() < def.wreck) {
        wreckDistrict(state, tile);
        toll(tile.o).land += 1;
      }
      if (tile.i && rng() < def.wreck) {
        // What is left standing saves half the work of putting it right, unless something else is being built.
        const repair = { i: tile.i, left: Math.ceil(scaled(IMPROVEMENTS[tile.i].turns, state.speed) / 2) };
        if (!tile.w) tile.w = repair;
        else if (!(tile.w.i in IMPROVEMENTS)) tile.w.after ??= repair;
        delete tile.i;
        toll(tile.o).land += 1;
      }
      if ((tile.rs ?? 0) < RICHEST_SOIL && rng() < def.soil) {
        tile.rs = (tile.rs ?? 0) + 1;
        toll(tile.o).soil += 1;
      }
    }
    d.past.push({ at, turn: state.turn });

    // Each country hears of its own losses, and where it could see the disaster. Never of anyone else's.
    for (const p of state.players) {
      const seen = eyes[p.seat];
      if (!seen) continue;
      const watched = [at, ...tiles].filter((i, n, all) => seen[i] && all.indexOf(i) === n);
      if (!watched.length) continue;
      tell(state, p.seat, {
        type: 'disaster',
        kind,
        at: watched[0]!,
        tiles: watched,
        ...tolls[p.seat]!,
      } as never);
    }
  }
}
