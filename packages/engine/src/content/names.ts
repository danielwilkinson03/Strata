import type { CivId } from './civs.ts';

/**
 * Real names for what explorers find. Whoever finds a river, mountain range or desert first picks from the
 * names of their own country, so nobody has to type one. No name is in two lists, or two countries could
 * choose the same one in the same turn.
 *
 * The names are from Natural Earth (https://www.naturalearthdata.com), which is in the public domain. Where it
 * has too few, `sources` says where the others are from. Each lies in or near the lands of its country,
 * at some time in its history. Apennines and Rio Grande are the usual English names for what it calls
 * Appennino and Grande.
 */
export type NamedKind = 'river' | 'range' | 'desert';
export type PlaceKind = NamedKind | 'wonder';

interface NameList extends Record<NamedKind, readonly string[]> {
  sources?: readonly string[];
}

export const PLACE_NAMES: Record<CivId, NameList> = {
  egypt: {
    river: ['Nile', 'White Nile', 'Atbarah', 'Jordan'],
    range: ['Marrah Mountains', 'Mount Lebanon Range'],
    desert: ['Western Desert', 'Eastern Desert', 'Nubian Desert', 'Libyan Desert', 'Negev'],
  },
  rome: {
    river: ['Tiber', 'Po', 'Rhône', 'Adige', 'Ebro', 'Ticino', 'Mincio', 'Ofanto'],
    range: ['Apennines', 'Alps', 'Dinaric Alps', 'Cantabrian Mountains', 'Sierra Morena'],
    desert: ['Grand Erg Oriental'],
  },
  mali: {
    river: ['Niger', 'Senegal', 'Bani', 'Gambia', 'Bafing', 'Baoulé'],
    range: ['Aïr Mountains', 'Guinea Highlands', 'Loma Mountains'],
    desert: ['El Djouf', 'Erg Chech', 'Ténéré', 'Akchâr'],
  },
  japan: {
    river: ['Shinano', 'Tone', 'Ishikari', 'Kiso', 'Yodo', 'Tenryū', 'Kitakami', 'Mogami'],
    range: ['Hida Mountains', 'Kiso Mountains', 'Akaishi Mountains'],
    desert: [],
    sources: [
      'https://en.wikipedia.org/wiki/List_of_rivers_of_Japan',
      'https://en.wikipedia.org/wiki/Geography_of_Japan',
    ],
  },
  inca: {
    river: ['Urubamba', 'Apurímac', 'Mantaro', 'Marañón', 'Ucayali', 'Huallaga', 'Madre de Dios'],
    range: ['Andes', 'Cordillera Blanca', 'Cordillera Oriental', 'Cordillera Occidental'],
    desert: ['Atacama Desert'],
    sources: ['https://en.wikipedia.org/wiki/List_of_rivers_of_Peru'],
  },
  england: {
    river: ['Thames', 'Severn', 'Trent'],
    range: ['Pennines', 'Cotswolds', 'Cheviot Hills', 'Chiltern Hills', 'Malvern Hills', 'Mendip Hills'],
    desert: [],
    sources: ['https://en.wikipedia.org/wiki/Mountains_and_hills_of_England'],
  },
  persia: {
    river: ['Karkheh', 'Tigris', 'Helmand', 'Aras', 'Atrek', 'Sefid Rud', 'Qezel Uzan'],
    range: ['Zagros Mountains', 'Elburz Mountains', 'Kuhrud Mountains', 'Kopet Dag'],
    desert: ['Dasht-e Kavir', 'Dasht-e Lut', 'Dasht-e Margo', 'Karakum Desert'],
  },
  maurya: {
    river: ['Ganges', 'Yamuna', 'Godavari', 'Narmada', 'Krishna', 'Mahanadi', 'Kaveri', 'Indus'],
    range: [
      'Himalayas',
      'Western Ghats',
      'Vindhya Range',
      'Aravalli Range',
      'Satpura Range',
      'Eastern Ghats',
    ],
    desert: ['Thar Desert', 'Registan Desert'],
  },
  greece: {
    river: ['Acheloos', 'Alfeios', 'Eurotas', 'Haliacmon', 'Axios', 'Spercheios', 'Pineios'],
    range: ['Pindus', 'Taygetus', 'Parnon', 'Rhodope'],
    desert: [],
    sources: [
      'https://en.wikipedia.org/wiki/List_of_rivers_of_Greece',
      'https://en.wikipedia.org/wiki/List_of_mountains_in_Greece',
    ],
  },
  china: {
    river: ['Yellow', 'Yangtze', 'Xi', 'Huai', 'Jialing', 'Xiang', 'Gan', 'Tarim'],
    range: [
      'Kunlun Mountains',
      'Qinling',
      'Taihang Mountains',
      'Tian Shan',
      'Wuyi Mountains',
      'Nanling Mountains',
    ],
    desert: ['Gobi Desert', 'Taklamakan', 'Ordos Desert'],
  },
  ethiopia: {
    river: ['Blue Nile', 'Awash', 'Omo', 'Tekezé', 'Shebelle', 'Genale'],
    range: ['Ethiopian Highlands', 'Ahmar Mountains', 'Ogo Mountains'],
    desert: ['Danakil Desert', 'Chalbi Desert'],
  },
  ottomans: {
    river: ['Kızılırmak', 'Sakarya', 'Euphrates', 'Büyük Menderes', 'Maritsa', 'Ceyhan', 'Murat', 'Kelkit'],
    range: ['Taurus Mountains', 'Pontic Mountains', 'Balkan Mountains', 'Hejaz Mountains'],
    desert: ['Syrian Desert', 'An Nafud'],
  },
  france: {
    river: ['Seine', 'Loire', 'Garonne', 'Dordogne', 'Rhine', 'Meuse', 'Marne', 'Moselle'],
    range: ['Pyrenees', 'Vosges Mountains', 'Jura Mountains', 'Ardennes'],
    desert: [],
  },
  khmer: {
    river: ['Mekong', 'Tonlé Sap', 'Sreng', 'Srepok', 'Kong', 'Sen'],
    range: ['Dangrek Mountains', 'Cardamom Mountains', 'Elephant Mountains', 'Annamite Range'],
    desert: [],
    sources: ['https://en.wikipedia.org/wiki/Geography_of_Cambodia'],
  },
  maya: {
    river: ['Usumacinta', 'Motagua', 'Chixoy', 'Grijalva', 'Ula', 'Lempa'],
    range: ['Maya Mountains', 'Sierra Madre de Chiapas'],
    desert: [],
  },
  aztec: {
    river: ['Lerma', 'Balsas', 'Pánuco', 'Papaloapan', 'Moctezuma', 'Coatzacoalcos', 'Yaqui'],
    range: ['Sierra Madre Oriental', 'Sierra Madre Occidental', 'Sierra Madre del Sur'],
    desert: ['Chihuahuan Desert'],
  },
  korea: {
    river: ['Han', 'Nakdong', 'Taedong', 'Yalu', 'Tumen', 'Geum', 'Seomjin', 'Chongchon'],
    range: ['Taebaek Mountains', 'Sobaek Mountains', 'Hamgyong Mountains', 'Rangnim Mountains'],
    desert: [],
    sources: ['https://en.wikipedia.org/wiki/Geography_of_Korea'],
  },
  russia: {
    river: ['Volga', 'Don', 'Neva', 'Lena', 'Ob', 'Yenisey', 'Amur', 'Oka'],
    range: ['Ural Mountains', 'Caucasus Mountains', 'Altai Mountains', 'Stanovoy Range', 'Verkhoyansk Range'],
    desert: ['Kyzyl Kum', 'Betpak-Dala'],
  },
  brazil: {
    river: ['Amazon', 'São Francisco', 'Tocantins', 'Xingu', 'Madeira', 'Tapajós', 'Araguaia', 'Paraná'],
    range: ['Serra do Mar', 'Serra Geral', 'Serra Dourada', 'Serra do Espinho'],
    desert: [],
  },
  america: {
    river: ['Mississippi', 'Missouri', 'Ohio', 'Hudson', 'Columbia', 'Tennessee', 'Potomac', 'Snake'],
    range: [
      'Rocky Mountains',
      'Appalachian Mountains',
      'Cascade Range',
      'Blue Ridge Mountains',
      'Black Hills',
    ],
    desert: ['Sonoran Desert', 'Great Salt Lake Desert', 'Black Rock Desert', 'White Sands'],
  },
};

/** For a country that has run out of names of its own. Also from Natural Earth. */
export const SPARE_NAMES: Record<NamedKind, readonly string[]> = {
  river: [
    'Zambezi',
    'Orinoco',
    'Danube',
    'Congo',
    'Murray',
    'Mackenzie',
    'Orange',
    'Irrawaddy',
    'Vistula',
    'Darling',
    'Elbe',
    'Limpopo',
    'Magdalena',
    'Dnieper',
    'Salween',
    'Yukon',
    'Tagus',
    'Okavango',
    'Churchill',
    'Oder',
    'Kasai',
    'Fraser',
    'Chao Phraya',
    'Uruguay',
    'Volta',
    'Kama',
    'Douro',
    'Ubangi',
    'Nelson',
    'Waikato',
    'Rufiji',
    'Kapuas',
    'Dniester',
    'Saskatchewan',
    'Benue',
    'Burdekin',
    'Peace',
    'Vaal',
    'Tisza',
    'Sepik',
  ],
  range: [
    'Drakensberg',
    'Carpathian Mountains',
    'Atlas Mountains',
    'Great Dividing Range',
    'Scandinavian Mountains',
    'Hindu Kush',
    'Tibesti Mountains',
    'Brooks Range',
    'Karakoram',
    'Rwenzori Mountains',
    'Sudetes',
    'MacDonnell Ranges',
    'Barisan Mountains',
    'Cambrian Mountains',
    'Khangai Mountains',
    'Harz',
    'Flinders Ranges',
    'Mitumba Mountains',
    'Alaska Range',
    'Tatra Mountains',
  ],
  desert: [
    'Kalahari Desert',
    'Namib',
    'Great Victoria Desert',
    'Simpson Desert',
    'Great Sandy Desert',
    'Murzuq Desert',
    'Gibson Desert',
    'Wahiba Sands',
    'Tanami Desert',
    'Strzelecki Desert',
    'Erg Iguidi',
    'Grand Erg Occidental',
    'Calanshio Sand Sea',
    'Trarza',
  ],
};

export interface RealPlace {
  name: string;
  /** Points along it: latitude, longitude. */
  at: readonly (readonly [number, number])[];
}
/** On the Earth map the great landmarks keep their own names. Places are rounded from Natural Earth. */
export const REAL_PLACES: Record<NamedKind, readonly RealPlace[]> = {
  river: [
    {
      name: 'Nile',
      at: [
        [15, 33],
        [22, 31],
        [28, 31],
      ],
    },
    {
      name: 'Niger',
      at: [
        [12, -6],
        [14, 1],
        [8, 6],
      ],
    },
    {
      name: 'Congo',
      at: [
        [0, 18],
        [-5, 27],
      ],
    },
    { name: 'Zambezi', at: [[-16, 29]] },
    { name: 'Orange', at: [[-29, 23]] },
    {
      name: 'Danube',
      at: [
        [46, 19],
        [44, 27],
      ],
    },
    { name: 'Rhine', at: [[50, 8]] },
    { name: 'Dnieper', at: [[52, 31]] },
    {
      name: 'Volga',
      at: [
        [56, 44],
        [50, 46],
      ],
    },
    { name: 'Ob', at: [[61, 75]] },
    { name: 'Yenisey', at: [[61, 90]] },
    {
      name: 'Lena',
      at: [
        [60, 119],
        [68, 124],
      ],
    },
    { name: 'Amur', at: [[49, 131]] },
    {
      name: 'Yellow',
      at: [
        [38, 106],
        [35, 114],
      ],
    },
    {
      name: 'Yangtze',
      at: [
        [30, 112],
        [29, 104],
      ],
    },
    {
      name: 'Mekong',
      at: [
        [20, 102],
        [13, 106],
      ],
    },
    { name: 'Irrawaddy', at: [[20, 95]] },
    { name: 'Ganges', at: [[25, 85]] },
    {
      name: 'Indus',
      at: [
        [31, 71],
        [26, 68],
      ],
    },
    { name: 'Euphrates', at: [[34, 42]] },
    { name: 'Amu Darya', at: [[40, 62]] },
    {
      name: 'Mississippi',
      at: [
        [39, -91],
        [33, -91],
      ],
    },
    { name: 'Missouri', at: [[44, -100]] },
    { name: 'Colorado', at: [[36, -112]] },
    { name: 'Columbia', at: [[48, -119]] },
    { name: 'Mackenzie', at: [[61, -118]] },
    { name: 'Yukon', at: [[65, -151]] },
    { name: 'St. Lawrence', at: [[45, -75]] },
    { name: 'Rio Grande', at: [[30, -103]] },
    {
      name: 'Amazon',
      at: [
        [-4, -63],
        [-3, -56],
      ],
    },
    { name: 'Orinoco', at: [[8, -65]] },
    {
      name: 'Paraná',
      at: [
        [-24, -54],
        [-31, -60],
      ],
    },
    { name: 'São Francisco', at: [[-13, -43]] },
    { name: 'Murray', at: [[-35, 143]] },
  ],
  range: [
    {
      name: 'Rocky Mountains',
      at: [
        [58, -125],
        [51, -117],
        [46, -113],
        [40, -107],
        [35, -106],
      ],
    },
    {
      name: 'Andes',
      at: [
        [8, -73],
        [-3, -78],
        [-15, -71],
        [-24, -67],
        [-32, -70],
        [-46, -72],
      ],
    },
    {
      name: 'Alps',
      at: [
        [46, 7],
        [47, 13],
      ],
    },
    {
      name: 'Caucasus Mountains',
      at: [
        [43, 42],
        [41, 47],
      ],
    },
    { name: 'Elburz Mountains', at: [[36, 52]] },
    { name: 'Hindu Kush', at: [[36, 71]] },
    {
      name: 'Himalayas',
      at: [
        [33, 77],
        [30, 82],
        [28, 88],
        [28, 96],
      ],
    },
    {
      name: 'Tian Shan',
      at: [
        [42, 76],
        [43, 82],
      ],
    },
    { name: 'Altai Mountains', at: [[49, 88]] },
    {
      name: 'Ural Mountains',
      at: [
        [65, 60],
        [60, 59],
        [54, 58],
      ],
    },
    {
      name: 'Ethiopian Highlands',
      at: [
        [12, 38],
        [7, 38],
      ],
    },
  ],
  desert: [
    {
      name: 'Sahara',
      at: [
        [22, -9],
        [25, 0],
        [22, 10],
        [24, 20],
        [25, 29],
      ],
    },
    {
      name: 'Rub’ al Khali',
      at: [
        [18, 46],
        [20, 51],
        [24, 50],
      ],
    },
    {
      name: 'Syrian Desert',
      at: [
        [32, 40],
        [29, 42],
      ],
    },
    { name: 'Dasht-e Lut', at: [[32, 58]] },
    { name: 'Karakum Desert', at: [[40, 60]] },
    { name: 'Kyzyl Kum', at: [[43, 65]] },
    { name: 'Taklamakan', at: [[39, 83]] },
    {
      name: 'Gobi Desert',
      at: [
        [42, 98],
        [43, 106],
      ],
    },
    { name: 'Thar Desert', at: [[27, 72]] },
    { name: 'Great Sandy Desert', at: [[-20, 125]] },
    { name: 'Great Victoria Desert', at: [[-28, 128]] },
    { name: 'Kalahari Desert', at: [[-23, 21]] },
    { name: 'Namib', at: [[-22, 14]] },
    { name: 'Atacama Desert', at: [[-23, -69]] },
    {
      name: 'Sonoran Desert',
      at: [
        [31, -112],
        [35, -114],
      ],
    },
    { name: 'Chihuahuan Desert', at: [[29, -105]] },
  ],
};
