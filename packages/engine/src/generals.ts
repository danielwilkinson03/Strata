/**
 * Generals: who they help in battle, whom they lead and how fast an army marches. The rules use this with
 * everyone's real place, and the app and the bots with what each of them can see.
 */

import { PERKS, type PerkDef, type PerkId } from './content/perks.ts';
import { MOVE_PARTS } from './content/roads.ts';
import { terrainDef } from './content/terrain.ts';
import { UNITS, type UnitTypeId } from './content/units.ts';
import { distance, type Grid } from './hex.ts';
import { type Lead, movesOf } from './strength.ts';
import type { GameState, Tile, Unit, View, ViewTile, ViewUnit } from './types.ts';

/** Percent that soldiers near a general gain, in attack and in defence. */
export const LEADERSHIP = 10;
/** How near that is, in tiles. */
export const LEAD_REACH = 2;
/** Soldiers one general can lead as an army. */
export const ARMY_ROOM = 4;
/** How far away a soldier may be when it joins an army. */
export const GATHER_REACH = 3;
/** A general in worse health than this has to recover before leading again. */
export const FIT_TO_LEAD = 50;
/** Health left to a general who was driven off. */
export const ROUTED_HP = 1;
/** Soldiers farther behind than this hurry after their army at their own speed. */
const STRAGGLER = 4;

type Led = { id: string; type: UnitTypeId; owner: number; at: number; hp: number; perks: readonly PerkId[] };
type Skilled = Pick<Led, 'perks'>;

export const isGeneral = (u: { type: UnitTypeId }): boolean => UNITS[u.type].role === 'general';
export const isFit = (u: Pick<Led, 'hp'>): boolean => u.hp >= FIT_TO_LEAD;
/** Whether this kind of unit can be part of an army. */
export const canServe = (u: { type: UnitTypeId }): boolean =>
  UNITS[u.type].kind === 'military' && UNITS[u.type].domain === 'land';

/** How many generals a country may have at once, by its era: one, a second from the Middle Ages, a third from industry on. */
export const generalsAllowed = (era: number): number => Math.min(3, 1 + Math.floor(era / 2));

const sum = (
  g: Skilled,
  key: 'attack' | 'defend' | 'city' | 'reach' | 'room' | 'moves' | 'heals' | 'learns',
) => g.perks.reduce((total, p) => total + ((PERKS[p] as PerkDef).lead?.[key] ?? 0), 0);

export const reachOf = (g: Skilled): number => LEAD_REACH + sum(g, 'reach');
export const roomOf = (g: Skilled): number => ARMY_ROOM + sum(g, 'room');
/** What soldiers near this general gain. */
export const leadOf = (g: Skilled): Lead => ({
  attack: 1 + (LEADERSHIP + sum(g, 'attack')) / 100,
  defend: 1 + (LEADERSHIP + sum(g, 'defend')) / 100,
  city: 1 + sum(g, 'city') / 100,
});

type AnyTile = Tile | ViewTile | null | undefined;

/** The generals who help this soldier where it stands. Nobody leads from the deck of a ship. */
export function generalsNear<T extends Led>(
  grid: Grid,
  u: Pick<Led, 'type' | 'owner' | 'at'>,
  units: readonly T[],
  tile: (at: number) => AnyTile,
): T[] {
  if (!canServe(u)) return [];
  return units.filter(
    (g) =>
      isGeneral(g) &&
      g.owner === u.owner &&
      isFit(g) &&
      distance(grid, g.at, u.at) <= reachOf(g) &&
      !terrainDef(tile(g.at)?.t ?? 'plains').water,
  );
}

/** Two generals do not add up: for each kind of help, the better one counts. */
function best(near: readonly Skilled[]): Lead | undefined {
  if (!near.length) return undefined;
  const all = near.map(leadOf);
  const top = (key: keyof Lead) => Math.max(...all.map((l) => l[key]));
  return { attack: top('attack'), defend: top('defend'), city: top('city') };
}

export const generalsBy = (state: GameState, u: Unit): Unit[] =>
  generalsNear(state.grid, u, Object.values(state.units), (i) => state.tiles[i]);
export const ledBy = (state: GameState, u: Unit): Lead | undefined => best(generalsBy(state, u));

/** For previews. When attacking on foot, a general of one's own who is about to leave does not count. */
export const ledIn = (view: View, u: ViewUnit, onFoot = false): Lead | undefined =>
  best(
    generalsNear(view.grid, u, view.units, (i) => view.tiles[i]).filter(
      (g) => !onFoot || g.order?.do !== 'move' || distance(view.grid, g.order.to, u.at) <= reachOf(g),
    ),
  );

/** How much friends beside a general recover on top, each turn. */
export const careOf = (state: GameState, u: Unit): number =>
  Math.max(0, ...generalsBy(state, u).map((g) => sum(g, 'heals')));
/** Percent more that soldiers near a general learn from a fight. */
export const lessonsOf = (near: readonly Skilled[]): number =>
  Math.max(0, ...near.map((g) => sum(g, 'learns')));

/** Everyone in a general's army, as far as the caller knows. */
export const armyOf = <T extends { army?: string; owner: number }>(
  units: readonly T[],
  g: { id: string; owner: number },
): T[] => units.filter((u) => u.army === g.id && u.owner === g.owner);

/** Whether a soldier leaves it to its general to ask for orders. One who is left idle by a resting army, or far behind, asks itself. */
export const followsGeneral = (view: View, u: ViewUnit): boolean => {
  const g = u.army && view.units.find((o) => o.id === u.army);
  return !!g && (!g.order || (g.order.do === 'move' && keepsUp(view.grid, g, u)));
};

/** Whether a soldier is close enough to its general to march at the army's speed. */
export const keepsUp = (grid: Grid, g: { at: number }, u: { at: number }): boolean =>
  distance(grid, u.at, g.at) < STRAGGLER;

/** How far an army marches in a turn: as far as the slowest soldier who keeps up with the general. */
export function marchOf(grid: Grid, g: Led, army: readonly (Skilled & Pick<Led, 'type' | 'at'>)[]): number {
  const together = army.filter((u) => keepsUp(grid, g, u));
  return Math.min(...(together.length ? together : [g]).map(movesOf)) + sum(g, 'moves');
}

/** Movement points for this turn of everyone who marches with an army. Nobody else is in the answer. */
export function marchSpeeds(state: GameState): Map<string, number> {
  const out = new Map<string, number>();
  const units = Object.values(state.units);
  const marching = (u: Unit) => u.order?.do === 'move' && !!u.order.march;
  for (const g of units) {
    if (!isGeneral(g)) continue;
    const army = armyOf(units, g).filter(marching);
    if (!army.length) continue;
    const pace = marchOf(state.grid, g, army) * MOVE_PARTS;
    if (marching(g)) out.set(g.id, pace);
    for (const u of army) if (keepsUp(state.grid, g, u)) out.set(u.id, pace);
  }
  return out;
}
