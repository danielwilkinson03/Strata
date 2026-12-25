/**
 * How a country is run: its government, policies, beliefs, great people and treasures. These rules only read
 * the match, so the server, the bots and the app all get the same answers.
 */
import { ageEffects, type CountryAge, newAge } from './ages.ts';
import { type AimId, aimReward } from './content/aims.ts';
import { BELIEF_IDS, BELIEFS, type BeliefId } from './content/beliefs.ts';
import { BUILDINGS } from './content/buildings.ts';
import type { CivId } from './content/civs.ts';
import { type Effects, sumEffects, type Totals } from './content/effects.ts';
import { FAIR_PRIZES, FAIRS } from './content/fairs.ts';
import { GOVERNMENT_IDS, GOVERNMENTS, type GovernmentId } from './content/governments.ts';
import { PEOPLE, PERSON_KIND_IDS, PERSON_KINDS, type PersonId, type PersonKind } from './content/people.ts';
import { POLICIES, POLICY_IDS, type PolicyId } from './content/policies.ts';
import { type Might, powerEffects } from './content/power.ts';
import type { RulerId } from './content/rulers.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import { ABILITIES } from './content/strengths.ts';
import type { TechId } from './content/techs.ts';
import { addYields, noYields, type Yields } from './content/terrain.ts';
import { TREASURES, type TreasureId } from './content/treasures.ts';
import { type Boon, boonEffects, boonsOn } from './dilemmas.ts';
import type { FairWin } from './fairs.ts';
import { nextSuccession, type Reign, reignEffects } from './rulers.ts';
import type { City, GameState, View } from './types.ts';

/** What to do with a great person: settle in a city for good, or give everything at once. */
export type PersonUse = { do: 'settle'; city: string } | { do: 'gift'; city: string | null };

export interface Society {
  /** Culture saved towards the next policy, and faith towards the next belief. */
  culture: number;
  faith: number;
  /** All culture ever made. */
  total: number;
  /** Renown gathered in each other country, by seat. */
  renown: number[];
  government: GovernmentId;
  /** The first turn on which the government's own strengths count. A change takes time to settle in. */
  settled: number;
  /** The government to change to when the turn ends. */
  next: GovernmentId | null;
  /** Every policy learned, oldest first. */
  policies: PolicyId[];
  /** Those in force. */
  active: PolicyId[];
  /** Those the player wants in force. Followed when the turn ends. */
  chosen: PolicyId[];
  /** The policy to learn once there is enough culture, and the belief once there is enough faith. */
  goal: PolicyId | null;
  beliefs: BeliefId[];
  belief: BeliefId | null;
  /** Points towards the next great person of each kind. */
  points: Record<PersonKind, number>;
  /** Great people who have come so far. */
  met: number;
  /** Great people waiting to be told what to do. */
  guests: { id: PersonId; use: PersonUse | null }[];
  /** Personal goals reached, oldest first. */
  honours: Honour[];
  /** Everyone who has led the country in this match. The last one does now. */
  reigns: Reign[];
  /** What answers to moments from history and crises brought, for as long as it lasts. */
  boons: Boon[];
  /** Who the player wants to follow. Nobody else is told. */
  heir: RulerId | null;
  /** The age the country is in. */
  age: CountryAge;
  /** Medals won at World's Fairs and Olympic Games, oldest first. */
  medals: FairWin[];
  /** How strong the country is in this era. Null in a match without realistic power. */
  power: Might | null;
}
/** A goal reached. Its reward lasts for the rest of the match. */
export interface Honour {
  aim: AimId;
  /** The stage of the match it belonged to, which sets the size of the reward. */
  stage: number;
  turn: number;
}

export const newSociety = (): Society => ({
  culture: 0,
  faith: 0,
  total: 0,
  renown: [0, 0, 0, 0, 0],
  government: 'chiefdom',
  settled: 1,
  next: null,
  policies: [],
  active: [],
  chosen: [],
  goal: null,
  beliefs: [],
  belief: null,
  points: { scientist: 0, engineer: 0, merchant: 0, artist: 0, commander: 0 },
  met: 0,
  guests: [],
  honours: [],
  reigns: [],
  boons: [],
  heir: null,
  age: newAge(),
  medals: [],
  power: null,
});

const scaled = (n: number, speed: SpeedId): number => Math.max(1, Math.round(n * SPEEDS[speed].cost));
const knows = (techs: readonly TechId[], t: TechId | undefined): boolean => !t || techs.includes(t);

// ---- Government, policies and beliefs ----

/** Turns before a new government's own strengths count. Policies keep working all the while. */
export const settlingTurns = (speed: SpeedId): number => scaled(6, speed);

/** Turns before a succession on which players are told that it is near. */
export const heirNotice = (speed: SpeedId): number => scaled(5, speed);
/** Whether a new ruler comes soon and the player has not chosen one. Until then it can wait. */
export function heirNeeded(view: Pick<View, 'turn' | 'turnLimit' | 'speed' | 'you'>): boolean {
  const next = nextSuccession(view.turn, view.turnLimit);
  return next !== null && next - view.turn < heirNotice(view.speed) && !view.you.society.heir;
}

export const MOST_BELIEFS = 4;
/** Culture for the next policy after learning this many, and faith for the next belief. */
export const policyCost = (learned: number, speed: SpeedId): number =>
  scaled(15 + 20 * learned ** 1.75, speed);
export const beliefCost = (held: number, speed: SpeedId): number => scaled(25 + 130 * held ** 1.6, speed);

export const governmentOptions = (techs: readonly TechId[], now: GovernmentId): GovernmentId[] =>
  GOVERNMENT_IDS.filter((g) => g !== now && knows(techs, GOVERNMENTS[g].tech));
export const policyOptions = (techs: readonly TechId[], learned: readonly PolicyId[]): PolicyId[] =>
  POLICY_IDS.filter((id) => !learned.includes(id) && techs.includes(POLICIES[id].tech));
export const beliefOptions = (held: readonly BeliefId[]): BeliefId[] =>
  held.length >= MOST_BELIEFS ? [] : BELIEF_IDS.filter((id) => !held.includes(id));

/** What decides how a country is run. */
export interface Run {
  civ: CivId;
  society: Pick<
    Society,
    | 'government'
    | 'settled'
    | 'active'
    | 'beliefs'
    | 'honours'
    | 'medals'
    | 'reigns'
    | 'age'
    | 'boons'
    | 'power'
  >;
}

/** Everything at work in a country on this turn. */
export function effectsOf(
  { society: s, civ }: Run,
  turn: number,
  /** From allied towns: see `allyEffects`. */
  allies: readonly Effects[],
): Totals {
  const all: Effects[] = [
    ABILITIES[civ].effects,
    ...allies,
    ...s.active.map((id) => POLICIES[id].effects),
    ...s.beliefs.map((id) => BELIEFS[id].effects),
    ...s.honours.map((h) => aimReward(h.aim, h.stage)),
    ...s.reigns.slice(-1).map(reignEffects),
    ...ageEffects(s.age),
    ...boonsOn(s.boons, turn).map(boonEffects),
    ...s.medals.filter((x) => turn <= x.until).map((x) => FAIR_PRIZES[FAIRS[x.fair].kind][x.medal]),
    ...(s.power ? [powerEffects(s.power)] : []),
  ];
  if (turn >= s.settled) all.push(GOVERNMENTS[s.government].effects);
  return sumEffects(all);
}

/** The part of `effectsOf` that every look at a city needs. */
export function defenceOf({ society: s, civ }: Run, turn: number, allies: readonly Effects[]): number {
  let sum = ABILITIES[civ].effects.defence ?? 0;
  for (const e of allies) sum += e.defence ?? 0;
  if (turn >= s.settled) sum += GOVERNMENTS[s.government].effects.defence ?? 0;
  for (const id of s.active) sum += POLICIES[id].effects.defence ?? 0;
  for (const id of s.beliefs) sum += BELIEFS[id].effects.defence ?? 0;
  for (const h of s.honours) sum += aimReward(h.aim, h.stage).defence ?? 0;
  for (const r of s.reigns.slice(-1)) sum += reignEffects(r).defence ?? 0;
  for (const e of ageEffects(s.age)) sum += e.defence ?? 0;
  for (const b of boonsOn(s.boons, turn)) sum += boonEffects(b).defence ?? 0;
  return sum;
}

export const faithOf = (city: Pick<City, 'buildings'>): number =>
  city.buildings.reduce((sum, b) => sum + (BUILDINGS[b].faith ?? 0), 0);

// ---- Great people ----

/** Points for the next great person, after this many have come. */
export const personCost = (met: number, speed: SpeedId): number => scaled(25 + 30 * met ** 1.4, speed);
/** Points a turn from each citizen with a job and each building that trains soldiers, and from a battle won. */
export const JOB_POINTS = 1;
export const SCHOOL_POINTS = 0.5;
export const BATTLE_POINTS = 4;

/** What a great person gives when they give it all at once, by the era of the country. */
export function personGift(
  kind: PersonKind,
  era: number,
  speed: SpeedId,
): { science?: number; production?: number; gold?: number; health?: number; xp?: number } {
  switch (kind) {
    case 'scientist':
      return { science: scaled(30 + 25 * (era + 1) ** 1.8, speed) };
    case 'engineer':
      return { production: scaled(60 + 40 * (era + 1) ** 1.5, speed) };
    case 'merchant':
      return { gold: scaled(100 + 80 * era, speed) };
    case 'commander':
      return { health: 100, xp: 10 };
    case 'artist':
      return {};
  }
}

/** What settled people make for their city, and what they add to its percentages. */
export function residentYields(people: readonly PersonId[]): { yields: Yields; percent: Yields } {
  const out = { yields: noYields(), percent: noYields() };
  for (const id of people) {
    const { settle } = PERSON_KINDS[PEOPLE[id].kind];
    addYields(out.yields, settle.yields);
    addYields(out.percent, settle.percent);
  }
  return out;
}
export const residentDefence = (people: readonly PersonId[]): number =>
  people.reduce((sum, id) => sum + (PERSON_KINDS[PEOPLE[id].kind].settle.defence ?? 0), 0);

/** The kind that is closest to a new great person. Ties go to the first in the list. */
export const nearestKind = (points: Record<PersonKind, number>): PersonKind =>
  PERSON_KIND_IDS.reduce((a, b) => (points[b] > points[a] ? b : a));

// ---- Treasures ----

/** The technology that teaches people to look for what is buried. */
export const DIG_TECH: TechId = 'scientific-method';
export const digTurns = (speed: SpeedId): number => scaled(5, speed);

export const treasureRoom = (city: Pick<City, 'buildings' | 'capital'>): number =>
  city.buildings.reduce((sum, b) => sum + (BUILDINGS[b].displays ?? 0), 0) + (city.capital ? 1 : 0);
export const treasuresIn = (state: Pick<GameState, 'treasures'>, city: string): TreasureId[] =>
  (Object.keys(state.treasures) as TreasureId[]).filter((id) => state.treasures[id]!.city === city);

/** What each treasure on display gives, before policies and beliefs. */
export const ON_DISPLAY = { culture: 4, gold: 2 } as const;
/** This many from one age make a collection, and each piece in it gives half as much again. */
export const COLLECTION = 3;
const COLLECTED = 1.5;

export const isCollected = (id: TreasureId, together: readonly TreasureId[]): boolean =>
  together.filter((t) => TREASURES[t].age === TREASURES[id].age).length >= COLLECTION;

/** What a city's treasures make, before the city's percentages. `bonus` is extra culture for each. */
export function displayYields(together: readonly TreasureId[], bonus: number): Partial<Yields> {
  let culture = 0;
  let gold = 0;
  for (const id of together) {
    const share = isCollected(id, together) ? COLLECTED : 1;
    culture += (ON_DISPLAY.culture + bonus) * share;
    gold += ON_DISPLAY.gold * share;
  }
  return { culture, gold };
}
