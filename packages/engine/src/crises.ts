/**
 * What a crisis means for a country: when it comes, what can be done about it and how it is going. These
 * rules only read the match, so the server, the bots and the app all get the same answers.
 * `turn/crises.ts` changes things as the turn ends.
 */
import { eraEnds } from './ages.ts';
import { hasBuilding } from './content/buildings.ts';
import {
  CRISIS_ERAS,
  CRISIS_TURNS,
  type CrisisEra,
  type CrisisGrade,
  type CrisisKind,
  GRADES,
  GUIDE_TURNS,
  HEALTHY,
  HEALTHY_SHARE,
  OMEN_TURNS,
  PATIENCE,
  WELCOME_PRICE,
  WELCOME_RANGE,
} from './content/crises.ts';
import { AMOUNTS } from './content/dilemmas.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import { distance } from './hex.ts';
import { atWar, scaled } from './rules.ts';
import { type ActionError, type City, type GameState, SEATS, type Unit } from './types.ts';
import { seesUnit, visibleTo } from './vision.ts';

/** How a country is doing. Nobody else is told before the crisis is over, or after. */
export interface Tally {
  /** Cities that fell ill, or peoples who came. */
  all: number;
  /** Those that came through without a death, or were given a home or an escort. */
  good: number;
  /** Help given to others. */
  abroad: number;
}
export const newTally = (): Tally => ({ all: 0, good: 0, abroad: 0 });

export interface Crisis {
  kind: CrisisKind;
  era: CrisisEra;
  /** The first and the last turn whose end it plays out on. */
  starts: number;
  ends: number;
  /** By seat. */
  tally: Tally[];
}
export interface Crises {
  now: Crisis | null;
  past: { kind: CrisisKind; era: CrisisEra; grades: (CrisisGrade | null)[] }[];
}
export const noCrises = (): Crises => ({ now: null, past: [] });

export const spell = ([turns, least]: readonly [number, number], speed: SpeedId): number =>
  Math.max(least, scaled(turns, speed));

/** When the crisis of an era is announced, begins and ends. It is over when the era is. */
export function crisisDates(era: CrisisEra, turnLimit: number, speed: SpeedId) {
  const ends = eraEnds(era, turnLimit);
  const starts = ends - spell(CRISIS_TURNS, speed) + 1;
  return { omen: starts - spell(OMEN_TURNS, speed), starts, ends };
}
/** The era whose crisis is announced on this turn. */
export const crisisDue = (turn: number, turnLimit: number, speed: SpeedId): CrisisEra | undefined =>
  CRISIS_ERAS.find((era) => crisisDates(era, turnLimit, speed).omen === turn);

type At = Pick<GameState, 'crises' | 'turn'>;
/** The crisis that is under way, once it has begun. */
export const underWay = ({ crises, turn }: At, kind: CrisisKind): Crisis | null =>
  crises?.now?.kind === kind && crises.now.starts <= turn ? crises.now : null;

/** Null if nothing happened that could have been handled at all. */
export function crisisGrade({ all, good, abroad }: Tally): CrisisGrade | null {
  if (!all && !abroad) return null;
  const share = all ? (good + abroad) / all : 1;
  return share >= GRADES.well ? 'well' : share >= GRADES.fair ? 'fair' : 'poor';
}

/**
 * For someone who starts afresh with a town after losing their country. What was left of the old country's
 * crisis goes to whoever holds its cities now.
 */
export function leaveCrisis(state: GameState, seat: number): void {
  const now = state.crises?.now;
  if (!now) return;
  for (const c of Object.values(state.cities))
    if (isIll(c) && c.ill!.seat === seat && c.owner !== seat && c.owner < SEATS) {
      c.ill!.seat = c.owner;
      now.tally[c.owner]!.all += 1;
    }
  for (const { folk } of Object.values(state.units)) {
    const holder = folk?.seat === seat ? state.cities[folk.to]?.owner : undefined;
    if (holder === undefined || holder === seat || holder >= SEATS) continue;
    folk!.seat = holder;
    now.tally[holder]!.all += 1;
  }
  now.tally[seat] = newTally();
}

// ---- Plague ----

export const isIll = (city: Pick<City, 'ill'>): boolean => !!city.ill && city.ill.left > 0;

/** Healers at work in a city: beside it or in it, and from a country it is not at war with. */
export const careFor = (state: Pick<GameState, 'units' | 'grid' | 'wars' | 'players'>, city: City): Unit[] =>
  Object.values(state.units).filter(
    (u) =>
      u.type === 'healers' &&
      u.owner < SEATS &&
      distance(state.grid, u.at, city.at) <= 1 &&
      !atWar(state, u.owner, city.owner),
  );

/** How likely a city is to catch it, compared with one that has nothing to keep it healthy. */
export const riskOf = (city: Pick<City, 'buildings'>): number =>
  HEALTHY_SHARE ** HEALTHY.filter((b) => hasBuilding(city.buildings, b)).length;

// ---- Peoples on the move ----

export const welcomePrice = (era: number, speed: SpeedId): number =>
  Math.max(5, Math.round((AMOUNTS.gold[era]! * WELCOME_PRICE * SPEEDS[speed].cost) / 5) * 5);

/** The city of a country that would take in this people, if one is near enough. */
export function hostFor(
  state: Pick<GameState, 'cities' | 'grid'>,
  seat: number,
  at: number,
): City | undefined {
  let best: City | undefined;
  let least = WELCOME_RANGE + 1;
  for (const c of Object.values(state.cities)) {
    const d = c.owner === seat ? distance(state.grid, c.at, at) : least;
    if (d < least) [best, least] = [c, d];
  }
  return best;
}

/** Whether a country could offer this people a home now, going only by what it can see. */
export function checkWelcome(state: GameState, seat: number, unit: string): ActionError | null {
  const u: Unit | undefined = state.units[unit];
  if (!u?.folk || !seesUnit(state, seat, u, visibleTo(state, seat))) return 'not-allowed';
  return hostFor(state, seat, u.at) ? null : 'cannot-reach';
}

/** What anyone who sees a people on the move can tell about them. */
export interface ViewFolk {
  /** Turns until they rise up. They only lose patience once they are where they were going. */
  patience: number;
  waiting: boolean;
  /** Turns beside a soldier until they have been seen safely on. */
  guide: number;
  /** The player's own city that could take them in, and the gold it takes. */
  host?: string;
  price: number;
}
export function folkFor(state: GameState, seat: number, u: Unit): ViewFolk {
  const { waited, guided, stuck } = u.folk!;
  const host = hostFor(state, seat, u.at);
  return {
    patience: Math.max(1, spell(PATIENCE, state.speed) - waited),
    waiting: !!stuck,
    guide: Math.max(1, spell(GUIDE_TURNS, state.speed) - guided),
    ...(host ? { host: host.id } : {}),
    price: welcomePrice(state.crises?.now?.era ?? 0, state.speed),
  };
}

/** What a player is told: the crisis itself is the same for all, and how it goes is only their own. */
export interface ViewCrises {
  now: (Omit<Crisis, 'tally'> & Tally) | null;
  past: { kind: CrisisKind; era: CrisisEra; grade: CrisisGrade | null }[];
}
export function crisesFor({ crises }: GameState, seat: number): ViewCrises | null {
  if (!crises) return null;
  const { now, past } = crises;
  return {
    now: now && {
      kind: now.kind,
      era: now.era,
      starts: now.starts,
      ends: now.ends,
      ...now.tally[seat]!,
    },
    past: past.map(({ kind, era, grades }) => ({ kind, era, grade: grades[seat] ?? null })),
  };
}
