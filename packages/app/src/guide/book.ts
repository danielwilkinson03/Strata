/**
 * The in-game encyclopedia. Entries are built from the same tables the rules use, so their numbers are
 * always right and new units, buildings or technologies appear by themselves. Only the guide pages are
 * written by hand.
 */
import {
  ABILITIES,
  AGES,
  AIM_SCORE,
  AIMS,
  ALLY,
  type AnswerDef,
  ARMY_ROOM,
  ASK_THANKS,
  answerTurns,
  BELIEFS,
  BUILDING_IDS,
  BUILDINGS,
  BUY_RATE,
  BUYER_GOLD,
  bargainTurns,
  CALLS,
  CITIZENS_PER_DISTRICT,
  CITY_AIR_SPACE,
  CITY_RADIUS,
  CITY_SPACING,
  CIVS,
  type CivId,
  COLLECTION,
  COMPANY_COST,
  COMPANY_GROWTH,
  COMPANY_SOURCES,
  COMPANY_TECHS,
  COUNTRY_AGAIN,
  CRISES,
  CRISIS_ERAS,
  CRISIS_KINDS,
  coalitionTurns,
  companyDef,
  DARK_FAME,
  DEEDS,
  DIFFICULTIES,
  DIG_TECH,
  DILEMMAS,
  DILEMMAS_EACH,
  DISASTERS,
  DISTRICT_IDS,
  DISTRICT_REPAIR,
  DISTRICTS,
  DRIFT_REACH,
  DRIFT_SOURCES,
  DRIFT_STORY,
  DRIFT_TURNS,
  dealTurns,
  deedTurns,
  districtDef,
  ERAS,
  echoTurns,
  FAIR_IDS,
  FAIR_MEDALS,
  FAIR_PRIZES,
  FAIR_SCORE,
  FAIRS,
  FEATURES,
  FIERY_WONDERS,
  FIT_TO_LEAD,
  FLANK,
  FOCUSES,
  FORTIFIED,
  FRIEND,
  FUELS,
  fairTurns,
  featureDef,
  flightTurns,
  foundersOf,
  GATHER_REACH,
  GENERAL_IDS,
  GENERALS,
  GOOD_IDS,
  GOVERNMENTS,
  GOVERNOR_IDS,
  GUARD_ODDS,
  GUARD_TIES,
  governorDef,
  HEAD_START,
  HEALTHY,
  HELP_STEP,
  HILL_YIELDS,
  HOST_CULTURE,
  HOST_GOLD,
  hireTurns,
  ILL_WORK,
  IMPROVEMENTS,
  IN_FORT,
  IN_TRENCH,
  isBuildingOf,
  isGeneral,
  isSeat,
  isTown,
  isUnitOf,
  itemCost,
  joinTurns,
  LAST_START,
  LAWS,
  LEAD_REACH,
  LEADERSHIP,
  LEAST_MEMBERS,
  LIST_LIMIT,
  LURE,
  MANNERS,
  MARKET_GOLD,
  MEDALS,
  MISSIONS,
  MONOPOLY,
  MOST_BELIEFS,
  MOST_CEDED,
  MOST_FLANKS,
  MOST_GOOD,
  MOST_HELP,
  MOST_HIRED,
  MOST_LAND,
  MOST_PINS,
  MOVE_PARTS,
  merchantRate,
  missionTurns,
  NATURAL_WONDERS,
  NEAR,
  type Need,
  neededCount,
  needsOf,
  noticeTurns,
  OFFICE_ERAS,
  ON_DISPLAY,
  PACT_IDS,
  PACTS,
  PARK_BEAUTY,
  PARK_EACH,
  PARK_FLIGHT,
  PARK_GAINS,
  PARK_SOURCES,
  PARK_STORY,
  PARK_TECH,
  PARK_TILES,
  type PactDef,
  PEOPLE,
  PERK_IDS,
  PERKS,
  PERSON_KINDS,
  PILGRIM_SHARE,
  POLICIES,
  POWER,
  POWER_NAMES,
  type PowerLevel,
  PRAISE_TRUST,
  PROJECT_IDS,
  PROJECTS,
  PROPOSALS,
  partyTurns,
  plainBuilding,
  powerEffects,
  RANK_TURNS,
  REIGNS,
  RELIEF,
  RENOWN_BOOSTS,
  RENOWN_TECH,
  RENOWN_TIES,
  RENOWN_WIN_TECH,
  RESOURCES,
  RICHEST_SOIL,
  ROADS,
  ROLE_IDS,
  ROLE_LAND,
  ROLE_TURNS,
  RULERS,
  rankAt,
  reasonTurns,
  researchCost,
  resourceDef,
  roleDef,
  rulersOf,
  SCENERY,
  SEA_NOTICE,
  SEA_STEPS,
  SETTINGS,
  SHARED_FROM,
  SHARED_GIFT,
  SHUT_WORK,
  SKILL_ODDS,
  SMALL_BUILDINGS,
  SMALL_SIZE,
  SPEEDS,
  SPY_TECHS,
  type SpeedId,
  STAGES,
  START_TRUST,
  scaled,
  TECHS,
  TERRAIN,
  TOWN_RATE,
  TOWN_WAR_TURNS,
  TOWNS,
  TRADE_REACH,
  TRAVEL_TURNS,
  TREASURES,
  TRENCH_TURNS,
  type Tree,
  TURN_LIMIT_MS,
  taskOf,
  techDef,
  terrainDef,
  truceTurns,
  UNIT_IDS,
  UNITS,
  UNITS_PER_SOURCE,
  UNPOWERED,
  VICTORIES,
  type View,
  VOLCANOES,
  VOWS,
  type VowKind,
  WELCOME_RANGE,
  WELCOME_SIZE,
  WONDERS,
  type WonderDef,
  warningTurns,
  wiki,
  wordTurns,
  type Yields,
} from '@strata/engine';

import { DEFAULT_NIGHT, MISSED_BEFORE_END } from '@strata/match';
import { OLD_TUNES } from '../audio/themes.ts';
import {
  capital,
  featName,
  featText,
  listed,
  listText,
  lowerFirst,
  percent,
  plural,
  strengthText,
  threatText,
} from '../text.ts';
import type { IconName } from '../ui/Icon.tsx';
import {
  abilityText,
  buildingEffects,
  districtEffects,
  effectText,
  gainsText,
  ownBuilding,
  ownUnit,
  placeText,
  postText,
  powerText,
  projectText,
  reignText,
  roleExtra,
  settleText,
  unitEdge,
  wonderEffects,
} from './effects.ts';

export const SECTIONS = [
  ['guide', 'How to play', 'book'],
  ['tech', 'Technologies', 'science'],
  ['unit', 'Units', 'strength'],
  ['general', 'Famous generals', 'shield'],
  ['building', 'Buildings', 'city'],
  ['district', 'Districts', 'land'],
  ['role', 'Small towns', 'city'],
  ['governor', 'Governors', 'people'],
  ['wonder', 'World wonders', 'wonder'],
  ['improvement', 'Improvements', 'production'],
  ['resource', 'Resources', 'gold'],
  ['company', 'Companies', 'gold'],
  ['land', 'Land and sea', 'land'],
  ['natural', 'Natural wonders', 'land'],
  ['volcano', 'Volcanoes', 'land'],
  ['disaster', 'Natural disasters', 'storm'],
  ['crisis', 'Crises', 'sick'],
  ['government', 'Governments', 'country'],
  ['policy', 'Policies', 'news'],
  ['age', 'Focuses of an age', 'wonder'],
  ['belief', 'Beliefs', 'culture'],
  ['person', 'Great people', 'people'],
  ['treasure', 'Treasures', 'wonder'],
  ['pact', 'Treaties', 'book'],
  ['promise', 'Promises', 'done'],
  ['law', 'Council rules', 'book'],
  ['call', 'Joining forces', 'shield'],
  ['fair', 'Fairs and Games', 'wonder'],
  ['mission', 'Spy missions', 'sight'],
  ['victory', 'Ways to win', 'done'],
  ['project', 'Space projects', 'science'],
  ['civ', 'Countries', 'country'],
  ['ruler', 'Rulers', 'people'],
  ['town', 'Independent towns', 'city'],
  ['moment', 'Events from history', 'culture'],
  ['era', 'Eras', 'culture'],
] as const satisfies readonly (readonly [string, string, IconName])[];
export type Section = (typeof SECTIONS)[number][0];
export type EntryId = `${Section}:${string}`;

export interface Entry {
  id: EntryId;
  name: string;
  /** One line for lists and search. */
  brief: string;
  body?: readonly string[];
  facts: readonly (readonly [label: string, value: string])[];
  links: readonly (readonly [label: string, to: readonly EntryId[]])[];
  sources: readonly string[];
}

const listOf = <T extends object>(table: T) => Object.entries(table) as [keyof T & string, T[keyof T]][];
const yieldText = (y: Partial<Yields> | undefined, unit = ''): string =>
  Object.entries(y ?? {})
    .filter(([, n]) => n)
    .map(([k, n]) => `+${n}${unit} ${k}`)
    .join(', ');
const known = (rows: readonly (readonly [string, string | false | 0 | undefined])[]) =>
  rows.filter((r): r is readonly [string, string] => !!r[1]);
const some = (rows: readonly (readonly [string, readonly EntryId[]])[]) => rows.filter(([, to]) => to.length);
const tech = (id: string | undefined): EntryId[] => (id ? [`tech:${id}`] : []);
/** History text, for content that has it. */
const story = (def: object): readonly string[] =>
  'story' in def && typeof def.story === 'string' ? [def.story] : [];
const sources = (def: object): readonly string[] =>
  'sources' in def && Array.isArray(def.sources) ? def.sources : [];

const erasText = ([from, to]: readonly [from: number, to: number]): string =>
  from === to ? ERAS[from]!.name : `${ERAS[from]!.name} to ${ERAS[to]!.name}`;
const NEED_TEXT = {
  war: 'be at war with a country you have met',
  peace: 'be at peace with a country you have met',
  unhappy: 'have an unhappy city',
  'raising-wonder': 'have a city that is building a wonder',
  river: 'have a city beside a river',
  rich: 'have plenty of gold saved',
  conquered: 'have taken a city lately',
} as const satisfies Record<Extract<Need, string>, string>;
const needsText = (needs: readonly Need[], speed: SpeedId): string =>
  needs.length
    ? capital(
        needs
          .map((n) =>
            typeof n === 'string' ? NEED_TEXT[n] : lowerFirst(featText(n[0], neededCount(n[1], speed))),
          )
          .join(', and '),
      )
    : 'Nothing special';
const anywhere = (text: string): string =>
  capital(text.replaceAll('{city}', 'the city').replaceAll('{rival}', 'the other country'));
const answerText = ({ text, later }: AnswerDef, speed: SpeedId): string =>
  `${anywhere(text)}${
    later ? ` ${plural(echoTurns(later.after, speed), 'turn')} later: ${anywhere(later.text)}` : ''
  }`;

const ROLE_NAMES = {
  city: 'cities',
  civilian: 'civilians',
  general: 'generals',
  recon: 'scouts',
  melee: 'foot soldiers',
  spear: 'spears and pikes',
  ranged: 'shooters',
  siege: 'siege weapons',
  mounted: 'mounted units',
  armour: 'tanks',
  antiair: 'anti-air units',
  helicopter: 'helicopters',
  ship: 'ships',
  submarine: 'submarines',
  carrier: 'carriers',
  fighter: 'fighters',
  bomber: 'bombers',
  missile: 'missiles',
};
const turnsText = (turns: number, speed: SpeedId): string => {
  const n = scaled(turns, speed);
  return `${n} turn${n === 1 ? '' : 's'}`;
};
const HOURS = TURN_LIMIT_MS / 3_600_000;
const DEAL_TURNS = dealTurns('standard');
const NOTICE = noticeTurns('standard');
const TRUCE_TURNS = truceTurns('standard');
const FLIGHT = flightTurns('standard');
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const GUIDE: readonly [id: string, name: string, body: readonly string[], sources?: readonly string[]][] = [
  [
    'start',
    'Your first turns',
    [
      'Found a city straight away: the starting places are chosen to be good ones. Then choose something to study and something for the city to make.',
      'Use your Scout to explore. Finding other countries early tells you who your neighbours are and where there is room to grow.',
      'The big button always takes you to the next thing that needs a decision. When nothing is left, it ends your turn.',
    ],
  ],
  [
    'turns',
    'How turns work',
    [
      'Everyone plays the same turn at the same time. You confirm every move, attack and new city before it is ordered.',
      'In peace, units move as soon as you confirm, and new cities are founded at once. You see new land straight away, so this is final. If two players want the same place, whoever confirms first gets it. Something you cannot see may stand in the way, and then your unit stops beside it.',
      'Attacks always wait until the turn ends, and then all of them happen together. While you are at war with a country or a town, your soldiers, generals, ships and aircraft also move then. Settlers and Workers still move at once. Until the turn ends you can change orders that wait. Raiders do not count as a war.',
      'Nobody else sees what you did before the turn ends.',
      `The turn ends once every player has ended it. If someone takes longer than ${HOURS} hours, a bot finishes that turn for them, keeping whatever they already chose.`,
      'An ended turn cannot be reopened, and results are final for everyone.',
    ],
  ],
  [
    'advisor',
    'Your advisor',
    [
      'New to the game, or back after a while? Tap the light bulb above the map. Your advisor says what to watch out for, what your cities could make and what to study next, each with the reason. You can also ask about one city where you choose what it makes, or about research on its own screen.',
      'Tap a suggestion to follow it, or a warning to go to the place it is about. Nothing happens unless you choose it, and nobody else learns that you asked.',
      'The advisor sees only what you see, so it cannot warn you of an army nobody has spotted. It plays safe and does not know your plans. A technology you work towards always comes first.',
    ],
  ],
  [
    'together',
    'Match nights and days away',
    [
      `When you all play at once, open More and suggest a match night. A turn then takes at most a few minutes, ${DEFAULT_NIGHT} unless you choose otherwise. It starts once every real player in the match has agreed. If not everyone does within an hour, nothing changes.`,
      `Anyone can end a match night. The turn being played keeps its time, and from the next one everyone has ${HOURS} hours again. It also ends if someone lets ${MISSED_BEFORE_END} turns in a row run out, comes back without having agreed, or if fewer than two players are left.`,
      'Going on holiday? Under Play with friends, set your days away. A bot plays for you in all your matches on those days, and hands back with the first turn after them. Come back early whenever you like: the turn the bot has finished stays finished, and you play the next one.',
      'If every player is away at once, the match waits.',
    ],
  ],
  [
    'cities',
    'Cities and growth',
    [
      `A new city needs at least ${CITY_SPACING - 1} empty tiles between it and any other city. It uses land up to ${CITY_RADIUS} tiles away.`,
      'Each citizen eats 2 food a turn, and works a tile or a job in a building. Those on the land pick the most useful tiles by themselves. Spare food is stored until the city grows. A city that runs out of food shrinks.',
      'Culture pushes a city’s borders outward, one tile at a time. The same culture also counts towards your country’s next policy.',
    ],
  ],
  [
    'districts',
    'City districts',
    [
      `A district is a whole quarter with one purpose, such as a campus or a port, on a tile of its own outside the city centre. A city can have one of each kind. It has room for one from the start, and one more for every ${CITIZENS_PER_DISTRICT} citizens.`,
      'Where it stands matters. A campus does best beside mountains, a port beside fish, a market on a river. When you choose a district, the map shows what each place would add. Districts also help their neighbours, so think ahead about how they fit together.',
      'Each district has buildings that belong to it, and every one of those in the city makes the district better. A campus gains from a library, for instance. The buildings work without the district too.',
      'A district takes up its tile: a farm, mine or forest there is cleared away, and nobody works the land. It needs no citizens of its own.',
      `Enemies, raiders and disasters can wreck a district. It then gives nothing until the city has repaired it, which takes ${plural(DISTRICT_REPAIR, 'turn')} at standard speed once no enemy stands there. An enemy who only stands in one also stops its work, but the walls of a Garrison protect the city until it is wrecked.`,
    ],
  ],
  [
    'small-towns',
    'Small towns',
    [
      'Not every settlement has to become a great city. A small town lives from one job, such as farming, mining or trade. It needs no care, so a large country stays quick to play.',
      `Select a settlement and choose a job for it. Your capital cannot become a small town, nor can a city with a world wonder, a district, more than ${SMALL_SIZE} citizens or more than ${SMALL_BUILDINGS} buildings. The change happens when the turn ends, and the job brings something ${plural(ROLE_TURNS, 'turn')} later at standard speed.`,
      'What a job brings depends on the land that belongs to the town, and grows with each era. Its people also work the land as usual. Farming and mining towns send goods to your nearest full city.',
      `A small town makes nothing itself. It has no districts, specialists or trade route of its own, and keeps the buildings it has. Production it does not send away is sold for ${TOWN_RATE} gold a point. It gets half as crowded as a city, and counts for half when you rule many cities.`,
      'You can change its job for free, or make it a full city for gold. That costs more in later eras. If you have no full city left, your capital or your largest small town becomes one at no cost.',
      'Everyone who can see a small town can tell what it lives from. A captured one keeps its job, once its people have settled in under their new country.',
    ],
  ],
  [
    'governors',
    'Governors',
    [
      `From the Classical era on you can put governors in charge of your most important cities. You can have one at first, and up to ${OFFICE_ERAS.length} in later eras.`,
      `Each has one speciality. Send them from Country, under Cities. A governor takes office ${plural(TRAVEL_TURNS, 'turn')} after being sent, at standard speed. A city has one governor at a time, and a small town has none.`,
      `Every turn in office teaches them something. After ${RANK_TURNS[1]} turns at standard speed they do more for their city, and after ${RANK_TURNS[2]} more still. They keep what they have learned when you send them elsewhere.`,
      'If a city falls, its governor gets away and waits at home for another post. Nobody else can see where your governors are.',
    ],
  ],
  [
    'happiness',
    'Happiness',
    [
      'Every city is joyful, content, unhappy or in unrest. Joyful cities work 10% better and grow faster. Unhappy ones work 15% worse and grow at half speed. In unrest a city works 35% worse and does not grow.',
      'Big cities get crowded, and it is harder to please people when you rule many cities or are at war. Luxuries such as silk and spices help every city, once a Worker has improved them. So do buildings such as an Amphitheatre, and some wonders.',
      'To see what is adding and taking away, select a city and tap its mood.',
    ],
  ],
  [
    'specialists',
    'Citizens with jobs',
    [
      'Some buildings have room for scholars, merchants, engineers or artists. Someone with a job makes science, gold, production or culture instead of working the land, and makes more in each new era.',
      'Choose how many of each under People on the city screen. When there is no land left to work, people take open jobs by themselves.',
    ],
  ],
  [
    'government',
    'Government and policies',
    [
      'All the culture your cities make also adds up for the country, and buys policies. Each one takes more than the last. Choose what to learn next under Culture. If you have not chosen, the culture is saved.',
      'Your government decides how many policies can be in force at once, and has strengths of its own. New technologies bring new governments and policies. You keep every policy you learn, and can switch between them each turn.',
      'You can change government at any time. The new one takes over when the turn ends, but its own strengths need a few turns to settle in. Countries that have met can see each other’s government, but not each other’s policies.',
    ],
  ],
  [
    'beliefs',
    'Beliefs',
    [
      `Shrines, temples and monasteries bring in faith. With enough of it your people take up a belief, up to ${MOST_BELIEFS} in a match. Each one is kept for good, and rivals can hold the same ones.`,
      'The beliefs in Strata are practices found in many faiths. The game does not name or compare real religions.',
      'Once your people hold all the beliefs they can, they save only enough faith to send pilgrims. The rest adds to your culture.',
    ],
  ],
  [
    'sharing',
    'Beliefs that travel',
    [
      `Once you hold a belief, people abroad can come to share it. When ${SHARED_FROM}% of a city’s people do, the city brings you ${SHARED_GIFT.gold} gold and ${SHARED_GIFT.culture} culture a turn. The city gains too: ${HOST_CULTURE} culture for each country whose beliefs it shares.`,
      'Trade routes with other countries carry beliefs both ways, a little each turn, and faster the more beliefs you hold. Where no traders come, people slowly drift away again.',
      `Pilgrims win over ${PILGRIM_SHARE}% of a city’s people at once, and can also visit independent towns. Send them from Culture, under Beliefs. They take faith, travel as far as your traders do, and leave when the turn ends. One group can leave each turn.`,
      'Nobody follows the beliefs of two countries at once, so in a full city one country’s gain is another’s loss. A war or an embargo between you stops traders, pilgrims and what the city brings.',
      'You see how many share your beliefs in the cities you know. In your own cities you see everyone’s, under Overview.',
    ],
  ],
  [
    'people',
    'Great people',
    [
      'Scholars, engineers, merchants and artists in your cities attract great people of the same kind from real history. Won battles and military schools attract commanders. Each great person exists once in a match.',
      'When one arrives, choose. They can help at once, with science, production, gold, a masterpiece or a stronger army. Or they can settle in a city and help it for the rest of the match.',
      'Someone who has settled stays in that city, even if it falls.',
    ],
  ],
  [
    'treasures',
    'Artifacts and museums',
    [
      `Once you know the ${techDef(DIG_TECH).name}, you can see where real artifacts lie buried. Send a Worker to dig there. You find out what it is when the work is done. Others may be digging for the same ones.`,
      'Treasures bring culture and gold while they are on display. Your capital has one place, and art galleries and museums have more. Anything without a place waits in storage.',
      `${COLLECTION} treasures from the same age in one city form a collection, and each of them gives half as much again.`,
      'If a city falls, whoever takes it also takes the treasures on display there.',
    ],
  ],
  [
    'trade',
    'Trade routes',
    [
      'Each city can send one trade route to a city you know, up to a limit for your country. Technologies such as Currency raise the limit, and so do some buildings and wonders.',
      `Trade with another country brings gold and science, and gives them ${HOST_GOLD} gold a turn. Trade between your own cities brings food and production. Traders also tell you what is happening in the city they visit.`,
      'Traders on land leave a road behind, and earn more once it is complete. Routes start and stop when the turn ends. War and embargoes end every route between the two sides.',
    ],
  ],
  [
    'companies',
    'Companies and monopolies',
    [
      `Once ${COMPANY_SOURCES} sources of the same luxury are in use on your own land, you can found a company that trades in it. Open Country, then Companies. ${listed(COMPANY_TECHS.map((t) => techDef(t).name))} each make room for one. The first costs ${COMPANY_COST} gold at standard speed, and each one after that costs more.`,
      `Each turn it brings its city 1 gold for every source, and as much again for each size it has. It also brings something of its own, such as science for tea. It grows with time: after ${listed(COMPANY_GROWTH.slice(1).map(String))} turns of business at standard speed.`,
      `Every country that gets this luxury from you in a deal adds ${BUYER_GOLD} gold. A working Market Quarter in its city adds ${MARKET_GOLD} gold for each size. The city’s banks and markets then raise all of it, so choose the city well. You can move a company at any time.`,
      `If you use more than half of all the sources in the world, you hold a monopoly, and the company earns ${MONOPOLY} times as much. Sources that nobody uses count too. So settle near more of them, or take them.`,
      'With too few sources, a company earns nothing until you have enough again, but it keeps its size. If its city falls or is handed over, it moves to another city and loses a size.',
      'Everyone who has met you hears of your companies and monopolies, but not what they earn or where they are run from.',
    ],
  ],
  [
    'wonders',
    'World wonders',
    [
      'Wonders are real landmarks and great projects. Each can be built once in a match, by one country, and stays for good, even if the city falls.',
      'Nobody is told that you are building one. Everyone hears when it is finished. If two countries finish the same wonder in the same turn, chance decides. If you miss out, half your work comes back as gold.',
    ],
  ],
  [
    'making',
    'Making things',
    [
      'Production is how fast a city makes units and buildings. You can switch to something else at any time: work already done on each item is kept.',
      `Tap + beside anything to line it up for later. A city’s list holds up to ${LIST_LIMIT} things, and the next one starts by itself. You can line up what depends on something earlier, such as a University after its Library. Anything that is not possible yet waits, and the city goes on with what follows it.`,
      'A city with nothing to make turns its production into a little gold.',
      `You can also pay to finish something when the turn ends, for ${BUY_RATE} gold for each point of production still missing. You get the gold back if you change your mind before ending your turn. Wonders cannot be bought.`,
    ],
  ],
  [
    'land',
    'Improving the land',
    [
      'Workers build farms, mines and more on tiles inside your borders. If a tile has a resource, only the improvement that fits that resource can be built there.',
      'Some resources stay hidden until your people learn what they are for.',
    ],
  ],
  [
    'tactics',
    'Tactics and forts',
    [
      `Flanking: when a soldier attacks another on land, each friend on another side of the enemy adds ${FLANK}% strength, for up to ${MOST_FLANKS} friends. Another side means beside the enemy, but not right beside the attacker. Allies who are in the same war count too. Cities cannot be flanked.`,
      'Holding the line: nobody walks past an enemy soldier. A land unit that comes next to one stops there until the next turn, unless it attacks. So a few soldiers can close a pass. Scouts slip through, helicopters fly over, and Scouts do not hold a line themselves.',
      `Digging in: Fortify gives ${percent(FORTIFIED)} defence at once. Keep a unit on foot or a gun dug in for ${TRENCH_TURNS} turns and it has trenches, which give ${percent(IN_TRENCH)} instead and last until it moves, even while it shoots. Everyone who sees the unit can see its trenches.`,
      `Forts: with ${techDef(IMPROVEMENTS.fort.tech!).name}, Workers can build a fort on your own land or on land nobody owns, where there is no resource. Any land soldier inside has ${percent(IN_FORT)} defence at once and cannot be flanked. That goes for an enemy who gets in first, so keep someone there. Enemies can wreck an empty fort.`,
      'Only the best of these three counts. Hills and forests help on top of it.',
    ],
  ],
  [
    'generals',
    'Generals and armies',
    [
      `With ${techDef('bronze-working').name}, your cities can train a General. Each one is a real person from your country's history. You can have one at a time, two from the ${ERAS[2]!.name} and three from the ${ERAS[4]!.name}.`,
      `Help in battle: your soldiers on land within ${LEAD_REACH} tiles of a general fight ${LEADERSHIP}% stronger, in attack and defence. Two generals do not add up: the better one counts. The attack preview says when a general helps, on either side.`,
      `An army: select a general and tap Form an army to gather up to ${ARMY_ROOM} soldiers from ${GATHER_REACH} tiles around. From then on one tap sends everyone. They march at the speed of the slowest and keep around their general, with shooters behind. Tap an enemy to attack together: archers and guns shoot, and the others strike. You can still give any soldier an order of its own.`,
      `Skills: a general learns from the fights of soldiers nearby, and chooses a skill at each new level. ${PERK_IDS.filter(
        (p) => (PERKS[p].roles as readonly string[]).includes('general'),
      )
        .map((p) => PERKS[p].name)
        .join(', ')} are all there is to learn.`,
      `Danger: a general has no weapons. If an enemy walks in or shoots while no soldier stands guard on the same tile, the general flees to your nearest city, badly wounded, and the army has no leader. Below ${FIT_TO_LEAD} health a general helps nobody, so rest first. With no city left to flee to, the general is lost.`,
      "Everyone who sees a general can see who it is and what they have learned. Which soldiers belong to an army is their player's secret.",
    ],
  ],
  [
    'alone',
    'Units that work alone',
    [
      'A Scout can explore alone, and a Worker can improve your land and join your cities by road alone. Select one and tap the button on its card. Each turn it plans its next step, you see that plan, and it is carried out when the turn ends.',
      'They keep away from enemies and raider camps they can see, and a hurt Scout rests first. They know only what you know, so they can still be surprised.',
      'Tap Call back, or give the unit any order yourself, and it is yours to command again. A Scout asks for orders when there is nowhere left to explore safely. Workers stay ready for new land and new resources, and dig for artifacts nearby.',
    ],
  ],
  [
    'gold',
    'Gold and upkeep',
    [
      'Cities earn gold. Many buildings cost some every turn, and so do soldiers beyond your first few. If your gold runs out, units leave one by one.',
    ],
  ],
  [
    'research',
    'Science and research',
    [
      'Cities and their citizens make science, which goes into the technology you are studying. Libraries and schools speed it up.',
      'If you forget to choose, your people study the cheapest technology available, and leftover science carries over to your next choice.',
      'To plan ahead, open the technology tree, tap any technology and choose Work towards this. Everything it needs is studied by itself, the quickest first. You can still study something else in between, or stop at any time.',
    ],
  ],
  [
    'feats',
    'Learning by doing',
    [
      `Every technology has a small task that fits it. Do it before you learn the technology, and ${HEAD_START * 100}% of the work is done for you. Have a city beside the sea, for example, and Sailing comes sooner.`,
      'Research shows the task for whatever you can study now, and each technology’s own page shows it too. Everything you have done since the match began counts, and you can finish tasks long before you need them.',
      'Head starts are counted when the turn ends. Nobody else sees yours.',
    ],
  ],
  [
    'goals',
    'Personal goals',
    [
      `${STAGES.length} times in a match your people suggest three goals that suit your country: one about land and people, one about ideas, and one about the wider world. Take one on under Country, then Goals. Once that turn ends it cannot be swapped.`,
      `Each goal has to be reached within its part of the match. If you do, you get a lasting reward and ${AIM_SCORE} points. If you do not, you lose nothing, and new goals come with the next part.`,
      'What a goal takes depends on what you have when you choose it, so waiting does not make it easier. Other countries do not see your goals.',
      `All the goals there are: ${Object.values(AIMS)
        .map((a) => `${a.name} (${featName(a.feat)})`)
        .join(', ')}.`,
    ],
  ],
  [
    'ages',
    'Golden and dark ages',
    [
      'Great deeds bring your country fame: a wonder, a great person, a personal goal reached, a natural wonder found, or a voyage all the way round the world. Country, then Age, lists everything that counts.',
      'When the calendar reaches a new era, the fame of the era before decides what comes next. A lot of it brings a golden age, with happier cities and a focus of your choice. Very little brings a dark age, with less happiness, gold and culture. Anything between is a steady age. After that, fame starts from nothing again.',
      `A dark age is also a chance. You choose how your people get through it, every great deed brings ${DARK_FAME} more fame, and it takes less to rise again. If you go straight from a dark age to a golden one, it is an age of renewal, with two focuses instead of one.`,
      'How much fame it takes is settled as an era begins. A large country needs more than a small one, and after a great era your people expect more. The focus of your last golden age cannot be chosen again for the next.',
      'Everyone who has met a country knows whether it is in a golden or a dark age. How much fame it has stays its own secret.',
    ],
  ],
  [
    'fairs',
    'World’s Fairs and Olympic Games',
    [
      `${FAIR_IDS.length} times in a match, all countries prepare a great event together. Open More, then Fairs and Games, and choose how much of your production to give. You can change it on any turn.`,
      'The dates are the same for everyone and known from the start, and the menu always shows what comes next.',
      `You win bronze or silver by giving enough for the size of your country, so a small one can do as well as a large one. A quarter of your production from beginning to end is usually enough for silver. Gold goes to whoever gave the most work, among those with enough for silver.`,
      `Each event has something that makes your work count for more, by up to ${MOST_HELP}%: friends abroad, luxuries, treaties or places for sport.`,
      `Games make your people happier and your cities grow faster. Fairs bring science and culture. This lasts for ${partyTurns('standard')} turns at standard speed. Medals also add points for good: ${FAIR_MEDALS.map((m) => `${FAIR_SCORE[m]} for ${m}`).join(', ')}. Each gold medal gives you one more vote in the World Council.`,
      'After every turn you see how much work the countries you have met have given. What anyone gives this turn stays secret until it ends.',
    ],
  ],
  [
    'moving',
    'Moving units',
    [
      'Select a unit and tap where it should go. Bright tiles can be reached this turn. For anywhere further away, it keeps walking on later turns.',
      'Hills, forests, rainforest and marsh take twice as long to enter, unless there is a road. Sailing lets land units cross coasts, and Navigation opens the oceans.',
      'At peace you cannot cross another country’s borders, except with a Scout. If two countries at peace want the same tile, whoever confirms first gets it. Between units that arrive as the turn ends, chance decides.',
    ],
  ],
  [
    'roads',
    'Roads and railways',
    [
      `With ${techDef(ROADS.road.tech).name}, roads let land units go ${MOVE_PARTS / ROADS.road.parts} times as far, even through hills and forest and over rivers. With ${techDef(ROADS.railway.tech).name}, railways take them ${MOVE_PARTS / ROADS.railway.parts} times as far.`,
      'Trade routes over land leave a road by themselves, one tile at a time. A Worker is quicker. Choose one of your cities on its card, or tap a place to send it to and then choose to build a road on the way. It builds on your own land and on land nobody owns.',
      `A trade route that can follow a road all the way earns ${ROADS.road.trade}% more, and along a railway ${ROADS.railway.trade}% more.`,
      'Anyone may use a road, except on the land of a country they are at war with. So your roads help you defend, and do not help an invader. Enemy soldiers can wreck them, once whatever else stands there is gone.',
    ],
  ],
  [
    'map',
    'Map views and marks',
    [
      'Every unit carries a flag in its country’s colours, with a symbol for what it is. Shields are soldiers and circles are people who do not fight. A gold dot means it still waits for orders. Resources in a green circle are food, in an orange square are strategic, and in a purple hexagon are luxuries. Look up any unit or resource here to see its sign.',
      'The button with three layers, at the top of the map, colours it to show one thing: resources, how good free land is for a city, where enemies could strike next turn, or trade. Everything is worked out from what your country knows, so an enemy out of sight does not show.',
      `You can also put up to ${MOST_PINS} marks on the map, each with a short note, such as where to found a city or whom to watch. Tap a tile and choose Put a mark here, or use the same button at the top. Marks change nothing in the match, and bots never read them.`,
      'Only you see your marks. You can show one to a friend whose country is your ally: they see it at once, and no longer once the alliance ends.',
    ],
  ],
  [
    'combat',
    'Fighting',
    [
      'You can only attack countries you are at war with. Send a unit onto an enemy to attack, or tap an enemy in range with a unit that shoots.',
      'Stronger units deal more damage and take less, and hurt units fight worse. Hills, forests, trenches and forts all help the defender, and attacking from several sides helps you. See Tactics and forts.',
      'Units that shoot are not hit back, but are weak if someone reaches them. Units heal when they neither move nor fight, fastest inside a city.',
      'After you order an attack, the unit’s card shows what will probably happen. You can cancel until you end your turn.',
      'Soldiers dress in the style of their part of the world, and change with the eras. Their dress makes them no stronger or weaker.',
    ],
  ],
  [
    'training',
    'Experience and upgrades',
    [
      'Units gain experience by fighting. When one earns a promotion, open its card and choose what it learns. The promotion takes effect when the turn ends.',
      'On your own land, a unit can be upgraded to a newer kind for gold. It keeps its experience.',
      `Some units need a resource such as horses, iron or oil. Each improved source supports ${UNITS_PER_SOURCE} units. If you lose the source, those units fight at three quarters strength.`,
    ],
  ],
  [
    'sieges',
    'Attacking cities',
    [
      'Siege weapons wear a city down, and then a soldier has to walk in to take it. Ships and aircraft can weaken a city but cannot take it.',
      'A city with walls shoots at one enemy within 2 tiles every turn. With three enemy units at its gates, a city cannot repair itself.',
      'Citizens cannot work land that an enemy stands on. Soldiers can also pillage enemy improvements for gold.',
    ],
  ],
  [
    'air',
    'Aircraft and nuclear weapons',
    [
      `Aircraft strike from a city or a carrier and return. Up to ${CITY_AIR_SPACE} fit in a city. To move one, tap another base within its reach.`,
      'Fighters on patrol and anti-air units meet enemy aircraft first. A plane that is shot down drops nothing.',
      'A nuclear weapon is used once. It wrecks everything in its blast and leaves fallout for 10 turns. It cannot be aimed at a country you are at peace with, and every country that has met you hears that you used it.',
    ],
  ],
  [
    'diplomacy',
    'War and peace',
    [
      'You can declare war on anyone you have met. War starts when the turn ends, so the other side always gets one full turn of warning.',
      'Peace needs both sides. An offer stays open for the other side’s next turn.',
      `Peace can also be a bargain. Under Treaties and trade, offer or ask for gold, gold each turn, treasures, promises and up to ${MOST_CEDED} cities from each side. A city changes hands with its people, buildings and wonders. Its soldiers and treasures go home. Nobody can give up a capital or their last city.`,
      'Peace terms are carried out after the fighting of that turn. If a promised city has fallen by then, the whole deal is off, all gold is returned and the war goes on.',
    ],
  ],
  [
    'treaties',
    'Treaties and alliances',
    [
      `Treaties are part of a deal: open Rivals and tap Treaties and trade. Both countries must agree. They run until one side ends them, which takes ${NOTICE} turns at standard speed, so nobody is caught out.`,
      `Every peace starts with a truce of ${TRUCE_TURNS} turns at standard speed, in which neither side can declare war on the other.`,
      `Allies see what the other sees, cross each other’s land and cannot attack each other. If someone declares war on one, the other is at war with them too. If you start a war yourself, your allies stay out of it. You can have ${PACTS.alliance.most} allies.`,
      'Everyone who has met a country can see whom it is allied and at war with.',
    ],
  ],
  [
    'deals',
    'Trading with countries',
    [
      'You can offer gold, resources, treasures, promises and treaties, and ask for gold, resources, promises and treaties in return. Cities can only change hands to end a war. They see your offer when the turn ends, and have one turn to accept it.',
      `Gold and treasures change hands at once. Gold by the turn and resources are delivered for ${DEAL_TURNS} turns at standard speed. You can only ask for a resource you have seen on their land.`,
      'A deal is carried out completely or not at all. If one side can no longer keep its part when the turn ends, nothing changes hands. Gold you owe this turn, or have offered, is set aside, so you cannot spend it by accident. If someone cannot pay or deliver what they owe each turn, that deal ends and they lose trust. You can only promise as much gold each turn as you earn, and you cannot pass on what you receive from others.',
      'War ends every deal, promise and treaty between the two sides.',
    ],
  ],
  [
    'reputation',
    'Trust and reputation',
    [
      `Every country is trusted from 0 to 100, and starts at ${START_TRUST}. Countries remember what others do, and forget slowly. You only know about countries you have met.`,
      `Attacking without a good reason costs ${-DEEDS['surprise-war'].trust}, breaking a promise ${-DEEDS['broke-promise'].trust} and using a nuclear weapon ${-DEEDS.nuke.trust}. Keeping a promise to the end earns ${DEEDS['kept-promise'].trust}, and keeping up a deal ${DEEDS['kept-deal'].trust}. Good deeds add at most ${MOST_GOOD} together.`,
      `A war for a good reason costs only ${-DEEDS['just-war'].trust}. Good reasons are a broken promise or deal, a spy you caught, an earlier attack on you, a city taken from you, an attack without reason on someone else, a nuclear weapon, and being close to winning. Most last ${reasonTurns('standard')} turns at standard speed. A reason counts for one war, and a peace deal settles old scores.`,
      `Without a reason, condemn them in public first. After ${warningTurns('standard')} turns at standard speed a war costs ${-DEEDS['warned-war'].trust}.`,
      `Praise adds ${PRAISE_TRUST} to someone’s trust for ${wordTurns('standard')} turns at standard speed, and condemning takes ${PRAISE_TRUST} away.`,
      `Foreign trade pays a fully trusted country ${Math.round((merchantRate(100) - 1) * 100)}% more, and one that nobody trusts ${Math.round((1 - merchantRate(0)) * 100)}% less. Goodwill in independent towns fades more slowly the more you are trusted. Bots also look at trust before they sign or attack.`,
    ],
  ],
  [
    'embargoes',
    'Embargoes',
    [
      'An embargo stops all trade routes and resources between you and one other country. Start or lift it under Rivals, by tapping their trust. It begins when the turn ends, and everyone who knows you both hears of it.',
      'It ends running deals that include resources, which counts as not keeping them up. Treaties go on, but you cannot refuse to trade with an ally.',
      'You can ask others to join in as part of a deal. If they lift it before the time is up, they have broken a promise.',
    ],
  ],
  [
    'spies',
    'Spies',
    [
      `Your first spy comes with ${techDef(SPY_TECHS[0]!).name}, and three later technologies bring one more each. Send them from Rivals, under Spies. The journey is part of the mission.`,
      `A spy gets better with each success, up to twice, and each time adds ${SKILL_ODDS} to the chance in a hundred. A spy of yours set to catch others takes ${GUARD_ODDS} away from every foreign spy in that city.`,
      'If a mission works, the other country notices what is gone, but not who took it. If it fails, about half of all spies are caught. Then the other country learns who sent them, and you lose some trust.',
      'A spy who is caught is held in that city. Send another spy to free them before the time runs out, and they come home with all they have learned. If you do not, someone new takes their place. They are also freed if the city falls to someone else, or its country becomes your ally.',
      `False reports take ${-DEEDS.rumour.trust} trust from a country, fading over ${deedTurns('rumour', 'standard')} turns at standard speed. Its people know that the story is false. Everyone else only hears that nobody has shown proof. A second report does not add to the first.`,
      'Only treasures on display can be stolen. A spy who watches a city tells you what it shows, and a spy of yours who catches others protects your museums.',
      'Allies cannot spy on each other.',
    ],
  ],
  [
    'exploring',
    'Exploring and finds',
    [
      'The first country to find a river, mountain range or desert gives it a name, and everyone who has met that country sees it on the map. Your people pick a real one from in or near your country’s own lands. You can choose another one once, from the place itself or under More, Discoveries.',
      'Real landmarks keep their own names, such as natural wonders, and the Sahara and the Andes on the Earth map. Whoever finds one first gets the credit. If two countries find a place in the same turn, it goes to the one that saw more of it.',
      'Abandoned settlements lie here and there. The first unit to end its turn on one finds old writings, gold or a map of the area. Every country has equally good ones near its start, so a Scout sent out early pays off.',
    ],
  ],
  [
    'raiders',
    'Raiders',
    [
      'Raiders camp in land that nobody owns. They wreck farms and mines, capture workers, and rob cities that cannot defend themselves, but they never keep a city.',
      'Move a soldier onto a camp to clear it and take its gold. Towns nearby will thank you too. New camps appear only where no country can see.',
      `You can also pay a camp: select it on the map, or open Rivals, then Others. For a price it leaves you alone for ${bargainTurns('standard')} turns at standard speed, and you may not attack it either. Other camps make no such promise.`,
      'For a higher price a camp goes after a rival you know, if it can reach one of their cities. It gathers more people and leaves everyone else alone. A treaty or a promise not to attack rules this out, and so does being paid by that rival to stay away. If a camp turns you down, you keep your gold.',
      'Nobody hears who paid. But if the rival takes the camp, they find out. You then lose trust with everyone who knows you both, and they have a good reason for war.',
      'In 991, after losing the Battle of Maldon, the English paid Viking raiders 10,000 pounds of silver to go away. It was the first payment of what became known as the Danegeld.',
    ],
    wiki('Danegeld'),
  ],
  [
    'pirates',
    'Pirates',
    [
      `Raider camps beside open sea send out pirate ships. A ship that lies within ${TRADE_REACH} tiles of a city robs a trade route that starts or ends there, every turn it stays.`,
      'If there is no trade to rob, pirates wreck a farm or mine on the shore. They also attack ships and land units at sea that are weaker than they are.',
      'They first have to lie in wait for a turn, so you have time to act. Sink them with your own ships, put a soldier on a farm to guard it, or pay their camp. They keep two tiles away from cities with walls, and never attack a city.',
      'Roman writers tell how pirates caught the young Julius Caesar on his way to Rhodes, and let him go only for a ransom.',
    ],
    wiki('Julius_Caesar'),
  ],
  [
    'hired-soldiers',
    'Hired soldiers',
    [
      `Once you know Currency, any of your cities can hire soldiers for gold. Select the city and tap Hire soldiers. They arrive as the turn ends and serve for ${hireTurns('standard')} turns at standard speed. You can pay again to keep them.`,
      `They cost no upkeep and bring their own horses, iron and fuel, but they cannot be upgraded. You can have at most ${MOST_HIRED} at a time.`,
      'Which soldiers are for hire follows the calendar, not your own technology. A rich country that spends its time on peaceful things can still defend itself.',
      'In 401 BC Cyrus the Younger hired about ten thousand Greek soldiers to take the Persian throne from his brother. They won their part of the battle at Cunaxa, but Cyrus was killed. The Greeks then had to fight their way home.',
    ],
    wiki('Ten_Thousand'),
  ],
  [
    'towns',
    'Independent towns',
    [
      `Towns rule themselves and never attack. Win them over by doing what they ask, by clearing raider camps near them, or with gifts of gold. With standing ${FRIEND} a town is your friend and sends something every turn.`,
      `Now and then a town asks for help: a trade route, a luxury on loan, a building, a great person, a soldier to keep watch, or the end of a raider camp. Every country it knows gets the same request. Doing it in time is worth ${ASK_THANKS} standing, even if others do it too, and for a while your standing there fades half as fast. Nothing happens if you leave it.`,
      `The best friend with at least ${ALLY} standing becomes its only ally. The ally gains more, sees what the town sees, and gets something no other town gives. Standing fades with time, so friends need looking after.`,
      'Gifts buy less goodwill as the eras pass, so doing what towns ask matters more and more. Your cities can also send trade routes to towns, which pay like any foreign route.',
      `You can also conquer a town. Declaring war costs all your standing with it, and it stays too angry for peace for ${TOWN_WAR_TURNS} turns.`,
    ],
  ],
  [
    'fallen',
    'After a defeat',
    [
      'A country without a city or a settler has fallen, but its player can stay in the match by taking over an independent town. Everyone else waits for that choice once, for one turn. Whoever only watches can still choose a town later, as long as one is left.',
      'You take over with the town’s land and soldiers, a Worker and some gold. You keep what your people know, and learn what the town knows. Your old wars and treaties are over, but countries remember what you did. If the town was at war with a country, that war is now yours.',
      'A town led by a player follows the same rules as a country, with two exceptions. It cannot make Settlers, and it cannot win.',
      `With ${COUNTRY_AGAIN} cities, taken in war or won in a peace deal, a town counts as a country again and both limits are gone.`,
      'A town can stand by one country, which gets everything the town’s ally used to get, for as long as you hold the town. Open Rivals, then Your town, to choose, and change your mind on any turn. Between countries at war it stops.',
      'Bots that have fallen do not come back. If two players want the same town, chance decides.',
    ],
  ],
  [
    'rivers',
    'Rivers and natural wonders',
    [
      'Farms beside a river grow more once you know Irrigation, and desert beside a river is rich farmland. Crossing one takes an extra move until you know Engineering, and attacking across one is 20% weaker.',
      'Finding a natural wonder teaches your people something. Settle near one and your citizens can work it.',
    ],
  ],
  [
    'disasters',
    'Natural disasters',
    [
      'Rivers flood, volcanoes erupt, rains fail and storms come in from the sea. You are always warned at least a turn ahead, if you can see the place. The land in danger is marked on the map, and tapping it tells you what is coming.',
      'Move units away, or into a city, where they are safe. A disaster never destroys a unit or takes a city. A Worker can rebuild a wrecked improvement in half the usual time.',
      `Floods and ash often leave richer soil, for good: each time +1 food, up to +${RICHEST_SOIL}. So land beside a river or a volcano is a risk that can pay off.`,
      'Levees keep a city and its land safe from floods, but then the river leaves no richer soil there either. An Aqueduct keeps a city’s fields green in a drought.',
      'Where disasters come is pure chance and the same for everyone. After one, the land around it stays quiet for a while. Whoever makes a match can switch them off.',
    ],
  ],
  [
    'crises',
    'Crises',
    [
      `The ${listed(CRISIS_ERAS.map((e) => ERAS[e]!.name))} end in a crisis: a plague, or peoples on the move. It reaches every country, larger ones more than smaller ones, and is announced ahead. Whoever makes a match can switch crises off.`,
      `A plague makes cities ill. An ill city makes ${ILL_WORK}% less, does not grow and loses people, unless Healers stand in it or beside it. With them it also gets well twice as fast. A few groups of Healers come to you when the plague begins, and leave when it is over.`,
      `It spreads along trade routes, and to cities within ${NEAR} tiles. Closed gates keep it out, and in. They cost the city its trade routes and ${SHUT_WORK}% of what it makes. They close and open when a turn ends. ${listed(HEALTHY.map((b) => BUILDINGS[b].name))} each make a city less likely to catch it. No city catches it twice.`,
      `Peoples on the move walk towards your cities. For gold, a city within ${WELCOME_RANGE} tiles gives them a home and grows by ${WELCOME_SIZE} citizens. If two countries offer one, the nearest city takes them in. A soldier who stays beside them sees them safely on instead. Nobody can attack them.`,
      'If nobody helps, they live off the land, which costs you improvements, and in the end they take up arms like raiders.',
      'When it is over, a country that handled most of it well learns something from it: a bonus for a while, and a great deed. Healing a city abroad or taking in a people on its way to someone else counts too. Doing badly has no punishment of its own.',
    ],
  ],
  [
    'drift',
    'Cities that change sides',
    [
      `An unhappy city may leave its country for one whose culture it admires, without a fight. It looks to cities up to ${DRIFT_REACH} tiles away: large ones, close ones, capitals and those with wonders draw it most, and more so the more culture their country has made.`,
      `Your own cities hold it in the same way, and soldiers in the city make those ties ${GUARD_TIES}% stronger. While a foreign culture is stronger, the city also loses up to ${LURE.most} happiness.`,
      `A city that is unhappy and drawn abroad leaves after ${DRIFT_TURNS} turns at standard speed, or half that if it is in unrest. You are told when this starts and again just before the end. Make it content and it calms down.`,
      'A city that changes sides keeps its people, buildings and wonders. Your soldiers and treasures come home. It never happens to a capital, to your last full city, or between countries at war, and never to more than one of your cities in a turn.',
      'Select a city to see whether its people look abroad. If a foreign city wants to join you, you hear of it too, and its card shows how far it has come.',
      DRIFT_STORY,
    ],
    DRIFT_SOURCES,
  ],
  [
    'parks',
    'National parks',
    [
      `Once you know ${techDef(PARK_TECH).name}, a city can protect the most beautiful land around it as a national park. Select the city and tap Open a national park.`,
      `A park grows from one place into the wild land beside it. It needs at least ${PARK_TILES} tiles and ${PARK_BEAUTY} beauty. A natural wonder counts for ${SCENERY.landmark.beauty}, a mountain for ${SCENERY.mountain.beauty}, and a forest, rainforest, marsh, oasis or tile of sea round a natural wonder for ${SCENERY.wild.beauty}. Land with an improvement, a district or a resource you know of cannot be part of it.`,
      `Each point of beauty brings the city ${gainsText(PARK_EACH)}, and the park as a whole ${gainsText(PARK_GAINS)}. After ${techDef(PARK_FLIGHT.tech).name}, visitors bring ${PARK_FLIGHT.gold} gold more for each point. Parks also add to your renown abroad.`,
      'Protected land stays wild for good. Nobody can build on it, not even a new road, though your citizens can still live from it. If the city changes hands, the park goes with it. A city can have one park.',
      'Visitors stay away from tiles where an enemy stands or that are flooded or under fallout.',
      PARK_STORY,
    ],
    PARK_SOURCES,
  ],
  [
    'power',
    'Power',
    [
      `Factories and many later buildings need power. Without any they give ${UNPOWERED * 100}% of what they could, and the more power they have, the more they give. All your cities share one supply, so a power station helps everywhere, whichever city builds it.`,
      'Coal and oil power stations are the cheapest way to begin. They need a mine on coal or oil somewhere in your country, or a trade that brings it, and stand idle without. They also warm the world.',
      'Dams, wind farms, solar farms and nuclear, fusion and orbital power are clean. Most cost more to build. Clean power is always used first, so every clean station burns less coal and oil by itself. You never have to tear anything down.',
      'Factories without power run on steam engines of their own, which burn coal as well. Country, then Power and climate, shows what you need, what you make, and what you burn.',
    ],
  ],
  [
    'climate',
    'The climate',
    [
      'Burning coal and oil gives off carbon, and so do tanks, aircraft and ships that run on them. The carbon of all countries together warms the world, whoever it came from. Everyone can see who gives off how much.',
      `At ${SEA_STEPS.map((n) => `+${n}`).join(', ')} °C the sea rises a step, and you are warned ${plural(SEA_NOTICE, 'turn')} ahead at standard speed. Flat land beside the sea then floods: first where water is on three or more sides, then on two, then on one. The city itself, hills and roads stay above the water.`,
      'Flooded land gives only 1 food. Its farm or mine is lost, and a district there stops working until the land is dry. Sea Walls keep all the land of a city dry, and drain what has already flooded.',
      'With each degree, floods, droughts, sandstorms and above all hurricanes come more often, if the match has natural disasters.',
      'Nature slowly undoes the warming. If countries burn less and build Carbon Capture Plants, the world cools and the sea falls again. The World Council can also vote for a tax on carbon.',
      'Between 1901 and 2018 the sea really rose by 15 to 25 centimetres. Most of the rise since 1993 came from melting ice, and from water that takes up more room as it warms.',
      'A match that began before power and climate change were added goes on without them.',
    ],
    wiki('Sea_level_rise'),
  ],
  [
    'winning',
    'Winning the match',
    [
      'There is no last turn: the match goes on until someone wins. The last country standing always wins. There are up to three more ways to win, chosen when the match is made: science, culture and diplomacy.',
      `How long that takes differs. Expect ${listText(Object.values(SPEEDS).map((s) => `about ${s.turns} turns at ${s.name}`))}. The calendar goes by those numbers, and play simply goes on if nobody has won by then. Only if every real player has been conquered does the highest score win at that point.`,
      'Rivals, then Winning, shows how far everyone you have met has come. You always hear about the big steps, so nobody wins out of nowhere.',
      'If two countries win in the same turn, the one with the higher score takes it.',
      'The score shows how well a country is doing, but does not win the match. It comes from technologies, cities, citizens, buildings, wonders, culture, land, personal goals, and medals from fairs and Games. Your own is explained under Country. A tie goes to the country with more technologies.',
    ],
  ],
  [
    'space',
    'Winning by science',
    [
      `Finish four space projects in order: ${PROJECT_IDS.map((id) => PROJECTS[id].name).join(', ')}. Each needs its own technology, and any city can make them. They cannot be bought.`,
      `The Mars Expedition then flies for ${FLIGHT} turns at standard speed. You win when it lands. If the city that launched it falls before that, the expedition is lost and has to be made again.`,
      'Every country hears when a project is finished, and when an expedition leaves.',
    ],
  ],
  [
    'renown',
    'Winning by culture',
    [
      `Once you know ${techDef(RENOWN_TECH).name}, your wonders, treasures on display, settled great artists and national parks make renown in every other country. ${RENOWN_BOOSTS.map((b) => techDef(b.tech).name).join(', ')} carry it further.`,
      `Renown grows ${RENOWN_TIES.borders}% faster where you have open borders, ${RENOWN_TIES.route}% faster along a trade route, and ${RENOWN_TIES.government}% faster under the same government. War halves it.`,
      `When your renown in a country passes all the culture that country ever made, your culture is its favourite. You win once that is true in every other country still in the match and you know ${techDef(RENOWN_WIN_TECH).name}. Making a lot of culture yourself is the best defence.`,
    ],
  ],
  [
    'council',
    'Winning by diplomacy',
    [
      'The World Council first meets when four fifths of the expected turns have been played, and votes again and again until the match is over. Every country has two votes, two more for each independent town it is allied with, and one more for each gold medal from a World’s Fair or Olympic Games.',
      'It takes more than 60 in 100 of all votes to be elected leader. Being elected twice in a row wins the match. So winning takes friends: allied towns, and other countries that vote for you.',
      'Your vote is secret until the turn ends. Afterwards everyone can see who voted for whom.',
      'You can also promise your vote in a deal, or ask for someone else’s.',
    ],
  ],
  [
    'laws',
    'Rules of the World Council',
    [
      `From the middle of the match, the World Council votes again and again on rules that count for every country. Each time there are ${COUNT[PROPOSALS]} proposals, picked by chance. You hear what they are well ahead. A rule that is in force can come up again, and then the vote is about ending it.`,
      'Open Rivals, then Council, on the turn of the vote. A proposal is accepted if it gets more votes for it than against it. Every country has two votes, two more for each independent town it is allied with, and one more for each gold medal.',
      'You can bargain for votes. Under Treaties and trade, offer gold or anything else for a promise to vote yes or no, or sell your own vote. A promise votes for you if you do not vote yourself. Voting the other way breaks it, and costs you trust.',
      'Votes are secret until the turn ends. Afterwards everyone can see them. This happens in every match, also if nobody can win by diplomacy.',
    ],
  ],
  [
    'coalitions',
    'Joining forces',
    [
      `When a country takes a capital or uses a nuclear weapon, everyone who has met those involved can join forces against it. There are ${joinTurns('standard')} turns at standard speed to sign up, under Rivals, then Council. You can change your mind until the time is up.`,
      `If at least ${COUNT[LEAST_MEMBERS]} countries have signed up by then, they all go to war with it at once. This costs no trust, and lets go of promises not to attack. The other side’s allies are not drawn in. Allies of that country, and those with a truce, cannot join.`,
      `The coalition has ${coalitionTurns('standard')} turns at standard speed to reach its aim, and its members can cross each other’s land. After a nuclear attack, the aim is to take any city from that country. After the fall of a capital, it is to free that city. A member that takes it hands it back.`,
      `If it works, every member gets gold and ${DEEDS['stood-up'].trust} trust. A member that makes peace on its own leaves and gets nothing. The war itself goes on until each side makes peace.`,
    ],
  ],
  [
    'strengths',
    'Country strengths',
    [
      'Every country has one ability, one unit and one building that no other country has, all from its real history. You can read about them when you choose a country, and later under Country, then Strengths.',
      'Its own unit and building take the place of ordinary ones. They cost the same and come at the same time, but are better. Your cities offer them by themselves.',
      'If a city changes hands, a building of its old country’s own becomes the ordinary one.',
    ],
  ],
  [
    'music',
    'Music',
    [
      'Every country has a tune of its own. It starts with a single player, and becomes a small band in the Medieval Era, an orchestra in the Industrial Era, and a full orchestra with a choir in the Atomic Era.',
      'In a match you hear your own tune, the music of your era, and in peace the tunes of countries you have met. They are always played in the style of your own era, so they give nothing away about a rival.',
      'To listen to any of them, open a country in this encyclopedia. Some are real old songs, and its page says which. Settings has a volume for the music.',
    ],
  ],
  [
    'rulers',
    'Rulers',
    [
      `Every country has ${REIGNS} rulers in a match, one after another. Each is a real person from its history and is good at something else, which helps the whole country while they lead it.`,
      'You choose the first of them together with your country. About every quarter of the match a new one follows, three times in all, in every country on the same turn, so luck plays no part.',
      'You can choose between two each time, under Country, then Strengths. Whoever you pass over can still be chosen the next time. If you do not choose, the first of the two follows.',
      'Nobody can see whom you are going to choose. Once a ruler leads a country, everyone can see who it is and what they are good at, under Rivals.',
      'Rulers do not come in the order in which they really lived, and a match does not keep to how long they ruled.',
      'A ruler’s face shows how things stand between your two countries: war, a treaty, an offer, an embargo or a broken promise. It only shows what you already know, and never what a bot or a friend is planning.',
      'The portraits were drawn for this game. They loosely follow statues, coins and paintings where those are well known, and are imagined otherwise. What rulers say was written for this game too, and nobody really said it.',
    ],
  ],
  [
    'moments',
    'Events from history',
    [
      `About ${DILEMMAS_EACH} times in a match, something from real history happens in your country, and you decide what to do about it. Every country has equally many. Which one comes depends on what is going on: a war, an unhappy city, a wonder being built.`,
      `You see exactly what each answer brings before you choose. Some bring something many turns later, and many of those bring twice as much if you have done something by then, such as building a few libraries.`,
      `You have ${plural(answerTurns('standard'), 'turn')} at standard speed to decide. The last answer never costs anything. It is what happens if you do not choose.`,
      'Open More, then Events from history, to see what is still to come and what you decided. Nobody else can see any of it until the match is over.',
    ],
  ],
  [
    'speeds',
    'Match speeds',
    [
      'Speed is chosen when a match is made. A faster match has fewer turns, and everything costs less to match, so every speed runs from the ancient world to the future.',
      ...Object.values(SPEEDS).map((s) => `${s.name}: ${s.turns} turns. ${s.blurb}.`),
    ],
  ],
  [
    'rules',
    'Match rules',
    [
      'Whoever makes a match can change some of its rules. They are the same for everyone, and you can read them before the match starts and later under Country, then Score.',
      `A match can start in a later era, up to the ${ERAS[LAST_START]!.name}. It then begins on a later turn, so there are fewer left to play. Everyone starts with all earlier technologies, more Settlers, Workers and soldiers, gold, and enough culture and faith for a few policies and a belief. New cities are larger and have some buildings already. World wonders of the skipped eras cannot be built any more. On the first turn, a new government starts at once, with all its strengths.`,
      'Without nuclear weapons, nobody can make them. Everything else that comes with those technologies is still there.',
      'With more raiders there are more camps, they send people out more often, and they start sooner.',
      'With a shuffled technology tree, technologies trade places within their era, so they need and lead to other things than usual. Everyone has the same tree and can see all of it from the start. What a technology unlocks and costs stays the same.',
      'On the Earth map, countries can start in their true places, as close to their real capitals as the map allows. Where neighbours are too close together, they give way a little. It is less even than usual, because some parts of the world are crowded and others are not.',
    ],
  ],
  [
    'realistic-power',
    'Realistic power',
    [
      'On the Earth map, a match can have realistic power: countries are as strong in each era as they were in real history. It is off unless whoever makes the match chooses it. It isn’t fair, so such a match does not count in the hall of fame.',
      `There are five levels, from ${lowerFirst(POWER_NAMES[0])} to ${lowerFirst(POWER_NAMES[4])}. All countries move to a new one on the turn a new era begins on the calendar, whatever they have learned. Each country’s own page shows what lies ahead.`,
      ...([1, 2, 3, 4] as PowerLevel[]).map(
        (level) =>
          `${POWER_NAMES[level]}. In the ${ERAS[0]!.name}: ${lowerFirst(powerText({ level, era: 0 }))}. The help for production, science and gold grows with every era, up to +${powerEffects({ level, era: ERAS.length - 1 }).everywherePercent!.production}% production in the last.`,
      ),
      'When a country rises, people move to all of its cities, and Settlers and soldiers gather at its capital. When it falls, people leave its cities. Moving between the two lowest levels brings and takes nobody.',
      'The levels are our own reading of history, for the land a country stands for and not only for the state it is named after. Nobody can measure this exactly.',
    ],
    wiki('Great_power', 'Superpower'),
  ],
  [
    'story',
    'The story of a match',
    [
      'When a match is over, everyone can watch it again from the first turn to the last in about a minute: how every country grew, and its great moments. Nobody can see it earlier, because it shows the whole world.',
      'Open it with Watch the story on the final scores. Drag the bar to any turn, or use the arrows to go from one moment to the next.',
      'Save as pictures keeps the moment you are looking at, or the whole story in a few pictures. You see them first, and choose whether to save or share them.',
      'A match that began before stories were kept starts its story at a later turn.',
    ],
  ],
  [
    'medals',
    'Medals and the hall of fame',
    [
      'These medals are given when a match is over, for unusual feats. Unlike those of the Olympic Games and World’s Fairs, they are for fun and add nothing to your score. If more than two countries did equally well, nobody gets that medal.',
      `All the medals there are: ${Object.values(MEDALS)
        .map((m) => `${m.name} (${lowerFirst(m.blurb)})`)
        .join(', ')}.`,
      'The hall of fame is under Play with friends. It shows the wins, favourite countries, medals and records of all your friends, and how every match ended.',
      'Matches with at least two real players count. A match alone against bots is listed, but adds no wins, medals or records. Neither does a match with realistic power, because it isn’t fair, or one you had left when it ended.',
    ],
  ],
  [
    'chat',
    'Messages',
    [
      'In a match with friends, the speech bubble at the top opens your messages. Write to everyone, or pick a name to write to one player in private. Nobody else can see a private message, or that there is one. Bots never read any.',
      'Tap a message to react to it, or to delete it if it is yours. A deleted message disappears for everyone, and only shows that something was there.',
      'You can also react to news that others heard too, such as a finished wonder or a war between the two of you.',
      'Mute hides everything a player writes, and they are not told. You find it in your conversation with them.',
      'Promises in messages bind nobody. To make a deal the game enforces, use Treaties and trade under Rivals.',
    ],
  ],
  [
    'bots',
    'Computer opponents',
    [
      'Bots take the seats nobody else does. They follow the same rules as you and see no more than you would in their place. A harder bot only plays better. It gets no extra gold or help, and it never cares whether a rival is a person or a bot.',
      ...Object.values(DIFFICULTIES).map((d) => `${d.name}: ${d.blurb}`),
      'Each ruler also has a manner of their own. It is shown under Rivals and changes what a bot prefers, never what it is given. So a rival can change its ways when a new ruler takes over.',
      ...Object.values(MANNERS).map((m) => `${m.name}: ${m.blurb}`),
    ],
  ],
];

const builds = [
  ...listOf(UNITS).map(([id, d]) => ({ id: `unit:${id}` as EntryId, tech: d.tech, later: d.obsolete })),
  ...listOf(BUILDINGS).map(([id, d]) => ({
    id: `building:${id}` as EntryId,
    tech: d.tech,
    later: undefined,
  })),
  ...listOf(DISTRICTS).map(([id, d]) => ({
    id: `district:${id}` as EntryId,
    tech: d.tech,
    later: undefined,
  })),
  ...listOf(WONDERS).map(([id, d]) => ({ id: `wonder:${id}` as EntryId, tech: d.tech, later: undefined })),
  ...listOf(GOVERNMENTS).map(([id, d]) => ({
    id: `government:${id}` as EntryId,
    tech: d.tech,
    later: undefined,
  })),
  ...listOf(POLICIES).map(([id, d]) => ({ id: `policy:${id}` as EntryId, tech: d.tech, later: undefined })),
  ...listOf(PROJECTS).map(([id, d]) => ({ id: `project:${id}` as EntryId, tech: d.tech, later: undefined })),
  ...PACT_IDS.map((id) => {
    const d: PactDef = PACTS[id];
    return { id: `pact:${id}` as EntryId, tech: d.tech, later: undefined };
  }),
  ...listOf(IMPROVEMENTS).map(([id, d]) => ({
    id: `improvement:${id}` as EntryId,
    tech: d.tech,
    later: d.later?.tech,
  })),
  ...listOf(ROADS).map(([id, d]) => ({
    id: `improvement:${id}` as EntryId,
    tech: d.tech,
    later: undefined,
  })),
  ...listOf(RESOURCES).map(([id]) => ({
    id: `resource:${id}` as EntryId,
    tech: resourceDef(id).revealedBy,
    later: undefined,
  })),
];
/** Units and buildings that belong to one country, and what that country cannot make because of them. */
const barred = (civ: CivId): Set<EntryId> =>
  new Set([
    ...UNIT_IDS.filter((u) => !isUnitOf(civ, u)).map((u) => `unit:${u}` as const),
    ...BUILDING_IDS.filter((b) => !isBuildingOf(civ, b)).map((b) => `building:${b}` as const),
  ]);
const NATIONAL = new Set<EntryId>([
  ...UNIT_IDS.filter((u) => UNITS[u].civ).map((u) => `unit:${u}` as const),
  ...BUILDING_IDS.filter((b) => BUILDINGS[b].civ).map((b) => `building:${b}` as const),
]);
/** What a match from before power and climate change does not have. */
const CLIMATE_ONLY: ReadonlySet<EntryId> = new Set<EntryId>([
  'guide:power',
  'guide:climate',
  'law:carbon-tax',
  ...BUILDING_IDS.filter((b) => BUILDINGS[b].climate).map((b) => `building:${b}` as const),
]);
/** Everything a technology makes possible, for one country or for all of them. */
export function unlockedBy(id: string, civ?: CivId, climate = true): EntryId[] {
  const out = civ && barred(civ);
  return builds
    .filter((b) => b.tech === id && !out?.has(b.id) && (climate || !CLIMATE_ONLY.has(b.id)))
    .map((b) => b.id);
}

/** More about what each promise is about. */
const VOW_GUIDES: Record<VowKind, readonly EntryId[]> = {
  'no-war': [],
  'no-spies': ['guide:spies'],
  embargo: ['guide:embargoes'],
  vote: ['guide:laws'],
  elect: ['guide:council'],
};

export function buildBook(
  speed: SpeedId = 'standard',
  climate = true,
  tree: Tree = null,
): Map<EntryId, Entry> {
  const entries: Entry[] = [];
  const add = (e: Omit<Entry, 'facts' | 'links' | 'sources'> & Partial<Entry>) =>
    entries.push({ facts: [], links: [], sources: [], ...e });

  for (const [id, name, body, sources = []] of GUIDE)
    add({ id: `guide:${id}`, name, brief: body[0]!, body, sources });

  for (const [id, d] of listOf(TECHS)) {
    const task = taskOf(id, speed);
    add({
      id: `tech:${id}`,
      name: d.name,
      brief: ERAS[d.era]!.name,
      body: story(d),
      facts: [
        ['Era', ERAS[d.era]!.name],
        ['Cost', `${researchCost(id, speed)} science`],
        ...(task ? [['Head start', featText(task.feat, task.n)] as const] : []),
      ],
      links: some([
        ['Unlocks', unlockedBy(id).filter((x) => !NATIONAL.has(x))],
        ['Unlocks for one country', unlockedBy(id).filter((x) => NATIONAL.has(x))],
        [
          'Improves',
          builds.filter((b) => b.later === id && b.id.startsWith('improvement:')).map((b) => b.id),
        ],
        ['Needs', needsOf(id, tree).map((n) => `tech:${n}` as const)],
        [
          'Leads to',
          listOf(TECHS)
            .filter(([t]) => needsOf(t, tree).includes(id))
            .map(([t]) => `tech:${t}` as const),
        ],
      ]),
      sources: sources(d),
    });
  }

  for (const [id, d] of listOf(UNITS))
    add({
      id: `unit:${id}`,
      name: d.name,
      brief: d.can?.includes('found')
        ? 'Founds new cities'
        : d.can?.includes('improve')
          ? 'Improves the land'
          : isGeneral({ type: id })
            ? 'Leads an army and helps it fight'
            : d.crisis
              ? id === 'healers'
                ? 'Help a city through a plague'
                : 'Look for a new home'
              : capital(strengthText(id)),
      body: story(d),
      facts: known([
        ['Strength', d.strength > 0 && !d.nuke && `${d.strength}`],
        ['Shooting', d.ranged && `${d.ranged.strength}, up to ${d.ranged.range} tiles`],
        ['Nuclear', d.nuke && `Reaches ${d.nuke.range} tiles, blast of ${d.nuke.blast}`],
        [
          'Good against',
          Object.entries(d.against ?? {})
            .filter(([, n]) => n > 1)
            .map(([k, n]) => `${ROLE_NAMES[k as keyof typeof ROLE_NAMES]} +${Math.round((n - 1) * 100)}%`)
            .join(', '),
        ],
        ['Air defence', d.guardsAir && `${d.guardsAir.strength}, up to ${d.guardsAir.range} tiles`],
        ['Carries', d.carries && `${d.carries} aircraft`],
        ['Hidden', d.hidden && 'Until a rival is next to it or has sonar'],
        ['Sonar', d.sonar && 'Finds submarines within 3 tiles'],
        ['Moves', d.moves > 0 && `${d.moves}`],
        ['Sees', `${d.sight} ${d.sight === 1 ? 'tile' : 'tiles'}`],
        ['Cost', !d.crisis && `${itemCost(`unit:${id}`, speed)} production`],
        ['Comes', d.crisis && 'Only with a crisis. No city can train them'],
        ['Uses', d.population && `${d.population} citizen`],
        ['Travels', d.domain === 'sea' ? 'At sea' : d.domain === 'air' && 'By air, from a city or carrier'],
        ['Borders', d.crossesBorders && 'May cross them in peacetime'],
        ['Only for', d.civ && CIVS[d.civ].name],
        ['Better at', d.civ && unitEdge(id)],
      ]),
      links: some([
        ['Needs', [...tech(d.tech), ...(d.resource ? [`resource:${d.resource}` as const] : [])]],
        ['Becomes', d.upgrade ? [`unit:${d.upgrade}` as const] : []],
        ['Instead of', d.replaces ? [`unit:${d.replaces}` as const] : []],
        [
          'Some countries have their own',
          listOf(UNITS)
            .filter(([, o]) => o.replaces === id)
            .map(([o]) => `unit:${o}` as const),
        ],
        ['Outdated by', tech(d.obsolete)],
        ['How it works', isGeneral({ type: id }) ? ['guide:generals'] : d.crisis ? ['guide:crises'] : []],
        ['Who they were', isGeneral({ type: id }) ? GENERAL_IDS.map((g) => `general:${g}` as const) : []],
      ]),
      sources: sources(d),
    });

  for (const [id, d] of listOf(GENERALS))
    add({
      id: `general:${id}`,
      name: d.name,
      brief: `Led armies of ${CIVS[d.civ].name}`,
      body: [d.story],
      links: [
        ['Country', [`civ:${d.civ}`]],
        ['How it works', ['guide:generals']],
      ],
      sources: d.sources,
    });

  for (const [id, d] of listOf(BUILDINGS)) {
    const effect = buildingEffects(id, climate);
    add({
      id: `building:${id}`,
      name: d.name,
      brief: effect,
      body: story(d),
      facts: known([
        ['Gives', effect],
        ['Cost', `${itemCost(`building:${id}`, speed)} production`],
        ['Upkeep', d.upkeep && `${d.upkeep} gold a turn`],
        [
          'Where',
          d.coastal
            ? 'Cities beside water'
            : d.seawall
              ? 'Cities with low land beside the sea'
              : d.river && 'Cities beside a river',
        ],
        [
          'Carbon',
          climate &&
            d.power &&
            d.fuel &&
            `Up to ${Math.round(d.power * FUELS[d.fuel].carbon * 10) / 10} a turn`,
        ],
        ['Only for', d.civ && CIVS[d.civ].name],
      ]),
      links: some([
        [
          'How it works',
          d.power || d.uses ? ['guide:power'] : d.seawall || d.captures ? ['guide:climate'] : [],
        ],
        ['Uses', d.fuel ? [`resource:${d.fuel}` as const] : []],
        ['Needs', [...tech(d.tech), ...(d.needs ? [`building:${d.needs}` as const] : [])]],
        [
          'Leads to',
          listOf(BUILDINGS)
            .filter(([o, b]) => b.needs === plainBuilding(id) && o !== id)
            .map(([o]) => `building:${o}` as const),
        ],
        [
          'Belongs to',
          DISTRICT_IDS.filter((x) => districtDef(x).buildings.includes(plainBuilding(id))).map(
            (x) => `district:${x}` as const,
          ),
        ],
        ['Instead of', d.replaces ? [`building:${d.replaces}` as const] : []],
        [
          'Some countries have their own',
          listOf(BUILDINGS)
            .filter(([, o]) => o.replaces === id)
            .map(([o]) => `building:${o}` as const),
        ],
      ]),
      sources: sources(d),
    });
  }

  for (const id of DISTRICT_IDS) {
    const d = districtDef(id);
    add({
      id: `district:${id}`,
      name: d.name,
      brief: districtEffects(id),
      body: [d.story],
      facts: known([
        ['Gives', gainsText(d.gains)],
        ...d.place.map((rule) => ['Better place', placeText(rule, id)] as const),
        ['Each building that belongs to it', gainsText(d.perBuilding)],
        ['Also', d.extra],
        ['Cost', `${itemCost(`district:${id}`, speed)} production`],
        ['Upkeep', d.upkeep && `${d.upkeep} gold a turn`],
        ['Where', d.water ? 'On the coast, beside land' : 'On land, but not on a mountain or a resource'],
      ]),
      links: some([
        ['Needs', tech(d.tech)],
        ['Buildings that belong to it', d.buildings.map((b) => `building:${b}` as const)],
        ['How it works', ['guide:districts']],
      ]),
      sources: d.sources,
    });
  }

  for (const id of ROLE_IDS) {
    const d = roleDef(id);
    add({
      id: `role:${id}`,
      name: d.name,
      brief: d.blurb,
      body: [d.story],
      facts: known([
        ['Gives', gainsText(d.gains)],
        ['More in each new era', gainsText(d.perEra)],
        ...d.land.map(
          ({ by, gains }) =>
            [`For each ${ROLE_LAND[by].one}`, `${gainsText(gains)}, up to ${MOST_LAND} times`] as const,
        ),
        ['Also', capital(roleExtra(id).join(', '))],
      ]),
      links: [['How it works', ['guide:small-towns']]],
      sources: d.sources,
    });
  }

  for (const id of GOVERNOR_IDS) {
    const d = governorDef(id);
    add({
      id: `governor:${id}`,
      name: d.name,
      brief: d.blurb,
      body: [d.story],
      facts: d.ranks.map((post, rank) => [
        rank ? `After ${plural(rankAt(rank, speed), 'turn')} in office` : 'At first',
        postText(post),
      ]),
      links: [['How it works', ['guide:governors']]],
      sources: d.sources,
    });
  }

  for (const [id] of listOf(WONDERS)) {
    const d: WonderDef = WONDERS[id];
    add({
      id: `wonder:${id}`,
      name: d.name,
      brief: wonderEffects(id),
      body: story(d),
      facts: known([
        ['Real place', d.place],
        ['Gives', wonderEffects(id)],
        ['Cost', `${itemCost(`wonder:${id}`, speed)} production`],
        ['Where', d.near && `Cities within 2 tiles of ${SETTINGS[d.near].text}`],
        ['How many', 'One in the whole world'],
      ]),
      links: some([['Needs', tech(d.tech)]]),
      sources: d.sources,
    });
  }

  for (const [id, d] of listOf(IMPROVEMENTS))
    add({
      id: `improvement:${id}`,
      name: d.name,
      brief: id === 'fort' ? `${percent(IN_FORT)} defence for soldiers inside` : yieldText(d.yields),
      body: story(d),
      facts: known([
        ['Gives', yieldText(d.yields)],
        [
          'Defence',
          id === 'fort' && `${percent(IN_FORT)} for any land soldier inside, who cannot be flanked`,
        ],
        ['Where', id === 'fort' && 'Your own land or land nobody owns, without a resource'],
        ['Building time', turnsText(d.turns, speed)],
        ['Later', d.later && `${yieldText(d.later.yields)} with ${techDef(d.later.tech).name}`],
      ]),
      links: some([
        ['Needs', tech(d.tech)],
        [
          'Used for',
          listOf(RESOURCES)
            .filter(([r]) => resourceDef(r).improvement === id)
            .map(([r]) => `resource:${r}` as const),
        ],
      ]),
      sources: sources(d),
    });

  for (const [id, d] of listOf(ROADS))
    add({
      id: `improvement:${id}`,
      name: d.name,
      brief: `Units go ${MOVE_PARTS / d.parts} times as fast`,
      body: [d.story],
      facts: [
        ['Movement', `${MOVE_PARTS / d.parts} tiles for each move, over any kind of land`],
        ['Trade', `+${d.trade}% for routes that follow one all the way`],
        ['Building time', `${turnsText(d.turns, speed)} a tile`],
      ],
      links: [
        ['Needs', tech(d.tech)],
        ['Read more', ['guide:roads']],
      ],
      sources: d.sources,
    });

  for (const [id] of listOf(RESOURCES)) {
    const d = resourceDef(id);
    add({
      id: `resource:${id}`,
      name: d.name,
      brief: yieldText(d.yields),
      facts: known([
        ['Gives', yieldText(d.yields)],
        ['Kind', { food: 'Food', strategic: 'Strategic', luxury: 'Luxury' }[d.kind]],
        ['Found on', d.on.map((t) => terrainDef(t).name.toLowerCase()).join(', ')],
        ['With', d.feature && featureDef(d.feature).name.toLowerCase()],
      ]),
      links: some([
        ['Revealed by', tech(d.revealedBy)],
        ['Improved with', d.improvement ? [`improvement:${d.improvement}`] : []],
        ['Company', GOOD_IDS.filter((g) => g === id).map((g) => `company:${g}` as const)],
      ]),
    });
  }

  for (const id of GOOD_IDS) {
    const d = companyDef(id);
    const extra = `${yieldText(d.extra)} for each size`;
    add({
      id: `company:${id}`,
      name: d.name,
      brief: `Trades in ${resourceDef(id).name.toLowerCase()}: ${extra}`,
      body: [d.story],
      facts: [
        ['Gives', `Gold for every source, and ${extra}`],
        ['Takes', `${COMPANY_SOURCES} sources of ${resourceDef(id).name.toLowerCase()} in use on your land`],
      ],
      links: [
        ['Needs', [...tech(COMPANY_TECHS[0]), `resource:${id}`]],
        ['How it works', ['guide:companies']],
      ],
      sources: d.sources,
    });
  }

  for (const [id] of listOf(TERRAIN)) {
    const d = terrainDef(id);
    const gives = d.impassable ? 'Nobody can enter' : yieldText(d.yields) || 'Yields nothing by itself';
    add({ id: `land:${id}`, name: d.name, brief: gives, facts: [['Gives', gives]] });
  }
  add({
    id: 'land:hills',
    name: 'Hills',
    brief: yieldText(HILL_YIELDS),
    facts: [
      ['Gives', yieldText(HILL_YIELDS)],
      ['Entering', 'Uses 2 moves'],
      ['Defending', '+25%'],
    ],
  });
  for (const [id] of listOf(FEATURES)) {
    const d = featureDef(id);
    add({
      id: `land:${id}`,
      name: d.name,
      brief: yieldText(d.yields),
      facts: known([
        ['Gives', yieldText(d.yields)],
        ['Entering', d.rough && 'Uses 2 moves'],
        ['Defending', '+25%'],
      ]),
    });
  }

  for (const [id, d] of listOf(NATURAL_WONDERS))
    add({
      id: `natural:${id}`,
      name: d.name,
      brief: yieldText(d.yields),
      body: story(d),
      facts: [
        ['Gives', yieldText(d.yields)],
        ['Entering', d.on === 'coast' ? 'Ships can cross it' : 'Nobody can enter'],
        ...(FIERY_WONDERS.includes(id) ? [['Beware', 'It can erupt'] as const] : []),
      ],
      links: FIERY_WONDERS.includes(id) ? [['What it can do', ['disaster:eruption', 'guide:disasters']]] : [],
      sources: [d.source],
    });
  for (const [id, d] of listOf(VOLCANOES))
    add({
      id: `volcano:${id}`,
      name: d.name,
      brief: 'A mountain that can erupt',
      body: story(d),
      facts: [['Entering', 'Nobody can enter']],
      links: [['What it can do', ['disaster:eruption', 'guide:disasters']]],
      sources: [d.source],
    });
  for (const [id, d] of listOf(DISASTERS))
    add({
      id: `disaster:${id}`,
      name: d.name,
      brief: threatText(id),
      body: story(d),
      facts: known([
        ['Warning', plural(d.warning, 'turn')],
        ['Harm', threatText(id)],
        ['Afterwards', d.soil > 0 && 'Often leaves richer soil'],
      ]),
      links: some([
        [
          'Kept away by',
          listOf(BUILDINGS)
            .filter(([, o]) => o.guards === id)
            .map(([o]) => `building:${o}` as const),
        ],
        ['How it works', ['guide:disasters']],
      ]),
      sources: [d.source],
    });
  for (const kind of CRISIS_KINDS)
    for (const era of CRISIS_ERAS) {
      const d = CRISES[kind][era];
      add({
        id: `crisis:${kind}-${era}`,
        name: d.name,
        brief: `${kind === 'plague' ? 'A plague' : 'Peoples on the move'} at the end of the ${ERAS[era]!.name}`,
        body: story(d),
        facts: [
          ['Handled well', effectText(RELIEF[kind].well)],
          ['Handled fairly well', effectText(RELIEF[kind].fair)],
        ],
        links: some([
          [
            kind === 'plague' ? 'Helped by' : 'Who they are',
            [`unit:${kind === 'plague' ? 'healers' : 'migrants'}`],
          ],
          ['Keeps cities healthy', kind === 'plague' ? HEALTHY.map((b) => `building:${b}` as const) : []],
          ['How it works', ['guide:crises']],
        ]),
        sources: [d.source],
      });
    }
  for (const [id, d] of listOf(TOWNS))
    add({
      id: `town:${id}`,
      name: d.name,
      brief: `Friends gain ${d.gives}`,
      body: story(d),
      facts: [
        ['Gives friends', d.gives],
        [`Only for its ally: ${d.ally.name}`, effectText(d.ally.effects)],
      ],
      links: [['How it works', ['guide:towns']]],
      sources: [d.source],
    });

  for (const [id, d] of listOf(GOVERNMENTS)) {
    const effect = effectText(d.effects) || 'The government every country starts with';
    add({
      id: `government:${id}`,
      name: d.name,
      brief: effect,
      body: story(d),
      facts: [
        ['Policies at once', `${d.slots}`],
        ['Strengths', effect],
      ],
      links: some([
        ['Needs', tech(d.tech)],
        ['How it works', ['guide:government']],
      ]),
      sources: d.sources,
    });
  }
  for (const [id, d] of listOf(POLICIES))
    add({
      id: `policy:${id}`,
      name: d.name,
      brief: effectText(d.effects),
      body: story(d),
      facts: [['While in force', effectText(d.effects)]],
      links: [
        ['Needs', tech(d.tech)],
        ['How it works', ['guide:government']],
      ],
      sources: d.sources,
    });
  for (const [id, d] of listOf(FOCUSES))
    add({
      id: `age:${id}`,
      name: d.name,
      brief: `For ${d.for === 'dark' ? 'a dark age' : 'a golden age'}`,
      body: story(d),
      facts: [
        ['When ages begin', effectText(d.effects(1))],
        ['In the last era', effectText(d.effects(ERAS.length - 1))],
      ],
      links: [['How it works', ['guide:ages']]],
      sources: d.sources,
    });
  for (const [id, d] of listOf(BELIEFS))
    add({
      id: `belief:${id}`,
      name: d.name,
      brief: effectText(d.effects),
      body: story(d),
      facts: [['Gives', effectText(d.effects)]],
      links: [['How it works', ['guide:beliefs']]],
      sources: d.sources,
    });
  for (const [id, d] of listOf(PEOPLE))
    add({
      id: `person:${id}`,
      name: d.name,
      brief: `${PERSON_KINDS[d.kind].name}, ${ERAS[d.era]!.name}`,
      body: story(d),
      facts: [
        ['Great', PERSON_KINDS[d.kind].name.toLowerCase()],
        ['Era', ERAS[d.era]!.name],
        ['If settled', settleText(d.kind)],
      ],
      links: some([
        ['Creates', d.work ? [`treasure:${d.work}`] : []],
        ['How it works', ['guide:people']],
      ]),
      sources: d.sources,
    });
  for (const [id, d] of listOf(TREASURES))
    add({
      id: `treasure:${id}`,
      name: d.name,
      brief: `${AGES[d.age]} ${d.kind === 'artifact' ? 'artifact' : 'masterpiece'}`,
      body: story(d),
      facts: [
        ['Age', AGES[d.age]],
        ['On display', yieldText(ON_DISPLAY)],
        ['How many', 'One in the whole world'],
      ],
      links: some([
        ['Made by', listOf(PEOPLE).flatMap(([p, o]) => (o.work === id ? [`person:${p}` as const] : []))],
        ['How it works', ['guide:treasures']],
      ]),
      sources: d.sources,
    });

  for (const id of PACT_IDS) {
    const d: PactDef = PACTS[id];
    add({
      id: `pact:${id}`,
      name: d.name,
      brief: d.blurb,
      body: [d.blurb, ...story(d)],
      facts: known([['How many', d.most && `${d.most} at once`]]),
      links: some([
        ['Needs', tech(d.tech)],
        ['How it works', ['guide:treaties']],
      ]),
      sources: d.sources,
    });
  }
  for (const [id, d] of listOf(VOWS))
    add({
      id: `promise:${id}`,
      name: d.name,
      brief: d.blurb,
      body: [d.blurb, ...story(d)],
      facts: [
        ['Lasts', id === 'vote' || id === 'elect' ? 'Until the vote' : `${dealTurns(speed)} turns`],
        [
          'If kept',
          `+${DEEDS['kept-promise'].trust} trust, fading over ${deedTurns('kept-promise', speed)} turns`,
        ],
        [
          'If broken',
          `−${-DEEDS['broke-promise'].trust} trust, fading over ${deedTurns('broke-promise', speed)} turns`,
        ],
      ],
      links: [['How it works', ['guide:reputation', ...VOW_GUIDES[id]]]],
      sources: d.sources,
    });
  for (const [id, d] of listOf(LAWS))
    add({
      id: `law:${id}`,
      name: d.name,
      brief: d.blurb,
      body: [d.blurb, ...story(d)],
      facts: [['Can come up', d.from <= 0.5 ? 'From the middle of the match' : 'Later in the match']],
      links: [['How it works', ['guide:laws']]],
      sources: d.sources,
    });
  for (const [id, d] of listOf(FAIRS)) {
    const { since, until } = fairTurns(id, SPEEDS[speed].turns);
    add({
      id: `fair:${id}`,
      name: d.name,
      brief: d.kind === 'games' ? 'Happier people and faster growth' : 'More science and culture',
      body: story(d),
      facts: [
        ['Held', `Turns ${since} to ${until}`],
        ['What helps', `${d.help}: +${HELP_STEP}% work, up to ${MOST_HELP}%`],
        ...FAIR_MEDALS.map(
          (m) => [capital(m), `${effectText(FAIR_PRIZES[d.kind][m])}, and ${FAIR_SCORE[m]} points`] as const,
        ),
        ['Lasts', `${partyTurns(speed)} turns, and the points for good`],
      ],
      links: [['How it works', ['guide:fairs']]],
      sources: d.sources,
    });
  }
  for (const [id, d] of listOf(CALLS))
    add({
      id: `call:${id}`,
      name: d.name,
      brief: d.aim,
      body: [`The aim: ${d.aim}`, ...story(d)],
      facts: [
        ['Time to sign up', `${joinTurns(speed)} turns`],
        ['Time to succeed', `${coalitionTurns(speed)} turns`],
        [
          'If it works',
          `Gold, and +${DEEDS['stood-up'].trust} trust, fading over ${deedTurns('stood-up', speed)} turns`,
        ],
      ],
      links: [['How it works', ['guide:coalitions', 'guide:reputation']]],
      sources: d.sources,
    });
  for (const [id, d] of listOf(MISSIONS)) {
    const turns = missionTurns(id, speed);
    add({
      id: `mission:${id}`,
      name: d.name,
      brief: d.blurb,
      body: [d.blurb, ...story(d)],
      facts: [
        [
          'Where',
          { home: 'Your own cities', rival: 'Cities of other countries', town: 'Independent towns' }[d.where],
        ],
        ['Takes', turns === null ? 'As long as you like' : `${turns} turns`],
        ...(turns === null ? [] : [['Chance', `${d.odds}% for a new spy`] as const]),
      ],
      links: [['How it works', ['guide:spies']]],
      sources: d.sources,
    });
  }
  for (const [id, d] of listOf(VICTORIES))
    add({
      id: `victory:${id}`,
      name: d.name,
      brief: d.blurb,
      body: [d.blurb, ...story(d)],
      links: some([
        ['Space projects', id === 'science' ? PROJECT_IDS.map((x) => `project:${x}` as const) : []],
        [
          'How it works',
          [({ science: 'guide:space', culture: 'guide:renown', diplomacy: 'guide:council' } as const)[id]],
        ],
      ]),
      sources: d.sources,
    });
  for (const [id, d] of listOf(PROJECTS))
    add({
      id: `project:${id}`,
      name: d.name,
      brief: projectText(id),
      body: story(d),
      facts: [['Cost', `${itemCost(`project:${id}`, speed)} production`]],
      links: [
        ['Needs', tech(d.tech)],
        ['How it works', ['guide:space']],
      ],
      sources: d.sources,
    });

  for (const [id, d] of listOf(CIVS))
    add({
      id: `civ:${id}`,
      name: d.name,
      brief: `Rulers: ${rulersOf(id)
        .map((r) => RULERS[r].name)
        .join(', ')}`,
      body: [...story(ABILITIES[id]), POWER[id].story],
      facts: [
        [ABILITIES[id].name, abilityText(id)],
        ['Capital', d.cities[0]!],
        ['Cities', d.cities.slice(1).join(', ')],
        ['With realistic power', riseText(id)],
        ['Music', OLD_TUNES[id]?.about ?? 'Written for Strata'],
      ],
      links: [
        ['Rulers', rulersOf(id).map((r) => `ruler:${r}` as const)],
        ['Its own unit', [`unit:${ownUnit(id)}`]],
        ['Its own building', [`building:${ownBuilding(id)}`]],
        ['How it works', ['guide:strengths', 'guide:realistic-power', 'guide:music']],
      ],
      sources: [
        ...new Set([
          ...d.sources,
          ...ABILITIES[id].sources,
          ...POWER[id].sources,
          ...(OLD_TUNES[id] ? [OLD_TUNES[id].source] : []),
        ]),
      ],
    });

  for (const [id, d] of listOf(RULERS))
    add({
      id: `ruler:${id}`,
      name: d.name,
      brief: `${CIVS[d.civ].name}, ${d.years}`,
      body: story(d),
      facts: [
        ['Ruled', d.years],
        ...Array.from({ length: REIGNS }, (_, n) => {
          const when = `${d.title}, ${['first', 'second', 'third', 'last'][n]} quarter of the match`;
          return [when, reignText(id, n)] as const;
        }).filter((_, n) => n > 0 || foundersOf(d.civ).includes(id)),
        ['As a bot', MANNERS[d.manner].name],
      ],
      links: [
        ['Country', [`civ:${d.civ}`]],
        ['How it works', ['guide:rulers']],
      ],
      sources: d.sources,
    });

  for (const [id, d] of listOf(DILEMMAS))
    add({
      id: `moment:${id}`,
      name: d.name,
      brief: erasText(d.eras),
      body: story(d),
      facts: [
        ['When it can come', erasText(d.eras)],
        ['What it takes', needsText(d.needs, speed)],
        ...Object.values(d.answers).map((a) => [a.name, answerText(a, speed)] as const),
      ],
      links: [['How it works', ['guide:moments']]],
      sources: d.sources,
    });

  ERAS.forEach((d, i) => {
    add({
      id: `era:${d.id}`,
      name: d.name,
      brief: d.year < 0 ? `From ${-d.year} BCE` : `From ${d.year}`,
      body: story(d),
      links: [
        [
          'Technologies',
          listOf(TECHS)
            .filter(([, t]) => t.era === i)
            .map(([t]) => `tech:${t}` as const),
        ],
      ],
      sources: sources(d),
    });
  });
  const shown = climate ? entries : entries.filter((e) => !CLIMATE_ONLY.has(e.id));
  const ids = new Set(shown.map((e) => e.id));
  // Nothing may lead to a page that this match does not have.
  const linked = (e: Entry): Entry => ({
    ...e,
    links: some(e.links.map(([label, to]) => [label, to.filter((id) => ids.has(id))] as const)),
  });
  return new Map(shown.map((e) => [e.id, climate ? e : linked(e)]));
}

/** The page about whoever owns a unit, a city or land. */
export function ownerEntry(view: Pick<View, 'players' | 'towns'>, owner: number): EntryId {
  if (isSeat(owner)) return `civ:${view.players[owner]!.civ}`;
  const town = view.towns.find((t) => t.owner === owner);
  return town ? `town:${town.id}` : isTown(owner) ? 'guide:towns' : 'guide:raiders';
}

export const sectionOf = (id: EntryId): Section => id.slice(0, id.indexOf(':')) as Section;

/** Entries whose name matches come first, then ones that only mention the words. */
/** "Regional power, great power from the Classical Era on, …" */
function riseText(civ: CivId): string {
  const { levels } = POWER[civ];
  return levels
    .flatMap((level, era) => {
      if (era && levels[era - 1] === level) return [];
      const name = POWER_NAMES[level];
      return era ? [`${lowerFirst(name)} from the ${ERAS[era]!.name}`] : [name];
    })
    .join(', ');
}

export function search(book: Map<EntryId, Entry>, words: string): Entry[] {
  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const want = plain(words.trim());
  if (!want) return [];
  const all = [...book.values()];
  const named = all.filter((e) => plain(e.name).includes(want));
  const start = (e: Entry) => (plain(e.name).startsWith(want) ? 0 : 1);
  return [
    ...named.sort((a, b) => start(a) - start(b)),
    ...all.filter((e) => !named.includes(e) && plain([e.brief, ...(e.body ?? [])].join(' ')).includes(want)),
  ];
}
