/** What a city makes after its current item, chosen beforehand by its owner. */
import { BUILDING_IDS, BUILDINGS } from './content/buildings.ts';
import { UNITS } from './content/units.ts';
import { canMake, parseItem, replacementFor } from './rules.ts';
import type { City, GameState, Item } from './types.ts';

/** The most a city's list can hold. */
export const LIST_LIMIT = 8;

/** Cities make as many units as they like, but only one of anything else. */
const isUnit = (item: Item): boolean => !!parseItem(item).unit;

/** Whether an item may join a list after `before`, counting on everything ahead of it being finished. */
export function canList(state: GameState, city: City, item: Item, before: readonly Item[]): boolean {
  const ahead = city.making ? [city.making, ...before] : before;
  if (!isUnit(item) && ahead.includes(item)) return false;
  const buildings = [...city.buildings, ...ahead.flatMap((i) => parseItem(i).building ?? [])];
  // A city too small for a Settler today may well have grown by the time its turn comes.
  return canMake(state, { ...city, buildings, size: Number.POSITIVE_INFINITY }, item);
}

/** Things that can join the list now, although the city could not start them today. */
export function listOnly(state: GameState, city: City): Item[] {
  const ahead = new Set([city.making, ...city.queue]);
  const next = BUILDING_IDS.filter((b) => ahead.has(`building:${BUILDINGS[b].needs as typeof b}`));
  const items: Item[] = ['unit:settler', ...next.map((b) => `building:${b}` as const)];
  return items.filter((i) => !canMake(state, city, i) && canList(state, city, i, city.queue));
}

/** A new list must make sense from top to bottom, except for what was on it already. */
export function fitsList(state: GameState, city: City, items: readonly Item[]): boolean {
  if (items.length > LIST_LIMIT) return false;
  return items.every((item, n) => {
    if (!isUnit(item) && (item === city.making || items.indexOf(item) !== n)) return false;
    return city.queue.includes(item) || canList(state, city, item, items.slice(0, n));
  });
}

/** The same item in today's terms, or nothing if this city will never make it any more. */
function current(state: GameState, city: City, item: Item): Item[] {
  const { unit, building, wonder, project } = parseItem(item);
  if (unit) {
    const { obsolete } = UNITS[unit];
    const next = replacementFor(state, city, unit);
    if (next) return [`unit:${next}`];
    return obsolete && state.players[city.owner]!.techs.includes(obsolete) ? [] : [item];
  }
  if (building) return city.buildings.includes(building) ? [] : [item];
  if (wonder) return state.wonders[wonder] ? [] : [item];
  return project && !state.players[city.owner]!.projects.includes(project) ? [item] : [];
}

/**
 * Gives a city with nothing to do the first thing on its list that it can make. Anything that has to wait,
 * such as a unit short of iron, keeps its place.
 */
export function followList(state: GameState, city: City): void {
  if (!city.queue.length) return;
  city.queue = city.queue.flatMap((item) => current(state, city, item));
  if (city.making) return;
  const at = city.queue.findIndex((item) => canMake(state, city, item));
  if (at >= 0) city.making = city.queue.splice(at, 1)[0]!;
}
