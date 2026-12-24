/** What buildings and wonders do, in words. Used by the city screen and the encyclopedia. */
import {
  BUILDINGS,
  type BuildingId,
  DISASTERS,
  type Effects,
  type Item,
  PERSON_KINDS,
  type PersonKind,
  PROJECT_IDS,
  type ProjectId,
  parseItem,
  type personGift,
  SPECIALIST_IDS,
  SPECIALISTS,
  TREASURES,
  type TreasureId,
  UNITS,
  WONDERS,
  type WonderDef,
  type WonderId,
  type Yields,
} from '@strata/engine';
import { capital, plural, signed, strengthText } from '../text.ts';

export const bonus = (y: Partial<Yields> | undefined, mark = ''): string[] =>
  Object.entries(y ?? {})
    .filter(([, n]) => n)
    .map(([k, n]) => `${signed(n)}${mark} ${k}`);
const plus = (n: number | undefined, what: string): string[] => (n ? [`${signed(n)} ${what}`] : []);
const routes = (n: number | undefined): string[] => (n ? [`+${plural(n, 'trade route')}`] : []);

export function buildingEffects(id: BuildingId): string {
  const b = BUILDINGS[id];
  return [
    ...bonus(b.yields),
    ...bonus(b.percent, '%'),
    ...plus(b.happiness, 'happiness'),
    ...plus(b.defence, 'defence'),
    ...plus(b.faith, 'faith'),
    ...(b.displays ? [`room for ${plural(b.displays, 'treasure')}`] : []),
    ...plus(b.xp, 'experience for new units'),
    ...routes(b.routes),
    ...(b.guards ? [`safe from ${DISASTERS[b.guards].name.toLowerCase()}s`] : []),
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

/** What a government, policy or belief does. */
export function effectText(e: Effects): string {
  const everywhere = [
    ...bonus(e.everywhere),
    ...bonus(e.everywherePercent, '%'),
    ...plus(e.happiness, 'happiness'),
    ...plus(e.defence, 'defence'),
    ...(e.growth ? [`${e.growth}% faster growth`] : []),
  ];
  const capitalOnly = bonus(e.capital);
  const parts = [
    ...(everywhere.length ? [`In every city: ${everywhere.join(', ')}`] : []),
    ...(capitalOnly.length ? [`In your capital: ${capitalOnly.join(', ')}`] : []),
    ...Object.entries(e.jobs ?? {}).map(
      ([k, y]) =>
        `Each ${SPECIALISTS[k as keyof typeof SPECIALISTS].name.toLowerCase()}: ${bonus(y).join(', ')}`,
    ),
    ...Object.entries(e.making ?? {}).map(([k, n]) => `${capital(k)}s are made ${n}% faster`),
    ...routes(e.routes),
    ...(e.freeUnits ? [`${plural(e.freeUnits, 'more soldier')} without upkeep`] : []),
    ...(e.people ? [`Great people come ${e.people}% faster`] : []),
    ...(e.treasures ? [`Each treasure on display: +${e.treasures} culture`] : []),
  ];
  return parts.join('. ');
}

/** What a great person adds to the city where they settle. */
export function settleText(kind: PersonKind): string {
  const { settle } = PERSON_KINDS[kind];
  return [...bonus(settle.yields), ...bonus(settle.percent, '%'), ...plus(settle.defence, 'defence')].join(
    ', ',
  );
}
/** What a great person gives all at once. */
export function giftText(kind: PersonKind, gift: ReturnType<typeof personGift>, work?: TreasureId): string {
  if (work) return `Creates ${TREASURES[work].name} for your museums`;
  if (kind === 'commander') return `Heals every soldier, and gives each ${gift.xp} experience`;
  return kind === 'engineer'
    ? `+${gift.production} production for what a city is making`
    : kind === 'scientist'
      ? `+${gift.science} science`
      : `+${gift.gold} gold`;
}

/** What a space project is for. */
export const projectText = (id: ProjectId): string =>
  id === 'mars'
    ? 'The last step to a science victory. It wins when it lands, unless the city that launched it falls first'
    : `Step ${PROJECT_IDS.indexOf(id) + 1} of ${PROJECT_IDS.length} to a science victory`;

/** One line on what an item does, for the list of things to make. */
export function itemBlurb(item: Item): string {
  const { unit, building, wonder, project } = parseItem(item);
  if (project) return projectText(project);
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
