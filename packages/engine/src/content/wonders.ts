/**
 * World wonders: real landmarks and projects. Each can be built once in a match, by one country. Every
 * `story` states only what its `sources` say, in our own words. The game effects are ours.
 */
import { type TechId, techDef } from './techs.ts';
import type { TerrainId, YieldKey, Yields } from './terrain.ts';

/** Something that must be within two tiles of the city. */
export type Setting = 'coast' | 'desert' | 'mountain' | 'hills' | 'forest' | 'cold';

export interface WonderDef {
  name: string;
  /** Where the real one stands. */
  place: string;
  tech: TechId;
  near?: Setting;
  /** Made by the city that holds the wonder. */
  yields?: Partial<Yields>;
  percent?: Partial<Record<YieldKey, number>>;
  /** Made by every city its owner has. */
  everywhere?: Partial<Yields>;
  everywherePercent?: Partial<Record<YieldKey, number>>;
  happiness?: number;
  happinessEverywhere?: number;
  defence?: number;
  defenceEverywhere?: number;
  /** Extra trade routes for the country. */
  routes?: number;
  /** Percentage added to spare food in every city. */
  growth?: number;
  /** Given once, on completion, at Standard speed. */
  gift?: { science?: number; gold?: number };
  story: string;
  sources: readonly string[];
}

const wiki = (page: string): readonly string[] => [`https://en.wikipedia.org/wiki/${page}`];

const DEFS = {
  stonehenge: {
    name: 'Stonehenge',
    place: 'Wiltshire, England',
    tech: 'calendar',
    yields: { culture: 4 },
    happiness: 1,
    story:
      'Stonehenge was built in stages from about 3100 BC. The whole monument lines up with sunrise on the longest day and sunset on the shortest.',
    sources: wiki('Stonehenge'),
  },
  'great-pyramid': {
    name: 'Great Pyramid of Giza',
    place: 'Giza, Egypt',
    tech: 'masonry',
    near: 'desert',
    yields: { production: 3, culture: 2 },
    percent: { production: 10 },
    story:
      "Built as the tomb of the pharaoh Khufu in about 2600 BC, it was the world's tallest human-made structure for more than 3,700 years.",
    sources: wiki('Great_Pyramid_of_Giza'),
  },
  'ziggurat-of-ur': {
    name: 'Great Ziggurat of Ur',
    place: 'Near Nasiriyah, Iraq',
    tech: 'law-codes',
    yields: { science: 3, culture: 2 },
    story:
      'King Ur-Nammu began this stepped temple to the moon god Nanna in the 21st century BC, and King Shulgi finished it.',
    sources: wiki('Ziggurat_of_Ur'),
  },
  'hanging-gardens': {
    name: 'Hanging Gardens of Babylon',
    place: 'Said to be in Babylon, Iraq',
    tech: 'irrigation',
    yields: { food: 4 },
    growth: 10,
    story:
      'Ancient writers described tiers of gardens rising like a green mountain. It is the only one of the Seven Wonders whose location has not been firmly established, and it may be a legend.',
    sources: wiki('Hanging_Gardens_of_Babylon'),
  },
  parthenon: {
    name: 'Parthenon',
    place: 'Athens, Greece',
    tech: 'mathematics',
    yields: { culture: 5 },
    everywhere: { culture: 1 },
    story:
      'Construction began in 447 BC, when the league of cities led by Athens was at its height. The temple was dedicated to the goddess Athena and largely finished by 438 BC.',
    sources: wiki('Parthenon'),
  },
  'great-library': {
    name: 'Great Library of Alexandria',
    place: 'Alexandria, Egypt',
    tech: 'philosophy',
    yields: { science: 5 },
    gift: { science: 90 },
    story:
      'One of the largest libraries of the ancient world, it was part of a research institution called the Mouseion. It faded over several centuries instead of vanishing in a single fire.',
    sources: wiki('Library_of_Alexandria'),
  },
  'lighthouse-of-alexandria': {
    name: 'Lighthouse of Alexandria',
    place: 'Alexandria, Egypt',
    tech: 'war-galleys',
    near: 'coast',
    yields: { gold: 4 },
    routes: 1,
    story:
      'Built in the 3rd century BC and at least 100 metres tall, it was said to guide ships into port at night. Three earthquakes between 956 and 1303 AD wrecked it.',
    sources: wiki('Lighthouse_of_Alexandria'),
  },
  'colossus-of-rhodes': {
    name: 'Colossus of Rhodes',
    place: 'Rhodes, Greece',
    tech: 'currency',
    near: 'coast',
    yields: { gold: 6 },
    gift: { gold: 80 },
    story:
      'This statue of the sun god Helios stood about 33 metres high. It was finished in 280 BC to celebrate the defence of Rhodes, and an earthquake toppled it in 226 BC.',
    sources: wiki('Colossus_of_Rhodes'),
  },
  'great-wall': {
    name: 'Great Wall of China',
    place: 'Northern China',
    tech: 'engineering',
    defence: 20,
    defenceEverywhere: 8,
    story:
      'Many walls were built from as early as the 7th century BC, and Qin Shi Huang joined some of them together. The best-known sections were built by the Ming dynasty.',
    sources: wiki('Great_Wall_of_China'),
  },
  'terracotta-army': {
    name: 'Terracotta Army',
    place: "Xi'an, China",
    tech: 'iron-working',
    yields: { production: 2, culture: 4 },
    story:
      "Farmers digging a well in 1974 found the army buried with China's first emperor. It is thought to hold more than 8,000 soldiers.",
    sources: wiki('Terracotta_Army'),
  },
  petra: {
    name: 'Petra',
    place: 'Southern Jordan',
    tech: 'roads',
    near: 'desert',
    yields: { food: 2, production: 2, gold: 4 },
    routes: 1,
    story:
      'The Nabataeans carved this city into rose-coloured rock and grew rich on trade. They also mastered collecting and storing scarce rainwater.',
    sources: wiki('Petra'),
  },
  colosseum: {
    name: 'Colosseum',
    place: 'Rome, Italy',
    tech: 'concrete',
    yields: { culture: 3 },
    happiness: 1,
    happinessEverywhere: 1,
    story:
      'Begun under the emperor Vespasian in about 70 AD and completed in 80 AD, it is still the largest ancient amphitheatre standing.',
    sources: wiki('Colosseum'),
  },

  'angkor-wat': {
    name: 'Angkor Wat',
    place: 'Siem Reap, Cambodia',
    tech: 'heavy-plough',
    yields: { food: 3, culture: 6 },
    story:
      'The Khmer king Suryavarman II had this temple built in the 12th century for the god Vishnu. It later became Buddhist, and it appears on the flag of Cambodia.',
    sources: wiki('Angkor_Wat'),
  },
  'house-of-wisdom': {
    name: 'House of Wisdom',
    place: 'Baghdad, Iraq',
    tech: 'algebra',
    yields: { science: 6 },
    percent: { science: 15 },
    story:
      'Scholars such as al-Khwarizmi are linked with this library in Abbasid Baghdad. The Mongols destroyed it in 1258, and historians still debate how formal an academy it was.',
    sources: wiki('House_of_Wisdom'),
  },
  'notre-dame': {
    name: 'Notre-Dame de Paris',
    place: 'Paris, France',
    tech: 'guilds',
    yields: { culture: 6 },
    happiness: 2,
    story:
      'Building began in 1163 and was largely complete by 1260. Fire destroyed the spire and much of the roof in April 2019, and the cathedral reopened in December 2024.',
    sources: wiki('Notre-Dame_de_Paris'),
  },
  alhambra: {
    name: 'Alhambra',
    place: 'Granada, Spain',
    tech: 'castles',
    near: 'hills',
    yields: { culture: 6 },
    defence: 20,
    happiness: 1,
    story:
      'Muhammad I, the first Nasrid ruler of Granada, began this palace and fortress in 1238. Its courtyards are among the best-preserved palaces of the historic Islamic world.',
    sources: wiki('Alhambra'),
  },
  'great-zimbabwe': {
    name: 'Great Zimbabwe',
    place: 'Near Masvingo, Zimbabwe',
    tech: 'compass',
    near: 'hills',
    yields: { gold: 8 },
    routes: 1,
    story:
      'The ancestors of the Shona people built its great stone walls without mortar. The city traded with the Indian Ocean coast, and Chinese pottery has been found there.',
    sources: wiki('Great_Zimbabwe'),
  },
  'machu-picchu': {
    name: 'Machu Picchu',
    place: 'Cusco Region, Peru',
    tech: 'crop-rotation',
    near: 'mountain',
    yields: { food: 5, culture: 4 },
    growth: 10,
    story:
      'This Inca citadel stands on a ridge about 2,430 metres up. Many archaeologists think it was an estate for the emperor Pachacuti.',
    sources: wiki('Machu_Picchu'),
  },
  'prague-clock': {
    name: 'Prague Astronomical Clock',
    place: 'Prague, Czech Republic',
    tech: 'mechanical-clocks',
    yields: { science: 4, culture: 3 },
    happiness: 1,
    story:
      'The oldest parts of the clock date from 1410. Its dial shows the positions of the Sun and Moon in the sky. After a restoration it started again in 2018.',
    sources: wiki('Prague_astronomical_clock'),
  },

  'florence-cathedral': {
    name: 'Florence Cathedral',
    place: 'Florence, Italy',
    tech: 'perspective',
    yields: { culture: 9 },
    percent: { culture: 15 },
    story:
      "Work began in 1296, and Filippo Brunelleschi's dome was finished in 1436. It is still the largest masonry dome in the world.",
    sources: wiki('Florence_Cathedral'),
  },
  'himeji-castle': {
    name: 'Himeji Castle',
    place: 'Himeji, Japan',
    tech: 'gunpowder',
    near: 'hills',
    yields: { culture: 5 },
    defence: 30,
    defenceEverywhere: 8,
    story:
      'A fort stood on this hill by 1333, and the castle was rebuilt on a grand scale between 1601 and 1609. It is often called the White Heron for its brilliant white walls.',
    sources: wiki('Himeji_Castle'),
  },
  'forbidden-city': {
    name: 'Forbidden City',
    place: 'Beijing, China',
    tech: 'star-forts',
    yields: { gold: 5, culture: 5 },
    everywhere: { gold: 1 },
    defence: 15,
    story:
      'Built from 1406 to 1420, it was the home of Chinese emperors and the seat of their government for about 500 years.',
    sources: wiki('Forbidden_City'),
  },
  'taj-mahal': {
    name: 'Taj Mahal',
    place: 'Agra, India',
    tech: 'banking',
    yields: { gold: 5, culture: 7 },
    happiness: 2,
    story:
      'The Mughal emperor Shah Jahan commissioned it in 1631 as a tomb for his wife Mumtaz Mahal. More than 20,000 people worked on it.',
    sources: wiki('Taj_Mahal'),
  },
  'globe-theatre': {
    name: 'Globe Theatre',
    place: 'London, England',
    tech: 'printing-press',
    yields: { culture: 6 },
    happiness: 1,
    happinessEverywhere: 1,
    story:
      "Shakespeare's playing company built it in 1599. It burned down during a performance in 1613 and was rebuilt a year later. A modern copy opened nearby in 1997.",
    sources: wiki('Globe_Theatre'),
  },
  'royal-observatory': {
    name: 'Royal Observatory, Greenwich',
    place: 'London, England',
    tech: 'astronomy',
    yields: { science: 8 },
    routes: 1,
    story:
      'King Charles II founded it in 1675. In 1884 an international conference chose the line through Greenwich as the prime meridian, zero degrees of longitude.',
    sources: wiki('Royal_Observatory,_Greenwich'),
  },

  'suez-canal': {
    name: 'Suez Canal',
    place: 'Egypt',
    tech: 'steam-power',
    near: 'coast',
    yields: { gold: 12 },
    routes: 2,
    story:
      'Opened on 17 November 1869, the canal joined the Mediterranean to the Red Sea. Ships between London and the Arabian Sea no longer had to sail around Africa.',
    sources: wiki('Suez_Canal'),
  },
  'crystal-palace': {
    name: 'The Crystal Palace',
    place: 'London, England',
    tech: 'industrialization',
    yields: { production: 6, gold: 6 },
    percent: { production: 10 },
    story:
      'This hall of cast iron and plate glass was put up in Hyde Park for the Great Exhibition of 1851. It was later moved to south London, where fire destroyed it in 1936.',
    sources: wiki('The_Crystal_Palace'),
  },
  'statue-of-liberty': {
    name: 'Statue of Liberty',
    place: 'New York, United States',
    tech: 'electricity',
    near: 'coast',
    yields: { culture: 8 },
    happinessEverywhere: 1,
    story:
      'A gift from the people of France, it was designed by Bartholdi around a metal frame by Gustave Eiffel. It was dedicated on 28 October 1886.',
    sources: wiki('Statue_of_Liberty'),
  },
  'brooklyn-bridge': {
    name: 'Brooklyn Bridge',
    place: 'New York, United States',
    tech: 'bulk-steel',
    near: 'coast',
    yields: { production: 6, gold: 8 },
    story:
      'It was the longest suspension bridge in the world when it opened in 1883. Emily Warren Roebling helped to direct the work after her husband, the chief engineer, fell ill.',
    sources: wiki('Brooklyn_Bridge'),
  },
  'trans-siberian-railway': {
    name: 'Trans-Siberian Railway',
    place: 'Russia',
    tech: 'railways',
    yields: { production: 6 },
    everywhere: { production: 2 },
    routes: 1,
    story:
      'Begun in 1891, the line runs more than 9,200 kilometres between Moscow and Vladivostok. It is the longest railway line in the world.',
    sources: wiki('Trans-Siberian_Railway'),
  },
  'pasteur-institute': {
    name: 'Pasteur Institute',
    place: 'Paris, France',
    tech: 'germ-theory',
    yields: { science: 8, food: 4 },
    growth: 15,
    story:
      'Founded in 1887 and opened in 1888, it is named after its founder, Louis Pasteur. Its scientists were the first to isolate HIV, in 1983.',
    sources: wiki('Pasteur_Institute'),
  },
  'panama-canal': {
    name: 'Panama Canal',
    place: 'Panama',
    tech: 'dynamite',
    near: 'coast',
    yields: { production: 5, gold: 12 },
    routes: 1,
    story:
      'France began digging in 1881 and gave up, and the United States opened the canal in 1914. Ships no longer had to go around Cape Horn. Disease and accidents killed many thousands of its builders.',
    sources: wiki('Panama_Canal'),
  },

  'eiffel-tower': {
    name: 'Eiffel Tower',
    place: 'Paris, France',
    tech: 'radio',
    yields: { culture: 14 },
    happinessEverywhere: 1,
    story:
      "Built for the 1889 World's Fair, the tower was only meant to stand for 20 years. Its value as a radio mast helped to save it.",
    sources: wiki('Eiffel_Tower'),
  },
  'hoover-dam': {
    name: 'Hoover Dam',
    place: 'Nevada and Arizona, United States',
    tech: 'combustion',
    near: 'hills',
    yields: { production: 12 },
    percent: { production: 15 },
    story:
      'Thousands of workers built it between 1931 and 1936, during the Great Depression, and more than a hundred lost their lives. It holds back Lake Mead on the Colorado River.',
    sources: wiki('Hoover_Dam'),
  },
  'empire-state-building': {
    name: 'Empire State Building',
    place: 'New York, United States',
    tech: 'mass-production',
    yields: { gold: 16, culture: 4 },
    percent: { gold: 15 },
    story:
      'Construction started in March 1930, and the building opened on 1 May 1931. It was the tallest in the world until 1970.',
    sources: wiki('Empire_State_Building'),
  },
  'bletchley-park': {
    name: 'Bletchley Park',
    place: 'Milton Keynes, England',
    tech: 'radar',
    yields: { science: 16 },
    defenceEverywhere: 10,
    story:
      "Britain's wartime codebreakers worked here on secret messages, including those sent with Enigma. Colossus, an early programmable electronic computer, was used here. About three in four of the staff were women.",
    sources: wiki('Bletchley_Park'),
  },

  'sydney-opera-house': {
    name: 'Sydney Opera House',
    place: 'Sydney, Australia',
    tech: 'computers',
    near: 'coast',
    yields: { culture: 18 },
    happiness: 3,
    story:
      'Jørn Utzon won the design competition in 1957, and the building opened in 1973. Its roof was one of the first big uses of computers to work out the forces in a structure.',
    sources: wiki('Sydney_Opera_House'),
  },
  'aswan-high-dam': {
    name: 'Aswan High Dam',
    place: 'Aswan, Egypt',
    tech: 'green-revolution',
    near: 'desert',
    yields: { food: 10, production: 8 },
    growth: 15,
    story:
      'Built between 1960 and 1970, it controls the yearly flood of the Nile and stores water for farming. Temples at Abu Simbel were moved to save them from the new lake.',
    sources: wiki('Aswan_Dam'),
  },
  'apollo-program': {
    name: 'Apollo Program',
    place: 'United States and the Moon',
    tech: 'spaceflight',
    yields: { science: 14, culture: 14 },
    gift: { science: 900 },
    story:
      'Neil Armstrong and Buzz Aldrin landed on the Moon in July 1969. Between then and December 1972, twelve astronauts walked there.',
    sources: wiki('Apollo_program'),
  },
  'human-genome-project': {
    name: 'Human Genome Project',
    place: 'International',
    tech: 'dna-structure',
    yields: { science: 14, food: 5 },
    percent: { science: 15 },
    story:
      "Launched in 1990 and declared complete in 2003, it was the world's largest shared biology project. The very last chromosome, Y, was not fully read until 2023.",
    sources: wiki('Human_Genome_Project'),
  },
  'hubble-telescope': {
    name: 'Hubble Space Telescope',
    place: 'Low Earth orbit',
    tech: 'satellites',
    yields: { science: 20, culture: 5 },
    story:
      'Launched in 1990 with a flawed mirror, Hubble was repaired by astronauts in 1993. Its pictures have helped to measure how fast the universe is expanding.',
    sources: wiki('Hubble_Space_Telescope'),
  },

  'large-hadron-collider': {
    name: 'Large Hadron Collider',
    place: 'Near Geneva, France and Switzerland',
    tech: 'internet',
    yields: { science: 24 },
    percent: { science: 20 },
    story:
      "The world's largest particle collider lies in a tunnel 27 kilometres around. In 2012 its scientists announced they had found the Higgs boson.",
    sources: wiki('Large_Hadron_Collider'),
  },
  'burj-khalifa': {
    name: 'Burj Khalifa',
    place: 'Dubai, United Arab Emirates',
    tech: 'mobile-phones',
    near: 'desert',
    yields: { gold: 25, culture: 8 },
    percent: { gold: 20 },
    story: 'At just under 830 metres, it is the tallest building in the world. It opened in January 2010.',
    sources: wiki('Burj_Khalifa'),
  },
  'svalbard-seed-vault': {
    name: 'Svalbard Global Seed Vault',
    place: 'Spitsbergen, Norway',
    tech: 'gene-editing',
    near: 'cold',
    yields: { food: 12 },
    growth: 20,
    happinessEverywhere: 1,
    story:
      "Opened in 2008 inside a mountain on an Arctic island, it keeps spare copies of the world's crop seeds. The first withdrawal, in 2015, helped to regrow a collection whose gene bank was caught in Syria's war.",
    sources: wiki('Svalbard_Global_Seed_Vault'),
  },
  'international-space-station': {
    name: 'International Space Station',
    place: 'Low Earth orbit',
    tech: 'reusable-rockets',
    yields: { science: 20, culture: 15 },
    everywhere: { science: 2 },
    story:
      'The first part was launched in 1998, and people have lived aboard without a break since November 2000. Five space agencies run it together.',
    sources: wiki('International_Space_Station'),
  },

  iter: {
    name: 'ITER',
    place: 'Cadarache, France',
    tech: 'fusion-power',
    yields: { production: 30 },
    everywherePercent: { production: 10 },
    story:
      'China, the European Union, India, Japan, Russia, South Korea and the United States are building this experimental fusion reactor together. Assembly began in 2020. It aims to make ten times more fusion power than the heating power put into its plasma.',
    sources: wiki('ITER'),
  },
  'great-green-wall': {
    name: 'Great Green Wall',
    place: 'The Sahel, Africa',
    tech: 'carbon-capture',
    yields: { food: 15, culture: 15 },
    happinessEverywhere: 2,
    story:
      'The African Union adopted this project in 2007 to hold back the desert across the Sahel. It grew from a line of trees into a patchwork of restored land.',
    sources: wiki('Great_Green_Wall_(Africa)'),
  },
  'mars-base': {
    name: 'First Mars Base',
    place: 'Mars, not built yet',
    tech: 'mars-settlement',
    yields: { science: 40, culture: 40 },
    happinessEverywhere: 1,
    story:
      'Nobody has been to Mars yet. Studies of a base there plan to make oxygen, water and fuel from the planet itself, because supplies from Earth would take months to arrive.',
    sources: wiki('Colonization_of_Mars'),
  },
} as const satisfies Record<string, WonderDef>;

export type WonderId = keyof typeof DEFS;
export const WONDERS: Record<WonderId, WonderDef> = DEFS;
export const WONDER_IDS = Object.keys(DEFS) as WonderId[];

/** Production cost by the era of the technology, at Standard speed. */
export const WONDER_COST_BY_ERA = [150, 260, 420, 650, 950, 1400, 1900, 2400, 3000] as const;
export const wonderCost = (id: WonderId): number => WONDER_COST_BY_ERA[techDef(WONDERS[id].tech).era]!;

export const SETTINGS: Record<
  Setting,
  { text: string; fits: (t: { t: TerrainId; h?: 1; f?: string }) => boolean }
> = {
  coast: { text: 'the sea', fits: (t) => t.t === 'coast' || t.t === 'ocean' },
  desert: { text: 'desert', fits: (t) => t.t === 'desert' },
  mountain: { text: 'a mountain', fits: (t) => t.t === 'mountain' },
  hills: { text: 'hills', fits: (t) => !!t.h },
  forest: { text: 'forest', fits: (t) => t.f === 'forest' },
  cold: { text: 'tundra or snow', fits: (t) => t.t === 'tundra' || t.t === 'snow' },
};
