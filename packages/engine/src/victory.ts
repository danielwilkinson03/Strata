/** How close each country is to winning. These rules only read the match. */

import { FAIR_VOTES } from './content/fairs.ts';
import { PEOPLE } from './content/people.ts';
import { ON_DISPLAY_RENOWN, PARK_RENOWN, RESIDENT_RENOWN, WONDER_RENOWN } from './content/renown.ts';
import type { TechId } from './content/techs.ts';
import { PROJECT_IDS, PROJECTS, type ProjectId, type VictoryId } from './content/victories.ts';
import { bordersOpen } from './diplomacy.ts';
import { beautyOf, openTo, parkOf } from './parks.ts';
import { atWar, scaled } from './rules.ts';
import { isCollected, treasuresIn } from './society.ts';
import type { GameState } from './types.ts';
import { firstFrom, inRace, ledFriends } from './world/owners.ts';

// ---- Science: the way to Mars ----

/** The next space project, or null once all are done. */
export const nextProject = (done: readonly ProjectId[]): ProjectId | null =>
  PROJECT_IDS.find((id) => !done.includes(id)) ?? null;
export const canStartProject = (
  state: Pick<GameState, 'wins' | 'players' | 'cities'>,
  seat: number,
  id: ProjectId,
): boolean => {
  const p = state.players[seat]!;
  return (
    state.wins.includes('science') &&
    nextProject(p.projects) === id &&
    p.techs.includes(PROJECTS[id].tech) &&
    inRace(state, seat)
  );
};
export const flightTurns = (speed: GameState['speed']): number => scaled(12, speed);

// ---- Culture: renown ----

/** Culture travels once books can be printed. Each later invention carries it further. */
export const RENOWN_TECH: TechId = 'printing-press';
export const RENOWN_BOOSTS: readonly { tech: TechId; percent: number }[] = [
  { tech: 'photography', percent: 30 },
  { tech: 'radio', percent: 60 },
  { tech: 'television', percent: 80 },
  { tech: 'internet', percent: 160 },
];
/** Being the favourite everywhere wins the match only for a country that can reach the whole world. */
export const RENOWN_WIN_TECH: TechId = 'internet';
/** Percentages for how two countries get along. */
export const RENOWN_TIES = { borders: 25, route: 25, government: 15, war: -50 } as const;

/** Renown a country makes each turn, before how well it gets along with whoever hears of it. */
export function renownOf(state: GameState, seat: number): number {
  const { techs } = state.players[seat]!;
  if (!techs.includes(RENOWN_TECH)) return 0;
  let sum = 0;
  for (const c of Object.values(state.cities)) {
    if (c.owner !== seat) continue;
    sum += c.wonders.length * WONDER_RENOWN;
    sum += c.people.filter((id) => PEOPLE[id].kind === 'artist').length * RESIDENT_RENOWN;
    sum += beautyOf(state, openTo(state, parkOf(state, c))) * PARK_RENOWN;
    const shown = treasuresIn(state, c.id);
    for (const t of shown) sum += ON_DISPLAY_RENOWN * (isCollected(t, shown) ? 1.5 : 1);
  }
  const boost = RENOWN_BOOSTS.reduce((n, b) => n + (techs.includes(b.tech) ? b.percent : 0), 100);
  return Math.round(sum * boost) / 100;
}

/** What adds to or takes from a country's renown in one other country, in percent. */
export function renownTies(state: GameState, seat: number, other: number): number {
  let percent = 0;
  if (bordersOpen(state, seat, other)) percent += RENOWN_TIES.borders;
  const linked = Object.values(state.cities).some((c) => {
    const end = c.route ? state.cities[c.route]?.owner : undefined;
    return (c.owner === seat && end === other) || (c.owner === other && end === seat);
  });
  if (linked) percent += RENOWN_TIES.route;
  if (state.players[seat]!.society.government === state.players[other]!.society.government)
    percent += RENOWN_TIES.government;
  if (atWar(state, seat, other)) percent += RENOWN_TIES.war;
  return percent;
}

/** Whether a country's culture is the favourite in another: its renown there has passed all the culture it ever made. */
export const isFavourite = (state: GameState, seat: number, other: number): boolean => {
  const have = state.players[seat]!.society.renown[other] ?? 0;
  return have > 0 && have >= state.players[other]!.society.total;
};

// ---- Diplomacy: the World Council ----

/**
 * The council first meets when four fifths of the expected turns have been played, and then after every
 * twenty-fifth of them, for as long as the match goes on. `n` counts its meetings from 0.
 */
export const councilTurn = (turnLimit: number, n: number): number => Math.round((turnLimit * (20 + n)) / 25);
export const nextCouncil = (state: Pick<GameState, 'wins' | 'turn' | 'turnLimit'>): number | null =>
  state.wins.includes('diplomacy') ? firstFrom((n) => councilTurn(state.turnLimit, n), state.turn) : null;

const COUNTRY_VOTES = 2;
const TOWN_VOTES = 2;
type Votes = Pick<GameState, 'players' | 'towns' | 'cities' | 'wars'>;
/**
 * Every country has two votes, two more for each town that is allied to it or stands by it, and one for each
 * gold medal.
 */
export const votesOf = (state: Votes, seat: number): number =>
  state.players[seat]!.alive
    ? COUNTRY_VOTES +
      TOWN_VOTES * (state.towns.filter((t) => t.ally === seat).length + ledFriends(state, seat).length) +
      FAIR_VOTES * state.players[seat]!.society.medals.filter((m) => m.medal === 'gold').length
    : 0;
/** Votes it takes to be elected: more than 60 in 100 of all there are, used or not. */
export const votesNeeded = (state: Votes): number =>
  Math.floor(state.players.reduce((sum, p) => sum + votesOf(state, p.seat), 0) * 0.6) + 1;

export interface Council {
  /** Who was elected last time, if anyone was. */
  leader: number | null;
  /** The last vote. Everyone may read it. */
  last: { turn: number; votes: { seat: number; to: number | null; count: number }[]; needed: number } | null;
}

/** Countries that have won as this turn ends, and how. `elected` was chosen by the council twice running. */
export function winners(state: GameState, elected: number | null): { seat: number; how: VictoryId }[] {
  const alive = state.players.filter((p) => inRace(state, p.seat));
  const out: { seat: number; how: VictoryId }[] = [];
  for (const p of alive) {
    if (state.wins.includes('science') && p.ship && p.ship.lands <= state.turn)
      out.push({ seat: p.seat, how: 'science' });
    else if (
      state.wins.includes('culture') &&
      alive.length > 1 &&
      p.techs.includes(RENOWN_WIN_TECH) &&
      alive.every((o) => o.seat === p.seat || isFavourite(state, p.seat, o.seat))
    )
      out.push({ seat: p.seat, how: 'culture' });
    else if (elected === p.seat) out.push({ seat: p.seat, how: 'diplomacy' });
  }
  return out;
}
