/**
 * What a small town can live from. A small town is a city without a list of things to make: its people do one
 * job, and it needs no care. What each job brings on a piece of land is worked out in `roles.ts`.
 */
import type { Gains } from './districts.ts';
import { wiki } from './effects.ts';

/** Land that helps a small town with its job. Only land that belongs to it counts. */
export const ROLE_LAND = {
  fields: { one: 'farm, pasture or plantation', many: 'farms, pastures and plantations' },
  catch: { one: 'resource in the sea', many: 'resources in the sea' },
  works: { one: 'mine or quarry', many: 'mines and quarries' },
  luxury: { one: 'luxury in use', many: 'luxuries in use' },
  mountain: { one: 'mountain', many: 'mountains' },
  landmark: { one: 'natural wonder', many: 'natural wonders' },
} as const satisfies Record<string, { one: string; many: string }>;
export type RoleLand = keyof typeof ROLE_LAND;

export interface RoleDef {
  name: string;
  /** What its people do, in one sentence. */
  blurb: string;
  gains: Partial<Gains>;
  /** Added for each era its country has reached after the first. */
  perEra: Partial<Gains>;
  /** Added for each piece of such land, up to `MOST_LAND` of a kind. */
  land: readonly { by: RoleLand; gains: Partial<Gains> }[];
  /** The part of its spare food and of its production that goes to the nearest city, in percent. */
  sends?: { food?: number; production?: number };
  /** Its walls shoot at enemies, and it feeds this many soldiers. */
  fort?: { soldiers: number };
  story: string;
  sources: readonly string[];
}

export const ROLES = {
  farming: {
    name: 'Farming town',
    blurb: 'Grows food, and sends half of what it can spare to your nearest city.',
    gains: { food: 2 },
    perEra: { food: 1 },
    land: [
      { by: 'fields', gains: { food: 1 } },
      { by: 'catch', gains: { food: 1 } },
    ],
    sends: { food: 50 },
    story:
      'Karanis in Egypt was founded in the 3rd century BC under Ptolemy II. Tax records show that most of its people were farmers, and archaeologists have dug up their houses and granaries.',
    sources: wiki('Karanis'),
  },
  mining: {
    name: 'Mining town',
    blurb: 'Sends all of its production to your nearest city.',
    gains: { production: 2 },
    perEra: { production: 0.8 },
    land: [{ by: 'works', gains: { production: 1 } }],
    sends: { production: 100 },
    story:
      'People worked the copper mine at Falun in Sweden from the 10th century until 1992. In the 17th century it met as much as two thirds of Europe’s need for copper.',
    sources: wiki('Falun_Mine'),
  },
  trade: {
    name: 'Market town',
    blurb: 'Brings gold, and more for every luxury on its land.',
    gains: { gold: 3 },
    perEra: { gold: 1.5 },
    land: [
      { by: 'luxury', gains: { gold: 2 } },
      { by: 'catch', gains: { gold: 1 } },
    ],
    story:
      'In the Middle Ages Provins, Troyes, Lagny and Bar-sur-Aube held the six Champagne fairs each year. Merchants came to them for cloth, leather, fur and spices.',
    sources: wiki('Champagne_fairs'),
  },
  fort: {
    name: 'Fort town',
    blurb: 'Its walls shoot at enemies who come close, and it feeds one of your soldiers.',
    gains: { defence: 15 },
    perEra: { defence: 3 },
    land: [],
    fort: { soldiers: 1 },
    story:
      'Venice founded Palmanova on 7 October 1593 as a fortress shaped like a star with nine points. Nobody chose to move there, so in 1622 Venice pardoned criminals and gave them free building lots.',
    sources: wiki('Palmanova'),
  },
  college: {
    name: 'College town',
    blurb: 'Lives from its scholars, and brings science.',
    gains: { science: 3 },
    perEra: { science: 1.5 },
    land: [
      { by: 'mountain', gains: { science: 1 } },
      { by: 'landmark', gains: { science: 2 } },
    ],
    story:
      'The University of Cambridge began in 1209, when scholars left Oxford after a dispute with the people of that town.',
    sources: wiki('University_of_Cambridge'),
  },
  holy: {
    name: 'Holy town',
    blurb: 'Welcomes pilgrims, and brings culture and faith.',
    gains: { culture: 2, faith: 1 },
    perEra: { culture: 1.4, faith: 0.5 },
    land: [{ by: 'landmark', gains: { culture: 2, faith: 1 } }],
    story:
      'Lalibela in Ethiopia is known for its 11 churches, each carved out of the living rock. Christian pilgrims fill the town at Genna and Timkat in January.',
    sources: wiki('Lalibela'),
  },
} as const satisfies Record<string, RoleDef>;
export type RoleId = keyof typeof ROLES;
export const ROLE_IDS = Object.keys(ROLES) as RoleId[];
export const roleDef = (id: RoleId): RoleDef => ROLES[id];

/** No more than this many tiles of one kind count. */
export const MOST_LAND = 6;
/** A city with more citizens or buildings than this is too settled in its ways to become a small town. */
export const SMALL_SIZE = 6;
export const SMALL_BUILDINGS = 3;
/** Turns before a new job brings anything, on standard speed. */
export const ROLE_TURNS = 3;
/** Gold for each point of production a small town sells. */
export const TOWN_RATE = 0.5;
