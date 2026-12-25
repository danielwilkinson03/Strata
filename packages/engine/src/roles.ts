/**
 * Small towns: what each job brings, which cities may become one, and where a town sends what it makes. These
 * rules only read what they are given, so the server, the bots and the app all get the same answers.
 */
import { addGains, type Gains, noGains } from './content/districts.ts';
import {
  MOST_LAND,
  ROLE_TURNS,
  type RoleId,
  type RoleLand,
  roleDef,
  SMALL_BUILDINGS,
  SMALL_SIZE,
} from './content/roles.ts';
import type { TechId } from './content/techs.ts';
import { resourceDef, terrainDef } from './content/terrain.ts';
import { districtsOf, type Land } from './districts.ts';
import { disc, distance, type Grid } from './hex.ts';
import { CITY_RADIUS, eraOf, scaled } from './rules.ts';
import type { City, GameState, Player, Tile, View, ViewCity, ViewTile } from './types.ts';

/** A small town's job, and the first turn on which it brings anything. */
export interface Small {
  role: RoleId;
  from: number;
}

const isKind = (t: Tile | ViewTile, by: RoleLand, techs: readonly TechId[]): boolean => {
  const resource = t.r && resourceDef(t.r);
  const seen = !!resource && (!resource.revealedBy || techs.includes(resource.revealedBy));
  switch (by) {
    case 'fields':
      return t.i === 'farm' || t.i === 'pasture' || t.i === 'plantation';
    case 'catch':
      return !!terrainDef(t.t).water && seen;
    case 'works':
      return t.i === 'mine' || t.i === 'quarry';
    case 'luxury':
      return seen && resource.kind === 'luxury' && (!resource.improvement || t.i === resource.improvement);
    case 'mountain':
      return t.t === 'mountain';
    case 'landmark':
      return !!t.n;
  }
};

/** How much of its land helps with a job. Land in fallout, under water or under an enemy's boots does not. */
export function roleLand(
  land: Land,
  city: Pick<City, 'id' | 'at'>,
  role: RoleId,
  techs: readonly TechId[],
  held?: ReadonlySet<number>,
): { by: RoleLand; n: number; gains: Partial<Gains> }[] {
  const mine = disc(land.grid, city.at, CITY_RADIUS).flatMap((i) => {
    const t = land.tiles[i];
    return t && i !== city.at && t.c === city.id && !t.x && !t.fl && !held?.has(i) ? [t] : [];
  });
  return roleDef(role).land.flatMap(({ by, gains }) => {
    const n = Math.min(MOST_LAND, mine.filter((t) => isKind(t, by, techs)).length);
    return n ? [{ by, n, gains }] : [];
  });
}

/** Everything a job brings, or would bring, to a town here. */
export function roleGains(
  land: Land,
  city: Pick<City, 'id' | 'at'>,
  role: RoleId,
  techs: readonly TechId[],
  held?: ReadonlySet<number>,
): Gains {
  const { gains, perEra } = roleDef(role);
  const out = addGains(addGains(noGains(), gains), perEra, eraOf(techs));
  for (const l of roleLand(land, city, role, techs, held)) addGains(out, l.gains, l.n);
  return out;
}

/** The job a town does this turn, or null while its people are still learning it. */
export const roleNow = (city: Pick<City, 'small'>, turn: number): RoleId | null =>
  city.small && city.small.from <= turn ? city.small.role : null;
export const roleTurns = (speed: GameState['speed']): number => scaled(ROLE_TURNS, speed);

/** What small towns send to a city. */
export interface Goods {
  food: number;
  production: number;
}

export type Obstacle = 'capital' | 'wonders' | 'size' | 'buildings' | 'districts' | 'last';
/** What keeps a city from becoming a small town. */
export function obstacles(
  land: Land,
  c: Pick<City, 'id' | 'at' | 'size' | 'buildings'> & { capital?: true; wonders?: readonly unknown[] },
): Obstacle[] {
  return [
    ...(c.capital ? (['capital'] as const) : []),
    ...(c.wonders?.length ? (['wonders'] as const) : []),
    ...(c.size > SMALL_SIZE ? (['size'] as const) : []),
    ...(c.buildings.length > SMALL_BUILDINGS ? (['buildings'] as const) : []),
    ...(districtsOf(land, c).length ? (['districts'] as const) : []),
  ];
}

/** Everything that keeps a city from becoming a small town, with what its owner has planned for the others. */
export const cityObstacles = (state: GameState, city: City): Obstacle[] => {
  const { roles } = state.players[city.owner]?.plan ?? { roles: {} };
  const other = Object.values(state.cities).some(
    (c) => c.owner === city.owner && c.id !== city.id && staysCity(c, roles),
  );
  return [...obstacles(state, city), ...(other ? [] : (['last'] as const))];
};

/** Whether a settlement is a full city, and its owner has not chosen a job for it this turn. */
export const staysCity = (
  c: { id: string; small?: unknown },
  plans: Readonly<Record<string, { to: RoleId | 'city' }>>,
): boolean => !c.small && (plans[c.id]?.to ?? 'city') === 'city';

/** Gold it takes to turn a small town into a full city. */
export const cityPrice = (era: number, speed: GameState['speed']): number => scaled(40 + 35 * era, speed);

/** The city a small town sends its goods to: the nearest full one. The same rule picks between two just as near. */
export const marketOf = <C extends { at: number }>(
  grid: Grid,
  at: number,
  /** The full cities of its country. */
  cities: readonly C[],
): C | undefined =>
  cities.reduce<C | undefined>((a, b) => {
    if (!a) return b;
    const [near, far] = [distance(grid, b.at, at), distance(grid, a.at, at)];
    return near < far || (near === far && b.at < a.at) ? b : a;
  }, undefined);

/** Soldiers that a country's fort towns feed. */
export const fedByForts = (state: Pick<GameState, 'cities' | 'turn'>, p: Pick<Player, 'seat'>): number =>
  Object.values(state.cities).reduce((sum, c) => {
    const role = c.owner === p.seat ? roleNow(c, state.turn) : null;
    return sum + (role ? (roleDef(role).fort?.soldiers ?? 0) : 0);
  }, 0);

/** A city that makes nothing and could. A small town never does, nor does a city about to become one. */
export const isIdleCity = (view: View, c: ViewCity): boolean =>
  !!c.own && !c.own.making && staysCity(c, view.you.plan.roles);
