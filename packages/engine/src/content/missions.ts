/** What spies can do. Every `story` states only what its `sources` say. The game effects are ours. */
import { wiki } from './effects.ts';
import type { TechId } from './techs.ts';

export interface MissionDef {
  name: string;
  blurb: string;
  /** Where it takes place. */
  where: 'home' | 'rival' | 'town';
  /** Turns it takes at standard speed, or null if it goes on until the spy is told otherwise. */
  turns: number | null;
  /** Chance in a hundred that it works, before the spy's skill and the city's guard. */
  odds: number;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  guard: {
    name: 'Catch spies',
    blurb: 'Foreign spies in this city fail more often.',
    where: 'home',
    turns: null,
    odds: 100,
    story:
      "In 1586 plotters wanted to kill Elizabeth I and crown Mary, Queen of Scots. Walsingham's agents read Mary's letters, which were hidden in a beer barrel, and the plot failed.",
    sources: wiki('Babington_Plot'),
  },
  watch: {
    name: 'Watch the city',
    blurb:
      'Shows what the city is making, its buildings and the land around it, for as long as the spy stays.',
    where: 'rival',
    turns: null,
    odds: 100,
    story:
      'Room 40 of the British Admiralty read about 15,000 German messages in the First World War. One, the Zimmermann Telegram of 1917, helped bring the United States into the war.',
    sources: wiki('Room_40'),
  },
  plans: {
    name: 'Steal plans',
    blurb: 'Brings home half the work on a technology they know and you could study.',
    where: 'rival',
    turns: 12,
    odds: 65,
    story:
      'Around 552, two monks carried silkworm eggs out of Asia for the emperor Justinian, hidden in bamboo canes. Silk was soon made in Constantinople.',
    sources: wiki('Smuggling_of_silkworm_eggs_into_the_Byzantine_Empire'),
  },
  gold: {
    name: 'Drain the treasury',
    blurb: "Takes up to a fifth of the country's gold.",
    where: 'rival',
    turns: 9,
    odds: 65,
    story:
      'In the Second World War, Nazi Germany forged British banknotes worth well over 100 million pounds, using prisoners of a concentration camp. The money paid for its spies.',
    sources: wiki('Operation_Bernhard'),
  },
  sabotage: {
    name: 'Sabotage',
    blurb: 'Destroys half the work on whatever the city is making, including spacecraft and wonders.',
    where: 'rival',
    turns: 10,
    odds: 55,
    story:
      'In February 1943, Norwegian commandos wrecked the heavy water plant at Vemork. They destroyed over 500 kg of heavy water, stopped the work for months, and all escaped.',
    sources: wiki('Norwegian_heavy_water_sabotage'),
  },
  sway: {
    name: 'Win favour',
    blurb: 'Raises your standing with an independent town by 20.',
    where: 'town',
    turns: 9,
    odds: 80,
    story:
      'Britain paid other European states to field armies in the Napoleonic Wars. People called the coins the Golden Cavalry of St George, after the horseman stamped on them.',
    sources: wiki('Golden_Cavalry_of_St_George'),
  },
} as const satisfies Record<string, MissionDef>;

export type MissionId = keyof typeof DEFS;
export const MISSIONS: Record<MissionId, MissionDef> = DEFS;
export const MISSION_IDS = Object.keys(DEFS) as MissionId[];

/** Each of these lets a country keep one more spy. */
export const SPY_TECHS: readonly TechId[] = ['printing-press', 'telegraph', 'radio', 'computers'];
