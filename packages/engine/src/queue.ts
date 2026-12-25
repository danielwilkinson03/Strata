/** What a city makes after its current item, chosen beforehand by its owner. */
import { BUILDING_IDS, BUILDINGS, hasBuilding } from './content/buildings.ts';
import { DISTRICT_IDS } from './content/districts.ts';
import { UNITS, upgradesOf } from './content/units.ts';
import { districtsOf, settlePlot } from './districts.ts';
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
  // A city too small for a Settler or another district today may well have grown by the time its turn comes.
  return canMake(state, { ...city, buildings, size: Number.POSITIVE_INFINITY }, item);
}

/** Things that can join the list now, although the city could not start them today. */
export function listOnly(state: GameState, city: City): Item[] {
  const ahead = [city.making ?? [], city.queue].flat().flatMap((i) => parseItem(i).building ?? []);
  const next = BUILDING_IDS.filter((b) => {
    const { needs } = BUILDINGS[b];
    return needs && hasBuilding(ahead, needs);
  });
  const items: Item[] = [
    'unit:settler',
    ...DISTRICT_IDS.map((d) => `district:${d}` as const),
    ...next.map((b) => `building:${b}` as const),
  ];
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

/** Whether a city could still make this one day. Outdated units count while something newer can take their place. */
function hasFuture(state: GameState, city: City, item: Item): boolean {
  const { unit, building, district, wonder, project } = parseItem(item);
  const { techs, projects } = state.players[city.owner]!;
  if (unit) {
    const { obsolete } = UNITS[unit];
    return (
      !(obsolete && techs.includes(obsolete)) || upgradesOf(unit, state.players[city.owner]!.civ).length > 0
    );
  }
  if (building) return !hasBuilding(city.buildings, building);
  if (district) return !districtsOf(state, city).some((d) => d.id === district);
  if (wonder) return !state.wonders[wonder];
  return !!project && !projects.includes(project);
}

/** What the city would really make for this item now: the newest kind of a unit, or nothing if it has to wait. */
function ready(state: GameState, city: City, item: Item): Item | null {
  const { unit } = parseItem(item);
  const newer = unit && replacementFor(state, city, unit);
  const now: Item = newer ? `unit:${newer}` : item;
  return canMake(state, city, now) ? now : null;
}

/**
 * Gives a city with nothing to do the first thing on its list that it can make. Anything that has to wait,
 * such as a unit short of iron, keeps its place.
 */
export function followList(state: GameState, city: City): void {
  if (!city.queue.length) return;
  city.queue = city.queue.filter((item) => hasFuture(state, city, item));
  if (city.making) return;
  const at = city.queue.findIndex((item) => ready(state, city, item));
  if (at < 0) return;
  city.making = ready(state, city, city.queue[at]!);
  city.queue.splice(at, 1);
  settlePlot(state, city);
}

/** Stops work that is not possible right now. It goes back to the top of the list, if the city has one. */
export function setAside(city: City): void {
  if (city.making && city.queue.length) city.queue.unshift(city.making);
  city.making = null;
}
