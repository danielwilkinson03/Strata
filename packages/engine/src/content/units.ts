import type { TechId } from './techs.ts';
import type { ResourceId } from './terrain.ts';

/** What a unit is good at, and what others are good at beating. */
export type Role =
  | 'civilian'
  | 'general'
  | 'recon'
  | 'melee'
  | 'spear'
  | 'ranged'
  | 'siege'
  | 'mounted'
  | 'armour'
  | 'antiair'
  | 'helicopter'
  | 'ship'
  | 'submarine'
  | 'carrier'
  | 'fighter'
  | 'bomber'
  | 'missile';

export interface UnitDef {
  name: string;
  kind: 'civilian' | 'military';
  role: Role;
  /** Aircraft do not travel tile by tile. They fly from a city or carrier and come back. */
  domain: 'land' | 'sea' | 'air';
  cost: number;
  moves: number;
  sight: number;
  /** Strength in melee and defence. Civilians have none. */
  strength: number;
  /** Ranged units hit from a distance and are not hit back. For aircraft this is the strike. */
  ranged?: { strength: number; range: number };
  tech?: TechId;
  /** What this unit becomes. Cities stop offering a unit once they could make a later one instead. */
  upgrade?: string;
  /** For units with nothing to become: cities stop offering them once this technology is known. */
  obsolete?: TechId;
  /** Takes up one share of this resource for as long as it serves. */
  resource?: ResourceId;
  can?: readonly ('found' | 'improve')[];
  /** Costs the city one citizen. */
  population?: number;
  /** May cross borders during peace. */
  crossesBorders?: true;
  /** Multiplies strength against these. */
  against?: Partial<Record<Role | 'city', number>>;
  /** Shoots at enemy aircraft that attack within this many tiles. Fighters do so only on patrol. */
  guardsAir?: { strength: number; range: number };
  /** Rivals only see it from the next tile, or with a unit that has sonar. */
  hidden?: true;
  sonar?: true;
  /** How many aircraft it can carry. */
  carries?: number;
  /** A nuclear weapon: used once, and hits everything within `blast` tiles. */
  nuke?: { range: number; blast: number };
  /** Chance to shoot down a nuclear weapon aimed within `guardsAir` range. */
  stopsNukes?: number;
}

const CIVIL = { kind: 'civilian', role: 'civilian', domain: 'land', strength: 0 } as const;
const LAND = { kind: 'military', domain: 'land', sight: 2 } as const;
const SEA = { kind: 'military', domain: 'sea' } as const;
const AIR = { kind: 'military', domain: 'air', moves: 0 } as const;
const VS_CITY = { city: 1.5 } as const;
const VS_HORSE = { mounted: 1.5 } as const;

const DEFS = {
  settler: { ...CIVIL, name: 'Settler', cost: 60, moves: 2, sight: 2, can: ['found'], population: 1 },
  worker: { ...CIVIL, name: 'Worker', cost: 40, moves: 2, sight: 1, can: ['improve'] },
  // Unarmed, so an enemy who catches one alone drives them off. See generals.ts.
  general: {
    ...CIVIL,
    name: 'General',
    role: 'general',
    cost: 90,
    moves: 3,
    sight: 2,
    tech: 'bronze-working',
  },

  scout: {
    ...LAND,
    name: 'Scout',
    role: 'recon',
    cost: 25,
    moves: 3,
    sight: 3,
    strength: 8,
    obsolete: 'flight',
    crossesBorders: true,
  },

  // Foot soldiers
  warrior: {
    ...LAND,
    name: 'Warrior',
    role: 'melee',
    cost: 35,
    moves: 2,
    strength: 18,
    upgrade: 'swordsman',
  },
  swordsman: {
    ...LAND,
    name: 'Swordsman',
    role: 'melee',
    cost: 80,
    moves: 2,
    strength: 35,
    tech: 'iron-working',
    resource: 'iron',
    upgrade: 'musketeer',
  },
  musketeer: {
    ...LAND,
    name: 'Musketeer',
    role: 'melee',
    cost: 190,
    moves: 2,
    strength: 57,
    tech: 'gunpowder',
    resource: 'saltpetre',
    upgrade: 'rifleman',
  },
  rifleman: {
    ...LAND,
    name: 'Rifleman',
    role: 'melee',
    cost: 290,
    moves: 3,
    strength: 72,
    tech: 'rifling',
    upgrade: 'infantry',
  },
  infantry: {
    ...LAND,
    name: 'Infantry',
    role: 'melee',
    cost: 400,
    moves: 3,
    strength: 92,
    tech: 'mass-production',
    upgrade: 'mechanized-infantry',
  },
  'mechanized-infantry': {
    ...LAND,
    name: 'Mechanized Infantry',
    role: 'melee',
    cost: 560,
    moves: 4,
    strength: 118,
    tech: 'computers',
    upgrade: 'exosuit-infantry',
  },
  'exosuit-infantry': {
    ...LAND,
    name: 'Exosuit Infantry',
    role: 'melee',
    cost: 820,
    moves: 4,
    strength: 148,
    tech: 'neural-interfaces',
  },

  // Spears and pikes hold off horses.
  spearman: {
    ...LAND,
    name: 'Spearman',
    role: 'spear',
    cost: 55,
    moves: 2,
    strength: 25,
    tech: 'bronze-working',
    against: VS_HORSE,
    upgrade: 'pikeman',
  },
  pikeman: {
    ...LAND,
    name: 'Pikeman',
    role: 'spear',
    cost: 115,
    moves: 2,
    strength: 41,
    tech: 'steelmaking',
    against: VS_HORSE,
    upgrade: 'musketeer',
  },

  // Shooters
  archer: {
    ...LAND,
    name: 'Archer',
    role: 'ranged',
    cost: 50,
    moves: 2,
    strength: 13,
    ranged: { strength: 22, range: 2 },
    tech: 'archery',
    upgrade: 'crossbowman',
  },
  crossbowman: {
    ...LAND,
    name: 'Crossbowman',
    role: 'ranged',
    cost: 125,
    moves: 2,
    strength: 27,
    ranged: { strength: 42, range: 2 },
    tech: 'guilds',
    upgrade: 'gatling-gun',
  },
  'gatling-gun': {
    ...LAND,
    name: 'Gatling Gun',
    role: 'ranged',
    cost: 300,
    moves: 2,
    strength: 56,
    ranged: { strength: 72, range: 2 },
    tech: 'bulk-steel',
    upgrade: 'machine-gun',
  },
  'machine-gun': {
    ...LAND,
    name: 'Machine Gun',
    role: 'ranged',
    cost: 420,
    moves: 2,
    strength: 76,
    ranged: { strength: 94, range: 2 },
    tech: 'mass-production',
    upgrade: 'drone-squad',
  },
  'drone-squad': {
    ...LAND,
    name: 'Drone Squad',
    role: 'ranged',
    cost: 850,
    moves: 4,
    sight: 4,
    strength: 122,
    ranged: { strength: 146, range: 3 },
    tech: 'autonomous-robotics',
  },

  // Siege weapons break cities.
  catapult: {
    ...LAND,
    name: 'Catapult',
    role: 'siege',
    cost: 95,
    moves: 2,
    strength: 16,
    ranged: { strength: 28, range: 2 },
    tech: 'engineering',
    against: VS_CITY,
    upgrade: 'trebuchet',
  },
  trebuchet: {
    ...LAND,
    name: 'Trebuchet',
    role: 'siege',
    cost: 135,
    moves: 2,
    strength: 22,
    ranged: { strength: 37, range: 2 },
    tech: 'castles',
    against: VS_CITY,
    upgrade: 'cannon',
  },
  cannon: {
    ...LAND,
    name: 'Cannon',
    role: 'siege',
    cost: 220,
    moves: 2,
    strength: 34,
    ranged: { strength: 54, range: 2 },
    tech: 'metallurgy',
    resource: 'saltpetre',
    against: VS_CITY,
    upgrade: 'artillery',
  },
  artillery: {
    ...LAND,
    name: 'Artillery',
    role: 'siege',
    cost: 340,
    moves: 2,
    strength: 46,
    ranged: { strength: 72, range: 3 },
    tech: 'dynamite',
    against: VS_CITY,
    upgrade: 'howitzer',
  },
  howitzer: {
    ...LAND,
    name: 'Howitzer',
    role: 'siege',
    cost: 440,
    moves: 3,
    strength: 58,
    ranged: { strength: 90, range: 3 },
    tech: 'mass-production',
    against: VS_CITY,
    upgrade: 'rocket-artillery',
  },
  'rocket-artillery': {
    ...LAND,
    name: 'Rocket Artillery',
    role: 'siege',
    cost: 600,
    moves: 3,
    strength: 76,
    ranged: { strength: 112, range: 3 },
    tech: 'rocketry',
    against: VS_CITY,
    upgrade: 'railgun-battery',
  },
  'railgun-battery': {
    ...LAND,
    name: 'Railgun Battery',
    role: 'siege',
    cost: 880,
    moves: 3,
    strength: 100,
    ranged: { strength: 140, range: 4 },
    tech: 'fusion-power',
    against: VS_CITY,
  },

  // Fast attackers
  chariot: {
    ...LAND,
    name: 'Chariot',
    role: 'mounted',
    cost: 55,
    moves: 3,
    strength: 23,
    tech: 'wheel',
    resource: 'horses',
    upgrade: 'horseman',
  },
  horseman: {
    ...LAND,
    name: 'Horseman',
    role: 'mounted',
    cost: 85,
    moves: 4,
    strength: 32,
    tech: 'horse-riding',
    resource: 'horses',
    upgrade: 'knight',
  },
  knight: {
    ...LAND,
    name: 'Knight',
    role: 'mounted',
    cost: 140,
    moves: 4,
    strength: 47,
    tech: 'stirrups',
    resource: 'horses',
    upgrade: 'cavalry',
  },
  cavalry: {
    ...LAND,
    name: 'Cavalry',
    role: 'mounted',
    cost: 280,
    moves: 5,
    strength: 69,
    tech: 'rifling',
    resource: 'horses',
    upgrade: 'tank',
  },
  tank: {
    ...LAND,
    name: 'Tank',
    role: 'armour',
    cost: 480,
    moves: 5,
    strength: 106,
    tech: 'combustion',
    resource: 'oil',
    upgrade: 'modern-tank',
  },
  'modern-tank': {
    ...LAND,
    name: 'Modern Tank',
    role: 'armour',
    cost: 700,
    moves: 5,
    sight: 3,
    strength: 138,
    tech: 'microchips',
    resource: 'oil',
    upgrade: 'robotic-tank',
  },
  'robotic-tank': {
    ...LAND,
    name: 'Robotic Tank',
    role: 'armour',
    cost: 920,
    moves: 6,
    sight: 3,
    strength: 164,
    tech: 'quantum-computing',
  },
  helicopter: {
    ...LAND,
    name: 'Attack Helicopter',
    role: 'helicopter',
    cost: 560,
    moves: 6,
    sight: 3,
    strength: 104,
    tech: 'jet-engines',
    resource: 'oil',
    against: { armour: 1.5 },
  },

  // Guards against aircraft
  'anti-air-gun': {
    ...LAND,
    name: 'Anti-Air Gun',
    role: 'antiair',
    cost: 400,
    moves: 2,
    strength: 74,
    tech: 'radar',
    guardsAir: { strength: 100, range: 2 },
    against: { helicopter: 1.5 },
    upgrade: 'missile-launcher',
  },
  'missile-launcher': {
    ...LAND,
    name: 'Anti-Air Missiles',
    role: 'antiair',
    cost: 600,
    moves: 3,
    strength: 100,
    tech: 'satellites',
    guardsAir: { strength: 145, range: 3 },
    stopsNukes: 0.35,
    against: { helicopter: 1.5 },
  },

  // Ships
  galley: {
    ...SEA,
    name: 'Galley',
    role: 'ship',
    cost: 55,
    moves: 3,
    sight: 2,
    strength: 20,
    tech: 'sailing',
    upgrade: 'trireme',
  },
  trireme: {
    ...SEA,
    name: 'Trireme',
    role: 'ship',
    cost: 80,
    moves: 4,
    sight: 2,
    strength: 32,
    tech: 'war-galleys',
    upgrade: 'cog',
  },
  cog: {
    ...SEA,
    name: 'War Cog',
    role: 'ship',
    cost: 130,
    moves: 4,
    sight: 3,
    strength: 42,
    tech: 'compass',
    upgrade: 'galleon',
  },
  galleon: {
    ...SEA,
    name: 'Galleon',
    role: 'ship',
    cost: 200,
    moves: 5,
    sight: 3,
    strength: 56,
    tech: 'navigation',
    upgrade: 'ironclad',
  },
  frigate: {
    ...SEA,
    name: 'Frigate',
    role: 'ship',
    cost: 230,
    moves: 5,
    sight: 3,
    strength: 42,
    ranged: { strength: 54, range: 2 },
    tech: 'metallurgy',
    upgrade: 'battleship',
  },
  ironclad: {
    ...SEA,
    name: 'Ironclad',
    role: 'ship',
    cost: 300,
    moves: 4,
    sight: 3,
    strength: 76,
    tech: 'bulk-steel',
    resource: 'coal',
    upgrade: 'destroyer',
  },
  destroyer: {
    ...SEA,
    name: 'Destroyer',
    role: 'ship',
    cost: 440,
    moves: 7,
    sight: 3,
    strength: 98,
    tech: 'combustion',
    resource: 'oil',
    sonar: true,
    against: { submarine: 1.4 },
    guardsAir: { strength: 65, range: 1 },
    upgrade: 'missile-cruiser',
  },
  battleship: {
    ...SEA,
    name: 'Battleship',
    role: 'ship',
    cost: 520,
    moves: 5,
    sight: 3,
    strength: 88,
    ranged: { strength: 100, range: 3 },
    tech: 'mass-production',
    resource: 'oil',
    upgrade: 'missile-cruiser',
  },
  'missile-cruiser': {
    ...SEA,
    name: 'Missile Cruiser',
    role: 'ship',
    cost: 720,
    moves: 7,
    sight: 4,
    strength: 122,
    ranged: { strength: 132, range: 4 },
    tech: 'satellite-navigation',
    resource: 'oil',
    sonar: true,
    guardsAir: { strength: 140, range: 3 },
    stopsNukes: 0.35,
  },
  submarine: {
    ...SEA,
    name: 'Submarine',
    role: 'submarine',
    cost: 420,
    moves: 5,
    sight: 2,
    strength: 62,
    ranged: { strength: 108, range: 2 },
    tech: 'radio',
    resource: 'oil',
    hidden: true,
    sonar: true,
    against: { ship: 1.25, carrier: 1.5, city: 0.3 },
    upgrade: 'nuclear-submarine',
  },
  'nuclear-submarine': {
    ...SEA,
    name: 'Nuclear Submarine',
    role: 'submarine',
    cost: 680,
    moves: 7,
    sight: 3,
    strength: 94,
    ranged: { strength: 140, range: 3 },
    tech: 'nuclear-fission',
    resource: 'uranium',
    hidden: true,
    sonar: true,
    against: { ship: 1.25, carrier: 1.5, city: 0.3 },
  },
  carrier: {
    ...SEA,
    name: 'Aircraft Carrier',
    role: 'carrier',
    cost: 560,
    moves: 6,
    sight: 3,
    strength: 74,
    tech: 'radar',
    resource: 'oil',
    carries: 3,
  },

  // Aircraft
  fighter: {
    ...AIR,
    name: 'Fighter Plane',
    role: 'fighter',
    cost: 380,
    sight: 5,
    strength: 84,
    ranged: { strength: 74, range: 6 },
    tech: 'flight',
    resource: 'oil',
    guardsAir: { strength: 84, range: 5 },
    against: { helicopter: 1.3, bomber: 1.25 },
    upgrade: 'jet-fighter',
  },
  'jet-fighter': {
    ...AIR,
    name: 'Jet Fighter',
    role: 'fighter',
    cost: 580,
    sight: 6,
    strength: 122,
    ranged: { strength: 106, range: 8 },
    tech: 'jet-engines',
    resource: 'aluminium',
    guardsAir: { strength: 122, range: 7 },
    against: { helicopter: 1.3, bomber: 1.25 },
    upgrade: 'drone-fighter',
  },
  'drone-fighter': {
    ...AIR,
    name: 'Drone Fighter',
    role: 'fighter',
    cost: 820,
    sight: 7,
    strength: 152,
    ranged: { strength: 134, range: 9 },
    tech: 'machine-learning',
    guardsAir: { strength: 152, range: 8 },
    against: { helicopter: 1.3, bomber: 1.25 },
  },
  bomber: {
    ...AIR,
    name: 'Bomber',
    role: 'bomber',
    cost: 480,
    sight: 4,
    strength: 64,
    ranged: { strength: 98, range: 8 },
    tech: 'radar',
    resource: 'oil',
    against: { city: 1.3, ship: 1.2, carrier: 1.2 },
    upgrade: 'stealth-bomber',
  },
  'stealth-bomber': {
    ...AIR,
    name: 'Stealth Bomber',
    role: 'bomber',
    cost: 780,
    sight: 5,
    strength: 120,
    ranged: { strength: 142, range: 12 },
    tech: 'satellite-navigation',
    resource: 'aluminium',
    against: { city: 1.3, ship: 1.2, carrier: 1.2 },
  },

  // Nuclear weapons
  'atomic-bomb': {
    ...AIR,
    name: 'Atomic Bomb',
    role: 'missile',
    cost: 900,
    sight: 0,
    strength: 1,
    tech: 'nuclear-fission',
    resource: 'uranium',
    nuke: { range: 10, blast: 1 },
    upgrade: 'nuclear-missile',
  },
  'nuclear-missile': {
    ...AIR,
    name: 'Nuclear Missile',
    role: 'missile',
    cost: 1300,
    sight: 0,
    strength: 1,
    tech: 'spaceflight',
    resource: 'uranium',
    nuke: { range: 20, blast: 2 },
  },
} as const satisfies Record<string, UnitDef>;

export type UnitTypeId = keyof typeof DEFS;
export const UNITS: Record<UnitTypeId, Omit<UnitDef, 'upgrade'> & { upgrade?: UnitTypeId }> = DEFS;
export const UNIT_IDS = Object.keys(DEFS) as UnitTypeId[];

/** Everything a unit could still become, nearest first. */
export function upgradesOf(type: UnitTypeId): UnitTypeId[] {
  const out: UnitTypeId[] = [];
  for (let next = UNITS[type].upgrade; next; next = UNITS[next].upgrade) out.push(next);
  return out;
}
