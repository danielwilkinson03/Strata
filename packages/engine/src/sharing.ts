/**
 * Beliefs that travel: how the beliefs of one country win followers in the cities of others. These rules only
 * read the match, so the server, the bots and the app all get the same answers. Nothing here changes before a
 * turn ends, so it can never give away what someone is planning.
 */
import { inRange, tradeRange } from './cities.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import type { Grid } from './hex.ts';
import { atWar, scaled } from './rules.ts';
import { tradeOpen, tradeOpenIn } from './standing.ts';
import type { City, GameState, View, ViewCity } from './types.ts';
import { isSeat, townOf } from './world/owners.ts';

/** A city shares a country's beliefs once this many in a hundred of its people follow them. Two can. */
export const SHARED_FROM = 40;
/** What each city abroad that shares its beliefs brings a country each turn. */
export const SHARED_GIFT = { gold: 1, culture: 1 } as const;
/** Culture the city itself gains from each country whose beliefs it shares. */
export const HOST_CULTURE = 1;
/** People in a hundred that pilgrims win over. */
export const PILGRIM_SHARE = 30;

const pace = (n: number, speed: SpeedId): number => n / SPEEDS[speed].cost;
/** People in a hundred that the traders on one route win over each turn, both ways. */
export const routeSpread = (beliefs: number, speed: SpeedId): number =>
  beliefs ? pace(1 + beliefs / 2, speed) : 0;
/** People in a hundred who drift away each turn while no traders come. */
export const fadeOf = (speed: SpeedId): number => pace(1, speed);
/** Faith that a journey takes. */
export const pilgrimCost = (era: number, speed: SpeedId): number => scaled(30 + 15 * era, speed);

type Followed = Pick<City, 'followers' | 'owner'>;
/** Foreign countries whose beliefs a city shares. */
export const sharedIn = (city: Followed): number[] =>
  Object.entries(city.followers).flatMap(([seat, share]) =>
    Number(seat) !== city.owner && share! >= SHARED_FROM ? [Number(seat)] : [],
  );

/** Whether people travel freely between a country and whoever owns a city: not in war or under an embargo. */
export const mayVisit = (state: GameState, seat: number, owner: number): boolean =>
  !atWar(state, seat, owner) &&
  (isSeat(owner) ? tradeOpen(state, seat, owner) : !!townOf(state, owner)?.met.includes(seat));

/** Whether a city brings this country something for sharing its beliefs. */
export const sharesWith = (state: GameState, seat: number, city: City): boolean =>
  city.owner !== seat && (city.followers[seat] ?? 0) >= SHARED_FROM && mayVisit(state, seat, city.owner);

/** Whether pilgrims can get there. They travel as far as traders do. */
export const pilgrimsReach = (
  grid: Grid,
  homes: readonly number[],
  to: number,
  techs: View['you']['techs'],
) => homes.some((at) => inRange(grid, at, to, tradeRange(techs)));

/** Every city this player could send pilgrims to, from what they know. */
export function pilgrimGoals(view: View): ViewCity[] {
  if (!view.you.society.beliefs.length) return [];
  const homes = view.cities.filter((c) => c.own).map((c) => c.at);
  const open = (owner: number) =>
    isSeat(owner)
      ? !view.players[owner]!.atWar && tradeOpenIn(view, view.seat, owner)
      : view.towns.some((t) => t.owner === owner && !t.atWar);
  return view.cities.filter(
    (c) => !c.own && open(c.owner) && pilgrimsReach(view.grid, homes, c.at, view.you.techs),
  );
}
/** How many in a hundred there follow this player's beliefs. */
export const shareIn = (view: Pick<View, 'seat'>, city: Pick<ViewCity, 'followers'>): number =>
  city.followers?.find((f) => f.seat === view.seat)?.share ?? 0;
