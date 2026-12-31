import {
  AIMS,
  ageDef,
  answerDef,
  autoTask,
  BELIEFS,
  type Bond,
  BUILDINGS,
  type BuildingId,
  buildingFor,
  CIVS,
  type CivId,
  COMPANIES,
  CRISES,
  type CrisisKind,
  calendarEra,
  DILEMMAS,
  DISASTERS,
  DISTRICTS,
  type DilemmaId,
  type DisasterKind,
  type DistrictId,
  digsTrenches,
  ERAS,
  FAIRS,
  type Feat,
  firstTurn,
  foreseeable,
  type Gain,
  type GameEvent,
  GENERALS,
  type GeneralId,
  GLORIES,
  type Glory,
  type GloryId,
  GOVERNMENTS,
  GUARD_NEAR,
  gainOf,
  governorDef,
  guardTurns,
  IMPROVEMENTS,
  type ImprovementId,
  type Item,
  inTrench,
  LAW_NUMBERS,
  LAWS,
  type LawId,
  lawOn,
  lawScale,
  loanTurns,
  type MatchRules,
  MISSIONS,
  type MissionId,
  NATURAL_WONDERS,
  type NamedKind,
  type Occasion,
  type Order,
  ownerLook,
  PACTS,
  PEOPLE,
  PERKS,
  PLAIN_FEATS,
  type PlaceKind,
  type PlainFeat,
  POLICIES,
  POWER_NAMES,
  type PowerLevel,
  PROJECTS,
  parseItem,
  parseVow,
  placeTitle,
  RAIDERS,
  RESOURCES,
  type ResourceId,
  ROADS,
  type RoadId,
  RULERS,
  resourceDef,
  roleDef,
  type SpeedId,
  shiftOf,
  stepAt,
  type Tally,
  TECHS,
  type TechId,
  TOWNS,
  TREASURES,
  TRENCH_TURNS,
  type TreasureId,
  taskOf,
  twiceFor,
  UNITS,
  type UnitDef,
  type UnitTypeId,
  USUAL_PACE,
  unitFor,
  type View,
  type ViewUnit,
  VOWS,
  type VowKey,
  type Wish,
  WONDERS,
} from '@strata/engine';
import type { ClientError } from './client/client.ts';

export const itemName = (item: Item): string => {
  const { unit, building, district, wonder, project } = parseItem(item);
  if (district) return DISTRICTS[district].name;
  if (project) return PROJECTS[project].name;
  return unit ? UNITS[unit].name : wonder ? WONDERS[wonder].name : BUILDINGS[building!].name;
};
const isDistrict = (id: string): id is DistrictId => Object.hasOwn(DISTRICTS, id);
/** "a farm" or "the campus": a country has many farms, but a city only one of each district. */
const theWork = (id: ImprovementId | RoadId | DistrictId): string =>
  isDistrict(id) ? `the ${DISTRICTS[id].name.toLowerCase()}` : `a ${workName(id).toLowerCase()}`;
/** What a Worker is building or an enemy has wrecked. */
export const workName = (id: ImprovementId | RoadId): string =>
  id === 'road' || id === 'railway' ? ROADS[id].name : IMPROVEMENTS[id].name;
export const yearText = (year: number): string => (year < 0 ? `${-year} BCE` : `${year} CE`);
export const signed = (n: number): string => (n < 0 ? `−${Math.abs(n)}` : `+${n}`);
export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
/** "Ann, Ben and Cat" */
export const listText = (all: readonly string[]): string =>
  all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
/** A country in the middle of a sentence. */
export const nameOf = (view: Pick<View, 'seat' | 'players'>, seat: number): string =>
  seat === view.seat ? 'you' : view.players[seat]!.name;
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** "Turn 12 of about 160". Once a match has taken longer than expected, only the turn is left to tell. */
export const turnText = (turn: number, expected: number): string =>
  turn > expected ? `Turn ${turn}` : `Turn ${turn} of about ${expected}`;
/** The same for the top of the screen, where there is little room. */
export const shortTurn = (turn: number, expected: number): string =>
  turnText(turn, expected).replace('about ', '~');
const between = (low: number, high: number, one: string): string => {
  const from = Math.round(low);
  const to = Math.max(1, Math.round(high));
  return from && from < to ? `${from} to ${to} ${one}s` : plural(to, one);
};
/** "3 to 5 hours", the time it takes to play this many turns. */
export const playTime = (turns: number): string => {
  const [low, high] = USUAL_PACE.minutesATurn.map((m) => turns * m) as [number, number];
  return high < 90 ? between(low, high, 'minute') : between(low / 60, high / 60, 'hour');
};
/** "2 to 4 weeks", the time that goes by with a few turns each day. */
export const spreadTime = (turns: number): string => {
  const [low, high] = USUAL_PACE.turnsADay.map((n) => turns / n) as [number, number];
  return high < 14 ? between(low, high, 'day') : between(low / 7, high / 7, 'week');
};
/** What to expect of a match that has only just been thought of. */
export const lengthText = (turns: number): string =>
  `About ${playTime(turns)} of play, or ${spreadTime(turns)} at ${USUAL_PACE.turnsADay[1]} to ${USUAL_PACE.turnsADay[0]} turns a day`;
/** How much is probably still to come in a match under way. */
export function toGoText({ turn, turnLimit, wins }: Pick<View, 'turn' | 'turnLimit' | 'wins'>): string {
  const left = turnLimit - turn + 1;
  if (!foreseeable(wins)) return 'Nobody can say how long that takes in this match.';
  if (left < 1) return 'This one is taking longer than most.';
  return `That usually takes about ${turnLimit} turns, so expect about ${left} more, or ${playTime(left)} of play.`;
}

export const generalTitle = (who?: GeneralId): string => (who ? GENERALS[who].name : 'the general');
/** A unit's name on its card and in lists. Generals are real people with names of their own. */
export const unitName = (u: Pick<ViewUnit, 'type' | 'who'>): string =>
  u.who ? GENERALS[u.who].name : UNITS[u.type].name;

/** What a town asks for, and how to do it. Names a country’s own version of things. */
export function wishText(wish: Wish, speed: SpeedId, civ?: CivId): string {
  switch (wish.kind) {
    case 'trade':
      return 'It would like a trade route from one of your cities.';
    case 'camp':
      return 'It fears a raider camp nearby. Move a soldier onto the camp to clear it before anyone else does.';
    case 'goods':
      return `It would like to borrow a source of ${resourceDef(wish.resource).name.toLowerCase()} for ${plural(loanTurns(speed), 'turn')}.`;
    case 'building': {
      const { name } = BUILDINGS[buildingFor(civ, wish.building)];
      return `It wants to learn how your people build. Finish this in any of your cities: ${name}.`;
    }
    case 'person':
      return 'It hopes to host someone famous. Welcome a great person to your country.';
    case 'guard':
      return `It feels unsafe. Keep a soldier within ${GUARD_NEAR} tiles of the town for ${plural(guardTurns(speed), 'turn')} in a row.`;
  }
}

/** What a feat asks for, as an instruction: "Have 3 cities beside the sea". Names a country’s own version of things. */
export function featText(feat: Feat, n: number, civ?: CivId): string {
  const [kind, id] = feat.split(':');
  if (kind === 'building')
    return `Have ${article(BUILDINGS[buildingFor(civ, id as BuildingId)].name)} in ${n === 1 ? 'a city' : `${n} cities`}`;
  if (kind === 'unit') {
    const { name, upgrade }: UnitDef = UNITS[unitFor(civ, id as UnitTypeId)];
    return `Have ${n === 1 ? article(name) : `${n} units: ${name}`}${upgrade ? ' or better' : ''}`;
  }
  if (kind === 'land') {
    const { name } = IMPROVEMENTS[id as ImprovementId];
    return n === 1 ? `Build ${article(name)}` : `Have ${n} ${name.toLowerCase()}s`;
  }
  const { one, many } = PLAIN_FEATS[feat as PlainFeat];
  return n === 1 ? one : many.replace('#', `${n}`);
}
/** What a feat counts, in a word or two. */
export function featName(feat: Feat): string {
  const [kind, id] = feat.split(':');
  if (kind === 'land') return `${IMPROVEMENTS[id as ImprovementId].name.toLowerCase()}s`;
  if (kind === 'building') return BUILDINGS[id as keyof typeof BUILDINGS].name;
  return kind === 'unit' ? UNITS[id as UnitTypeId].name : PLAIN_FEATS[feat as PlainFeat].short;
}
const article = (name: string): string => `${/^[AEIOU]/i.test(name) ? 'an' : 'a'} ${name}`;
/** "Build 2 libraries: 1 of 2", for a technology whose feat is still to be done. */
export function taskText(view: View, tech: TechId): string | null {
  const have = view.you.feats.tasks[tech];
  const task = taskOf(tech, view.speed);
  return task && have !== undefined
    ? `${featText(task.feat, task.n, view.players[view.seat]!.civ)}${task.n > 1 ? ` (${Math.min(have, task.n)} of ${task.n})` : ''}`
    : null;
}

/** What counts as a great deed, as an instruction: "Have 3, 6 or 9 cities". */
export function gloryRule(id: GloryId, speed: SpeedId): string {
  const { text, many, steps } = GLORIES[id];
  if (!steps) return text;
  const counts = [...new Set(steps.at.map((_, i) => stepAt(id, i, speed)))].map(String);
  return many!.replace(
    '#',
    counts.length < 2 ? counts[0]! : `${counts.slice(0, -1).join(', ')} or ${counts.at(-1)}`,
  );
}
/** A great deed that was done: "World wonder: the Colossus". */
export function gloryText({ id, of }: Pick<Glory, 'id' | 'of'>, view: View): string {
  const { steps, many } = GLORIES[id];
  if (steps) return many!.replace('#', `${stepAt(id, Number(of), view.speed)}`);
  const seat = (s: string) => {
    const p = view.players[Number(s)]!;
    return p.kind === 'bot' ? landOf(p.civ) : p.name;
  };
  switch (id) {
    case 'wonder':
      return `World wonder: ${WONDERS[of as keyof typeof WONDERS].name}`;
    case 'crisis':
      return `Came through a crisis well at the end of the ${ERAS[Number(of)]!.name}`;
    case 'project':
      return `Space project: ${PROJECTS[of as keyof typeof PROJECTS].name}`;
    case 'goal':
      return `Goal reached: ${AIMS[of as keyof typeof AIMS].name}`;
    case 'conquest':
      return `Captured ${of}`;
    case 'welcome':
      return `Joined by ${of}`;
    case 'landmark':
      return `Found ${NATURAL_WONDERS[of as keyof typeof NATURAL_WONDERS].name}`;
    case 'person':
      return `Great person: ${PEOPLE[of as keyof typeof PEOPLE].name}`;
    case 'era':
      return `Entered the ${ERAS[Number(of)]!.name}`;
    case 'ally':
      return `Allied with ${TOWNS[of as keyof typeof TOWNS].name}`;
    case 'favourite':
      return `Favourite culture in ${seat(of)}`;
    case 'treasure':
      return `Treasure: ${TREASURES[of as keyof typeof TREASURES].name}`;
    case 'pact': {
      const [pact, other] = of.split(':');
      return `${PACTS[pact as keyof typeof PACTS].name} with ${seat(other!)}`;
    }
    case 'mission':
      return `Spy mission: ${MISSIONS[of as MissionId].name}`;
    case 'place': {
      const place = view.places.find((p) => p.id === of);
      return `Found ${place?.name ? `the ${placeTitle({ kind: place.kind as NamedKind, name: place.name })}` : 'a new place'}`;
    }
    case 'voyage':
      return 'Explored all the way round the world';
    case 'leader':
      return 'Elected leader of the World Council';
    case 'coalition':
      return `Coalition against ${seat(of)}`;
    case 'everyone':
      return 'Met every country';
    default:
      return 'Cleared a raider camp';
  }
}

export function orderText(order: Order | null | undefined): string {
  switch (order?.do) {
    case 'move':
      return order.march ? 'Marching with the army when the turn ends' : 'Moving on when the turn ends';
    case 'shoot':
      return 'Shooting when the turn ends';
    case 'nuke':
      return 'Launching when the turn ends';
    case 'patrol':
      return 'On patrol: meets enemy aircraft nearby';
    case 'pillage':
      return 'Pillaging when the turn ends';
    case 'upgrade':
      return `Becoming a ${UNITS[order.into].name} when the turn ends`;
    case 'found':
      return 'Founding a city when the turn ends';
    case 'improve':
      return `Building a ${IMPROVEMENTS[order.what].name.toLowerCase()}`;
    case 'road':
      return 'Building a road on the way';
    case 'dig':
      return 'Digging for artifacts';
    case 'fortify':
      return 'Dug in and holding';
    case 'wait':
      return 'Waiting this turn';
    case 'disband':
      return 'Leaving your service when the turn ends';
    default:
      return 'Needs orders';
  }
}

/** How far a unit that holds its ground has come with its trenches. Null if that is not what it is doing. */
function digText(u: Pick<ViewUnit, 'type' | 'order' | 'dug'>): string | null {
  if (u.order?.do !== 'fortify' || !digsTrenches(u.type) || !u.dug) return null;
  return inTrench(u)
    ? 'Holding its trenches'
    : `Digging trenches: ${plural(TRENCH_TURNS - u.dug, 'more turn')}`;
}

/** What a unit of your own is doing, and whether it chose that by itself. */
export function unitText(u: Pick<ViewUnit, 'type' | 'order' | 'auto' | 'dug'>): string {
  if (!u.auto) return digText(u) ?? orderText(u.order);
  const working = ['improve', 'dig', 'road'].includes(u.order?.do ?? '');
  if (autoTask(u.type) === 'explore')
    return `Exploring alone${u.order?.do === 'fortify' ? ': resting until it is fit again' : ''}`;
  return `Working alone: ${working ? orderText(u.order).toLowerCase() : u.order?.do === 'move' ? 'on the way' : 'nothing to do right now'}`;
}

export const TRUCE = 'Truce';
export const bondName = (kind: Bond): string => (kind === 'truce' ? TRUCE : PACTS[kind].name);

/** What a proposal would do. A rule that is in force comes up again only to be ended. */
export const proposalName = (view: View, law: LawId): string =>
  lawOn(view, law) ? `End: ${LAWS[law].name}` : LAWS[law].name;

/** What a rule costs and gives this country each turn, where that depends on the match. */
export function lawPrice(view: View, law: LawId): string | null {
  const scale = lawScale(view);
  const gold = (n: number) => `${Math.round(n * scale * 10) / 10} gold a turn`;
  if (law === 'relief') return gold(LAW_NUMBERS.reliefDues);
  if (law === 'open-science')
    return `${gold(LAW_NUMBERS.scienceDues)} for ${Math.round(LAW_NUMBERS.scienceGift * scale)} science`;
  if (law === 'carbon-tax')
    return `${Math.round(LAW_NUMBERS.carbon * scale * 10) / 10} gold for each point of carbon`;
  if (law !== 'luxury-tax') return null;
  const kinds = Object.entries(view.you.sources).filter(
    ([r, n]) => n > 0 && resourceDef(r as ResourceId).kind === 'luxury',
  ).length;
  return `${gold(kinds * LAW_NUMBERS.luxuryTax)} for you`;
}

/** A promise by name. An embargo also names the country it is against. */
export function vowName(view: View, key: VowKey): string {
  const { kind, on, law, yes } = parseVow(key);
  if (law) return `Vote ${yes ? 'yes' : 'no'} on ${lowerFirst(LAWS[law].name)}`;
  if (kind === 'elect') return `Vote for ${nameOf(view, on!)} as leader`;
  return on === undefined
    ? VOWS[kind].name
    : `Embargo on ${on === view.seat ? 'you' : view.players[on]!.name}`;
}

/** What a spy did, or what was done to you, for the news. */
const deed = (e: {
  mission: MissionId;
  tech?: TechId;
  amount?: number;
  item?: Item;
  treasure?: TreasureId;
}): string =>
  e.mission === 'rumour'
    ? 'spread false reports about the country'
    : e.mission === 'rescue'
      ? 'freed the spy who was held there'
      : e.treasure
        ? `stole a treasure: ${TREASURES[e.treasure].name}`
        : e.tech
          ? `stole plans for ${TECHS[e.tech].name}`
          : !e.amount
            ? 'found nothing worth taking'
            : e.mission === 'gold'
              ? `took ${e.amount} gold`
              : e.mission === 'sway'
                ? `won you ${e.amount} standing`
                : `ruined ${e.item ? `the work on ${itemName(e.item)}` : 'what was being made'}`;

export const PLACE_KINDS: Record<PlaceKind, string> = {
  river: 'River',
  range: 'Mountain range',
  desert: 'Desert',
  wonder: 'Natural wonder',
};

const HAPPENED: Record<DisasterKind, string> = {
  flood: 'A river flooded',
  eruption: 'A volcano erupted',
  drought: 'A drought has begun',
  hurricane: 'A hurricane struck',
  blizzard: 'A blizzard struck',
  sandstorm: 'A sandstorm struck',
};
/** Names of one or more things in a sentence. */
export const listed = (names: readonly string[]): string =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** How a country is getting through a crisis: "2 of 3 cities came through without a death." */
export function crisisCount({ kind, all, good, abroad }: { kind: CrisisKind } & Tally): string {
  const mine = !all
    ? kind === 'plague'
      ? 'None of your cities fell ill.'
      : 'No people came to your country.'
    : kind === 'plague'
      ? `${good} of ${plural(all, 'city that fell ill', 'cities that fell ill')} came through without losing anyone.`
      : `You helped ${good} of ${plural(all, 'people that came', 'peoples that came')} to you.`;
  if (!abroad) return mine;
  return `${mine} You also helped ${kind === 'plague' ? plural(abroad, 'city abroad', 'cities abroad') : plural(abroad, 'people on the way to others', 'peoples on the way to others')}.`;
}

/** What a disaster on its way will do to those who stay. */
export function threatText(kind: DisasterKind): string {
  const { harm, wreck, city } = DISASTERS[kind];
  const parts = [
    ...(harm[1] ? [`units outside a city lose ${harm[0]} to ${harm[1]} health`] : []),
    ...(wreck >= 0.5
      ? ['improvements are likely to be wrecked']
      : wreck
        ? ['improvements may be wrecked']
        : []),
    ...(kind === 'drought' ? ['fields give a third less food for a while'] : []),
    ...(city?.hp ? [`a city loses up to ${city.hp} health`] : []),
    ...(city?.food ? ['a city loses half its stored food'] : []),
    ...(city?.citizens ? ['a larger city loses a citizen'] : []),
  ];
  return `${capital(listed(parts))}.`;
}

export interface News {
  text: string;
  tone: 'good' | 'bad' | 'plain';
  at?: number;
  /** A place that can be read about, and perhaps named. */
  place?: string;
  /** What a reaction to it is filed under. Left out if no other real player heard the same. */
  topic?: string;
}
/** A country's name in a sentence. */
export const landOf = (civ: CivId): string =>
  /Empire|States/.test(CIVS[civ].name) ? `the ${CIVS[civ].name}` : CIVS[civ].name;

/** A park goes by its natural wonder, or the mountains or woods people named, or else by its city. */
export function parkName(view: View, tiles: readonly number[], city?: string): string {
  const wonder = tiles.map((i) => view.tiles[i]?.n).find((n) => !!n);
  const place = view.places.find(
    (p) => p.name && p.kind !== 'wonder' && p.tiles.some((i) => tiles.includes(i)),
  );
  const name = wonder ? NATURAL_WONDERS[wonder].name.replace(/^The /, '') : (place?.name ?? city);
  return name ? `${name} National Park` : 'a national park';
}

/** A player's or country's name in a sentence. Bots go by their country, because their rulers change. */
const nameIn = (view: View, seat: number): string => {
  const p = view.players[seat];
  return p?.kind === 'bot' ? landOf(p.civ) : ownerLook(view, seat).name;
};
/** Fills in where a moment from history happens, and with whom. */
export const inPlace = (text: string, { city, seat }: Occasion, view: View): string =>
  text
    .replaceAll('{city}', () => city)
    .replaceAll('{rival}', () => (seat === undefined ? 'another country' : nameIn(view, seat)))
    .replace(/(^|[.!?] )the /g, (_, before: string) => `${before}The `);
/** What an answer brings at once: "+120 science, 40 gold". Prices are left out. */
export function lumpText(gain: Gain): string {
  const { gold = 0, towns = 0 } = gain;
  return [
    ...(gold > 0 ? [`+${gold} gold`] : []),
    ...(['science', 'culture', 'faith'] as const).flatMap((k) => (gain[k] ? [`+${gain[k]} ${k}`] : [])),
    ...(towns ? [`+${towns} standing with every independent town you know`] : []),
  ].join(', ');
}
/** The end of news about an answer: what came of it, in brackets. */
const broughtText = (gain: Gain): string => {
  const parts = [lumpText(gain), gain.turns ? `lasts ${plural(gain.turns, 'turn')}` : ''].filter(Boolean);
  return parts.length ? ` (${parts.join(', ')})` : '';
};
/** What doubles what is still to come: "Twice as much if you have 2 libraries by then". */
export function twiceText(id: DilemmaId, answer: string, view: View): string | null {
  const twice = twiceFor(answerDef(id, answer), view.speed);
  return twice && lowerFirst(featText(twice.feat, twice.n, view.players[view.seat]!.civ));
}

/** "a superpower", for a sentence. */
export const powerName = (level: PowerLevel): string => `a ${lowerFirst(POWER_NAMES[level])}`;

/** What was changed for a match, one sentence each. Empty with the usual rules. */
export function rulesText(rules: MatchRules, turnLimit: number): string[] {
  const from = firstTurn(rules, turnLimit);
  return [
    ...(rules.era
      ? [
          `Starts in the ${ERAS[rules.era]!.name}, on turn ${from}. That leaves about ${turnLimit - from + 1} turns.`,
        ]
      : []),
    ...(rules.nukes ? [] : ['No nuclear weapons.']),
    ...(rules.crises ? [] : ['No crises.']),
    ...(rules.raiders ? ['More raiders.'] : []),
    ...(rules.shuffled ? ['A shuffled technology tree.'] : []),
    ...(rules.homes ? ['Every country starts in its real place.'] : []),
    ...(rules.power ? ['Realistic power, so this match isn’t fair.'] : []),
  ];
}

export function newsFor(e: GameEvent, view: View): News | null {
  const news = newsOf(e, view);
  return news?.text.startsWith('the ') ? { ...news, text: capital(news.text) } : news;
}
function newsOf(e: GameEvent, view: View): News | null {
  // Bots go by their country, because their ruler may have changed since it happened.
  const who = (owner: number) => nameIn(view, owner);
  const youOr = (owner: number) => (owner === view.seat ? 'you' : who(owner));
  const whose = (owner: number) => (owner === RAIDERS ? "the raiders'" : `${who(owner)}'s`);
  switch (e.type) {
    case 'founded':
      return { text: `${e.city} was founded.`, tone: 'good', at: e.at };
    case 'built':
      return { text: `${e.city} finished: ${itemName(e.item)}.`, tone: 'good', at: e.at };
    case 'learned':
      return { text: `Your people learned ${TECHS[e.tech].name}.`, tone: 'good' };
    case 'era':
      return { text: `You have entered the ${ERAS[e.era]!.name}.`, tone: 'good' };
    case 'met':
      return { text: `You met ${who(e.seat)}.`, tone: 'plain' };
    case 'fight': {
      const pirates = e.seat === RAIDERS && !!e.theirs && UNITS[e.theirs].domain === 'sea';
      const mine = e.mine ? `Your ${UNITS[e.mine].name}` : 'Your city';
      const theirs = pirates
        ? `a pirate ${UNITS[e.theirs!].name}`
        : e.theirs
          ? `${whose(e.seat)} ${UNITS[e.theirs].name}`
          : `${whose(e.seat)} city`;
      const end = e.lost ? ' and was lost' : e.won ? ' and won' : '';
      return {
        text: `${mine} fought ${theirs}${end}. Dealt ${e.dealt} damage, took ${e.taken}.${e.flank ? ' The attack came from more than one side.' : ''}`,
        tone: e.lost ? 'bad' : e.won ? 'good' : 'plain',
        at: e.at,
      };
    }
    case 'took-city':
      return { text: `You captured ${e.city} from ${who(e.from)}.`, tone: 'good', at: e.at };
    case 'lost-city':
      return { text: `${who(e.to)} captured ${e.city}.`, tone: 'bad', at: e.at };
    case 'captured':
      return { text: `You captured a ${UNITS[e.unit].name}.`, tone: 'good', at: e.at };
    case 'lost-unit':
      return { text: `Your ${UNITS[e.unit].name} was captured.`, tone: 'bad', at: e.at };
    case 'found-failed':
      return {
        text: 'A city could not be founded there: another city or its land is too close.',
        tone: 'bad',
        at: e.at,
      };
    case 'war':
      if (e.town) {
        const { name } = TOWNS[e.town];
        return {
          text: e.byMe
            ? `${name} was at war with ${who(e.seat)}, so now you are.`
            : `${who(e.seat)} took over ${name}, so your war with the town is now with them.`,
          tone: 'bad',
        };
      }
      return e.byMe
        ? { text: `You are now at war with ${who(e.seat)}.`, tone: 'plain' }
        : { text: `${who(e.seat)} declared war on you. They can attack when this turn ends.`, tone: 'bad' };
    case 'peace':
      return { text: `You are at peace with ${who(e.seat)}.`, tone: 'good' };
    case 'peace-offer':
      return { text: `${who(e.seat)} offers you peace.`, tone: 'plain' };
    case 'covered':
      return { text: 'You did not end this turn yourself, so a bot finished it for you.', tone: 'bad' };
    case 'eliminated':
      return e.seat === view.seat
        ? { text: 'Your country has fallen.', tone: 'bad' }
        : { text: `${who(e.seat)} is out of the match.`, tone: 'plain' };
    case 'broke':
      return { text: `You ran out of gold, so a ${UNITS[e.unit].name} left.`, tone: 'bad' };
    case 'blocked':
      return {
        text: `Your ${UNITS[e.unit].name} could not go on: the way is blocked.`,
        tone: 'bad',
        at: e.at,
      };
    case 'explored':
      return {
        text: `Your ${UNITS[e.unit].name} has explored everywhere it can safely reach, and needs new orders.`,
        tone: 'plain',
        at: e.at,
      };
    case 'switched':
      return {
        text: `${e.city}: ${itemName(e.from)} is outdated. ${e.to ? `Its progress moved to ${itemName(e.to)}.` : 'Its progress became gold.'}`,
        tone: 'plain',
        at: e.at,
      };
    case 'level':
      return {
        text: `${e.who ? generalTitle(e.who) : `Your ${UNITS[e.unit].name}`} has earned a promotion.`,
        tone: 'good',
        at: e.at,
      };
    case 'routed':
      return {
        text: `Enemies caught ${generalTitle(e.who)} without guards. The general got away to ${e.city}, badly wounded, and the army has no leader.`,
        tone: 'bad',
        at: e.at,
      };
    case 'drove-off':
      return {
        text: `You caught ${generalTitle(e.who)} of ${who(e.seat)} without guards. The general fled, badly wounded.`,
        tone: 'good',
        at: e.at,
      };
    case 'upgraded':
      return { text: `Your ${UNITS[e.from].name} became a ${UNITS[e.to].name}.`, tone: 'good', at: e.at };
    case 'upgrade-failed':
      return {
        text: `Your ${UNITS[e.unit].name} could not be upgraded. No gold was spent on it.`,
        tone: 'bad',
        at: e.at,
      };
    case 'wrecked':
      return {
        text: `You wrecked ${theWork(e.what)}${e.seat === undefined ? '' : ` belonging to ${who(e.seat)}`}${e.gold ? ` and took ${e.gold} gold` : ''}.`,
        tone: 'good',
        at: e.at,
      };
    case 'lost-land':
      return {
        text: `${who(e.seat)} wrecked your ${(isDistrict(e.what) ? DISTRICTS[e.what].name : workName(e.what)).toLowerCase()}.`,
        tone: 'bad',
        at: e.at,
      };
    case 'no-supply':
      return {
        text: `${e.city} stopped making ${itemName(e.item)}: you do not have enough of what it needs. Its progress is kept.`,
        tone: 'bad',
        at: e.at,
      };
    case 'nuke': {
      const by = e.by === view.seat ? 'You' : who(e.by);
      return {
        text: e.stopped
          ? `${by} launched a nuclear weapon, but it was shot down.`
          : `${by} used a nuclear weapon.`,
        tone: 'bad',
        ...(e.at === undefined ? {} : { at: e.at }),
      };
    }
    case 'nuke-loss':
      return {
        text: `Nuclear blast or fallout: ${[
          ...(e.city ? [`${e.city} was devastated`] : []),
          ...(e.units ? [`you lost ${plural(e.units, 'unit')}`] : []),
          ...(e.hurt ? [`${plural(e.hurt, 'unit')} of yours ${e.hurt === 1 ? 'was' : 'were'} hurt`] : []),
          ...(e.land
            ? [`${plural(e.land, 'tile')} of your land ${e.land === 1 ? 'was' : 'were'} ruined`]
            : []),
        ].join(', ')}.`,
        tone: 'bad',
        at: e.at,
      };
    case 'wonder-built': {
      const { name } = WONDERS[e.wonder];
      if (e.seat === view.seat)
        return { text: `${e.city} completed a wonder: ${name}!`, tone: 'good', at: e.at };
      const by = e.seat === null ? 'A country you have not met' : who(e.seat);
      return { text: `${by} completed a wonder: ${name}.`, tone: 'plain' };
    }
    case 'wonder-missed':
      return {
        text: `${e.city} was too late to build ${WONDERS[e.wonder].name}. You got ${e.gold} gold for the work.`,
        tone: 'bad',
        at: e.at,
      };
    case 'trade-ended':
      return {
        text: `The trade route from ${e.city} to ${e.to} has ended.${e.full ? ' You had more routes than your country can keep now.' : ''}`,
        tone: 'bad',
        at: e.at,
      };
    case 'wonder':
      return {
        text: `You ${e.first ? 'were the first to find' : 'found'} ${NATURAL_WONDERS[e.wonder].name}, worth ${e.science} science. ${NATURAL_WONDERS[e.wonder].story}`,
        tone: 'good',
        at: e.at,
      };
    case 'place': {
      const known = view.places.find((p) => p.id === e.place);
      const title = placeTitle({ kind: e.kind, name: known?.name ?? e.name });
      const choice = (known?.options?.length ?? 0) > 1 ? ' Tap to choose another name.' : '';
      return {
        text: e.real
          ? `You were the first to find the ${title}.`
          : `You were the first to find a ${PLACE_KINDS[e.kind].toLowerCase()}. Your people call it ${e.kind === 'river' ? 'the ' : ''}${title}.${choice}`,
        tone: 'good',
        at: e.at,
        place: e.place,
      };
    }
    case 'find': {
      const found = {
        science: `old writings worth ${e.amount} science`,
        gold: `${e.amount} gold`,
        map: `a map of ${plural(e.amount, 'tile')} around it`,
      }[e.gives];
      return {
        text: `Your people searched an abandoned settlement and found ${found}.`,
        tone: 'good',
        at: e.at,
      };
    }
    case 'camp-cleared':
      return {
        text: `You cleared a raider camp and took ${e.gold} gold.${e.by === undefined ? '' : ` Among the loot was proof that ${who(e.by)} had paid them to attack you.`}`,
        tone: 'good',
        at: e.at,
      };
    case 'raid-deal':
      return {
        text:
          e.seat === undefined
            ? `Raiders took ${e.gold} gold and leave you alone until turn ${e.until}.`
            : `Raiders took ${e.gold} gold to bother ${who(e.seat)} until turn ${e.until}.`,
        tone: 'good',
        at: e.at,
      };
    case 'raid-refused':
      return {
        text: e.gone
          ? 'The raiders you wanted to pay are gone. You kept your gold.'
          : 'The raiders turned your offer down. You kept your gold.',
        tone: 'bad',
        at: e.at,
      };
    case 'raid-over': {
      const what = e.seat === undefined ? 'peace with raiders' : `raiders you sent against ${who(e.seat)}`;
      const text = {
        time:
          e.seat === undefined
            ? 'Your peace with a raider camp has run out.'
            : `The ${what} have finished their work.`,
        early: `The ${what} stopped early.`,
        gone: e.seat === undefined ? 'The raider camp you paid is gone.' : `The camp of the ${what} is gone.`,
      }[e.why];
      return { text, tone: e.why === 'time' && e.seat !== undefined ? 'plain' : 'bad', at: e.at };
    }
    case 'plundered':
      return {
        text: `Pirates robbed the trade between ${e.city} and ${e.to} of ${e.gold} gold.`,
        tone: 'bad',
        at: e.at,
      };
    case 'hired':
      return {
        text: `A hired ${UNITS[e.unit].name} reported to ${e.city}, and stays until turn ${e.until}.`,
        tone: 'good',
        at: e.at,
      };
    case 'hire-failed':
      return {
        text: `A hired ${UNITS[e.unit].name} found no room in ${e.city}. Your ${e.gold} gold came back.`,
        tone: 'bad',
      };
    case 'unpaid': {
      const who = e.unit ? UNITS[e.unit].name : '';
      const what = {
        hire: `hire a ${who}`,
        stay: `keep a hired ${who}`,
        raiders: 'pay raiders',
        company: 'found a company',
        city: `make ${e.city} a full city`,
        park: `open a national park at ${e.city}`,
      }[e.what];
      return { text: `You no longer had the ${e.gold} gold to ${what} when the turn ended.`, tone: 'bad' };
    }
    case 'joined-city':
      return e.to === view.seat
        ? {
            text: `${e.city} left ${who(e.from)} and joined you. Its people admire your culture.`,
            tone: 'good',
            at: e.at,
          }
        : {
            text: `${e.city} left you and joined ${who(e.to)}. It was unhappy, and their culture was stronger there.`,
            tone: 'bad',
            at: e.at,
          };
    case 'drift': {
      const mine = e.owner === view.seat;
      if (!e.on)
        return mine
          ? { text: `${e.city} no longer wants to join ${who(e.to)}.`, tone: 'good', at: e.at }
          : { text: `${e.city} no longer wants to leave ${who(e.owner)} for you.`, tone: 'plain', at: e.at };
      return mine
        ? {
            text: `${e.city} is unhappy and wants to join ${who(e.to)}. It leaves in about ${plural(e.turns ?? 1, 'turn')} unless you make it content.`,
            tone: 'bad',
            at: e.at,
          }
        : {
            text: `The people of ${e.city} are unhappy with ${who(e.owner)}, and want to join you.`,
            tone: 'good',
            at: e.at,
          };
    }
    case 'park':
      return {
        text: `${e.city} opened a national park. ${plural(e.tiles, 'tile')} of wild land are now protected for good.`,
        tone: 'good',
        at: e.at,
      };
    case 'park-failed':
      return {
        text: `The land near ${e.city} had changed too much for the national park you chose. You paid nothing.`,
        tone: 'bad',
        at: e.at,
      };
    case 'role':
      return {
        text: e.role
          ? `${e.city} is now a small town. Job: ${roleDef(e.role).name.toLowerCase()}.`
          : e.free
            ? `${e.city} became a full city at no cost, because your country had no other.`
            : `${e.city} has grown into a full city, and can make things again.`,
        tone: 'good',
        at: e.at,
      };
    case 'governor': {
      const { name } = governorDef(e.governor);
      return e.news === 'rank'
        ? {
            text: `Your ${name} in ${e.city} has learned a lot, and now does more for the city.`,
            tone: 'good',
            at: e.at,
          }
        : { text: `Your ${name} has no city any more. Send them to another one.`, tone: 'bad' };
    }
    case 'hire-over':
      return { text: `A hired ${UNITS[e.unit].name} served its time and left.`, tone: 'plain', at: e.at };
    case 'company':
      return e.seat === view.seat
        ? { text: `Your ${COMPANIES[e.good].name} has opened in ${e.city}.`, tone: 'good', at: e.at }
        : { text: `${who(e.seat)} founded a ${COMPANIES[e.good].name}.`, tone: 'plain' };
    case 'company-failed':
      return {
        text: `Your ${COMPANIES[e.good].name} could not open: its city or its sources were lost. Your ${e.gold} gold came back.`,
        tone: 'bad',
      };
    case 'company-grew':
      return {
        text: `Your ${COMPANIES[e.good].name} has grown to size ${e.size}.`,
        tone: 'good',
        at: e.at,
      };
    case 'company-idle':
      return {
        text: `Your ${COMPANIES[e.good].name} is at a standstill: too few of its sources are left in use.`,
        tone: 'bad',
        at: e.at,
      };
    case 'company-fled':
      return {
        text: `Your ${COMPANIES[e.good].name} lost its city. It is now run from ${e.city}${e.shrank ? ', and is one size smaller' : ''}.`,
        tone: 'bad',
        at: e.at,
      };
    case 'monopoly': {
      const good = RESOURCES[e.good].name.toLowerCase();
      if (e.seat === view.seat)
        return e.on
          ? { text: `You hold a monopoly on ${good}! Your company earns double.`, tone: 'good' }
          : { text: `You no longer hold a monopoly on ${good}.`, tone: 'bad' };
      return {
        text: `${who(e.seat)} ${e.on ? 'now holds' : 'no longer holds'} a monopoly on ${good}.`,
        tone: 'plain',
      };
    }
    case 'sacked':
      return { text: `Raiders sacked ${e.city} and carried off ${e.gold} gold.`, tone: 'bad', at: e.at };
    case 'pillaged':
      return {
        text: `${e.sea ? 'Pirates' : 'Raiders'} wrecked ${theWork(e.what)}.`,
        tone: 'bad',
        at: e.at,
      };
    case 'town-met':
      return {
        text: `You met the independent town of ${TOWNS[e.town].name}. ${TOWNS[e.town].story}`,
        tone: 'good',
        at: e.at,
      };
    case 'dilemma':
      return {
        text: `${DILEMMAS[e.dilemma].name}. Your people in ${e.city} are waiting for your decision.`,
        tone: 'plain',
      };
    case 'dilemma-settled': {
      const { name, text, now } = answerDef(e.dilemma, e.answer);
      const late = e.alone ? 'You did not decide in time. ' : '';
      return {
        text: `${DILEMMAS[e.dilemma].name}: ${lowerFirst(name)}. ${late}${inPlace(text, e, view)}${broughtText(gainOf(now, e.era, view.speed))}`,
        tone: 'plain',
      };
    }
    case 'dilemma-back': {
      const { later } = answerDef(e.dilemma, e.answer);
      const gain = gainOf(later?.gives, e.era, view.speed, e.twice);
      return {
        text: `${inPlace(later?.text ?? '', e, view)}${e.twice ? ' It brings twice as much, because you were ready for it.' : ''}${broughtText(gain)}`,
        // Speculation is the only thing that can come back to hurt.
        tone: JSON.stringify(gain.effects ?? {}).includes('-') ? 'bad' : 'good',
      };
    }
    case 'town-fell':
      return { text: `The independent town of ${TOWNS[e.town].name} has fallen.`, tone: 'plain' };
    case 'town-ally':
      return e.on
        ? { text: `${TOWNS[e.town].name} is now your ally.`, tone: 'good', at: e.at }
        : { text: `${TOWNS[e.town].name} is no longer your ally.`, tone: 'bad', at: e.at };
    case 'town-lead': {
      const { name } = TOWNS[e.town];
      const back = e.seat === view.seat;
      return {
        text: back
          ? `You now lead ${name}.`
          : `${view.players[e.seat]!.name} is back, and now leads the town of ${name}.`,
        tone: back ? 'good' : 'plain',
        ...(e.at === undefined ? {} : { at: e.at }),
      };
    }
    case 'lead-failed':
      return { text: 'You could not take over that town. You can choose another one.', tone: 'bad' };
    case 'town-friend': {
      const { name } = TOWNS[e.town];
      const { name: leader } = view.players[e.seat]!;
      return e.on
        ? { text: `${name}, led by ${leader}, stands by you now.`, tone: 'good' }
        : { text: `${name}, led by ${leader}, no longer stands by you.`, tone: 'bad' };
    }
    case 'town-asks':
      return {
        text: `${TOWNS[e.town].name} asks for help. ${wishText(e.wish, view.speed, view.players[view.seat]!.civ)}`,
        tone: 'plain',
        at: e.at,
      };
    case 'town-thanks':
      return {
        text: `${TOWNS[e.town].name} thanks you for your help. Your standing there rose by ${e.amount}.`,
        tone: 'good',
        at: e.at,
      };
    case 'aid-failed':
      return {
        text: `You could not lend ${TOWNS[e.town].name} any ${resourceDef(e.resource).name.toLowerCase()}, because you had none left. The town still hopes for it.`,
        tone: 'bad',
        at: e.at,
      };
    case 'policy':
      return { text: `Your people learned a policy: ${POLICIES[e.policy].name}.`, tone: 'good' };
    case 'belief':
      return { text: `Your people took up a belief: ${BELIEFS[e.belief].name}.`, tone: 'good' };
    case 'sharing': {
      const by = e.by === null ? 'a country you have not met' : who(e.by);
      if (e.by === view.seat)
        return {
          text: e.on ? `${e.city} now shares your beliefs.` : `${e.city} no longer shares your beliefs.`,
          tone: e.on ? 'good' : 'bad',
          at: e.at,
        };
      return {
        text: `Your people in ${e.city} ${e.on ? 'took up' : 'gave up'} beliefs from ${by}.`,
        tone: 'plain',
        at: e.at,
      };
    }
    case 'pilgrims':
      return e.arrived
        ? { text: `Your pilgrims reached ${e.city} and won followers there.`, tone: 'good', at: e.at! }
        : {
            text: `Your pilgrims${e.city ? ` to ${e.city}` : ''} stayed at home, because the way was closed. Your faith was kept.`,
            tone: 'bad',
          };
    case 'rumour':
      return {
        text: `Word goes round that ${who(e.seat)} cheats its partners. Nobody has shown any proof.`,
        tone: 'plain',
      };
    case 'spy-free':
      return {
        text: `Your captured spy is free, and came home${e.city ? ` from ${e.city}` : ''}.`,
        tone: 'good',
      };
    case 'government':
      return { text: `Your government is now: ${GOVERNMENTS[e.government].name}.`, tone: 'good' };
    case 'person':
      return { text: `${PEOPLE[e.person].name} has come to help your country.`, tone: 'good' };
    case 'person-used': {
      const { name, kind } = PEOPLE[e.person];
      return {
        text: e.settled
          ? `${name} settled in ${e.city}.`
          : `${name} ${{ scientist: 'shared a leap in research', engineer: `sped up the work in ${e.city}`, merchant: 'filled your treasury', artist: 'created a masterpiece', commander: 'healed and trained your army' }[kind]}.`,
        tone: 'good',
        ...(e.at === undefined ? {} : { at: e.at }),
      };
    }
    case 'treasure': {
      const { name, kind } = TREASURES[e.treasure];
      if (e.traded) return { text: `A treasure came to you in a deal: ${name}.`, tone: 'good' };
      return {
        text: `${kind === 'artifact' ? 'You dug up a treasure' : 'You have a new masterpiece'}: ${name}. ${e.city ? `It is on display in ${e.city}.` : 'It is in storage until a city has room for it.'}`,
        tone: 'good',
        ...(e.at === undefined ? {} : { at: e.at }),
      };
    }
    case 'deal-offer':
      return { text: `${who(e.seat)} offered you a deal, good for one turn.`, tone: 'plain' };
    case 'deal':
      return { text: `Your deal with ${who(e.seat)} was carried out.`, tone: 'good' };
    case 'deal-refused':
      return { text: `${who(e.seat)} did not take up your deal.`, tone: 'plain' };
    case 'deal-failed':
      return {
        text: `Your deal with ${who(e.seat)} fell through. Nothing changed hands.`,
        tone: 'bad',
      };
    case 'deal-broken':
      return {
        text: e.byMe
          ? `You could not keep your side of a deal with ${who(e.seat)}, so it is over.`
          : `${who(e.seat)} could not keep their side of a deal with you, so it is over.`,
        tone: 'bad',
      };
    case 'pact':
      return { text: `Agreed with ${who(e.seat)}: ${PACTS[e.pact].name.toLowerCase()}.`, tone: 'good' };
    case 'pact-ending':
      return {
        text: `${e.byMe ? 'You are' : `${who(e.seat)} is`} ending your agreement${e.byMe ? ` with ${who(e.seat)}` : ''}: ${bondName(e.pact).toLowerCase()}. It stops after turn ${e.until}.`,
        tone: e.byMe ? 'plain' : 'bad',
      };
    case 'pact-ended':
      return {
        text: `Your agreement with ${who(e.seat)} has ended: ${bondName(e.pact).toLowerCase()}.`,
        tone: 'plain',
      };
    case 'ally-war':
      return {
        text: `${who(e.seat)} attacked your ally ${who(e.ally)}, so you are at war with them too.`,
        tone: 'bad',
      };
    case 'ceded':
      return e.to === view.seat
        ? { text: `${who(e.from)} handed ${e.city} over to you.`, tone: 'good', at: e.at }
        : { text: `You handed ${e.city} over to ${who(e.to)}.`, tone: 'bad', at: e.at };
    case 'attacked': {
      // Those at war hear of it in their own way.
      if (e.on === view.seat || e.by === view.seat) return null;
      const how =
        e.how === 'just-war'
          ? 'and had a good reason'
          : e.how === 'warned-war'
            ? 'after condemning them in public'
            : 'without a good reason';
      return { text: `${who(e.by)} declared war on ${who(e.on)}, ${how}.`, tone: 'plain' };
    }
    case 'promise': {
      const mine = e.by === view.seat;
      const by = mine ? 'You' : who(e.by);
      const to = e.to === view.seat ? 'you' : who(e.to);
      return {
        text: `${by} ${e.kept ? 'kept' : 'broke'} a promise to ${to}: ${vowName(view, e.what)}.`,
        tone: e.kept ? 'good' : 'bad',
      };
    }
    case 'embargo': {
      const by = e.by === view.seat ? 'You' : who(e.by);
      const on = e.on === view.seat ? 'you' : who(e.on);
      return {
        text: e.start
          ? `${by} stopped all trade with ${on}.${e.by !== view.seat && e.on !== view.seat ? ' You can join in, under Rivals.' : ''}`
          : `${by} will trade with ${on} again.`,
        tone: e.on === view.seat ? (e.start ? 'bad' : 'good') : 'plain',
      };
    }
    case 'statement': {
      const by = e.by === view.seat ? 'You' : who(e.by);
      const on = e.on === view.seat ? 'you' : who(e.on);
      return {
        text: `${by} ${e.say === 'praise' ? 'praised' : 'condemned'} ${on} in public.`,
        tone: e.on !== view.seat ? 'plain' : e.say === 'praise' ? 'good' : 'bad',
      };
    }
    case 'spy-new':
      return { text: 'A spy has joined your service. Open Rivals to send them somewhere.', tone: 'good' };
    case 'spy-home':
      return { text: `Your spy came home${e.city ? ` from ${e.city}` : ''}.`, tone: 'plain' };
    case 'spy-done':
      return { text: `Your spy in ${e.city} ${deed(e)}.`, tone: 'good', at: e.at };
    case 'spy-failed':
      return {
        text: e.caught
          ? `Your spy was caught in ${e.city} and is held there. Another spy can free them. If not, someone takes their place in a while.`
          : `Your spy in ${e.city} failed, but got away: ${MISSIONS[e.mission].name.toLowerCase()}.`,
        tone: 'bad',
        at: e.at,
      };
    case 'spied':
      return {
        text: e.worked
          ? `A foreign spy in ${e.city} ${deed(e)}. Nobody knows who sent them.`
          : `You caught a spy from ${who(e.seat!)} in ${e.city}, and hold them there. The plan was: ${MISSIONS[e.mission].name.toLowerCase()}.`,
        tone: e.worked ? 'bad' : 'good',
        at: e.at,
      };
    case 'project': {
      const mine = e.seat === view.seat;
      const by = mine ? 'You' : e.seat === null ? 'A country you have not met' : who(e.seat);
      const done =
        e.project === 'mars'
          ? `launched the ${PROJECTS.mars.name}. It lands when turn ${e.lands} ends`
          : `completed a space project: ${PROJECTS[e.project].name}`;
      return {
        text: `${by} ${done}.`,
        tone: mine ? 'good' : e.project === 'mars' ? 'bad' : 'plain',
        ...(mine && e.at !== undefined ? { at: e.at } : {}),
      };
    }
    case 'ship-lost':
      return {
        text:
          e.seat === view.seat
            ? 'The city that guided your Mars Expedition fell, and the expedition was lost.'
            : `The Mars Expedition of ${e.seat === null ? 'a country you have not met' : who(e.seat)} was lost.`,
        tone: e.seat === view.seat ? 'bad' : 'good',
      };
    case 'favourite': {
      const mine = e.by === view.seat;
      return {
        text: `${mine ? 'Your culture' : `The culture of ${who(e.by)}`} is ${e.on ? 'now' : 'no longer'} the favourite in ${mine ? who(e.of) : 'your country'}.`,
        tone: mine === e.on ? 'good' : 'bad',
      };
    }
    case 'council': {
      if (e.leader === null)
        return { text: 'The World Council voted. Nobody won enough votes.', tone: 'plain' };
      const mine = e.leader === view.seat;
      return {
        text: `The World Council elected ${mine ? 'you' : who(e.leader)}${e.again ? ' again' : ` as its leader. Being elected again next time wins the match`}.`,
        tone: mine ? 'good' : 'bad',
      };
    }
    case 'crisis-omen':
      return {
        text: `${CRISES[e.kind][e.era].omen} ${e.kind === 'plague' ? 'A plague' : 'Peoples on the move'} will reach every country on turn ${e.starts}.`,
        tone: 'bad',
      };
    case 'crisis':
      return e.kind === 'plague'
        ? {
            text: `A plague has reached every country.${e.healers ? ` ${plural(e.healers, 'group of Healers has', 'groups of Healers have')} joined you. Send them to cities that are ill.` : ''}`,
            tone: 'bad',
          }
        : {
            text: 'Peoples on the move have reached every country. Offer them a home, or send soldiers to see them safely on.',
            tone: 'plain',
          };
    case 'crisis-over': {
      const { grade, kind } = e;
      const what = kind === 'plague' ? 'The plague is over' : 'The great movement of peoples is over';
      return {
        text: `${what}. ${crisisCount(e)}${grade === 'well' ? ' Your country came through it well.' : ''}`,
        tone: grade === 'well' ? 'good' : 'plain',
      };
    }
    case 'sick':
      return {
        text: `${e.city} has fallen ill${e.by === 'trade' ? '. The plague came with the traders' : e.by === 'near' ? '. The plague came from a city nearby' : ''}.`,
        tone: 'bad',
        at: e.at,
      };
    case 'recovered': {
      const help = e.help.length ? ` Healers from ${listed(e.help.map(who))} helped.` : '';
      return {
        text: `${e.city} is healthy again${e.lost ? `, after losing ${plural(e.lost, 'citizen')}` : ', and nobody was lost'}.${help}`,
        tone: e.lost ? 'plain' : 'good',
        at: e.at,
      };
    }
    case 'healed':
      return {
        text: `Your Healers helped ${e.city} through the plague. ${who(e.seat)} will remember it.`,
        tone: 'good',
        at: e.at,
      };
    case 'folk-home':
      return {
        text: `${e.city} gave a home to a people on the move for ${e.gold} gold, and grew by ${plural(e.size, 'citizen')}.`,
        tone: 'good',
        at: e.at,
      };
    case 'folk-guided':
      return { text: 'Your soldiers saw a people safely on.', tone: 'good', at: e.at };
    case 'folk-missed':
      return {
        text: e.poor
          ? 'You no longer had the gold to give a people a home.'
          : 'A people you offered a home has gone elsewhere. You keep your gold.',
        tone: 'plain',
      };
    case 'folk-stripped':
      return {
        text: `Nobody has helped the people on your land. They took what they needed, and ${theWork(e.what)} is gone.`,
        tone: 'bad',
        at: e.at,
      };
    case 'folk-risen':
      return {
        text: 'A people nobody helped has taken up arms.',
        tone: 'bad',
        at: e.at,
      };
    case 'disaster-coming':
      return {
        text: `${DISASTERS[e.kind].signs}. ${DISASTERS[e.kind].name} expected when turn ${e.strikes} ends.`,
        tone: 'bad',
        at: e.at,
      };
    case 'disaster': {
      const lost = [
        ...(e.cities.length ? [`${listed(e.cities)} suffered`] : []),
        ...(e.hurt ? [`${plural(e.hurt, 'of your units was', 'of your units were')} hurt`] : []),
        ...(e.land
          ? [
              e.kind === 'drought'
                ? `${plural(e.land, 'tile')} of your land dried out`
                : `${plural(e.land, 'improvement was', 'improvements were')} wrecked`,
            ]
          : []),
      ];
      const soil = e.soil
        ? ` It left richer soil on ${plural(e.soil, 'of your tiles', 'of your tiles')}.`
        : '';
      return {
        text: `${HAPPENED[e.kind]}${lost.length ? `: ${listed(lost)}` : ', and you lost nothing'}.${soil}`,
        tone: lost.length ? 'bad' : soil ? 'good' : 'plain',
        at: e.at,
      };
    }
    case 'sea-warning':
      return {
        text: `The ice is melting. The sea will rise when turn ${e.on} ends, and flood low land beside it.`,
        tone: 'bad',
      };
    case 'sea':
      return e.up
        ? { text: 'The sea has risen. Low land on every coast is under water.', tone: 'bad' }
        : { text: 'The world has cooled, and the sea has fallen again.', tone: 'good' };
    case 'flooded':
      return e.dry
        ? {
            text: `${plural(e.tiles.length, 'tile')} of your land ${e.tiles.length === 1 ? 'is' : 'are'} dry again.`,
            tone: 'good',
            at: e.at,
          }
        : { text: `The sea took ${plural(e.tiles.length, 'tile')} of your land.`, tone: 'bad', at: e.at };
    case 'head-start': {
      const names = e.techs.map((t) => TECHS[t].name);
      const last = names.length > 1 && names.length < 4 ? names.pop() : undefined;
      const list = names.length > 3 ? `${names.length} technologies` : names.join(', ');
      return {
        text: `What your people did gives them a head start on ${list}${last ? ` and ${last}` : ''}.`,
        tone: 'good',
      };
    }
    case 'heirs':
      return {
        text: `Every country gets a new ruler when turn ${e.on} ends. Choose yours under Country, Strengths.`,
        tone: 'plain',
      };
    case 'ruler': {
      const gone = e.was ? `The reign of ${RULERS[e.was].name} is over. ` : '';
      return {
        text: `${gone}${RULERS[e.ruler].name} now leads ${e.seat === view.seat ? 'your country' : landOf(view.players[e.seat]!.civ)}.`,
        tone: e.seat === view.seat ? 'good' : 'plain',
      };
    }
    case 'power': {
      const rose = e.to > e.from;
      if (e.seat !== view.seat) {
        const land = landOf(view.players[e.seat]!.civ);
        return { text: `${land} is ${rose ? 'now' : 'no longer'} a superpower.`, tone: 'plain' };
      }
      const people = shiftOf(e.from, { level: e.to, era: calendarEra(e.turn + 1, view.turnLimit) }).people;
      const moved = !people
        ? ''
        : rose
          ? ' People move to your cities, and Settlers and soldiers gather at your capital.'
          : ' People are leaving your cities.';
      return {
        text: `A new era: your country is now ${powerName(e.to)}.${moved}`,
        tone: rose ? 'good' : 'bad',
      };
    }
    case 'aim-offer':
      return { text: 'Your people suggest new goals. Choose one under Country, Goals.', tone: 'plain' };
    case 'aim-reached':
      return { text: `You reached your goal: ${AIMS[e.aim].name}!`, tone: 'good' };
    case 'aim-missed':
      return { text: `Time ran out for your goal: ${AIMS[e.aim].name}.`, tone: 'bad' };
    case 'glory': {
      const fame = e.glories.reduce((sum, g) => sum + g.fame, 0);
      return {
        text: `Your people will remember this. ${listText(e.glories.map((g) => gloryText(g, view)))}: +${fame} fame.`,
        tone: 'good',
      };
    }
    case 'age': {
      const { name } = ageDef(e.kind);
      const era = ERAS[e.era]!.name;
      if (e.seat !== view.seat)
        return {
          text: `${who(e.seat)} ${e.kind === 'dark' ? 'has fallen into' : 'has entered'} ${article(name.toLowerCase())}.`,
          tone: 'plain',
        };
      return {
        text: `The ${era} begins as ${article(name.toLowerCase())} for your country.${e.kind === 'steady' ? '' : ' Choose its focus under Country, Age.'}`,
        tone: e.kind === 'dark' ? 'bad' : e.kind === 'steady' ? 'plain' : 'good',
      };
    }
    case 'fair-open': {
      const { name } = FAIRS[e.fair];
      return {
        text: `Preparations for the ${name} have begun. Every country can give work until turn ${e.until} ends. Open More, then Fairs and Games.`,
        tone: 'plain',
      };
    }
    case 'fair-over': {
      const { name } = FAIRS[e.fair];
      const winner =
        e.winner === undefined
          ? 'Nobody gave enough to win'
          : `${e.winner === null ? 'A country you have not met' : who(e.winner)} won`;
      const text =
        e.medal === 'gold'
          ? 'You won gold, ahead of everyone else'
          : `${winner} gold${e.medal ? `, and you won ${e.medal}` : ''}`;
      return { text: `The ${name} came to an end. ${text}.`, tone: e.medal ? 'good' : 'plain' };
    }
    case 'agenda':
      return {
        text: `The World Council will vote on turn ${e.on}: ${listText(e.laws.map((l) => lowerFirst(LAWS[l].name)))}. Open Rivals, then Council, to read more.`,
        tone: 'plain',
      };
    case 'law': {
      const name = lowerFirst(LAWS[e.law].name);
      const now = e.repeal ? `ended a rule: ${name}` : `agreed on a new rule: ${name}. ${LAWS[e.law].blurb}`;
      const not = e.repeal ? `kept a rule: ${name}` : `turned down a rule: ${name}`;
      return { text: `The World Council ${(e.passed ? now : not).replace(/\.$/, '')}.`, tone: 'plain' };
    }
    case 'call': {
      const mine = e.against === view.seat;
      const by = mine ? 'You' : who(e.against);
      const did =
        e.why === 'nuke' ? 'used a nuclear weapon' : `took ${e.city}, the capital of ${youOr(e.victim!)}`;
      return {
        text: `${by} ${did}. Others can join forces against ${mine ? 'you' : 'them'} until turn ${e.until} ends.${mine ? '' : ' Open Rivals, then Council.'}`,
        tone: mine ? 'bad' : 'plain',
      };
    }
    case 'joined': {
      const me = e.seat === view.seat;
      return {
        text: `${me ? 'You' : who(e.seat)} ${e.on ? 'signed up to join' : 'will not join'} forces against ${youOr(e.against)}${e.on ? '' : ' after all'}.`,
        tone: e.against === view.seat ? (e.on ? 'bad' : 'good') : 'plain',
      };
    }
    case 'coalition': {
      const on = youOr(e.against);
      const mine = e.against === view.seat;
      const text = {
        formed: `A coalition ${e.mine ? 'you belong to ' : ''}went to war with ${on}.`,
        lapsed: `The call to join forces against ${on} has ended, and there is no coalition.`,
        won: `The coalition against ${on} reached its aim.${e.gold ? ` You got ${e.gold} gold.` : ''}`,
        failed: `The coalition against ${on} has ended without reaching its aim.`,
      }[e.end];
      const good = e.end === 'won' ? e.mine : e.end === 'formed' ? false : mine;
      const bad = mine ? !good : e.mine && e.end === 'failed';
      return { text, tone: good ? 'good' : bad ? 'bad' : 'plain' };
    }
    case 'road': {
      const { name } = ROADS[e.what];
      return {
        text: e.from
          ? `Traders have worn a ${name.toLowerCase()} all the way from ${e.from} to ${e.to}.`
          : e.gap
            ? `Your Worker built what it could of a ${name.toLowerCase()}${e.to ? ` to ${e.to}` : ''}. The rest of the way is on land that is not yours.`
            : `Your Worker finished a ${name.toLowerCase()}${e.to ? ` to ${e.to}` : ''}.`,
        tone: e.gap ? 'plain' : 'good',
        at: e.at,
      };
    }
    case 'finished':
      return null;
  }
}

/** What a player learns from something that happened while the turn is still open, or null. */
export function instantNews(before: View, now: View): string | null {
  if (before.turn !== now.turn || before.seat !== now.seat || now.ending) return null;
  const of = (v: View) => v.you.events.filter((e) => e.turn === v.turn);
  const last = of(now)
    .slice(of(before).length)
    .filter((e) => ['blocked', 'found-failed', 'met', 'town-met'].includes(e.type))
    .at(-1);
  return last ? (newsFor(last, now)?.text ?? null) : null;
}

export const ERRORS: Record<ClientError, string> = {
  'bad-request': 'That did not work. Please try again.',
  'wrong-turn': 'The turn had already ended, so that was not used.',
  'already-confirmed': 'You have already ended this turn.',
  'match-over': 'This match is over.',
  eliminated: 'Your country has fallen. You can only choose a town to lead.',
  'not-yours': 'That is no longer yours.',
  'not-allowed': 'You cannot do that there.',
  'cannot-reach': 'There is no way to get there.',
  'no-target': 'There is no enemy there.',
  'no-moves': 'It has used up its movement for this turn.',
  'at-peace': 'You are at peace with them. Declare war first.',
  embargo: 'There is an embargo between you.',
  'paid-off': 'You paid these raiders to leave you alone, so neither of you may attack the other.',
  law: 'A rule of the World Council forbids that.',
  treaty: 'A treaty with them does not allow that.',
  'too-poor': 'You do not have enough gold.',
  'no-routes': 'All your trade routes are in use.',
  'no-room': 'There is no room for that.',
  'all-explored': 'There is nowhere left to explore that it can safely reach.',
  'too-many-pins': 'You have as many marks as fit. Take one away first.',
  'not-found': 'No match was found with that code.',
  'not-a-member': 'You are not in this match.',
  'not-the-host': 'Only the host can start the match.',
  'already-started': 'That match has already started.',
  'not-started': 'The match has not started yet.',
  away: 'A bot is playing for you. Come back first.',
  'match-full': 'That match is full.',
  'country-taken': 'Someone already picked that country.',
  'too-many': 'That is more than one turn can hold. You can still end your turn.',
  'night-on': 'A match night is already on. End it first to choose another length.',
  'night-gone': 'That match night is no longer on offer.',
  'too-fast': 'You are writing very fast. Wait a moment and try again.',
  'sign-in-needed': 'Please sign in again.',
  'not-invited': 'You need a match code from a friend to play online.',
  'update-needed':
    'There is a newer version of Strata, and your friends’ matches need it. Your matches are safe.',
  'server-error': 'The game server had a problem. Nothing was lost. Please try again.',
  offline: 'No connection. Nothing was lost. Please try again.',
};

/** A strength factor as people read it: 1.25 is +25%. */
export const percent = (factor: number): string => `+${Math.round((factor - 1) * 100)}%`;
export const range = ([low, high]: readonly [number, number]): string =>
  low === high ? `${low}` : `${low} to ${high}`;

/** One line on what a unit does, for its card and the production list. */
export function strengthText(type: UnitTypeId, needs = true): string {
  const u = UNITS[type];
  const parts = u.nuke
    ? [`nuclear weapon, used once`, `range ${u.nuke.range}`, `blast ${plural(u.nuke.blast, 'tile')}`]
    : [
        ...(u.domain === 'air' ? [] : [`strength ${u.strength}`]),
        ...(u.ranged
          ? [
              `${u.domain === 'air' ? 'strikes' : 'shoots'} for ${u.ranged.strength} within ${plural(u.ranged.range, 'tile')}`,
            ]
          : []),
        ...(u.carries ? [`carries ${u.carries} aircraft`] : []),
        ...(u.guardsAir ? ['fights aircraft'] : []),
        ...(u.hidden ? ['hard to spot'] : []),
      ];
  for (const p of u.knows ?? []) parts.push(PERKS[p].name.toLowerCase());
  if (needs && u.resource) parts.push(`needs ${resourceDef(u.resource).name.toLowerCase()}`);
  return parts.join(', ');
}
