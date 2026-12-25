/**
 * Treaties, deals and spies between countries. These rules only read the match, so the server, the bots and
 * the app all get the same answers.
 */
import type { BuildingId } from './content/buildings.ts';
import { MISSIONS, type MissionId, SPY_TECHS } from './content/missions.ts';
import { PACTS, type PactId } from './content/pacts.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import type { TechId } from './content/techs.ts';
import type { ResourceId, Yields } from './content/terrain.ts';
import type { TreasureId } from './content/treasures.ts';
import type { VowKey } from './content/vows.ts';
import type { GameState, Item } from './types.ts';

const scaled = (n: number, speed: SpeedId): number => Math.max(1, Math.round(n * SPEEDS[speed].cost));

// ---- Treaties ----

/** A treaty between two countries. A truce cannot be asked for: it follows every peace. */
export type Bond = Exclude<PactId, 'peace'> | 'truce';
export interface Pact {
  kind: Bond;
  /** The lower seat first. */
  pair: [number, number];
  since: number;
  /** The turn whose end it stops at. Left out while nobody has asked to end it. */
  until?: number;
}

type Pacts = Pick<GameState, 'pacts'>;
export const pactBetween = (s: Pacts, a: number, b: number, kind: Bond): Pact | undefined =>
  s.pacts.find((p) => p.kind === kind && p.pair[0] === Math.min(a, b) && p.pair[1] === Math.max(a, b));
export const partnersOf = (s: Pacts, seat: number, kind: Bond): number[] =>
  s.pacts.flatMap((p) =>
    p.kind !== kind || !p.pair.includes(seat) ? [] : [p.pair[0] === seat ? p.pair[1] : p.pair[0]],
  );
export const allied = (s: Pacts, a: number, b: number): boolean => !!pactBetween(s, a, b, 'alliance');
/** Whether units of two countries at peace may cross each other's land. */
export const bordersOpen = (s: Pacts, a: number, b: number): boolean =>
  allied(s, a, b) || !!pactBetween(s, a, b, 'borders');

/** Turns between asking to end a treaty and its end, so nobody is stranded or betrayed overnight. */
export const noticeTurns = (speed: SpeedId): number => scaled(5, speed);
export const truceTurns = (speed: SpeedId): number => scaled(10, speed);

// ---- Deals ----

export interface Terms {
  /** Paid at once. */
  gold: number;
  /** Gold each turn for as long as the deal runs. */
  income: number;
  /** One source of each, for as long as the deal runs. */
  resources: ResourceId[];
  /** Handed over for good. */
  treasures: TreasureId[];
  /** Handed over for good, by city id. Only in a deal that ends a war. */
  cities: string[];
  /** Promises, for as long as the deal runs. */
  vows: VowKey[];
}
/** What one country offers another. `give` and `take` are seen from the one who offers it. */
export interface Deal {
  give: Terms;
  take: Terms;
  pacts: PactId[];
}
export const noTerms = (): Terms => ({
  gold: 0,
  income: 0,
  resources: [],
  treasures: [],
  cities: [],
  vows: [],
});
/** The most cities one side can hand over in a deal. */
export const MOST_CEDED = 3;
export const isEmptyDeal = (d: Deal): boolean =>
  !d.pacts.length &&
  [d.give, d.take].every(
    (t) =>
      !t.gold &&
      !t.income &&
      !t.resources.length &&
      !t.treasures.length &&
      !t.cities.length &&
      !t.vows.length,
  );

/** A part of a deal that goes on for a number of turns. */
export interface Flow {
  from: number;
  to: number;
  gold?: number;
  resource?: ResourceId;
  since: number;
  /** The last turn it is delivered on. */
  until: number;
}
/** Turns that gold by the turn, resources and promises run for. */
export const dealTurns = (speed: SpeedId): number => scaled(30, speed);

/** Gold a country gains or loses each turn through its deals. */
export const dealIncome = (s: Pick<GameState, 'flows'>, seat: number): number =>
  s.flows.reduce((sum, f) => sum + (f.to === seat ? 1 : f.from === seat ? -1 : 0) * (f.gold ?? 0), 0);

/** Whether a country knows enough to sign this. */
export const knowsPact = (techs: readonly TechId[], id: PactId): boolean =>
  !PACTS[id].tech || techs.includes(PACTS[id].tech);

// ---- Spies ----

export interface Spy {
  id: string;
  /** Grows with each success, up to 2. */
  skill: number;
  /** Where the spy is, or null at home. */
  city: string | null;
  mission: MissionId | null;
  /** The turn whose end finishes the mission, or null if it goes on. */
  due: number | null;
  /** What to do from the end of this turn on. */
  next: { city: string; mission: MissionId } | 'home' | null;
  /** What the spy saw of a rival city as the last turn ended. What its owner chose since then stays secret. */
  report: SpyReport | null;
  /** Caught, and held in this city by this seat. Someone takes their place at the end of turn `until`. */
  held?: { city: string; by: number; until: number };
}
/** What a spy reports about a city. */
export interface SpyReport {
  making: Item | null;
  done: number;
  cost: number;
  buildings: BuildingId[];
  yields: Yields;
  /** Treasures on display, which another mission could take. */
  treasures: TreasureId[];
}
export const MOST_SKILL = 2;
export const spiesAllowed = (techs: readonly TechId[]): number =>
  SPY_TECHS.filter((t) => techs.includes(t)).length;
export const missionTurns = (id: MissionId, speed: SpeedId): number | null => {
  const { turns } = MISSIONS[id];
  return turns === null ? null : scaled(turns, speed);
};
/** Turns before someone replaces a spy who was caught. Until then, another spy can free them. */
export const recruitTurns = (speed: SpeedId): number => scaled(12, speed);
/** Whether a rescue that begins now would be done before someone takes the place of a spy who is held. */
export const rescueInTime = (spy: Pick<Spy, 'held'>, turn: number, speed: SpeedId): boolean =>
  !!spy.held && turn + missionTurns('rescue', speed)! <= spy.held.until;
/** What a good spy adds to the chance of success, and what a guard takes away. */
export const SKILL_ODDS = 10;
export const GUARD_ODDS = 35;
/**
 * Chance in a hundred that a mission works. A player is told this without the guard and the watchful governor
 * (`vigilance`), which are hidden.
 */
export const missionOdds = (id: MissionId, skill: number, guarded: boolean, vigilance = 0): number =>
  Math.max(5, Math.min(95, MISSIONS[id].odds + skill * SKILL_ODDS - (guarded ? GUARD_ODDS : 0) - vigilance));
/** Standing a spy wins with a town. */
export const SWAY = 20;
