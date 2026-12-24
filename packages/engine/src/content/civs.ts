export interface CivDef {
  name: string;
  people: string;
  leader: string;
  /** Territory and unit colours: main, then accent. */
  colours: readonly [string, string];
  /** The capital comes first. */
  cities: readonly string[];
  /** Where the leader, the capital and the city names come from. */
  sources: readonly string[];
}

const DEFS = {
  egypt: {
    name: 'Egypt',
    people: 'Egyptians',
    leader: 'Hatshepsut',
    colours: ['#d9a520', '#2b2140'],
    cities: ['Thebes', 'Memphis', 'Heliopolis', 'Abydos', 'Elephantine', 'Armant', 'Avaris', 'Buto'],
    sources: [
      'https://en.wikipedia.org/wiki/Hatshepsut',
      'https://en.wikipedia.org/wiki/List_of_ancient_Egyptian_towns_and_cities',
    ],
  },
  rome: {
    name: 'Rome',
    people: 'Romans',
    leader: 'Augustus',
    colours: ['#a3263a', '#f4e3b2'],
    cities: ['Rome', 'Tarentum', 'Brundisium', 'Tarraco', 'Perusia', 'Mutina', 'Cumae', 'Nicopolis'],
    sources: ['https://en.wikipedia.org/wiki/Augustus'],
  },
  mali: {
    name: 'Mali',
    people: 'Malians',
    leader: 'Mansa Musa',
    colours: ['#2f8f5b', '#ffe08a'],
    cities: ['Niani', 'Timbuktu', 'Gao', 'Walata', 'Tadmekka', 'Djenne', 'Kangaba', 'Taghaza'],
    sources: ['https://worldhistory.org/Mansa_Musa_I', 'https://en.wikipedia.org/wiki/Mali_Empire'],
  },
  japan: {
    name: 'Japan',
    people: 'Japanese',
    leader: 'Tokugawa Ieyasu',
    colours: ['#e8e4dc', '#c0392b'],
    cities: ['Edo', 'Kyoto', 'Osaka', 'Sunpu', 'Okazaki', 'Hamamatsu', 'Odawara', 'Sakai'],
    sources: ['https://en.wikipedia.org/wiki/Tokugawa_Ieyasu'],
  },
  inca: {
    name: 'Inca',
    people: 'Inca',
    leader: 'Pachacuti',
    colours: ['#e2711d', '#3b1f0b'],
    cities: [
      'Cusco',
      'Ollantaytambo',
      'Machu Picchu',
      'Cajamarca',
      'Tomebamba',
      'Quito',
      'Tumbes',
      'Chincha',
    ],
    sources: ['https://en.wikipedia.org/wiki/Pachacuti'],
  },
  england: {
    name: 'England',
    people: 'English',
    leader: 'Elizabeth I',
    colours: ['#c94f7c', '#ffffff'],
    cities: [
      'London',
      'Canterbury',
      'Greenwich',
      'Carlisle',
      'Dartmouth',
      'Woodstock',
      'Tilbury',
      'Richmond',
    ],
    sources: ['https://en.wikipedia.org/wiki/Elizabeth_I'],
  },
  persia: {
    name: 'Persia',
    people: 'Persians',
    leader: 'Cyrus the Great',
    colours: ['#6c4ab6', '#f0d9ff'],
    cities: ['Pasargadae', 'Persepolis', 'Susa', 'Ecbatana', 'Sardis', 'Babylon', 'Bactra', 'Arbela'],
    sources: ['https://worldhistory.org/Pasargadae', 'https://en.wikipedia.org/wiki/Achaemenid_Empire'],
  },
  maurya: {
    name: 'Maurya India',
    people: 'Mauryans',
    leader: 'Ashoka',
    colours: ['#1f9aa8', '#fff1c9'],
    cities: [
      'Pataliputra',
      'Takshashila',
      'Ujjain',
      'Vidisha',
      'Rajagriha',
      'Tosali',
      'Suvarnagiri',
      'Sarnath',
    ],
    sources: ['https://en.wikipedia.org/wiki/Ashoka', 'https://en.wikipedia.org/wiki/Maurya_Empire'],
  },
} as const satisfies Record<string, CivDef>;

export type CivId = keyof typeof DEFS;
export const CIVS: Record<CivId, CivDef> = DEFS;
export const CIV_IDS = Object.keys(DEFS) as CivId[];
