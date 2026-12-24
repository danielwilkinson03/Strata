import type { Yields } from './terrain.ts';

export interface NaturalWonderDef {
  name: string;
  /** Land wonders tower over their tile, so nobody can stand on one. Ships can sail across sea wonders. */
  on: 'land' | 'coast';
  /** Where it really is: latitude, longitude. The Earth map uses this. */
  where: readonly [number, number];
  /** What a city gains by working it. */
  yields: Partial<Yields>;
  /** States only what `source` says. */
  story: string;
  source: string;
}

const DEFS = {
  everest: {
    name: 'Mount Everest',
    on: 'land',
    where: [28, 87],
    yields: { culture: 3, science: 3 },
    story:
      'The highest mountain on Earth, 8,849 metres up on the border of Nepal and China. Edmund Hillary and Tenzing Norgay reached the top in 1953.',
    source: 'https://en.wikipedia.org/wiki/Mount_Everest',
  },
  fuji: {
    name: 'Mount Fuji',
    on: 'land',
    where: [35, 138],
    yields: { culture: 5, gold: 1 },
    story:
      "At 3,776 metres, one of Japan's Three Holy Mountains. It is still an active volcano and last erupted in 1707.",
    source: 'https://en.wikipedia.org/wiki/Mount_Fuji',
  },
  kilimanjaro: {
    name: 'Mount Kilimanjaro',
    on: 'land',
    where: [-3, 37],
    yields: { food: 3, culture: 2 },
    story: "Africa's highest mountain, in Tanzania: a dormant volcano with three cones.",
    source: 'https://en.wikipedia.org/wiki/Mount_Kilimanjaro',
  },
  uluru: {
    name: 'Uluru',
    on: 'land',
    where: [-25, 131],
    yields: { culture: 6 },
    story:
      "A sandstone rock that stands 348 metres above Australia's desert. It is sacred to the Anangu people.",
    source: 'https://en.wikipedia.org/wiki/Uluru',
  },
  'grand-canyon': {
    name: 'Grand Canyon',
    on: 'land',
    where: [36, -112],
    yields: { science: 3, gold: 3 },
    story: 'The Colorado River cut this canyon in Arizona. It is 446 kilometres long and over a mile deep.',
    source: 'https://en.wikipedia.org/wiki/Grand_Canyon',
  },
  yellowstone: {
    name: 'Yellowstone',
    on: 'land',
    where: [44, -110],
    yields: { science: 4, food: 2 },
    story:
      "Well over half the world's geysers are here, Old Faithful among them. It was made a national park in 1872.",
    source: 'https://en.wikipedia.org/wiki/Yellowstone_National_Park',
  },
  'victoria-falls': {
    name: 'Victoria Falls',
    on: 'land',
    where: [-18, 26],
    yields: { food: 2, production: 2, culture: 2 },
    story:
      "Mosi-oa-Tunya, 'the smoke that thunders'. The Zambezi drops 108 metres here in the largest sheet of falling water in the world.",
    source: 'https://en.wikipedia.org/wiki/Victoria_Falls',
  },
  'angel-falls': {
    name: 'Angel Falls',
    on: 'land',
    where: [6, -62],
    yields: { food: 2, culture: 2, science: 2 },
    story: 'Water falls 979 metres from the top of Auyán-tepui in Venezuela, 807 of them in a single drop.',
    source: 'https://en.wikipedia.org/wiki/Angel_Falls',
  },
  uyuni: {
    name: 'Salar de Uyuni',
    on: 'land',
    where: [-20, -67],
    yields: { gold: 4, production: 2 },
    story:
      "The world's largest salt flat, over 10,000 square kilometres of Bolivia's high plain. Its brine is rich in lithium.",
    source: 'https://en.wikipedia.org/wiki/Salar_de_Uyuni',
  },
  'giants-causeway': {
    name: "Giant's Causeway",
    on: 'land',
    where: [55, -6],
    yields: { culture: 3, production: 3 },
    story:
      'About 40,000 interlocking basalt columns on the coast of Northern Ireland. Legend says Fionn mac Cumhaill built it to reach a Scottish giant.',
    source: 'https://en.wikipedia.org/wiki/Giant%27s_Causeway',
  },
  pamukkale: {
    name: 'Pamukkale',
    on: 'land',
    where: [38, 29],
    yields: { culture: 3, gold: 2, food: 1 },
    story:
      "'Cotton castle' in Turkish: white terraces left behind by hot spring water, with the ancient Greek city of Hierapolis on top.",
    source: 'https://en.wikipedia.org/wiki/Pamukkale',
  },
  'table-mountain': {
    name: 'Table Mountain',
    on: 'land',
    where: [-33, 19],
    yields: { science: 2, culture: 2, gold: 2 },
    story: 'A level plateau about 3 kilometres wide above Cape Town, home to more than 2,000 kinds of plant.',
    source: 'https://en.wikipedia.org/wiki/Table_Mountain',
  },
  vatnajokull: {
    name: 'Vatnajökull',
    on: 'land',
    where: [64, -17],
    yields: { science: 4, production: 2 },
    story:
      'An ice cap that covers about 8% of Iceland. Volcanoes lie underneath it, and their eruptions send out great floods.',
    source: 'https://en.wikipedia.org/wiki/Vatnaj%C3%B6kull',
  },
  'great-barrier-reef': {
    name: 'Great Barrier Reef',
    on: 'coast',
    where: [-18, 147],
    yields: { food: 3, science: 3 },
    story:
      "The world's largest coral reef system: more than 2,900 reefs along some 2,300 kilometres of Australia's coast.",
    source: 'https://en.wikipedia.org/wiki/Great_Barrier_Reef',
  },
  'ha-long-bay': {
    name: 'Ha Long Bay',
    on: 'coast',
    where: [20, 107],
    yields: { food: 3, culture: 3 },
    story: "'Descending dragon' in Vietnamese: a bay with well over a thousand limestone islets.",
    source: 'https://en.wikipedia.org/wiki/Ha_Long_Bay',
  },
  krakatoa: {
    name: 'Krakatoa',
    on: 'coast',
    where: [-6, 105],
    yields: { science: 5, food: 1 },
    story:
      'A volcano between Java and Sumatra. Its eruption in 1883 destroyed two-thirds of the island and was heard 3,600 kilometres away in Alice Springs.',
    source: 'https://en.wikipedia.org/wiki/Krakatoa',
  },
} as const satisfies Record<string, NaturalWonderDef>;

export type NaturalWonderId = keyof typeof DEFS;
export const NATURAL_WONDERS: Record<NaturalWonderId, NaturalWonderDef> = DEFS;
export const NATURAL_WONDER_IDS = Object.keys(DEFS) as NaturalWonderId[];
