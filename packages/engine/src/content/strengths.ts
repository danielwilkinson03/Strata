/**
 * What makes each country different. Its ability is here. Its own unit and building are in units.ts and
 * buildings.ts, marked with `civ` and `replaces`. They cost the same as what they replace, so work under
 * way always carries over.
 */
import type { BuildingId } from './buildings.ts';
import type { CivId } from './civs.ts';
import { type Effects, wiki } from './effects.ts';

/** Percentages added to the strength of a country's soldiers and ships. Aircraft do not count. */
export interface Prowess {
  attack?: number;
  defend?: number;
  /** Only on its own land, whether attacking or defending. */
  home?: number;
}

export interface AbilityDef {
  name: string;
  /** The history behind it. States only what `sources` say. */
  story: string;
  effects: Effects;
  prowess?: Prowess;
  /** What each new city starts with. */
  founding?: {
    building?: BuildingId;
    /** What they get in its place, in this order, where a later start gives every city that building. */
    instead?: readonly BuildingId[];
    /** Percentage of the food for its second citizen. */
    food?: number;
  };
  sources: readonly string[];
}

export const ABILITIES: Record<CivId, AbilityDef> = {
  egypt: {
    name: 'Monument Builders',
    story:
      'Hatshepsut commissioned hundreds of building projects across Upper and Lower Egypt. The obelisks she raised at Karnak were the tallest in the world at the time.',
    effects: { making: { wonder: 15 } },
    sources: wiki('Hatshepsut'),
  },
  rome: {
    name: 'Veteran Colonies',
    story:
      'A Roman colonia was a settlement of citizens, first planted in conquered towns as a garrison. Augustus had to settle more than 100,000 veterans after his civil wars.',
    effects: {},
    founding: { building: 'monument', instead: ['walls', 'amphitheatre'] },
    sources: wiki('Colonia_(Roman)'),
  },
  mali: {
    name: 'Gold and Salt',
    story:
      'The trade in gold and salt across the Sahara went on under the Mali Empire. At the market of Timbuktu, salt changed hands for almost its own weight in gold.',
    effects: { abroad: { gold: 4 } },
    sources: wiki('Trans-Saharan_trade'),
  },
  japan: {
    name: 'Alternate Attendance',
    story:
      'Under the Tokugawa shoguns, lords had to keep travelling to Edo and back. Their processions were an almost daily sight there, and roads and inns were built for them. The rule lasted until 1862.',
    effects: { capital: { gold: 3, culture: 2 } },
    sources: wiki('Sankin-k%C5%8Dtai'),
  },
  inca: {
    name: 'Mountain Terraces',
    story:
      'Farming terraces called andenes level a slope, slow erosion and lower the risk of frost. The Inca built more of them than anyone before, and they helped to feed about ten million people.',
    effects: { land: [{ on: 'worked-hills', yields: { food: 1 } }] },
    sources: wiki('And%C3%A9n'),
  },
  england: {
    name: 'Chartered Companies',
    story:
      'The Muscovy Company, chartered in 1555, was the first major chartered joint-stock company. Businesses of its kind went on to pay for much of England’s trade and exploration.',
    effects: { routes: 1, abroad: { gold: 1 } },
    sources: wiki('Muscovy_Company'),
  },
  persia: {
    name: 'Satrapies',
    story:
      'Cyrus divided his empire among satraps, who ruled provinces in the king’s name. A satrap collected the taxes and kept control of local officials, tribes and cities.',
    effects: { everywhere: { gold: 2 } },
    sources: wiki('Satrap'),
  },
  maurya: {
    name: 'Edicts of Dhamma',
    story:
      'Ashoka had more than thirty inscriptions cut into pillars, boulders and cave walls. They speak of moral conduct, care for people and animals, and tolerance between religions.',
    effects: { happiness: 1, capital: { culture: 1 } },
    sources: wiki('Edicts_of_Ashoka'),
  },
  greece: {
    name: 'Golden Age of Athens',
    story:
      'In the 5th century BC, wealth and power made Athens a centre of the arts and of thought. The playwrights Aeschylus, Sophocles and Euripides all lived and worked there.',
    effects: { people: 40, capital: { culture: 2 } },
    sources: wiki('Fifth-century_Athens'),
  },
  china: {
    name: 'Imperial Examinations',
    story:
      'China chose officials by examination, on merit and not by birth. Under the Tang dynasty the examinations were first held systematically, and became the main path to high office.',
    effects: { capital: { culture: 1 }, people: 20 },
    sources: wiki('Imperial_examination'),
  },
  ethiopia: {
    name: 'Call to Arms',
    story:
      'In 1896 Menelik II called the whole population to arms and defeated an Italian army at Adwa. By 1900 Ethiopia was the only African country that owed its independence to a military victory.',
    effects: { freeUnits: 2, everywhere: { production: 1 } },
    prowess: { home: 15 },
    sources: wiki('Battle_of_Adwa'),
  },
  ottomans: {
    name: 'Timar Grants',
    story:
      'From the 14th to the 16th century, Ottoman cavalrymen were given the revenue of a piece of land, called a timar, in return for serving every year. They received no other pay.',
    effects: { freeUnits: 6, making: { unit: 10 } },
    sources: wiki('Timar'),
  },
  france: {
    name: 'Royal Manufactories',
    story:
      'In 1662 Colbert bought the Gobelins works in Paris for Louis XIV. Its workshops supplied the royal court with tapestries and furniture, and cast statues for the park of Versailles.',
    effects: { making: { building: 15 } },
    sources: wiki('Gobelins_Manufactory'),
  },
  khmer: {
    name: 'Great Reservoirs',
    story:
      'The Khmer dug vast rectangular reservoirs called barays, some about 8 km long. Historians still debate whether they watered the fields or stood for the Sea of Creation.',
    effects: { land: [{ on: 'river-farms', yields: { food: 1, gold: 1, culture: 1 } }], growth: 10 },
    sources: wiki('Baray'),
  },
  maya: {
    name: 'Milpa Fields',
    story:
      'A milpa is a field, often newly cleared, where maize, beans and squash grow together. After about two years of crops it is left to rest for eight.',
    effects: { land: [{ on: 'rainforest', yields: { food: 1, gold: 1 } }], growth: 10 },
    sources: wiki('Milpa'),
  },
  aztec: {
    name: 'Flower Wars',
    story:
      'From 1454 to 1519 the Aztec alliance fought “flower wars” against cities such as Tlaxcala, on a day and at a place agreed beforehand. Historians think training soldiers was one purpose.',
    effects: { training: 10 },
    prowess: { attack: 5 },
    sources: wiki('Flower_war'),
  },
  korea: {
    name: 'Hall of Worthies',
    story:
      'Sejong remade the Hall of Worthies, a royal research institute, in 1420. Its scholars compiled the book that explained Hangul to the public in 1446.',
    effects: { jobs: { scholar: { science: 3 } }, people: 10 },
    sources: wiki('Hall_of_Worthies'),
  },
  russia: {
    name: 'Road to the Pacific',
    story:
      'Russians crossed Siberia between 1581 and 1639, when they reached the Pacific, and took tribute in furs. Smallpox came with them and killed up to 80% of the Tungus and Yakut peoples.',
    effects: { borders: 25, land: [{ on: 'tundra', yields: { production: 1 } }] },
    sources: wiki('Russian_conquest_of_Siberia'),
  },
  brazil: {
    name: 'New Arrivals',
    story:
      'Almost two million immigrants reached Brazil between 1877 and 1903. Over a century, most came from Portugal, Italy and Spain, and others from Japan and Germany.',
    effects: { growth: 12 },
    sources: wiki('Immigration_to_Brazil'),
  },
  america: {
    name: 'Homesteads',
    story:
      'The Homestead Act, signed by Lincoln in 1862, gave settlers 160 acres of public land if they improved it and stayed five years. By 1934 there had been 1.6 million such grants.',
    effects: {},
    founding: { food: 50 },
    sources: wiki('Homestead_Acts'),
  },
};
