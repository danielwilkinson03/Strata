/** Eras in order. `year` is when the match calendar reaches the era on an even pace. */
export interface EraDef {
  id: string;
  name: string;
  year: number;
  /** Shown when a player enters the era. States only what `sources` say. */
  story: string;
  sources: readonly string[];
}

export const ERAS = [
  {
    id: 'ancient',
    name: 'Ancient Era',
    year: -4000,
    story:
      'Farms feed the first cities. Sumerian scribes press marks into clay, Egypt raises its first pyramid in cut stone, and bronze tools spread across much of the Old World.',
    sources: [
      'https://en.wikipedia.org/wiki/History_of_writing',
      'https://en.wikipedia.org/wiki/Pyramid_of_Djoser',
      'https://en.wikipedia.org/wiki/Bronze_Age',
    ],
  },
  {
    id: 'classical',
    name: 'Classical Era',
    year: -800,
    story:
      'Iron replaces bronze. Coins change hands in Lydia. Confucius, the Buddha and Plato leave ideas that still shape the world. Rome lays roads and aqueducts built to last.',
    sources: [
      'https://en.wikipedia.org/wiki/Coin',
      'https://en.wikipedia.org/wiki/Axial_Age',
      'https://en.wikipedia.org/wiki/Roman_roads',
    ],
  },
  {
    id: 'medieval',
    name: 'Medieval Era',
    year: 500,
    story:
      "Scholars in Baghdad give algebra its name, and paper travels west from China. Castles rise as Europe's Carolingian Empire falls apart, and windmills turn from Persia to Yorkshire.",
    sources: [
      'https://en.wikipedia.org/wiki/Al-Jabr',
      'https://en.wikipedia.org/wiki/Papermaking',
      'https://en.wikipedia.org/wiki/Castle',
      'https://en.wikipedia.org/wiki/Windmill',
    ],
  },
  {
    id: 'renaissance',
    name: 'Renaissance Era',
    year: 1400,
    story:
      "Presses print books by the million. One of Magellan's five ships makes it all the way around the world, and Copernicus moves the Earth from the centre of the universe.",
    sources: [
      'https://en.wikipedia.org/wiki/Printing_press',
      'https://en.wikipedia.org/wiki/Magellan_expedition',
      'https://en.wikipedia.org/wiki/De_revolutionibus_orbium_coelestium',
    ],
  },
  {
    id: 'industrial',
    name: 'Industrial Era',
    year: 1760,
    story:
      'Steam engines, cotton mills and railways change how people work and travel. A vaccine holds back smallpox, and messages cross whole countries by wire.',
    sources: [
      'https://en.wikipedia.org/wiki/Watt_steam_engine',
      'https://en.wikipedia.org/wiki/Cromford_Mill',
      'https://en.wikipedia.org/wiki/Stockton_and_Darlington_Railway',
      'https://en.wikipedia.org/wiki/Smallpox_vaccine',
      'https://en.wikipedia.org/wiki/Electrical_telegraph',
    ],
  },
  {
    id: 'modern',
    name: 'Modern Era',
    year: 1900,
    story:
      "The Wright brothers fly, and cars roll off Ford's assembly line. Penicillin turns deadly infections into curable ones, while two world wars put new machines to terrible use.",
    sources: [
      'https://en.wikipedia.org/wiki/Wright_Flyer',
      'https://en.wikipedia.org/wiki/Ford_Model_T',
      'https://en.wikipedia.org/wiki/Penicillin',
      'https://en.wikipedia.org/wiki/World_war',
    ],
  },
  {
    id: 'atomic',
    name: 'Atomic Era',
    year: 1945,
    story:
      'The power of the atom is loose, for energy and for war. Sputnik circles the Earth, the shape of DNA is found, and in 1969 people walk on the Moon.',
    sources: [
      'https://en.wikipedia.org/wiki/Chicago_Pile-1',
      'https://en.wikipedia.org/wiki/Sputnik_1',
      'https://en.wikipedia.org/wiki/DNA',
      'https://en.wikipedia.org/wiki/Apollo_11',
    ],
  },
  {
    id: 'information',
    name: 'Information Era',
    year: 1980,
    story:
      'Processors shrink onto single chips. The World Wide Web links people everywhere, phones leave their cords behind, and satellites can tell anyone where they are.',
    sources: [
      'https://en.wikipedia.org/wiki/Intel_4004',
      'https://en.wikipedia.org/wiki/World_Wide_Web',
      'https://en.wikipedia.org/wiki/Mobile_phone',
      'https://en.wikipedia.org/wiki/Global_Positioning_System',
    ],
  },
  {
    id: 'future',
    name: 'Future Era',
    year: 2030,
    story:
      'Nobody has lived this era yet. It is built from work already under way: fusion shots that give back more than the laser puts in, oxygen made on Mars, and computers that run on quantum physics.',
    sources: [
      'https://en.wikipedia.org/wiki/National_Ignition_Facility',
      'https://en.wikipedia.org/wiki/Mars_Oxygen_ISRU_Experiment',
      'https://en.wikipedia.org/wiki/Quantum_computing',
    ],
  },
] as const satisfies readonly EraDef[];

/** The year on the turn a match is expected to be over by. */
export const LAST_YEAR = 2100;

/** The calendar year shown for a turn. Each era gets an equal share of the expected turns, and the last goes on. */
export function yearOf(turn: number, turnLimit: number): number {
  const at = (Math.max(turn - 1, 0) / turnLimit) * ERAS.length;
  const era = Math.min(Math.floor(at), ERAS.length - 1);
  const from = ERAS[era]!.year;
  const to = ERAS[era + 1]?.year ?? LAST_YEAR;
  const year = from + (to - from) * (at - era);
  const step = to - from > 1000 ? 20 : to - from > 300 ? 5 : 1;
  return Math.round(year / step) * step || 1;
}
