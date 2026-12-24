/**
 * Roads and railways. A tile keeps the best one it has as a number, its grade: 1 for a road, 2 for a
 * railway. Zero means open country.
 */
import type { TechId } from './techs.ts';

/** Entering open ground costs this much of a move. Everything finer is counted in these parts. */
export const MOVE_PARTS = 10;

export interface RoadDef {
  name: string;
  tech: TechId;
  /** Turns a Worker needs for each tile, at standard speed. */
  turns: number;
  /** Parts of a move it takes to go one tile along it, whatever the land. */
  parts: number;
  /** Percent added to what a trade route brings in when it can follow one all the way. */
  trade: number;
  story: string;
  sources: readonly string[];
}
export type RoadId = 'road' | 'railway';
export const ROADS: Record<RoadId, RoadDef> = {
  road: {
    name: 'Road',
    tech: 'roads',
    turns: 2,
    parts: 5,
    trade: 15,
    story:
      'The Appian Way dates to 312 BC. At its height the Roman network ran for more than 400,000 kilometres, of which about 80,500 were paved with stone.',
    sources: ['https://en.wikipedia.org/wiki/Roman_roads'],
  },
  railway: {
    name: 'Railway',
    tech: 'railways',
    turns: 3,
    parts: 2,
    trade: 30,
    story:
      "The Stockton and Darlington Railway opened in England on 27 September 1825. It was the world's first public railway to use steam locomotives.",
    sources: ['https://en.wikipedia.org/wiki/Stockton_and_Darlington_Railway'],
  },
};
export type RoadGrade = 1 | 2;
export const ROAD_IDS: readonly RoadId[] = ['road', 'railway'];
export const roadOf = (grade: RoadGrade): RoadId => ROAD_IDS[grade - 1]!;
export const gradeOf = (id: RoadId): RoadGrade => (id === 'road' ? 1 : 2);

/** Traders pave one tile of their way each time this many turns pass, at standard speed. */
export const TRADERS_PAVE = 2;

/** The best that people with these technologies can build, or 0 if they cannot build any. */
export const bestRoad = (techs: readonly TechId[]): RoadGrade | 0 =>
  techs.includes(ROADS.railway.tech) ? 2 : techs.includes(ROADS.road.tech) ? 1 : 0;
