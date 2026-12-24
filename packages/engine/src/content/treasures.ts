/**
 * Treasures for museums: real artifacts found in the ground, and works great artists made. There is one of
 * each in a match. Every `story` states only what its `sources` say.
 */
import { wiki } from './effects.ts';

export const AGES = {
  ancient: 'Ancient',
  classical: 'Classical',
  medieval: 'Medieval',
  modern: 'Modern',
} as const;
export type Age = keyof typeof AGES;

export interface TreasureDef {
  name: string;
  /** Three from the same age in one city make a collection. */
  age: Age;
  /** Dug up, or made by a great artist. */
  kind: 'artifact' | 'work';
  story: string;
  sources: readonly string[];
}

const DEFS = {
  'venus-of-willendorf': {
    name: 'Venus of Willendorf',
    age: 'ancient',
    kind: 'artifact',
    story:
      'This limestone figure of a woman is 11 cm tall, about 30,000 years old and was once coloured with red ochre. It was found in Austria in 1908 and is kept in Vienna.',
    sources: wiki('Venus_of_Willendorf'),
  },
  'narmer-palette': {
    name: 'Narmer Palette',
    age: 'ancient',
    kind: 'artifact',
    story:
      'Carved around 3200 to 3000 BC, this ceremonial palette shows King Narmer, perhaps uniting Upper and Lower Egypt. It was dug up at Hierakonpolis in 1897 to 1898 and is kept in Cairo.',
    sources: wiki('Narmer_Palette'),
  },
  'standard-of-ur': {
    name: 'Standard of Ur',
    age: 'ancient',
    kind: 'artifact',
    story:
      'This decorated box from about 2550 BC shows a war on one side and a banquet in peacetime on the other. Leonard Woolley found it in the Royal Cemetery at Ur in the 1920s.',
    sources: wiki('Standard_of_Ur'),
  },
  'dancing-girl': {
    name: 'Dancing Girl of Mohenjo-daro',
    age: 'ancient',
    kind: 'artifact',
    story:
      'This bronze figure is only 10.5 cm tall and about 4,000 years old. Ernest Mackay dug it up at Mohenjo-daro in 1926, and it is now in the National Museum in New Delhi.',
    sources: wiki('Dancing_Girl_(prehistoric_sculpture)'),
  },
  'phaistos-disc': {
    name: 'Phaistos Disc',
    age: 'ancient',
    kind: 'artifact',
    story:
      'This clay disc from Crete was made in the second millennium BC and carries 45 different stamped signs. Luigi Pernier found it at Phaistos in 1908, and nobody has been able to read it.',
    sources: wiki('Phaistos_Disc'),
  },
  'nebra-sky-disc': {
    name: 'Nebra Sky Disc',
    age: 'ancient',
    kind: 'artifact',
    story:
      'This bronze disc, about 30 cm wide, was made around 1800 to 1600 BC. Gold shapes on it show the Moon and stars. It was found on a hill near Nebra in Germany in 1999.',
    sources: wiki('Nebra_sky_disc'),
  },
  'mask-of-tutankhamun': {
    name: 'Mask of Tutankhamun',
    age: 'ancient',
    kind: 'artifact',
    story:
      'This gold mask of about 1323 BC weighs just over 10 kg. Howard Carter’s team uncovered it in the young pharaoh’s tomb in the Valley of the Kings in 1925. It is on show near Cairo.',
    sources: wiki('Mask_of_Tutankhamun'),
  },
  'olmec-heads': {
    name: 'Olmec Colossal Head',
    age: 'ancient',
    kind: 'artifact',
    story:
      'Seventeen of these basalt heads are known, some of them 3,000 years old. The largest stands 3.4 m tall, and the stone came from mountains as much as 150 km away.',
    sources: wiki('Olmec_colossal_heads'),
  },
  'cyrus-cylinder': {
    name: 'Cyrus Cylinder',
    age: 'classical',
    kind: 'artifact',
    story:
      'This baked clay cylinder of about 539 to 530 BC praises the Persian king Cyrus the Great. Hormuzd Rassam found it in Babylon in 1879, and it is now in the British Museum.',
    sources: wiki('Cyrus_Cylinder'),
  },
  'sword-of-goujian': {
    name: 'Sword of Goujian',
    age: 'classical',
    kind: 'artifact',
    story:
      'This bronze sword was made for King Goujian of Yue in the early 5th century BC. It was found in a tomb in Hubei, China, in 1965, almost untarnished and still sharp.',
    sources: wiki('Sword_of_Goujian'),
  },
  'terracotta-warrior': {
    name: 'Terracotta Warrior',
    age: 'classical',
    kind: 'artifact',
    story:
      'This clay soldier guarded the tomb of Qin Shi Huang, buried in 210 to 209 BC. Farmers digging a well found the army in 1974. No two faces are the same, and all were once painted.',
    sources: wiki('Terracotta_Army'),
  },
  'rosetta-stone': {
    name: 'Rosetta Stone',
    age: 'classical',
    kind: 'artifact',
    story:
      'This slab carries one decree of 196 BC in hieroglyphs, Demotic script and Greek. It was found near Rosetta in Egypt in 1799 and is on display in the British Museum.',
    sources: wiki('Rosetta_Stone'),
  },
  'antikythera-mechanism': {
    name: 'Antikythera Mechanism',
    age: 'classical',
    kind: 'artifact',
    story:
      'This hand-powered Greek device of the 2nd century BC predicted eclipses and the positions of the planets. It is often called the first computer. It was found in a shipwreck in 1901.',
    sources: wiki('Antikythera_mechanism'),
  },
  'dead-sea-scrolls': {
    name: 'Dead Sea Scrolls',
    age: 'classical',
    kind: 'artifact',
    story:
      'Bedouin shepherds and archaeologists found these manuscripts in caves at Qumran between 1946 and 1956. There are 981 of them, written from about the 3rd century BC to the 1st century AD.',
    sources: wiki('Dead_Sea_Scrolls'),
  },
  'gundestrup-cauldron': {
    name: 'Gundestrup Cauldron',
    age: 'classical',
    kind: 'artifact',
    story:
      'This large silver vessel shows gods, animals and people in raised, partly gilded panels. It was found taken apart in a Danish peat bog in 1891 and is about 2,000 years old.',
    sources: wiki('Gundestrup_cauldron'),
  },
  'vindolanda-tablets': {
    name: 'Vindolanda Tablets',
    age: 'classical',
    kind: 'artifact',
    story:
      'These thin wooden tablets carry ink letters from a Roman fort in northern England, first found in 1973. One of about AD 100 invites a friend to a birthday party.',
    sources: wiki('Vindolanda_tablets'),
  },
  'sutton-hoo-helmet': {
    name: 'Sutton Hoo Helmet',
    age: 'medieval',
    kind: 'artifact',
    story:
      'This decorated Anglo-Saxon helmet was buried with a ship in Suffolk around 620 to 625. It was found in 1939 as hundreds of rusted pieces and put back together, twice.',
    sources: wiki('Sutton_Hoo_helmet'),
  },
  'silla-crown': {
    name: 'Gold Crown of Silla',
    age: 'medieval',
    kind: 'artifact',
    story:
      'The early kings of Silla in Korea had gold crowns shaped like trees and antlers and hung with jade. They date from about the 4th to 6th centuries, and most were dug up in Gyeongju.',
    sources: wiki('Crowns_of_Silla'),
  },
  'staffordshire-hoard': {
    name: 'Staffordshire Hoard',
    age: 'medieval',
    kind: 'artifact',
    story:
      'Terry Herbert found this gold and silver with a metal detector in 2009. Buried around 650 to 675, it has almost 4,600 items and fragments, most of them connected with war.',
    sources: wiki('Staffordshire_Hoard'),
  },
  'helgo-buddha': {
    name: 'Helgö Buddha',
    age: 'medieval',
    kind: 'artifact',
    story:
      'This small statue of the Buddha was made in northern India in the 6th century. In the 1950s it was dug up on Helgö, an island in a Swedish lake, along with finds from Ireland and Egypt.',
    sources: wiki('Helg%C3%B6'),
  },
  'oseberg-ship': {
    name: 'Oseberg Ship',
    age: 'medieval',
    kind: 'artifact',
    story:
      'This Viking ship was buried in a mound near Tønsberg in Norway in the year 834, with two women of high rank. It was dug up in 1904 and 1905 and is kept in Oslo.',
    sources: wiki('Oseberg_Ship'),
  },
  'lewis-chessmen': {
    name: 'Lewis Chessmen',
    age: 'medieval',
    kind: 'artifact',
    story:
      'These chess pieces of the 12th century are mostly carved from walrus ivory. They were found on the Isle of Lewis in Scotland in 1831 and are now in London and Edinburgh.',
    sources: wiki('Lewis_chessmen'),
  },
  'golden-rhinoceros': {
    name: 'Golden Rhinoceros of Mapungubwe',
    age: 'medieval',
    kind: 'artifact',
    story:
      'This small rhinoceros of wood and gold comes from the kingdom of Mapungubwe (1220 to 1300) in southern Africa. It was found on a royal grave in 1932 and is kept in Pretoria.',
    sources: wiki('Golden_Rhinoceros_of_Mapungubwe'),
  },
  'muisca-raft': {
    name: 'Muisca Raft',
    age: 'medieval',
    kind: 'artifact',
    story:
      'This raft of gold, silver and copper was made between 1295 and 1410 and found in a cave in Colombia in 1969. It is often linked to the ceremony behind the legend of El Dorado.',
    sources: wiki('Muisca_raft'),
  },
  'exaltation-of-inanna': {
    name: 'The Exaltation of Inanna',
    age: 'ancient',
    kind: 'work',
    story:
      'This Sumerian poem to the goddess Inanna is told by Enheduanna in exile. The copies we have were made about six centuries after her time, and scholars debate whether she wrote it.',
    sources: wiki('Enheduanna'),
  },
  aeneid: {
    name: 'Aeneid',
    age: 'classical',
    kind: 'work',
    story:
      'This Latin epic of 9,896 lines in twelve books was written from 29 to 19 BC. Aeneas flees the fall of Troy and reaches Italy, where he becomes an ancestor of the Romans.',
    sources: wiki('Aeneid'),
  },
  'tale-of-genji': {
    name: 'The Tale of Genji',
    age: 'medieval',
    kind: 'work',
    story:
      'Finished by about 1021, this story of 54 chapters is often called one of the first novels. It became a model for later Japanese literature.',
    sources: wiki('The_Tale_of_Genji'),
  },
  'travelers-among-mountains': {
    name: 'Travelers Among Mountains and Streams',
    age: 'medieval',
    kind: 'work',
    story:
      'This hanging scroll of ink on silk, about two metres tall, shows how small people are beside a mountain. It is in the National Palace Museum in Taipei.',
    sources: wiki('Fan_Kuan'),
  },
  'mona-lisa': {
    name: 'Mona Lisa',
    age: 'modern',
    kind: 'work',
    story:
      'Leonardo began this portrait, traditionally said to be of Lisa del Giocondo, around 1503. It was stolen from the Louvre in Paris in 1911, recovered, and hangs there today.',
    sources: wiki('Mona_Lisa'),
  },
  hamlet: {
    name: 'Hamlet',
    age: 'modern',
    kind: 'work',
    story:
      'Shakespeare wrote Hamlet between 1599 and 1601. A prince seeks revenge on the uncle who murdered his father. It is his longest play and can take more than four hours to stage.',
    sources: wiki('Hamlet'),
  },
  'great-wave': {
    name: 'The Great Wave off Kanagawa',
    age: 'modern',
    kind: 'work',
    story:
      'This woodblock print of 1831 shows three boats under a towering wave, with Mount Fuji far behind. About 113 of the first prints are known to survive.',
    sources: wiki('The_Great_Wave_off_Kanagawa'),
  },
  'ninth-symphony': {
    name: 'Symphony No. 9',
    age: 'modern',
    kind: 'work',
    story:
      'First played in Vienna on 7 May 1824, this symphony ends with a choir singing Schiller’s Ode to Joy. That tune became the Anthem of Europe in 1972.',
    sources: wiki('Symphony_No._9_(Beethoven)'),
  },
  'starry-night': {
    name: 'The Starry Night',
    age: 'modern',
    kind: 'work',
    story:
      'Van Gogh painted this in June 1889 at an asylum near Saint-Rémy in France. It shows the view from his window before sunrise, with a village he imagined. It hangs in New York.',
    sources: wiki('The_Starry_Night'),
  },
  'two-fridas': {
    name: 'The Two Fridas',
    age: 'modern',
    kind: 'work',
    story:
      'In this double self-portrait of 1939, two Fridas sit side by side, one in a European dress and one in a Tehuana dress from Mexico. It hangs in Mexico City.',
    sources: wiki('The_Two_Fridas'),
  },
  'seven-samurai': {
    name: 'Seven Samurai',
    age: 'modern',
    kind: 'work',
    story:
      'In Kurosawa’s film of 1954, a village of peasants hires seven samurai to fight off bandits. It is often called one of the greatest films ever made and inspired The Magnificent Seven.',
    sources: wiki('Seven_Samurai'),
  },
  'pata-pata': {
    name: 'Pata Pata',
    age: 'modern',
    kind: 'work',
    story:
      'Makeba first recorded this dance song in the 1950s with her group, the Skylarks. Her new version of 1967 reached number 12 in the United States. The title means touch touch in Xhosa.',
    sources: wiki('Pata_Pata'),
  },
} as const satisfies Record<string, TreasureDef>;

export type TreasureId = keyof typeof DEFS;
export const TREASURES: Record<TreasureId, TreasureDef> = DEFS;
export const TREASURE_IDS = Object.keys(DEFS) as TreasureId[];
export const ARTIFACT_IDS = TREASURE_IDS.filter((t) => TREASURES[t].kind === 'artifact');
