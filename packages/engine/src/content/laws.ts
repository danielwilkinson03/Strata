/** Rules the World Council can vote for. Every `story` states only what its `sources` say. */
import { wiki } from './effects.ts';

export interface LawDef {
  name: string;
  /** What it does while it is in force, in one or two plain sentences. */
  blurb: string;
  /** The share of the match after which it can be proposed. It goes by the date, so it reveals nothing. */
  from: number;
  story: string;
  sources: readonly string[];
}

/** What laws give and cost. Amounts of gold and science grow with the age of the world: see `lawScale`. */
export const LAW_NUMBERS = {
  /** Gold a turn for each different luxury, and culture in every city. */
  luxuryTax: 1,
  luxuryCulture: 4,
  /** Gold a turn from every country. */
  reliefDues: 1,
  scienceDues: 3,
  scienceGift: 7,
  /** Percentage added to foreign trade routes. */
  trade: 40,
  /** Percentage added to the upkeep of soldiers. */
  arms: 50,
  wonderCulture: 3,
  wonderGold: 2,
  happiness: 2,
  production: 5,
  /** Gold for each point of carbon given off last turn. All of it is shared out equally. */
  carbon: 0.35,
} as const;
const N = LAW_NUMBERS;

const DEFS = {
  'free-trade': {
    name: 'Free trade',
    blurb: `Trade routes to other countries pay ${N.trade}% more.`,
    from: 0.5,
    story:
      'On 30 October 1947, 23 nations signed the General Agreement on Tariffs and Trade in Geneva. It was meant to promote trade by lowering or removing barriers such as tariffs and quotas.',
    sources: wiki('General_Agreement_on_Tariffs_and_Trade'),
  },
  'luxury-tax': {
    name: 'Tax on luxuries',
    blurb: `Countries pay gold each turn for every kind of luxury they have. The money goes to the arts: every city makes ${N.luxuryCulture} more culture.`,
    from: 0.5,
    story:
      'In the 1990s the United States took an extra 10 percent on boats over $100,000 and cars over $30,000. Most of this luxury tax was ended in August 1993, and the part on cars lasted until 2002.',
    sources: wiki('Luxury_tax'),
  },
  'arms-limits': {
    name: 'Limits on armies',
    blurb: `Soldiers beyond the first few cost ${N.arms}% more upkeep.`,
    from: 0.5,
    story:
      'The Washington Naval Treaty of 6 February 1922 limited how many battleships, battlecruisers and aircraft carriers the British Empire, the United States, France, Italy and Japan could build.',
    sources: wiki('Washington_Naval_Treaty'),
  },
  'free-towns': {
    name: 'Freedom for towns',
    blurb: 'Nobody can declare war on an independent town. Wars that have already begun go on.',
    from: 0.5,
    story:
      'On 14 December 1960 the United Nations called for an end to colonial rule and affirmed the right to self-determination. 89 countries voted in favour, none against, and nine abstained.',
    sources: wiki('Declaration_on_the_Granting_of_Independence_to_Colonial_Countries_and_Peoples'),
  },
  relief: {
    name: 'Relief fund',
    blurb:
      'Every country pays some gold each turn. No city shrinks from hunger, and damaged cities repair twice as fast.',
    from: 0.5,
    story:
      'In November 1943, 44 countries founded a relief agency for victims of war. In four years it handed out about 4 billion dollars’ worth of goods, food, medicine, tools and farm equipment.',
    sources: wiki('United_Nations_Relief_and_Rehabilitation_Administration'),
  },
  'work-hours': {
    name: 'Shorter working days',
    blurb: `Every city has ${N.happiness} more happiness, but makes ${N.production}% less production.`,
    from: 0.55,
    story:
      'On 28 November 1919 a convention was adopted to bring the 8-hour working day, or the 48-hour week, to industry. It belongs to the International Labour Organization.',
    sources: [...wiki('Hours_of_Work_(Industry)_Convention,_1919')],
  },
  heritage: {
    name: 'World heritage',
    blurb: `Every wonder makes ${N.wonderCulture} more culture and ${N.wonderGold} more gold for the city it stands in.`,
    from: 0.55,
    story:
      'The temples of Abu Simbel in Egypt were taken apart and rebuilt on dry ground. Some 50 countries gave half the money. UNESCO adopted the World Heritage Convention on 16 November 1972.',
    sources: ['https://whc.unesco.org/en/convention/'],
  },
  'open-science': {
    name: 'Open science',
    blurb:
      'Every country pays some gold each turn. In return each gains science, and small countries get as much as large ones.',
    from: 0.55,
    story:
      'Sixty-seven countries took part in the International Geophysical Year of 1957 and 1958. Its organisers resolved that all observations should be open to scientists in all countries.',
    sources: wiki('International_Geophysical_Year'),
  },
  'no-nukes': {
    name: 'Ban on nuclear weapons',
    blurb: 'Nobody can make or launch nuclear weapons. Those that already exist stay in storage.',
    from: 0.65,
    story:
      'The Treaty on the Prohibition of Nuclear Weapons was adopted on 7 July 2017 with 122 votes in favour, and took effect on 22 January 2021. No state that has such weapons has joined it.',
    sources: wiki('Treaty_on_the_Prohibition_of_Nuclear_Weapons'),
  },
  'carbon-tax': {
    name: 'Tax on carbon',
    blurb:
      'Countries pay gold for the carbon they give off. The money is shared out equally, so those who pollute less than most gain from it.',
    from: 0.65,
    story:
      'Costa Rica put a tax of 3.5 percent on hydrocarbon fuels in 1997. Canada passed a carbon levy in 2018 that paid most of the money back to its people, and ended it for consumers in 2025.',
    sources: wiki('Carbon_tax'),
  },
} as const satisfies Record<string, LawDef>;

export type LawId = keyof typeof DEFS;
export const LAWS: Record<LawId, LawDef> = DEFS;
export const LAW_IDS = Object.keys(DEFS) as LawId[];
