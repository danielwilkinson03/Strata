/** Rules that whoever makes a match can change. All of them hold for everyone in it, and never change once it starts. */
import type { BuildingId } from './buildings.ts';
import { ERAS } from './eras.ts';
import type { World } from './maps.ts';

export interface MatchRules {
  /** The era the match starts in, as an index into ERAS. */
  era: number;
  /** Whether nuclear weapons can be made. */
  nukes: boolean;
  /** Many more raiders. */
  raiders: boolean;
  /** Technologies of each era trade places in the tree. */
  shuffled: boolean;
  /** Earth only: every country starts where it really lay. */
  homes: boolean;
  /** Earth only: countries are as strong in each era as they really were. Not fair, and not meant to be. */
  power: boolean;
  /** Plagues and peoples on the move at the end of some eras. */
  crises: boolean;
}
export const DEFAULT_RULES: MatchRules = {
  era: 0,
  nukes: true,
  raiders: false,
  shuffled: false,
  homes: false,
  power: false,
  crises: true,
};

/** Turns the choices made for a match into rules that fit its map. */
export const fitRules = (rules: MatchRules, world: World): MatchRules =>
  world.type === 'earth' ? { ...rules } : { ...rules, homes: false, power: false };

/** Checks rules that came from an app. Null if they are not ones we know. */
export function parseRules(v: unknown): MatchRules | null {
  if (typeof v !== 'object' || v === null) return null;
  const { era, nukes, raiders, shuffled, homes, power, crises } = v as Record<string, unknown>;
  if (typeof era !== 'number' || !Number.isInteger(era) || era < 0 || era > LAST_START) return null;
  if (typeof nukes !== 'boolean' || typeof raiders !== 'boolean' || typeof shuffled !== 'boolean')
    return null;
  if (typeof homes !== 'boolean' || typeof power !== 'boolean' || typeof crises !== 'boolean') return null;
  return { era, nukes, raiders, shuffled, homes, power, crises };
}

/** What everyone has when a match starts in a later era. Gold is at standard speed. */
export interface LateStart {
  settlers: number;
  workers: number;
  /** Soldiers of the time, besides a Scout. */
  soldiers: number;
  gold: number;
  /** Policies and beliefs that the culture and faith to begin with are enough for. */
  policies: number;
  beliefs: number;
  /** How large every new city is, and what stands in it from the first day. */
  size: number;
  buildings: readonly BuildingId[];
}
const TOWN: readonly BuildingId[] = ['monument', 'granary', 'library'];
const OLD_TOWN: readonly BuildingId[] = [...TOWN, 'walls', 'market', 'aqueduct'];
const TRADE_CITY: readonly BuildingId[] = [...OLD_TOWN, 'courthouse', 'workshop', 'university'];
export const LATE_STARTS: readonly LateStart[] = [
  { settlers: 1, workers: 0, soldiers: 1, gold: 20, policies: 0, beliefs: 0, size: 1, buildings: [] },
  {
    settlers: 2,
    workers: 1,
    soldiers: 2,
    gold: 100,
    policies: 2,
    beliefs: 1,
    size: 2,
    buildings: ['monument', 'granary'],
  },
  { settlers: 3, workers: 2, soldiers: 3, gold: 250, policies: 4, beliefs: 1, size: 3, buildings: TOWN },
  { settlers: 4, workers: 3, soldiers: 4, gold: 450, policies: 6, beliefs: 2, size: 4, buildings: OLD_TOWN },
  {
    settlers: 5,
    workers: 4,
    soldiers: 5,
    gold: 800,
    policies: 8,
    beliefs: 2,
    size: 6,
    buildings: TRADE_CITY,
  },
  {
    settlers: 5,
    workers: 5,
    soldiers: 6,
    gold: 1300,
    policies: 10,
    beliefs: 3,
    size: 7,
    buildings: [...TRADE_CITY, 'bank', 'public-school', 'factory'],
  },
];
/** The latest era a match can start in. Any later, and there would be little left to play. */
export const LAST_START = LATE_STARTS.length - 1;

/**
 * The turn a match begins on. One that starts in a later era skips the turns of the earlier ones, so everything
 * that follows the calendar comes when it always does.
 */
export const firstTurn = (rules: Pick<MatchRules, 'era'>, turnLimit: number): number =>
  Math.ceil((rules.era * turnLimit) / ERAS.length) + 1;
/** How many turns of a match have been played before this one. */
export const turnsPlayed = (s: { turn: number; turnLimit: number; rules: Pick<MatchRules, 'era'> }): number =>
  s.turn - firstTurn(s.rules, s.turnLimit);

/** Nobody counts on more than this share of the expected turns still to come. */
export const FORESIGHT = 0.22;
/** How many turns to count on. Nobody knows when a match ends, so there are always some. */
export const turnsAhead = (s: { turn: number; turnLimit: number }): number =>
  Math.max(s.turnLimit - s.turn, Math.round(s.turnLimit * FORESIGHT));

/** Whoever starts in a later era begins with a government of the time, and does not wait for it on the first turn. */
export const governsAtOnce = (s: Parameters<typeof turnsPlayed>[0]): boolean =>
  s.rules.era > 0 && turnsPlayed(s) === 0;

/** With more raiders: how many more camps there are, and what share of the usual time things take. */
export const MORE_RAIDERS = { camps: 1.5, perCamp: 1, pace: 0.6, calm: 0.6 } as const;
