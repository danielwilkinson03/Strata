/**
 * What a country can do that counts for something: the deeds, and the one that gives a head start on each
 * technology. A deed never needs the technology it helps with, which `deeds.test.ts` checks.
 */
import type { BuildingId } from './buildings.ts';
import type { TechId } from './techs.ts';
import type { ImprovementId } from './terrain.ts';
import type { UnitTypeId } from './units.ts';

/** `one` is for doing it once. `many` has the number where it says #. `short` names what is counted. */
interface DeedDef {
  one: string;
  many: string;
  short: string;
}

/** What a country has right now. These can go down again. */
const HELD = {
  cities: { one: 'Found a city', many: 'Have # cities', short: 'cities' },
  coasts: {
    one: 'Have a city beside the sea',
    many: 'Have # cities beside the sea',
    short: 'coastal cities',
  },
  citizens: { one: 'Have a citizen', many: 'Have # citizens in all', short: 'citizens' },
  metropolis: { one: 'Found a city', many: 'Grow one city to # citizens', short: 'citizens in one city' },
  luxuries: { one: 'Have a luxury', many: 'Have # kinds of luxury', short: 'luxuries' },
  routes: { one: 'Run a trade route', many: 'Run # trade routes', short: 'trade routes' },
  friends: {
    one: 'Make friends with an independent town',
    many: 'Be friends with # independent towns',
    short: 'friendly towns',
  },
  pacts: { one: 'Sign a treaty', many: 'Have # treaties at once', short: 'treaties' },
  soldiers: { one: 'Have a soldier', many: 'Have # soldiers', short: 'soldiers' },
  ships: { one: 'Have a warship', many: 'Have # warships', short: 'warships' },
  aircraft: { one: 'Have an aircraft', many: 'Have # aircraft', short: 'aircraft' },
  wonders: { one: 'Have a world wonder', many: 'Have # world wonders', short: 'world wonders' },
  treasures: { one: 'Own a treasure', many: 'Own # treasures', short: 'treasures' },
} as const satisfies Record<string, DeedDef>;

/** What a country has done since the match began. These only go up. */
const DONE = {
  explored: { one: 'Explore a tile', many: 'Explore # tiles', short: 'tiles explored' },
  neighbours: {
    one: 'Meet another country or an independent town',
    many: 'Meet # countries or independent towns',
    short: 'countries and towns met',
  },
  policies: { one: 'Learn a policy', many: 'Learn # policies', short: 'policies' },
  people: { one: 'Attract a great person', many: 'Attract # great people', short: 'great people' },
  projects: { one: 'Finish a space project', many: 'Finish # space projects', short: 'space projects' },
} as const satisfies Record<string, DeedDef>;

/** Counted turn by turn from the news, because nothing else remembers them. */
const COUNTED = {
  battles: { one: 'Win a battle', many: 'Win # battles', short: 'battles won' },
  camps: { one: 'Clear a raider camp', many: 'Clear # raider camps', short: 'raider camps cleared' },
  conquests: { one: 'Capture a city', many: 'Capture # cities', short: 'cities captured' },
  missions: { one: 'Complete a spy mission', many: 'Complete # spy missions', short: 'spy missions' },
  deals: { one: 'Make a deal', many: 'Make # deals', short: 'deals' },
} as const satisfies Record<string, DeedDef>;

export type CountedDeed = keyof typeof COUNTED;
export type PlainDeed = keyof typeof HELD | keyof typeof DONE | CountedDeed;
export const PLAIN_DEEDS: Record<PlainDeed, DeedDef> = { ...HELD, ...DONE, ...COUNTED };
export const COUNTED_DEEDS = Object.keys(COUNTED) as CountedDeed[];

/**
 * `unit:` counts units of a kind and everything they can become, so an upgrade never undoes a deed.
 * `building:` counts cities with that building, and `land:` improvements on a country's own land.
 */
export type Deed = PlainDeed | `unit:${UnitTypeId}` | `building:${BuildingId}` | `land:${ImprovementId}`;

/** The part of a technology's cost that its deed is worth. */
export const HEAD_START = 0.3;

/**
 * The deed that helps with each technology, and how many it takes at standard speed (see `taskOf`). In matches
 * between Hard bots, about half of all deeds are done before the technology is learned.
 */
export const TASKS: Partial<Record<TechId, readonly [deed: Deed, n: number]>> = {
  pottery: ['metropolis', 3],
  mining: ['explored', 200],
  'animal-husbandry': ['neighbours', 1],
  archery: ['battles', 1],
  weaving: ['citizens', 6],
  wheel: ['cities', 2],
  writing: ['neighbours', 3],
  irrigation: ['land:farm', 1],
  masonry: ['land:mine', 1],
  'bronze-working': ['soldiers', 3],
  sailing: ['coasts', 1],
  calendar: ['land:farm', 2],
  'law-codes': ['policies', 2],

  'iron-working': ['unit:spearman', 2],
  mathematics: ['building:shrine', 1],
  currency: ['luxuries', 2],
  philosophy: ['building:library', 1],
  'horse-riding': ['land:pasture', 1],
  engineering: ['building:walls', 1],
  roads: ['cities', 4],
  'war-galleys': ['ships', 1],
  concrete: ['wonders', 1],
  medicine: ['metropolis', 7],

  'heavy-plough': ['land:farm', 4],
  steelmaking: ['battles', 5],
  stirrups: ['soldiers', 6],
  paper: ['policies', 5],
  algebra: ['building:library', 2],
  universities: ['people', 1],
  guilds: ['routes', 4],
  compass: ['coasts', 2],
  windmills: ['land:mine', 4],
  'crop-rotation': ['citizens', 30],
  castles: ['building:walls', 2],
  'mechanical-clocks': ['building:temple', 2],

  gunpowder: ['unit:catapult', 2],
  'printing-press': ['building:library', 3],
  banking: ['deals', 6],
  navigation: ['building:harbour', 1],
  astronomy: ['explored', 1200],
  metallurgy: ['land:mine', 9],
  perspective: ['people', 2],
  anatomy: ['metropolis', 11],
  'star-forts': ['building:walls', 3],
  'scientific-method': ['building:university', 1],
  calculus: ['building:library', 4],

  'steam-power': ['land:mine', 12],
  economics: ['building:market', 2],
  industrialization: ['building:workshop', 2],
  rifling: ['battles', 12],
  fertilizer: ['land:farm', 12],
  electricity: ['building:university', 2],
  vaccination: ['citizens', 70],
  railways: ['building:caravanserai', 5],
  photography: ['building:art-gallery', 1],
  telegraph: ['routes', 10],
  'bulk-steel': ['building:factory', 1],
  'germ-theory': ['metropolis', 14],
  dynamite: ['unit:cannon', 2],

  combustion: ['building:factory', 2],
  flight: ['wonders', 4],
  radio: ['missions', 5],
  refrigeration: ['land:farm', 20],
  'mass-production': ['building:factory', 3],
  plastics: ['land:mine', 16],
  relativity: ['building:public-school', 2],
  television: ['treasures', 4],
  antibiotics: ['citizens', 110],
  radar: ['ships', 3],

  'nuclear-fission': ['building:public-school', 3],
  rocketry: ['unit:artillery', 3],
  computers: ['building:university', 5],
  transistors: ['building:factory', 4],
  'jet-engines': ['aircraft', 2],
  'dna-structure': ['people', 5],
  'green-revolution': ['land:farm', 24],
  satellites: ['missions', 9],
  spaceflight: ['projects', 1],

  microchips: ['building:research-lab', 1],
  internet: ['building:research-lab', 2],
  'mobile-phones': ['citizens', 150],
  'lithium-batteries': ['building:factory', 5],
  'solar-power': ['building:power-plant', 1],
  'satellite-navigation': ['ships', 4],
  'gene-editing': ['people', 7],
  'machine-learning': ['building:research-lab', 4],
  'reusable-rockets': ['projects', 2],

  'fusion-power': ['building:power-plant', 2],
  'autonomous-robotics': ['building:factory', 6],
  'quantum-computing': ['building:research-lab', 5],
  'carbon-capture': ['wonders', 5],
  'neural-interfaces': ['people', 8],
  'orbital-solar': ['building:spaceport', 1],
  'asteroid-mining': ['land:mine', 24],
  'mars-settlement': ['projects', 3],
};
