/**
 * What a country has done, and what that brings: a head start on technologies, and personal goals. These rules
 * only read the match, so the server, the bots and the app all get the same answers. `turn/feats.ts` changes
 * things as the turn ends.
 */
import { AIM_IDS, AIMS, type AimDef, type AimId, aimDef, STAGES } from './content/aims.ts';
import { type BuildingId, hasBuilding } from './content/buildings.ts';
import { ERAS } from './content/eras.ts';
import { COUNTED_FEATS, type CountedFeat, type Feat, HEAD_START, TASKS } from './content/feats.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import { TECH_IDS, type TechId } from './content/techs.ts';
import { type ResourceId, resourceDef, terrainDef } from './content/terrain.ts';
import { UNITS, type UnitTypeId, upgradesOf } from './content/units.ts';
import { neighbours } from './hex.ts';
import { canResearch, isMilitary, researchCost } from './rules.ts';
import { sourcesOf } from './supply.ts';
import type { Tree } from './techtree.ts';
import type { GameState, Player } from './types.ts';
import { FRIEND } from './world/towns.ts';

/** A country's own record. Rivals never see any of it. */
export interface Feats {
  /** What it has done since the match began, for whatever nothing else remembers. */
  tally: Partial<Record<CountedFeat, number>>;
  /** Technologies it earned a head start on, and the turn on which it did. */
  starts: Partial<Record<TechId, number>>;
  /** Head starts on technologies that cannot be studied yet. They count once they can. */
  waiting: TechId[];
  /** The last stage of the match in which goals were offered, or -1. */
  stage: number;
  /** Goals to choose from. They stay on offer until the turn on which one was chosen ends. */
  offer: AimId[];
  aim: Aim | null;
}
/** A goal a country has taken on. */
export interface Aim {
  id: AimId;
  /** The turn on which it was chosen. Until that ends, another can be chosen instead. */
  since: number;
  /** What the country had then, and what it needs. */
  from: number;
  to: number;
}
export const newFeats = (): Feats => ({
  tally: {},
  starts: {},
  waiting: [],
  stage: -1,
  offer: [],
  aim: null,
});

/** Looks up how far a country is with any feat. Work it out once and use it for every feat. */
export function featCounter(state: GameState, seat: number): (feat: Feat) => number {
  const p = state.players[seat]!;
  const cities = Object.values(state.cities).filter((c) => c.owner === seat);
  const units = Object.values(state.units).filter((u) => u.owner === seat);
  const land = new Map<string, number>();
  for (const t of state.tiles) if (t.o === seat && t.i) land.set(t.i, (land.get(t.i) ?? 0) + 1);
  const fleet = (domain: 'sea' | 'air') =>
    units.filter((u) => isMilitary(u) && UNITS[u.type].domain === domain && !UNITS[u.type].nuke).length;
  const byWater = (at: number) => neighbours(state.grid, at).some((n) => terrainDef(state.tiles[n]!.t).water);

  return (feat) => {
    const [kind, id] = feat.split(':');
    if (kind === 'land') return land.get(id!) ?? 0;
    if (kind === 'building') return cities.filter((c) => hasBuilding(c.buildings, id as BuildingId)).length;
    if (kind === 'unit') {
      const kinds = [id as UnitTypeId, ...upgradesOf(id as UnitTypeId)];
      return units.filter((u) => kinds.includes(UNITS[u.type].replaces ?? u.type)).length;
    }
    switch (feat) {
      case 'cities':
        return cities.length;
      case 'coasts':
        return cities.filter((c) => byWater(c.at)).length;
      case 'citizens':
        return cities.reduce((sum, c) => sum + c.size, 0);
      case 'metropolis':
        return Math.max(0, ...cities.map((c) => c.size));
      case 'luxuries': {
        const sources = Object.entries(sourcesOf(state, seat)) as [ResourceId, number][];
        return sources.filter(([r, n]) => n > 0 && resourceDef(r).kind === 'luxury').length;
      }
      case 'routes':
        return cities.filter((c) => c.route).length;
      case 'friends':
        return state.towns.filter(
          (t) => t.standing[seat]! >= FRIEND && state.cities[t.city]?.owner === t.owner,
        ).length;
      case 'pacts':
        return state.pacts.filter((x) => x.kind !== 'truce' && x.pair.includes(seat)).length;
      case 'soldiers':
        return units.filter(
          (u) => isMilitary(u) && UNITS[u.type].domain === 'land' && UNITS[u.type].role !== 'recon',
        ).length;
      case 'ships':
        return fleet('sea');
      case 'aircraft':
        return fleet('air');
      case 'wonders':
        return cities.reduce((sum, c) => sum + c.wonders.length, 0);
      case 'treasures':
        return Object.values(state.treasures).filter((t) => t.owner === seat).length;
      case 'explored':
        return p.known.reduce<number>((sum, k) => sum + (k ? 1 : 0), 0);
      case 'neighbours':
        return p.met.length + state.towns.filter((t) => t.met.includes(seat)).length;
      case 'policies':
        return p.society.policies.length;
      case 'people':
        return p.society.met;
      default:
        return p.feats.tally[feat as CountedFeat] ?? 0;
    }
  };
}

/** How many of something it takes at this speed. */
export const scaledCount = (n: number, speed: SpeedId): number =>
  Math.max(1, Math.round(n * SPEEDS[speed].feats));

// ---- Head starts ----

/** The feat that gives a head start on a technology, and how many it takes. Undefined if it has none. */
export function taskOf(tech: TechId, speed: SpeedId): { feat: Feat; n: number } | undefined {
  const task = TASKS[tech];
  return task && { feat: task[0], n: scaledCount(task[1], speed) };
}

/** Science that a feat is worth. */
export const headStart = (tech: TechId, speed: SpeedId): number =>
  Math.round(researchCost(tech, speed) * HEAD_START);

/** Technologies whose feat is still to be done. */
export const openTasks = (p: Pick<Player, 'techs' | 'feats'>): TechId[] =>
  TECH_IDS.filter((t) => TASKS[t] && !p.techs.includes(t) && p.feats.starts[t] === undefined);

/**
 * Adds head starts to the work on every technology that can now be studied. Until then they wait, because
 * work already done on a technology opens it for study.
 */
export function useHeadStarts(p: Player, speed: SpeedId, tree: Tree): void {
  const { feats } = p;
  for (const tech of feats.waiting)
    if (canResearch(p.techs, tech, tree))
      p.progress[tech] = Math.round(((p.progress[tech] ?? 0) + headStart(tech, speed)) * 10) / 10;
  feats.waiting = feats.waiting.filter((t) => !p.techs.includes(t) && !canResearch(p.techs, t, tree));
}

// ---- Personal goals ----

/** The last turn before the calendar reaches an era. */
export const lastBefore = (era: number, turnLimit: number): number =>
  Math.ceil((era * turnLimit) / ERAS.length);
/** The last turn that counts for goals of a stage. */
export const stageEnd = (stage: number, turnLimit: number): number =>
  lastBefore(STAGES[stage]!.to, turnLimit);
/** The stage a turn belongs to, or null in the last era, when there is no time left for another goal. */
export function stageAt(turn: number, turnLimit: number): number | null {
  const at = STAGES.findIndex((_, i) => turn <= stageEnd(i, turnLimit));
  return at < 0 ? null : at;
}
/**
 * The stage for which a country gets goals to choose from as this turn ends, or null. A match that began
 * before there were goals, or a country without a city, may join a stage late. With less than half of it left,
 * it waits for the next one.
 */
export function stageToOffer(d: Feats, turn: number, turnLimit: number): number | null {
  const stage = stageAt(turn + 1, turnLimit);
  if (stage === null || stage <= d.stage) return null;
  const start = stage ? stageEnd(stage - 1, turnLimit) : 0;
  const end = stageEnd(stage, turnLimit);
  return end - turn < (end - start) / 2 ? null : stage;
}
/** The next turn on which goals are offered to a country that has a city and is not working on a goal. */
export function nextOffer(d: Feats, turn: number, turnLimit: number): number | null {
  if (stageToOffer(d, turn, turnLimit) !== null) return turn + 1;
  const stage = STAGES.findIndex((_, i) => i > d.stage && lastBefore(STAGES[i]!.from, turnLimit) >= turn);
  return stage < 0 ? null : lastBefore(STAGES[stage]!.from, turnLimit) + 1;
}

/** What a goal would take if it were chosen now. */
export function aimTarget(id: AimId, stage: number, have: number, speed: SpeedId): number {
  const { more, least }: AimDef = AIMS[id];
  return Math.max(have + scaledCount(more[stage] ?? 0, speed), least ? scaledCount(least, speed) : 0);
}

/** Goals counted from the moment they are chosen, instead of by what the country has. */
export const countsUp = (id: AimId): boolean => (COUNTED_FEATS as Feat[]).includes(aimDef(id).feat);

/** Goals that suit a country now. It only depends on what that country knows. */
export function fittingAims(
  state: GameState,
  seat: number,
  stage: number,
  count: (d: Feat) => number,
): AimId[] {
  const p = state.players[seat]!;
  const done = p.society.honours.map((h) => h.aim);
  const towns = state.towns.filter((t) => t.met.includes(seat) && state.cities[t.city]?.owner === t.owner);
  const fits: Partial<Record<AimId, () => boolean>> = {
    shores: () => count('coasts') > 0,
    patron: () => aimTarget('patron', stage, count('friends'), state.speed) <= towns.length,
    accords: () => p.met.length > 1,
    conquest: () => p.met.length > 0,
    markets: () => p.met.length > 0 || count('cities') > 1,
  };
  return AIM_IDS.filter(
    (id) => aimDef(id).more[stage] != null && !done.includes(id) && (fits[id]?.() ?? true),
  );
}
