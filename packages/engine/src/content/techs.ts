/**
 * The technology tree. This is a complete, playable spine through every era. The history piece in
 * docs/PLAN.md widens it and adds the story, quotes and sources for each entry.
 */
export interface TechDef {
  name: string;
  /** Index into ERAS. */
  era: number;
  needs: readonly string[];
}

export const TECHS = {
  agriculture: { name: 'Agriculture', era: 0, needs: [] },
  pottery: { name: 'Pottery', era: 0, needs: ['agriculture'] },
  mining: { name: 'Mining', era: 0, needs: ['agriculture'] },
  'animal-husbandry': { name: 'Animal Husbandry', era: 0, needs: ['agriculture'] },
  archery: { name: 'Archery', era: 0, needs: ['agriculture'] },
  writing: { name: 'Writing', era: 0, needs: ['pottery'] },
  irrigation: { name: 'Irrigation', era: 0, needs: ['pottery'] },
  masonry: { name: 'Masonry', era: 0, needs: ['mining'] },
  'bronze-working': { name: 'Bronze Working', era: 0, needs: ['mining'] },
  sailing: { name: 'Sailing', era: 0, needs: ['pottery'] },

  'iron-working': { name: 'Iron Working', era: 1, needs: ['bronze-working'] },
  mathematics: { name: 'Mathematics', era: 1, needs: ['writing', 'masonry'] },
  currency: { name: 'Currency', era: 1, needs: ['bronze-working', 'writing'] },
  philosophy: { name: 'Philosophy', era: 1, needs: ['writing'] },
  'horse-riding': { name: 'Horse Riding', era: 1, needs: ['animal-husbandry'] },
  engineering: { name: 'Engineering', era: 1, needs: ['mathematics', 'iron-working'] },

  'heavy-plough': { name: 'Heavy Plough', era: 2, needs: ['iron-working', 'irrigation'] },
  steelmaking: { name: 'Steelmaking', era: 2, needs: ['engineering'] },
  stirrups: { name: 'Stirrups', era: 2, needs: ['horse-riding', 'iron-working'] },
  universities: { name: 'Universities', era: 2, needs: ['philosophy', 'mathematics'] },
  guilds: { name: 'Guilds', era: 2, needs: ['currency', 'engineering'] },
  compass: { name: 'Magnetic Compass', era: 2, needs: ['sailing', 'mathematics'] },

  gunpowder: { name: 'Gunpowder Weapons', era: 3, needs: ['steelmaking'] },
  'printing-press': { name: 'Printing Press', era: 3, needs: ['universities', 'guilds'] },
  banking: { name: 'Banking', era: 3, needs: ['guilds'] },
  navigation: { name: 'Ocean Navigation', era: 3, needs: ['compass'] },
  astronomy: { name: 'Astronomy', era: 3, needs: ['universities', 'compass'] },
  metallurgy: { name: 'Metallurgy', era: 3, needs: ['gunpowder', 'heavy-plough'] },

  'steam-power': { name: 'Steam Power', era: 4, needs: ['metallurgy', 'astronomy'] },
  economics: { name: 'Economics', era: 4, needs: ['banking', 'printing-press'] },
  industrialization: { name: 'Industrialization', era: 4, needs: ['steam-power', 'economics'] },
  rifling: { name: 'Rifling', era: 4, needs: ['metallurgy'] },
  fertilizer: { name: 'Fertilizer', era: 4, needs: ['economics', 'steam-power'] },
  electricity: { name: 'Electricity', era: 4, needs: ['steam-power', 'printing-press'] },

  combustion: { name: 'Internal Combustion', era: 5, needs: ['industrialization', 'electricity'] },
  flight: { name: 'Flight', era: 5, needs: ['combustion'] },
  radio: { name: 'Radio', era: 5, needs: ['electricity'] },
  refrigeration: { name: 'Refrigeration', era: 5, needs: ['electricity', 'fertilizer'] },
  'mass-production': { name: 'Mass Production', era: 5, needs: ['combustion', 'rifling'] },

  'nuclear-fission': { name: 'Nuclear Fission', era: 6, needs: ['radio', 'mass-production'] },
  rocketry: { name: 'Rocketry', era: 6, needs: ['flight', 'radio'] },
  transistors: { name: 'Transistors', era: 6, needs: ['radio', 'refrigeration'] },
  plastics: { name: 'Plastics', era: 6, needs: ['mass-production', 'refrigeration'] },

  microchips: { name: 'Microchips', era: 7, needs: ['transistors', 'plastics'] },
  satellites: { name: 'Satellites', era: 7, needs: ['rocketry', 'transistors'] },
  internet: { name: 'The Internet', era: 7, needs: ['microchips', 'satellites'] },
  'solar-power': { name: 'Solar Power', era: 7, needs: ['microchips'] },
  'gene-editing': { name: 'Gene Editing', era: 7, needs: ['microchips', 'plastics'] },

  'fusion-power': { name: 'Fusion Power', era: 8, needs: ['nuclear-fission', 'solar-power', 'internet'] },
  'autonomous-robotics': { name: 'Autonomous Robotics', era: 8, needs: ['internet'] },
  'quantum-computing': { name: 'Quantum Computing', era: 8, needs: ['internet'] },
  'mars-settlement': {
    name: 'Mars Settlement',
    era: 8,
    needs: ['fusion-power', 'autonomous-robotics', 'gene-editing'],
  },
} as const satisfies Record<string, TechDef>;

export type TechId = keyof typeof TECHS;
export const TECH_IDS = Object.keys(TECHS) as TechId[];
export const techDef = (id: TechId): { name: string; era: number; needs: readonly TechId[] } => TECHS[id];

/** Research cost by era at Standard speed. */
export const TECH_COST_BY_ERA = [28, 80, 170, 320, 540, 850, 1200, 1600, 2300] as const;
export const techCost = (id: TechId): number => TECH_COST_BY_ERA[TECHS[id].era]!;
export const STARTING_TECHS: readonly TechId[] = ['agriculture'];
