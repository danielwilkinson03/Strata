/**
 * Who can own a unit, a city or land. Seats 0 to 4 are the countries people and bots play. Raiders and
 * independent towns belong to the world itself: they have no `Player` entry, so check `isSeat` before
 * looking one up.
 */
import { CIVS } from '../content/civs.ts';
import type { Effects } from '../content/effects.ts';
import { ERAS } from '../content/eras.ts';
import { TECH_IDS, type TechId, techDef } from '../content/techs.ts';
import { TOWNS, type TownId } from '../content/towns.ts';
import { atWar } from '../rules.ts';
import type { GameState, Player, Town, View } from '../types.ts';

/** All raiders fight as one. They are at war with every country, always, and leave towns alone. */
export const RAIDERS = 100;
/** The first town. The rest count up from here. */
export const FIRST_TOWN = 101;

export const isSeat = (owner: number): boolean => owner < RAIDERS;
export const isTown = (owner: number): boolean => owner >= FIRST_TOWN;

export const townOf = (state: Pick<GameState, 'towns'>, owner: number): Town | undefined =>
  state.towns.find((t) => t.owner === owner);

/** The town a player leads, for as long as they hold it. They may have lost it and live on in other cities. */
export const ledTown = (state: Pick<GameState, 'cities'>, p: Pick<Player, 'seat' | 'leads'>): Led | null =>
  p.leads && state.cities[p.leads.city]?.owner === p.seat ? p.leads : null;
type Led = NonNullable<Player['leads']>;

/** Towns led by a player that stand by this country. */
export const ledFriends = (
  state: Pick<GameState, 'players' | 'cities' | 'wars'>,
  seat: number,
): { town: TownId; city: string }[] =>
  state.players.flatMap((p) => {
    const led = p.alive ? ledTown(state, p) : null;
    return led?.friend === seat && !atWar(state, p.seat, seat) ? [led] : [];
  });

/** What a country gets from the towns allied to it, whether they rule themselves or a player leads them. */
export const allyEffects = (
  state: Pick<GameState, 'towns' | 'cities' | 'players' | 'wars'>,
  seat: number,
): Effects[] =>
  [
    ...state.towns.filter((t) => t.ally === seat && state.cities[t.city]?.owner === t.owner).map((t) => t.id),
    ...ledFriends(state, seat).map((f) => f.town),
  ].map((id) => TOWNS[id].ally.effects);

/** Cities with which someone who leads a town is a country again. */
export const COUNTRY_AGAIN = 3;
/**
 * Whether a seat can win the match. Someone who took over a town cannot, until it has grown into a country, or
 * the same few towns would stand between the others and every victory.
 */
export const inRace = (state: Pick<GameState, 'players' | 'cities'>, seat: number): boolean => {
  const p = state.players[seat]!;
  if (!p.alive || !p.leads) return p.alive;
  return Object.values(state.cities).filter((c) => c.owner === seat).length >= COUNTRY_AGAIN;
};

/**
 * The era an average country is in by now. Raiders and towns keep up with the calendar instead of with real
 * players, because their weapons would otherwise give away how far a hidden rival has got.
 */
export const calendarEra = (turn: number, turnLimit: number): number =>
  Math.min(ERAS.length - 1, Math.floor(((turn - 1) / turnLimit) * ERAS.length));

/** The first of a row of dates that goes on for ever, such as council meetings, that is not before `turn`. */
export function firstFrom(date: (n: number) => number, turn: number): number {
  let n = 0;
  while (date(n) < turn) n++;
  return date(n);
}

const byEra = ERAS.map((_, era) => TECH_IDS.filter((t) => techDef(t).era < era));

/** The technologies behind an owner's units. The world always knows everything from before the current era. */
export const techsOf = (
  state: Pick<GameState, 'players' | 'turn' | 'turnLimit'>,
  owner: number,
): readonly TechId[] =>
  isSeat(owner) ? state.players[owner]!.techs : byEra[calendarEra(state.turn, state.turnLimit)]!;

export interface OwnerLook {
  /** As it reads in a sentence: "Ann (Egypt)", "Raiders", "Samarkand". */
  name: string;
  /** Main colour, then accent. */
  colours: readonly [string, string];
}
/** How to name and colour any owner on a player's screen. */
export function ownerLook(view: Pick<View, 'players' | 'towns'>, owner: number): OwnerLook {
  if (isSeat(owner)) {
    const p = view.players[owner]!;
    return {
      name: `${p.name} (${p.leads ? TOWNS[p.leads].name : CIVS[p.civ].name})`,
      colours: CIVS[p.civ].colours,
    };
  }
  if (!isTown(owner)) return { name: 'Raiders', colours: ['#2b2b30', '#e0533d'] };
  const town = view.towns.find((t) => t.owner === owner);
  return { name: town ? TOWNS[town.id].name : 'An independent town', colours: ['#e8e3d6', '#3b4652'] };
}

/** Whether this player may attack the owner's units and cities now. */
export const hostile = (view: Pick<View, 'players' | 'towns'>, owner: number): boolean =>
  isSeat(owner)
    ? view.players[owner]!.atWar
    : !isTown(owner) || !!view.towns.find((t) => t.owner === owner)?.atWar;
