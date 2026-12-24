/** What buildings and wonders do, in words. Used by the city screen and the encyclopedia. */
import {
  BUILDINGS,
  type BuildingId,
  type Item,
  parseItem,
  SPECIALIST_IDS,
  SPECIALISTS,
  UNITS,
  WONDERS,
  type WonderDef,
  type WonderId,
  type Yields,
} from '@strata/engine';
import { capital, plural, strengthText } from '../text.ts';

export const bonus = (y: Partial<Yields> | undefined, mark = ''): string[] =>
  Object.entries(y ?? {})
    .filter(([, n]) => n)
    .map(([k, n]) => `+${n}${mark} ${k}`);
const plus = (n: number | undefined, what: string): string[] => (n ? [`+${n} ${what}`] : []);
const routes = (n: number | undefined): string[] => (n ? [`+${plural(n, 'trade route')}`] : []);

export function buildingEffects(id: BuildingId): string {
  const b = BUILDINGS[id];
  return [
    ...bonus(b.yields),
    ...bonus(b.percent, '%'),
    ...plus(b.happiness, 'happiness'),
    ...plus(b.defence, 'defence'),
    ...plus(b.xp, 'experience for new units'),
    ...routes(b.routes),
    ...SPECIALIST_IDS.flatMap((k) =>
      b.slots?.[k] ? [`room for ${plural(b.slots[k], SPECIALISTS[k].name.toLowerCase())}`] : [],
    ),
  ].join(', ');
}

export function wonderEffects(id: WonderId): string {
  const w: WonderDef = WONDERS[id];
  const everywhere = [
    ...bonus(w.everywhere),
    ...bonus(w.everywherePercent, '%'),
    ...plus(w.happinessEverywhere, 'happiness'),
    ...plus(w.defenceEverywhere, 'defence'),
    ...(w.growth ? [`${w.growth}% faster growth`] : []),
  ];
  return [
    ...bonus(w.yields),
    ...bonus(w.percent, '%'),
    ...plus(w.happiness, 'happiness'),
    ...plus(w.defence, 'defence'),
    ...routes(w.routes),
    ...(w.gift?.science ? ['a leap in research'] : []),
    ...(w.gift?.gold ? ['a gift of gold'] : []),
    ...(everywhere.length ? [`in every city: ${everywhere.join(', ')}`] : []),
  ].join(', ');
}

/** One line on what an item does, for the list of things to make. */
export function itemBlurb(item: Item): string {
  const { unit, building, wonder } = parseItem(item);
  if (wonder) return wonderEffects(wonder);
  if (building) {
    const { upkeep } = BUILDINGS[building];
    return [buildingEffects(building), ...(upkeep ? [`costs ${upkeep} gold a turn`] : [])].join(', ');
  }
  const u = UNITS[unit!];
  if (u.can?.includes('found')) return 'Founds a new city. Uses 1 citizen.';
  if (u.can?.includes('improve')) return 'Improves the land around your cities.';
  return `${capital(strengthText(unit!))}${u.moves ? `, ${plural(u.moves, 'move')}` : ''}`;
}
