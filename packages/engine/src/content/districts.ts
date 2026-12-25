/**
 * City districts: whole quarters with one purpose, each on a tile of its own outside the city. What a place
 * adds is worked out in `districts.ts`.
 */
import type { BuildingId } from './buildings.ts';
import { wiki } from './effects.ts';
import type { TechId } from './techs.ts';
import { noYields, type YieldKey, type Yields } from './terrain.ts';

/** Everything a district can bring its city. */
export interface Gains extends Yields {
  faith: number;
  happiness: number;
  defence: number;
  /** Experience of new units trained in the city. */
  xp: number;
}
export type GainKey = keyof Gains;
export const noGains = (): Gains => ({ ...noYields(), faith: 0, happiness: 0, defence: 0, xp: 0 });
export function addGains(into: Gains, add: Partial<Gains>, times = 1): Gains {
  for (const [k, n] of Object.entries(add) as [GainKey, number][]) into[k] += n * times;
  return into;
}

/** What makes a place good. Each is counted on the six tiles around it, except where it says otherwise. */
export const NEARBY_KINDS = {
  centre: { where: 'beside the city centre' },
  /** The tile itself lies on a river. */
  river: { where: 'on a river' },
  mountain: { one: 'mountain', many: 'mountains' },
  hills: { one: 'hill', many: 'hills' },
  woods: { one: 'forest', many: 'forests' },
  water: { one: 'tile of water', many: 'tiles of water' },
  works: { one: 'mine or quarry', many: 'mines and quarries' },
  /** Only those with the right improvement. */
  luxury: { one: 'luxury in use', many: 'luxuries in use' },
  catch: { one: 'resource in the sea', many: 'resources in the sea' },
  landmark: { one: 'natural wonder', many: 'natural wonders' },
  /** Counted only beside the city centre, where the city's wonders stand. */
  wonders: { one: 'world wonder', many: 'world wonders' },
  port: { one: 'port', many: 'ports' },
  district: { one: 'other district', many: 'other districts' },
} as const satisfies Record<string, { where: string } | { one: string; many: string }>;
export type NearbyKind = keyof typeof NEARBY_KINDS;

export interface PlaceRule {
  by: NearbyKind;
  /** Added to the district's main gain for each one. */
  each: number;
  /** No more than this many count. */
  most?: number;
}

export interface DistrictDef {
  name: string;
  cost: number;
  tech: TechId;
  upkeep: number;
  /** Stands on the coast instead of on land. */
  water?: true;
  /** What it brings wherever it stands. */
  gains: Partial<Gains>;
  /** What a good place adds to. */
  main: YieldKey | 'faith' | 'defence';
  place: readonly PlaceRule[];
  /** Buildings in the city that belong to it, and what each of them adds. A country's own version counts too. */
  buildings: readonly BuildingId[];
  perBuilding: Partial<Gains>;
  /** Anything else it is good for. */
  extra?: string;
  story: string;
  sources: readonly string[];
}

const NEIGHBOURS: PlaceRule = { by: 'district', each: 0.5 };

export const DISTRICTS = {
  campus: {
    name: 'Campus',
    cost: 80,
    tech: 'writing',
    upkeep: 1,
    gains: { science: 2 },
    main: 'science',
    place: [{ by: 'mountain', each: 1 }, { by: 'landmark', each: 2 }, { by: 'river', each: 1 }, NEIGHBOURS],
    buildings: [
      'library',
      'university',
      'observatory',
      'academy',
      'public-school',
      'physics-institute',
      'research-lab',
      'quantum-lab',
    ],
    perBuilding: { science: 1 },
    story:
      'Nalanda in India was a great Buddhist monastery and centre of learning, founded by the emperor Kumaragupta I around 427. In the 7th century the pilgrim Xuanzang counted about 1,510 teachers there.',
    sources: wiki('Nalanda_mahavihara'),
  },
  port: {
    name: 'Port',
    cost: 80,
    tech: 'sailing',
    upkeep: 0,
    water: true,
    gains: { food: 1, gold: 2 },
    main: 'gold',
    place: [{ by: 'catch', each: 1 }, { by: 'centre', each: 1 }, NEIGHBOURS],
    buildings: ['lighthouse', 'harbour', 'shipyard'],
    perBuilding: { gold: 1 },
    extra: 'Lets a city away from the shore build ships, and buildings that need the sea',
    story:
      'Rome was fed through Portus. The emperor Claudius had an island raised in its harbour, with a tower that carried a beacon. In 103 Trajan added a six-sided basin of 39 hectares.',
    sources: wiki('Portus'),
  },
  sanctuary: {
    name: 'Sacred Precinct',
    cost: 80,
    tech: 'calendar',
    upkeep: 0,
    gains: { culture: 1, faith: 1 },
    main: 'faith',
    place: [{ by: 'landmark', each: 2 }, { by: 'mountain', each: 1 }, { by: 'woods', each: 0.5 }, NEIGHBOURS],
    buildings: ['shrine', 'temple', 'monastery'],
    perBuilding: { culture: 1, faith: 1 },
    story:
      'About thirty pharaohs added to the temples of Karnak, beginning with Senusret I. Its great hall has 134 columns in 16 rows, and the tallest are 21 metres high.',
    sources: wiki('Karnak'),
  },
  garrison: {
    name: 'Garrison',
    cost: 80,
    tech: 'bronze-working',
    upkeep: 1,
    gains: { production: 1, defence: 4, xp: 5 },
    main: 'defence',
    place: [
      { by: 'hills', each: 2, most: 3 },
      { by: 'mountain', each: 2, most: 3 },
    ],
    buildings: ['barracks', 'stables', 'armoury', 'military-academy'],
    perBuilding: { production: 1, defence: 2 },
    extra: 'Your soldiers inside it are protected as in a fort',
    story:
      'The guards of the Roman emperors were spread over the city until 23, when their prefect Sejanus brought them together in one walled camp, the Castra Praetoria. It measured 440 by 380 metres.',
    sources: wiki('Castra_Praetoria'),
  },
  market: {
    name: 'Market Quarter',
    cost: 110,
    tech: 'currency',
    upkeep: 0,
    gains: { gold: 3 },
    main: 'gold',
    place: [
      { by: 'river', each: 1 },
      { by: 'port', each: 2, most: 1 },
      { by: 'luxury', each: 1 },
      { by: 'centre', each: 1 },
      NEIGHBOURS,
    ],
    buildings: ['weavers', 'market', 'caravanserai', 'bank', 'stock-exchange', 'logistics-hub'],
    perBuilding: { gold: 2 },
    story:
      'The Grand Bazaar of Istanbul began in the winter of 1455, soon after the Ottomans took the city, as a hall for trade in textiles and jewels. It grew to 61 covered streets.',
    sources: wiki('Grand_Bazaar,_Istanbul'),
  },
  industry: {
    name: 'Industrial Quarter',
    cost: 110,
    tech: 'engineering',
    upkeep: 1,
    gains: { production: 2 },
    main: 'production',
    place: [{ by: 'works', each: 1 }, { by: 'river', each: 1 }, { by: 'woods', each: 0.5 }, NEIGHBOURS],
    buildings: [
      'workshop',
      'foundry',
      'factory',
      'steelworks',
      'power-station',
      'chip-plant',
      'battery-plant',
      'robot-factory',
    ],
    perBuilding: { production: 1 },
    story:
      'The Kerameikos was the potters’ quarter of ancient Athens. It grew up where the river Eridanos left plenty of clay. The name comes from the Greek word for pottery clay, like our word “ceramic”.',
    sources: wiki('Kerameikos'),
  },
  arts: {
    name: 'Arts Quarter',
    cost: 110,
    tech: 'philosophy',
    upkeep: 0,
    gains: { culture: 2 },
    main: 'culture',
    place: [
      { by: 'wonders', each: 1, most: 3 },
      { by: 'landmark', each: 2 },
      { by: 'river', each: 1 },
      NEIGHBOURS,
    ],
    buildings: [
      'theatre',
      'art-gallery',
      'museum',
      'photo-studio',
      'broadcaster',
      'cinema',
      'science-museum',
    ],
    perBuilding: { culture: 1, gold: 1 },
    story:
      'Around 1900 many artists lived in Montmartre in Paris, where rents were low. Picasso and Modigliani worked in a building there called Le Bateau-Lavoir, and Picasso painted “Les Demoiselles d’Avignon” in it.',
    sources: wiki('Montmartre'),
  },
  gardens: {
    name: 'Gardens',
    cost: 110,
    tech: 'medicine',
    upkeep: 1,
    gains: { food: 1, happiness: 1 },
    main: 'food',
    place: [
      { by: 'river', each: 1 },
      { by: 'woods', each: 0.5 },
      { by: 'water', each: 0.5 },
      { by: 'centre', each: 1 },
    ],
    buildings: ['aqueduct', 'baths', 'sewers', 'hospital', 'amphitheatre', 'stadium'],
    perBuilding: { food: 1 },
    story:
      'Birkenhead Park in England opened on 5 April 1847. It was one of the first parks in the world paid for with public money, and it influenced the design of Central Park in New York.',
    sources: wiki('Birkenhead_Park'),
  },
} as const satisfies Record<string, DistrictDef>;
export type DistrictId = keyof typeof DISTRICTS;
export const DISTRICT_IDS = Object.keys(DISTRICTS) as DistrictId[];
export const districtDef = (id: DistrictId): DistrictDef => DISTRICTS[id];

/** Citizens it takes for each district after the first. */
export const CITIZENS_PER_DISTRICT = 4;
/** Turns until a wrecked district works again, on standard speed. */
export const DISTRICT_REPAIR = 5;
