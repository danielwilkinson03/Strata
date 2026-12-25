/** Promotions: what experienced units can learn. Each level gives one choice. */
import type { Role } from './units.ts';

export interface PerkDef {
  name: string;
  blurb: string;
  roles: readonly Role[];
  needs?: string;
  /** Multiplies strength when attacking, defending, or defending against shots and bombs. */
  attack?: number;
  defend?: number;
  cover?: number;
  /** Multiplies strength against cities, and against aircraft. */
  city?: number;
  air?: number;
  moves?: number;
  sight?: number;
  range?: number;
  /** Extra health recovered each turn, by the unit itself and by friends next to it. */
  heals?: number;
  medic?: number;
  /** Recovers health even in a turn when it moved or fought. */
  tireless?: true;
  /** Fights at full strength from the water and across rivers. */
  amphibious?: true;
  /** Generals only: what soldiers near them gain, mostly in percent. */
  lead?: {
    attack?: number;
    defend?: number;
    city?: number;
    /** Tiles further that the general's help reaches. */
    reach?: number;
    /** Soldiers more in the army. */
    room?: number;
    /** Tiles more that the army marches in a turn. */
    moves?: number;
    heals?: number;
    learns?: number;
  };
}

const FOOT = ['melee', 'spear', 'antiair', 'recon'] as const;
const FAST = ['mounted', 'armour', 'helicopter'] as const;
const FRONT = [...FOOT, ...FAST] as const;
const SHOOTERS = ['ranged', 'siege'] as const;
const NAVY = ['ship', 'submarine', 'carrier'] as const;
const LEADERS = ['general'] as const;
const PLANES = ['fighter', 'bomber'] as const;

const DEFS = {
  assault: { name: 'Assault', blurb: '+15% strength when attacking', roles: FRONT, attack: 1.15 },
  shock: {
    name: 'Shock',
    blurb: 'Another +15% when attacking',
    roles: FRONT,
    attack: 1.15,
    needs: 'assault',
  },
  stalwart: { name: 'Stalwart', blurb: '+15% strength when defending', roles: FRONT, defend: 1.15 },
  cover: {
    name: 'Cover',
    blurb: '+30% defence against shots and bombs',
    roles: [...FRONT, ...SHOOTERS],
    cover: 1.3,
  },
  storming: {
    name: 'Storming',
    blurb: '+25% strength against cities',
    roles: FRONT,
    city: 1.25,
    needs: 'assault',
  },
  marines: {
    name: 'Marines',
    blurb: 'Fights at full strength from the water and across rivers',
    roles: FOOT,
    amphibious: true,
  },
  medic: {
    name: 'Medic',
    blurb: 'It and friends beside it recover 8 more health a turn',
    roles: [...FOOT, ...SHOOTERS],
    heals: 8,
    medic: 8,
  },
  swift: { name: 'Swift', blurb: '+1 move', roles: [...FAST, ...NAVY, 'recon'], moves: 1 },
  accuracy: { name: 'Accuracy', blurb: '+15% strength when shooting', roles: SHOOTERS, attack: 1.15 },
  barrage: {
    name: 'Barrage',
    blurb: 'Another +15% when shooting',
    roles: SHOOTERS,
    attack: 1.15,
    needs: 'accuracy',
  },
  spotter: { name: 'Spotter', blurb: '+1 range', roles: SHOOTERS, range: 1, needs: 'barrage' },
  broadside: { name: 'Broadside', blurb: '+15% strength when attacking', roles: NAVY, attack: 1.15 },
  'hull-plating': { name: 'Hull Plating', blurb: '+20% strength when defending', roles: NAVY, defend: 1.2 },
  bombardment: {
    name: 'Bombardment',
    blurb: '+25% strength against cities',
    roles: NAVY,
    city: 1.25,
    needs: 'broadside',
  },
  lookout: { name: 'Lookout', blurb: 'Sees 1 tile further', roles: [...NAVY, 'recon', 'mounted'], sight: 1 },
  'air-ace': {
    name: 'Air Ace',
    blurb: '+20% strength against aircraft',
    roles: ['fighter', 'antiair'],
    air: 1.2,
  },
  'precision-bombing': {
    name: 'Precision Bombing',
    blurb: '+20% strength when striking',
    roles: PLANES,
    attack: 1.2,
  },
  'long-range': {
    name: 'Long Range',
    blurb: '+2 range',
    roles: PLANES,
    range: 2,
    needs: 'precision-bombing',
  },
  evasion: { name: 'Evasion', blurb: '+20% strength when shot at in the air', roles: PLANES, defend: 1.2 },
  resilience: {
    name: 'Resilience',
    blurb: 'Recovers health even after moving or fighting',
    roles: [...FRONT, ...NAVY, ...PLANES],
    tireless: true,
  },
  vanguard: {
    name: 'Vanguard',
    blurb: 'Soldiers near this general attack another 10% stronger',
    roles: LEADERS,
    lead: { attack: 10 },
  },
  discipline: {
    name: 'Discipline',
    blurb: 'Soldiers near this general defend another 10% stronger',
    roles: LEADERS,
    lead: { defend: 10 },
  },
  siegecraft: {
    name: 'Siegecraft',
    blurb: 'Soldiers near this general are 20% stronger against cities',
    roles: LEADERS,
    lead: { city: 20 },
  },
  'forced-march': {
    name: 'Forced March',
    blurb: 'The army marches 1 tile further a turn',
    roles: LEADERS,
    lead: { moves: 1 },
  },
  'field-hospital': {
    name: 'Field Hospital',
    blurb: 'Soldiers near this general recover 8 more health a turn',
    roles: LEADERS,
    lead: { heals: 8 },
  },
  'large-staff': {
    name: 'Large Staff',
    blurb: 'Leads 2 more soldiers',
    roles: LEADERS,
    lead: { room: 2 },
  },
  signals: {
    name: 'Signals',
    blurb: 'Helps soldiers 1 tile further away',
    roles: LEADERS,
    lead: { reach: 1 },
  },
  'drill-master': {
    name: 'Drill Master',
    blurb: 'Soldiers near this general learn half as much again from every fight',
    roles: LEADERS,
    lead: { learns: 50 },
  },
} as const satisfies Record<string, PerkDef>;

export type PerkId = keyof typeof DEFS;
export const PERKS: Record<PerkId, Omit<PerkDef, 'needs'> & { needs?: PerkId }> = DEFS as never;
export const PERK_IDS = Object.keys(DEFS) as PerkId[];

/** Experience needed for each level. */
export const LEVELS = [10, 25, 45, 70, 100] as const;
export const MAX_XP = 100;
export const levelOf = (xp: number): number => LEVELS.filter((n) => xp >= n).length;
