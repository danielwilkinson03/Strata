/** What buildings and wonders do, in words. Used by the city screen and the encyclopedia. */
import {
  ABILITIES,
  BUILDING_IDS,
  BUILDINGS,
  type BuildingId,
  type CivId,
  DISASTERS,
  type DistrictId,
  districtDef,
  type Effects,
  FUELS,
  type Gain,
  type Gains,
  giftOf,
  type Item,
  isGeneral,
  type LandKind,
  LEAD_REACH,
  LEADERSHIP,
  type Might,
  NEARBY_KINDS,
  PERKS,
  PERSON_KINDS,
  type PersonKind,
  type PlacePart,
  type PlaceRule,
  type Post,
  PROJECT_IDS,
  type ProjectId,
  type Prowess,
  parseItem,
  type personGift,
  powerEffects,
  powerProwess,
  type RoleId,
  type RulerId,
  resourceDef,
  roleDef,
  SPECIALIST_IDS,
  SPECIALISTS,
  TREASURES,
  type TreasureId,
  UNIT_IDS,
  UNITS,
  type UnitTypeId,
  WONDERS,
  type WonderDef,
  type WonderId,
  type Yields,
} from '@strata/engine';
import { capital, lowerFirst, lumpText, plural, signed, strengthText } from '../text.ts';

/** "15% faster", or "15% slower". */
const pace = (n: number): string => `${Math.abs(n)}% ${n < 0 ? 'slower' : 'faster'}`;
export const bonus = (y: Partial<Yields> | undefined, mark = ''): string[] =>
  Object.entries(y ?? {})
    .filter(([, n]) => n)
    .map(([k, n]) => `${signed(n)}${mark} ${k}`);
const plus = (n: number | undefined, what: string): string[] => (n ? [`${signed(n)} ${what}`] : []);
const routes = (n: number | undefined): string[] => (n ? [`+${plural(n, 'trade route')}`] : []);

/** `climate` is false in a match from before power and climate change, where buildings need no power. */
export function buildingEffects(id: BuildingId, climate = true): string {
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
    ...(climate && b.power
      ? [b.fuel ? `${b.power} power from ${FUELS[b.fuel].name.toLowerCase()}` : `${b.power} clean power`]
      : []),
    ...(climate && b.uses ? [`needs ${b.uses} power`] : []),
    ...(climate && b.captures ? [`takes ${b.captures} carbon out of the air`] : []),
    ...(b.seawall ? ['keeps the sea off the land of the city'] : []),
    ...(b.guards ? [`safe from ${DISASTERS[b.guards].name.toLowerCase()}s`] : []),
    ...SPECIALIST_IDS.flatMap((k) =>
      b.slots?.[k] ? [`room for ${plural(b.slots[k], SPECIALISTS[k].name.toLowerCase())}`] : [],
    ),
  ].join(', ');
}

const GAIN_NAMES: Partial<Record<keyof Gains, string>> = { xp: 'experience for new units' };
/** "+3 science, +1 happiness" */
export const gainsText = (g: Partial<Gains>): string =>
  (Object.entries(g) as [keyof Gains, number][]).flatMap(([k, n]) => plus(n, GAIN_NAMES[k] ?? k)).join(', ');

/** What a job does beyond its gains. */
export function roleExtra(id: RoleId): string[] {
  const { sends, fort } = roleDef(id);
  return [
    ...(sends?.food ? [`sends ${sends.food}% of its spare food`] : []),
    ...(sends?.production ? ['sends all of its production'] : []),
    ...(fort ? ['walls that shoot', `${plural(fort.soldiers, 'soldier')} without upkeep`] : []),
  ];
}
/** What a governor does for their city, at one rank. */
export const postText = (p: Post): string =>
  [
    gainsText(p.gains ?? {}),
    ...bonus(p.percent, '%'),
    ...(p.growth ? [`${p.growth}% faster growth`] : []),
    ...Object.entries(p.making ?? {}).map(
      ([k, n]) => `${k === 'building' ? 'buildings and districts' : `${k}s`} made ${n}% faster`,
    ),
    ...(p.vigilance ? [`foreign spies ${p.vigilance}% less likely to succeed`] : []),
  ]
    .filter(Boolean)
    .join(', ');

/** One thing that makes a place good for a district. */
export function placeText({ by, each, most }: PlaceRule, id: DistrictId): string {
  const kind = NEARBY_KINDS[by];
  const gain = `+${each} ${districtDef(id).main}`;
  if ('where' in kind) return `${gain} ${kind.where}`;
  if (by === 'wonders')
    return `${gain} for each ${kind.one} of the city, up to ${most}, if it is beside the centre`;
  return `${gain} for each ${kind.one} next to it${most ? `, up to ${most}` : ''}`;
}
/** "2 mountains +2" */
export function partText({ by, n, gain }: PlacePart): string {
  const kind = NEARBY_KINDS[by];
  return `${'where' in kind ? capital(kind.where) : plural(n, kind.one, kind.many)} +${gain}`;
}

/** What a district gives wherever it stands. */
export function districtEffects(id: DistrictId): string {
  const { gains, upkeep, extra } = districtDef(id);
  return [
    gainsText(gains),
    ...(upkeep ? [`costs ${upkeep} gold a turn`] : []),
    ...(extra ? [lowerFirst(extra)] : []),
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

const LAND_NAMES: Record<LandKind, string> = {
  'worked-hills': 'a hill with a mine or other improvement',
  tundra: 'tundra',
  rainforest: 'rainforest',
  'river-farms': 'a farm beside a river',
};

/** What a government, policy, belief, allied town or country's ability does. */
export function effectText(e: Effects): string {
  const everywhere = [
    ...bonus(e.everywhere),
    ...bonus(e.everywherePercent, '%'),
    ...plus(e.happiness, 'happiness'),
    ...plus(e.defence, 'defence'),
    ...(e.growth ? [`${pace(e.growth)} growth`] : []),
  ];
  const capitalOnly = bonus(e.capital);
  const parts = [
    ...(everywhere.length ? [`In every city: ${everywhere.join(', ')}`] : []),
    ...(capitalOnly.length ? [`In your capital: ${capitalOnly.join(', ')}`] : []),
    ...Object.entries(e.jobs ?? {}).map(
      ([k, y]) =>
        `Each ${SPECIALISTS[k as keyof typeof SPECIALISTS].name.toLowerCase()}: ${bonus(y).join(', ')}`,
    ),
    ...Object.entries(e.making ?? {}).map(([k, n]) => `${capital(k)}s are made ${pace(n)}`),
    ...routes(e.routes),
    ...(e.freeUnits ? [`${plural(e.freeUnits, 'more soldier')} without upkeep`] : []),
    ...(e.people ? [`Great people come ${pace(e.people)}`] : []),
    ...(e.treasures ? [`Each treasure on display: +${e.treasures} culture`] : []),
    ...(e.land ?? []).map(
      ({ on, yields }) => `Each citizen working ${LAND_NAMES[on]}: ${bonus(yields).join(', ')}`,
    ),
    ...(e.abroad ? [`Each trade route to another country: ${bonus(e.abroad).join(', ')}`] : []),
    ...(e.training ? [`New soldiers start with ${e.training} experience`] : []),
    ...(e.borders ? [`Cities claim land for ${e.borders}% less culture`] : []),
  ];
  return parts.join('. ');
}

/** All an answer to a moment from history brings, apart from its price. */
export function gainText(gain: Gain): string {
  const { effects, turns } = gain;
  const lasting = effects && turns ? `For ${plural(turns, 'turn')}, ${lowerFirst(effectText(effects))}` : '';
  return [lumpText(gain), lasting].filter(Boolean).join('. ');
}

const prowessText = (prowess: Prowess | undefined) => [
  prowess?.attack && `Soldiers and ships are ${prowess.attack}% stronger when attacking`,
  prowess?.defend && `Soldiers and ships are ${prowess.defend}% stronger when defending`,
  prowess?.home && `Soldiers and ships are ${prowess.home}% stronger on your own land`,
];
const sentences = (parts: readonly unknown[]): string => parts.filter(Boolean).join('. ');

/** What a country's ability does. */
export function abilityText(civ: CivId): string {
  const { effects, prowess, founding } = ABILITIES[civ];
  return sentences([
    effectText(effects),
    ...prowessText(prowess),
    founding?.building &&
      `New cities start with a ${BUILDINGS[founding.building].name}${founding.instead ? `, or where every city has one already, with ${founding.instead.map((b) => BUILDINGS[b].name).join(' or an ')}` : ''}`,
    founding?.food && `New cities start with ${founding.food}% of the food for their second citizen`,
  ]);
}

/** What a ruler does in one quarter of the match. */
export function reignText(ruler: RulerId, stage: number): string {
  const { effects, prowess } = giftOf(ruler);
  return sentences([effectText(effects[stage]!), ...prowessText(prowess?.[stage])]);
}

/** What a level of realistic power gives a country in one era. */
export const powerText = (power: Might): string =>
  sentences([effectText(powerEffects(power)), ...prowessText(powerProwess(power))]) || 'No help, and no harm';

export const ownUnit = (civ: CivId): UnitTypeId => UNIT_IDS.find((u) => UNITS[u].civ === civ)!;
export const ownBuilding = (civ: CivId): BuildingId => BUILDING_IDS.find((b) => BUILDINGS[b].civ === civ)!;

/** How a country's own unit differs from the one it replaces. */
export function unitEdge(id: UnitTypeId): string {
  const own = UNITS[id];
  if (!own.replaces) return '';
  const plain = UNITS[own.replaces];
  const rather = (what: string, a: number | undefined, b: number | undefined) =>
    a !== b ? [`${what} ${a ?? 0} instead of ${b ?? 0}`] : [];
  return capital(
    [
      ...rather('strength', own.strength, plain.strength),
      ...rather('shoots for', own.ranged?.strength, plain.ranged?.strength),
      ...rather('range', own.ranged?.range, plain.ranged?.range),
      ...rather('moves', own.moves, plain.moves),
      ...(own.knows ?? []).map((p) => `has ${PERKS[p].name} from the start (${lower(PERKS[p].blurb)})`),
      ...(plain.resource && !own.resource
        ? [`needs no ${resourceDef(plain.resource).name.toLowerCase()}`]
        : []),
      ...(own.unpaid ? ['costs no upkeep'] : []),
    ].join(', '),
  );
}
const lower = (s: string): string => s[0]!.toLowerCase() + s.slice(1);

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
export function itemBlurb(item: Item, climate = true): string {
  const { unit, building, district, wonder, project } = parseItem(item);
  const plain = unit ? UNITS[unit].replaces : building && BUILDINGS[building].replaces;
  // Only a player of that country is ever offered one.
  const mine = plain ? `Only yours. ` : '';
  if (project) return projectText(project);
  if (district) return districtEffects(district);
  if (wonder) return wonderEffects(wonder);
  if (building) {
    const { upkeep } = BUILDINGS[building];
    return (
      mine +
      [buildingEffects(building, climate), ...(upkeep ? [`costs ${upkeep} gold a turn`] : [])].join(', ')
    );
  }
  const u = UNITS[unit!];
  if (u.can?.includes('found')) return 'Founds a new city. Uses 1 citizen.';
  if (u.can?.includes('improve')) return 'Improves the land around your cities.';
  if (isGeneral({ type: unit! }))
    return `Soldiers within ${LEAD_REACH} tiles fight ${LEADERSHIP}% stronger, ${plural(u.moves, 'move')}`;
  return `${mine}${capital(strengthText(unit!))}${u.moves ? `, ${plural(u.moves, 'move')}` : ''}`;
}
