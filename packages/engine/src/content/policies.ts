/**
 * Policies: real laws, customs and programmes a country can adopt with its culture. Every `story` states
 * only what its `sources` say. The game effects are ours.
 */
import { type Effects, wiki } from './effects.ts';
import type { TechId } from './techs.ts';

export interface PolicyDef {
  name: string;
  tech: TechId;
  effects: Effects;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  corvee: {
    name: 'Work Levy',
    tech: 'masonry',
    effects: { everywhere: { production: 1 } },
    story: 'TODO corvee',
    sources: wiki('Corv%C3%A9e'),
  },
  scribes: {
    name: 'State Scribes',
    tech: 'writing',
    effects: { everywhere: { science: 1 } },
    story: 'TODO scribes',
    sources: wiki('Scribe'),
  },
  'citizen-soldiers': {
    name: 'Citizen Soldiers',
    tech: 'bronze-working',
    effects: { freeUnits: 3, making: { unit: 10 } },
    story: 'TODO citizen-soldiers',
    sources: wiki('Hoplite'),
  },
  'frontier-walls': {
    name: 'Frontier Walls',
    tech: 'engineering',
    effects: { defence: 8 },
    story: 'TODO frontier-walls',
    sources: wiki('Limes_(Roman_Empire)'),
  },
  coinage: {
    name: 'Common Coinage',
    tech: 'currency',
    effects: { everywhere: { gold: 1 }, everywherePercent: { gold: 5 } },
    story: 'TODO coinage',
    sources: wiki('Ban_Liang'),
  },
  'state-granaries': {
    name: 'State Granaries',
    tech: 'irrigation',
    effects: { growth: 15 },
    story: 'TODO state-granaries',
    sources: wiki('Ever-normal_granary'),
  },
  'grain-dole': {
    name: 'Grain Dole',
    tech: 'concrete',
    effects: { happiness: 1 },
    story: 'TODO grain-dole',
    sources: wiki('Cura_annonae'),
  },
  'imperial-exams': {
    name: 'Imperial Examinations',
    tech: 'paper',
    effects: { everywherePercent: { science: 8 }, people: 10 },
    story: 'TODO imperial-exams',
    sources: wiki('Imperial_examination'),
  },
  'open-fields': {
    name: 'Open Fields',
    tech: 'crop-rotation',
    effects: { everywhere: { food: 2 } },
    story: 'TODO open-fields',
    sources: wiki('Open-field_system'),
  },
  'guild-charters': {
    name: 'Guild Charters',
    tech: 'guilds',
    effects: { jobs: { engineer: { production: 1 }, merchant: { gold: 1 } } },
    story: 'TODO guild-charters',
    sources: wiki('Guild'),
  },
  'safe-roads': {
    name: 'Safe Roads',
    tech: 'compass',
    effects: { routes: 1, everywhere: { gold: 1 } },
    story: 'TODO safe-roads',
    sources: wiki('Pax_Mongolica'),
  },
  'arts-patronage': {
    name: 'Patronage of the Arts',
    tech: 'perspective',
    effects: { jobs: { artist: { culture: 2 } }, treasures: 1, people: 10 },
    story: 'TODO arts-patronage',
    sources: wiki('Patronage'),
  },
  mercantilism: {
    name: 'Mercantilism',
    tech: 'banking',
    effects: { everywherePercent: { gold: 12 } },
    story: 'TODO mercantilism',
    sources: wiki('Mercantilism'),
  },
  'standing-army': {
    name: 'Standing Army',
    tech: 'gunpowder',
    effects: { freeUnits: 6, making: { unit: 15 } },
    story: 'TODO standing-army',
    sources: wiki('Standing_army'),
  },
  'press-freedom': {
    name: 'Freedom of the Press',
    tech: 'printing-press',
    effects: { everywhere: { science: 1, culture: 2 } },
    story: 'TODO press-freedom',
    sources: wiki('Freedom_of_the_press'),
  },
  'royal-academies': {
    name: 'Academies of Science',
    tech: 'scientific-method',
    effects: { jobs: { scholar: { science: 2 } }, people: 15 },
    story: 'TODO royal-academies',
    sources: wiki('French_Academy_of_Sciences'),
  },
  'free-trade': {
    name: 'Free Trade',
    tech: 'economics',
    effects: { routes: 1, everywhere: { gold: 3 } },
    story: 'TODO free-trade',
    sources: wiki('Corn_Laws'),
  },
  abolition: {
    name: 'Abolition of Slavery',
    tech: 'economics',
    effects: { happiness: 1, everywhere: { culture: 2 } },
    story: 'TODO abolition',
    sources: wiki('Abolitionism'),
  },
  'factory-acts': {
    name: 'Factory Acts',
    tech: 'industrialization',
    effects: { happiness: 1, everywhere: { production: 2 } },
    story: 'TODO factory-acts',
    sources: wiki('Factory_Acts'),
  },
  'public-schooling': {
    name: 'Compulsory Schooling',
    tech: 'railways',
    effects: { everywherePercent: { science: 12 } },
    story: 'TODO public-schooling',
    sources: wiki('Compulsory_education'),
  },
  'public-health': {
    name: 'Public Health',
    tech: 'germ-theory',
    effects: { growth: 20, everywhere: { food: 3 } },
    story: 'TODO public-health',
    sources: wiki('Public_Health_Act_1848'),
  },
  'votes-for-women': {
    name: "Women's Suffrage",
    tech: 'radio',
    effects: { happiness: 1, everywhere: { science: 3, culture: 3 } },
    story: 'TODO votes-for-women',
    sources: wiki('Women%27s_suffrage'),
  },
  'eight-hour-day': {
    name: 'Eight-Hour Day',
    tech: 'mass-production',
    effects: { happiness: 2 },
    story: 'TODO eight-hour-day',
    sources: wiki('Eight-hour_day_movement'),
  },
  'war-economy': {
    name: 'War Economy',
    tech: 'combustion',
    effects: { making: { unit: 30 }, everywhere: { production: 2 } },
    story: 'TODO war-economy',
    sources: wiki('War_economy'),
  },
  'public-works': {
    name: 'Public Works',
    tech: 'refrigeration',
    effects: { making: { building: 20 }, everywhere: { gold: 2 } },
    story: 'TODO public-works',
    sources: wiki('Public_Works_Administration'),
  },
  'civil-defence': {
    name: 'Civil Defence',
    tech: 'nuclear-fission',
    effects: { defence: 25, freeUnits: 4 },
    story: 'TODO civil-defence',
    sources: wiki('Civil_defense'),
  },
  'space-agency': {
    name: 'Space Agency',
    tech: 'rocketry',
    effects: { everywherePercent: { science: 15, production: 5 } },
    story: 'TODO space-agency',
    sources: wiki('NASA'),
  },
  'world-heritage': {
    name: 'World Heritage',
    tech: 'satellites',
    effects: { treasures: 3, everywherePercent: { culture: 15 } },
    story: 'TODO world-heritage',
    sources: wiki('World_Heritage_Convention'),
  },
  'open-source': {
    name: 'Open Source',
    tech: 'internet',
    effects: { everywhere: { science: 8 }, people: 20 },
    story: 'TODO open-source',
    sources: wiki('Open-source_software'),
  },
  'climate-accord': {
    name: 'Climate Accord',
    tech: 'solar-power',
    effects: { everywhere: { food: 4, production: 8 } },
    story: 'TODO climate-accord',
    sources: wiki('Paris_Agreement'),
  },
  'basic-income': {
    name: 'Basic Income',
    tech: 'autonomous-robotics',
    effects: { happiness: 3, everywhere: { culture: 10 } },
    story: 'TODO basic-income',
    sources: wiki('Universal_basic_income'),
  },
} as const satisfies Record<string, PolicyDef>;

export type PolicyId = keyof typeof DEFS;
export const POLICIES: Record<PolicyId, PolicyDef> = DEFS;
export const POLICY_IDS = Object.keys(DEFS) as PolicyId[];
