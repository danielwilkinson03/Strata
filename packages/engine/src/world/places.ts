/**
 * Rivers, mountain ranges, deserts and natural wonders. The first country to find one gets the credit and
 * gives it a name, unless it is a real place, which keeps its own.
 */
import { tell } from '../combat.ts';
import { earthAt } from '../content/earth.ts';
import {
  type NamedKind,
  PLACE_NAMES,
  type PlaceKind,
  REAL_PLACES,
  type RealPlace,
  SPARE_NAMES,
} from '../content/names.ts';
import { NATURAL_WONDERS } from '../content/natural.ts';
import { type Grid, neighbourIn, neighbours } from '../hex.ts';
import { placeOf } from '../mapgen.ts';
import { type Rng, randomId, shuffle } from '../rng.ts';
import type { GameState, NamedPlace, Player, Tile, ViewPlace } from '../types.ts';

/** Anything smaller stays nameless: mountains, tiles of desert, and sides of tiles along a river. */
const LEAST = { range: 3, desert: 5, river: 6 } as const;
/** On the Earth map, how many degrees from the real thing a place may lie. */
const REACH = { range: 10, desert: 12, river: 8 } as const;

const KINDS = ['river', 'range', 'desert'] as const;
const listed = KINDS.flatMap((k) => Object.values(PLACE_NAMES).flatMap((of) => of[k]));
const NAMES: ReadonlySet<string> = new Set(listed);
const REAL: ReadonlySet<string> = new Set(KINDS.flatMap((k) => REAL_PLACES[k].map((r) => r.name)));

export const isPlaceName = (v: unknown): v is string => typeof v === 'string' && NAMES.has(v);

/** How a name reads in full. Ranges, deserts and wonders already do. */
export const placeTitle = (p: { kind: PlaceKind; name: string }): string =>
  p.kind === 'river' && !p.name.startsWith('Rio ') ? `${p.name} River` : p.name;

/** Splits things into groups that touch. */
function groups<T>(all: Iterable<T>, touching: (x: T) => readonly T[]): T[][] {
  const left = new Set(all);
  const out: T[][] = [];
  for (const first of left) {
    left.delete(first);
    const group = [first];
    for (const x of group) for (const n of touching(x)) if (left.delete(n)) group.push(n);
    out.push(group);
  }
  return out;
}

/** Rivers that flow together count as one. Each is given as the tiles on its banks. */
function riversOf(g: Grid, tiles: readonly Tile[]): number[][] {
  // A side is known by its lower tile and the direction from there, so both tiles agree on it.
  const side = (i: number, d: number): number => {
    const n = neighbourIn(g, i, d)!;
    return n < i ? n * 6 + ((d + 3) % 6) : i * 6 + d;
  };
  const wet = (i: number, d: number) => ((tiles[i]!.rv ?? 0) >> d) % 2 === 1;
  const sides = new Set<number>();
  tiles.forEach((t, i) => {
    for (let d = 0; t.rv && d < 6; d++) if (wet(i, d)) sides.add(side(i, d));
  });
  // At each end, a side meets the next side of both tiles it separates.
  const next = (s: number): number[] => {
    const [i, d] = [Math.floor(s / 6), s % 6];
    const across = neighbourIn(g, i, d)!;
    return [
      [i, (d + 1) % 6],
      [i, (d + 5) % 6],
      [across, (d + 2) % 6],
      [across, (d + 4) % 6],
    ].flatMap(([t, way]) => (wet(t!, way!) ? [side(t!, way!)] : []));
  };
  return groups(sides, next)
    .filter((r) => r.length >= LEAST.river)
    .map((r) => [
      ...new Set(r.flatMap((s) => [Math.floor(s / 6), neighbourIn(g, Math.floor(s / 6), s % 6)!])),
    ]);
}

/** Works out every place that will have a name. Nobody has found any of them yet. */
export function layPlaces(state: Pick<GameState, 'grid' | 'tiles' | 'world'>, rng: Rng): NamedPlace[] {
  const { grid, tiles } = state;
  const out: NamedPlace[] = [];
  const add = (kind: PlaceKind, on: number[], real?: string) =>
    out.push({
      id: randomId(rng),
      kind,
      tiles: on.sort((a, b) => a - b),
      name: real ?? '',
      ...(real ? { real: true as const } : {}),
      found: null,
      by: null,
    });
  /** Degrees from the closest of some tiles to a real place. */
  const miss = (on: readonly number[], r: RealPlace): number =>
    Math.min(
      ...on.flatMap((i) => {
        const { x, y } = placeOf(grid, i);
        const p = earthAt(x, y);
        return r.at.map(([lat, lon]) => {
          const far = Math.abs(p.lon - lon);
          return Math.hypot(p.lat - lat, Math.min(far, 360 - far));
        });
      }),
    );
  const earth = state.world.type === 'earth';

  const rivers = riversOf(grid, tiles);
  const real = new Map<number[], string>();
  if (earth) {
    const pairs = rivers.flatMap((r) => REAL_PLACES.river.map((of) => ({ r, of, miss: miss(r, of) })));
    const used = new Set<string>();
    for (const { r, of } of pairs.filter((p) => p.miss < REACH.river).sort((a, b) => a.miss - b.miss)) {
      if (real.has(r) || used.has(of.name)) continue;
      real.set(r, of.name);
      used.add(of.name);
    }
  }
  for (const r of rivers) add('river', r, real.get(r));

  for (const kind of ['range', 'desert'] as const) {
    const on = tiles.flatMap((t, i) =>
      t.t === (kind === 'range' ? 'mountain' : 'desert') && !t.n ? [i] : [],
    );
    // Real ranges and deserts may lie in several pieces, or run into each other.
    const known = Map.groupBy(on, (i) => {
      if (!earth) return undefined;
      const closest = REAL_PLACES[kind]
        .map((r) => ({ r, miss: miss([i], r) }))
        .sort((a, b) => a.miss - b.miss);
      return closest[0]!.miss < REACH[kind] ? closest[0]!.r.name : undefined;
    });
    for (const [name, part] of known) {
      if (name !== undefined) {
        if (part.length >= LEAST[kind]) add(kind, part, name);
        continue;
      }
      for (const group of groups(part, (i) => neighbours(grid, i)))
        if (group.length >= LEAST[kind]) add(kind, group);
    }
  }
  tiles.forEach((t, i) => {
    if (t.n) add('wonder', [i], NATURAL_WONDERS[t.n].name);
  });
  return shuffle(rng, out);
}

/** The names a country can still give to something of this kind. Only its own choices decide what is left. */
function namesLeft(state: GameState, p: Player, kind: NamedKind): string[] {
  const used = new Set(state.places?.map((x) => x.name));
  const earth = state.world.type === 'earth';
  return PLACE_NAMES[p.civ][kind].filter((n) => !used.has(n) && !(earth && REAL.has(n)));
}

/** Drawn by chance, because a fixed order would tell how many others have been named. */
function spareName(state: GameState, kind: NamedKind, rng: Rng): string {
  const used = new Set(state.places!.map((x) => x.name));
  const free = shuffle(rng, SPARE_NAMES[kind]).find(
    (n) => !used.has(n) && !(state.world.type === 'earth' && REAL.has(n)),
  );
  if (free) return free;
  for (let n = 2; ; n++) {
    const name = `${SPARE_NAMES[kind][0]!} ${n}`;
    if (!used.has(name)) return name;
  }
}

const canName = (place: NamedPlace, seat: number): boolean =>
  place.by === seat && place.kind !== 'wonder' && !place.real && !place.chosen;

/** What this player may call a place, leaving out what they are about to call another. */
function optionsFor(state: GameState, p: Player, place: NamedPlace): string[] {
  const planned = new Set(Object.entries(p.plan.names).flatMap(([id, n]) => (id === place.id ? [] : [n])));
  return namesLeft(state, p, place.kind as NamedKind).filter((n) => !planned.has(n));
}

/** Sets a name aside until the turn ends. False if this player may not give it. */
export function planName(state: GameState, p: Player, id: string, name: string | null): boolean {
  const place = state.places?.find((x) => x.id === id);
  if (!place || !canName(place, p.seat)) return false;
  // Its present name is no choice: the place keeps it, and may still be named later.
  if (name === null || name === place.name) {
    delete p.plan.names[id];
    return true;
  }
  if (!optionsFor(state, p, place).includes(name)) return false;
  p.plan.names[id] = name;
  return true;
}

/** Puts the names players chose on the map, for good. */
export function settleNames(state: GameState): void {
  for (const p of state.players)
    for (const place of state.places ?? []) {
      const name = p.plan.names[place.id];
      if (name === undefined || !canName(place, p.seat)) continue;
      place.name = name;
      place.chosen = true;
    }
}

/**
 * Credits whoever found a place this turn. If several did, it goes to the one who saw most of it, and then
 * chance decides.
 */
export function findPlaces(state: GameState, rng: Rng): void {
  const late = !state.places;
  state.places ??= layPlaces(state, rng);
  for (const place of state.places) {
    if (place.found !== null) continue;
    const seen = shuffle(rng, state.players)
      // In a match from before places had names, those who are out of it may have been here first.
      .filter((p) => p.alive || late)
      .map((p) => ({ p, n: place.tiles.filter((i) => p.known[i]).length }))
      .filter((s) => s.n > 0)
      .sort((a, b) => b.n - a.n);
    if (!seen.length) continue;
    place.found = late ? 0 : state.turn;
    // Nobody can tell any more who of them was first.
    const finder = late && seen.length > 1 ? undefined : seen[0]!.p;
    if (finder) place.by = finder.seat;
    if (place.kind === 'wonder') continue;
    if (!place.real)
      place.name = (finder && namesLeft(state, finder, place.kind)[0]) ?? spareName(state, place.kind, rng);
    if (!finder || late) continue;
    tell(state, finder.seat, {
      type: 'place',
      place: place.id,
      kind: place.kind,
      name: place.name,
      ...(place.real ? { real: true } : {}),
      at: place.tiles.find((i) => finder.known[i])!,
    } as never);
  }
}

/** The places a player has come across, as far as they have explored them. */
export function placesFor(state: GameState, seat: number): ViewPlace[] {
  const p = state.players[seat]!;
  return (state.places ?? []).flatMap((place) => {
    const tiles = place.tiles.filter((i) => p.known[i]);
    if (place.found === null || !tiles.length) return [];
    // A name tells who gave it, so it stays unknown along with them.
    const met = place.by === null || place.by === seat || p.met.includes(place.by) || !!state.ending;
    return [
      {
        id: place.id,
        kind: place.kind,
        tiles,
        ...(met || place.real ? { name: place.name } : {}),
        ...(place.real ? { real: true as const } : {}),
        ...(place.by === null ? { found: place.found } : met ? { by: place.by, found: place.found } : {}),
        ...(canName(place, seat) ? { options: [place.name, ...optionsFor(state, p, place)] } : {}),
      },
    ];
  });
}
