/**
 * The people who lead each country. The first two of a country are those it can begin with, and the rest can
 * follow. Every one of them really ruled, though a match does not keep to their own order or years.
 */
import type { MannerId } from '../bots/leaders.ts';
import type { CivId } from './civs.ts';
import type { Effects } from './effects.ts';
import type { Prowess } from './strengths.ts';

/** How many rulers each country has in a match, one after another. */
export const REIGNS = 4;
/** How many rulers can be chosen from, at the start and at each succession. */
export const CANDIDATES = 2;

export interface GiftDef {
  /** What it does in each quarter of the match. It grows, because everything a country makes does. */
  effects: readonly Effects[];
  prowess?: readonly Prowess[];
}
const each = <T>(values: readonly number[], of: (n: number) => T): T[] => values.map(of);

/** What a ruler can be good at. The rulers of one country are all good at different things. */
export const GIFTS = {
  learning: { effects: each([8, 9, 11, 14], (science) => ({ everywherePercent: { science } })) },
  wealth: { effects: each([12, 14, 17, 20], (gold) => ({ everywherePercent: { gold } })) },
  arts: { effects: each([12, 14, 17, 20], (culture) => ({ everywherePercent: { culture } })) },
  works: { effects: each([12, 13, 15, 18], (building) => ({ making: { building } })) },
  monuments: { effects: each([15, 18, 21, 25], (wonder) => ({ making: { wonder } })) },
  plenty: { effects: each([10, 12, 14, 16], (growth) => ({ growth })) },
  cheer: { effects: each([1, 1, 2, 2], (happiness) => ({ happiness })) },
  genius: { effects: each([25, 28, 32, 36], (people) => ({ people })) },
  trade: { effects: each([1, 2, 3, 4], (gold) => ({ routes: 1, abroad: { gold } })) },
  frontier: {
    effects: each([1, 1, 2, 3], (culture) => ({ borders: 20, everywhere: { culture } })),
  },
  host: {
    effects: each([2, 3, 4, 6], (freeUnits) => ({ freeUnits, making: { unit: 12 } })),
  },
  conquest: {
    effects: each([5, 5, 10, 10], (training) => ({ training })),
    prowess: each([4, 5, 6, 7], (attack) => ({ attack })),
  },
  bulwark: {
    effects: each([4, 6, 8, 10], (defence) => ({ defence })),
    prowess: each([6, 7, 8, 9], (home) => ({ home })),
  },
} as const satisfies Record<string, GiftDef>;
export type GiftId = keyof typeof GIFTS;

export interface RulerDef {
  civ: CivId;
  name: string;
  /** When they really ruled. */
  years: string;
  /** What they are good at, and what that is called after something they did. */
  gift: GiftId;
  title: string;
  /** What they prefer when a bot plays them. */
  manner: MannerId;
  /** States only what `sources` say. */
  story: string;
  sources: readonly string[];
}

const DEFS = {
  hatshepsut: {
    civ: 'egypt',
    name: 'Hatshepsut',
    years: 'about 1479–1458 BC',
    gift: 'trade',
    title: 'Voyage to Punt',
    manner: 'trader',
    story:
      'Hatshepsut ruled Egypt as pharaoh from about 1479 to 1458 BC. She sent an expedition to the Land of Punt that came home with 31 live myrrh trees.',
    sources: ['https://en.wikipedia.org/wiki/Hatshepsut'],
  },
  'ramesses-ii': {
    civ: 'egypt',
    name: 'Ramesses II',
    years: '1279–1213 BC',
    gift: 'monuments',
    title: 'Abu Simbel',
    manner: 'builder',
    story:
      'Ramesses II had a great temple cut into the rock at Abu Simbel. He fought the Hittites to a stalemate at Kadesh, and later made a treaty of peace with them that survives in both languages.',
    sources: ['https://en.wikipedia.org/wiki/Ramesses_II'],
  },
  'thutmose-iii': {
    civ: 'egypt',
    name: 'Thutmose III',
    years: '1479–1425 BC',
    gift: 'conquest',
    title: 'Sixteen Campaigns',
    manner: 'conqueror',
    story:
      'Thutmose III shared the throne with Hatshepsut for his first 22 years. As sole ruler he led at least 16 campaigns in 20 years, and Egypt’s empire reached from Syria to Upper Nubia.',
    sources: ['https://en.wikipedia.org/wiki/Thutmose_III'],
  },
  'amenhotep-iii': {
    civ: 'egypt',
    name: 'Amenhotep III',
    years: 'about 1388–1351 BC',
    gift: 'arts',
    title: 'Age of Splendour',
    manner: 'builder',
    story:
      'The reign of Amenhotep III was a time of prosperity, when Egypt’s art was at its height. Over 250 statues of him are known, among them the two Colossi of Memnon, about 18 metres tall.',
    sources: ['https://en.wikipedia.org/wiki/Amenhotep_III'],
  },
  cleopatra: {
    civ: 'egypt',
    name: 'Cleopatra',
    years: '51–30 BC',
    gift: 'cheer',
    title: 'The People’s Language',
    manner: 'trader',
    story:
      'Cleopatra was the last pharaoh of the Greek-speaking house of Ptolemy to hold real power. She was also the first of them known to have learned Egyptian, the language of her people.',
    sources: ['https://en.wikipedia.org/wiki/Cleopatra'],
  },
  augustus: {
    civ: 'rome',
    name: 'Augustus',
    years: '27 BC–AD 14',
    gift: 'cheer',
    title: 'Pax Romana',
    manner: 'settler',
    story:
      'Augustus became the first Roman emperor in 27 BC. His reign began the long Pax Romana and gave Rome a standing army, police and a fire service.',
    sources: ['https://en.wikipedia.org/wiki/Augustus'],
  },
  trajan: {
    civ: 'rome',
    name: 'Trajan',
    years: '98–117',
    gift: 'conquest',
    title: 'Conquest of Dacia',
    manner: 'conqueror',
    story:
      'Trajan fought two wars in Dacia and made it a province. The spoils helped to pay for food and schooling for poor children in Italy, and he built the largest forum in Rome.',
    sources: ['https://en.wikipedia.org/wiki/Trajan'],
  },
  hadrian: {
    civ: 'rome',
    name: 'Hadrian',
    years: '117–138',
    gift: 'bulwark',
    title: 'Hadrian’s Wall',
    manner: 'guardian',
    story:
      'Hadrian gave up Trajan’s conquests in the east for borders that could be defended. He visited almost every province, and in 122 began the wall that marked the northern edge of Britannia.',
    sources: ['https://en.wikipedia.org/wiki/Hadrian'],
  },
  'marcus-aurelius': {
    civ: 'rome',
    name: 'Marcus Aurelius',
    years: '161–180',
    gift: 'learning',
    title: 'Meditations',
    manner: 'scholar',
    story:
      'Marcus Aurelius was both an emperor and a Stoic philosopher. While on campaign he wrote notes in Greek to improve himself. They are now read all over the world as the Meditations.',
    sources: ['https://en.wikipedia.org/wiki/Marcus_Aurelius'],
  },
  constantine: {
    civ: 'rome',
    name: 'Constantine',
    years: '306–337',
    gift: 'wealth',
    title: 'The Gold Solidus',
    manner: 'trader',
    story:
      'Constantine agreed in 313 that Christians could worship freely, and made Byzantium his new city of Constantinople in 330. His gold coin, the solidus, stayed in use for centuries.',
    sources: ['https://en.wikipedia.org/wiki/Constantine_the_Great'],
  },
  'mansa-musa': {
    civ: 'mali',
    name: 'Mansa Musa',
    years: 'about 1312–1337',
    gift: 'wealth',
    title: 'Pilgrimage to Mecca',
    manner: 'trader',
    story:
      'Mansa Musa ruled the Mali Empire from about 1312 to 1337 and made a famous pilgrimage to Mecca in 1324. Historians still argue over where his capital stood; Niani is one candidate.',
    sources: ['https://en.wikipedia.org/wiki/Mali_Empire'],
  },
  sundiata: {
    civ: 'mali',
    name: 'Sundiata Keita',
    years: 'about 1235–1255',
    gift: 'host',
    title: 'Victory at Kirina',
    manner: 'conqueror',
    story:
      'Sundiata beat King Soumaoro Kanté of Sosso at Kirina in about 1235 and became the first mansa of Mali. Storytellers called griots have passed on the epic of his life ever since.',
    sources: ['https://en.wikipedia.org/wiki/Sundiata_Keita'],
  },
  'mansa-uli': {
    civ: 'mali',
    name: 'Mansa Uli',
    years: 'about 1255–1270',
    gift: 'genius',
    title: 'The Pilgrim King',
    manner: 'settler',
    story:
      'Uli was the son of Sundiata and followed him on the throne. He travelled to Mecca while Baibars ruled Egypt, and the historian Ibn Khaldun counted him among Mali’s greatest rulers.',
    sources: ['https://en.wikipedia.org/wiki/Uli_I_of_Mali'],
  },
  sakura: {
    civ: 'mali',
    name: 'Sakura',
    years: 'about 1285–1300',
    gift: 'trade',
    title: 'Caravans to the North',
    manner: 'conqueror',
    story:
      'Sakura was not of the ruling Keita family, and may once have been a slave. As mansa he expanded Mali and encouraged trade with the wider Muslim world. He was killed on the way home from Mecca.',
    sources: ['https://en.wikipedia.org/wiki/Sakura_(mansa)'],
  },
  sulayman: {
    civ: 'mali',
    name: 'Mansa Sulayman',
    years: 'about 1340–1359',
    gift: 'cheer',
    title: 'Safe Roads',
    manner: 'guardian',
    story:
      'Sulayman was the brother of Mansa Musa. The traveller Ibn Battuta came to his court in 1352. He found the king miserly, but praised a country so safe that nobody had to fear thieves.',
    sources: ['https://en.wikipedia.org/wiki/Sulayman_of_Mali'],
  },
  'tokugawa-ieyasu': {
    civ: 'japan',
    name: 'Tokugawa Ieyasu',
    years: '1603–1605',
    gift: 'bulwark',
    title: 'Peace of the Shoguns',
    manner: 'guardian',
    story:
      'Ieyasu seized power after the Battle of Sekigahara in 1600 and became shogun in 1603. The shogunate he founded lasted until 1868.',
    sources: ['https://en.wikipedia.org/wiki/Tokugawa_Ieyasu'],
  },
  suiko: {
    civ: 'japan',
    name: 'Empress Suiko',
    years: '593–628',
    gift: 'learning',
    title: 'Seventeen Articles',
    manner: 'scholar',
    story:
      'Suiko was the first woman to reign over Japan, by the traditional list. With Prince Shotoku as regent she recognised Buddhism, opened relations with China, and adopted the constitution of 604.',
    sources: ['https://en.wikipedia.org/wiki/Empress_Suiko'],
  },
  yoritomo: {
    civ: 'japan',
    name: 'Minamoto no Yoritomo',
    years: '1192–1199',
    gift: 'host',
    title: 'Stewards and Constables',
    manner: 'conqueror',
    story:
      'Yoritomo’s side defeated the Taira in 1185, and in 1192 he became the first shogun of Kamakura. He placed his own stewards and constables in the provinces, and warriors began to govern Japan.',
    sources: ['https://en.wikipedia.org/wiki/Minamoto_no_Yoritomo'],
  },
  hideyoshi: {
    civ: 'japan',
    name: 'Toyotomi Hideyoshi',
    years: '1585–1598',
    gift: 'wealth',
    title: 'The Great Survey',
    manner: 'settler',
    story:
      'Hideyoshi, the son of a peasant foot soldier, finished uniting Japan. He had the land surveyed for taxes and took the weapons of the peasants. His two invasions of Korea failed.',
    sources: ['https://en.wikipedia.org/wiki/Toyotomi_Hideyoshi'],
  },
  meiji: {
    civ: 'japan',
    name: 'Emperor Meiji',
    years: '1867–1912',
    gift: 'works',
    title: 'The Charter Oath',
    manner: 'builder',
    story:
      'In 1868 Meiji proclaimed the end of the shoguns’ rule, and the Charter Oath set out a new kind of government. By the time he died, industry had made Japan one of the great powers.',
    sources: ['https://en.wikipedia.org/wiki/Emperor_Meiji'],
  },
  pachacuti: {
    civ: 'inca',
    name: 'Pachacuti',
    years: '15th century',
    gift: 'works',
    title: 'Rebuilder of Cusco',
    manner: 'conqueror',
    story:
      'Pachacuti defended Cusco against the Chankas, took the throne in the 15th century and rebuilt the city. His conquests began an empire that spread across western South America.',
    sources: ['https://en.wikipedia.org/wiki/Pachacuti'],
  },
  'topa-inca': {
    civ: 'inca',
    name: 'Topa Inca Yupanqui',
    years: '1471–1493',
    gift: 'frontier',
    title: 'Beyond Chan Chan',
    manner: 'settler',
    story:
      'Topa Inca was the son of Pachacuti. He took Chan Chan, the capital of the rival Chimú on the northern coast, carried the empire into what is now Ecuador, and rebuilt Quito.',
    sources: ['https://en.wikipedia.org/wiki/Topa_Inca_Yupanqui'],
  },
  'viracocha-inca': {
    civ: 'inca',
    name: 'Viracocha Inca',
    years: 'about 1410–1438',
    gift: 'wealth',
    title: 'Lands to Keep',
    manner: 'trader',
    story:
      'Viracocha was the eighth ruler of Cusco. One early chronicle says that he was the first to govern the lands he conquered, where those before him had only raided them.',
    sources: ['https://en.wikipedia.org/wiki/Viracocha_Inca'],
  },
  'huayna-capac': {
    civ: 'inca',
    name: 'Huayna Capac',
    years: '1493–1527',
    gift: 'plenty',
    title: 'Full Storehouses',
    manner: 'builder',
    story:
      'Under Huayna Capac the empire was at its largest, about 3,500 km from north to south. He added many roads, with storehouses along them that could send food to people who were starving.',
    sources: ['https://en.wikipedia.org/wiki/Huayna_Capac'],
  },
  'manco-inca': {
    civ: 'inca',
    name: 'Manco Inca',
    years: '1533–1544',
    gift: 'bulwark',
    title: 'Last Stand at Vilcabamba',
    manner: 'guardian',
    story:
      'Manco Inca rose against the Spanish and besieged Cusco for ten months in 1536. He beat them at Ollantaytambo, then founded a free Inca state in Vilcabamba that lasted until 1572.',
    sources: ['https://en.wikipedia.org/wiki/Manco_Inca_Yupanqui'],
  },
  'elizabeth-i': {
    civ: 'england',
    name: 'Elizabeth I',
    years: '1558–1603',
    gift: 'bulwark',
    title: 'Against the Armada',
    manner: 'guardian',
    story:
      'Elizabeth reigned from 1558 to 1603. She never married, settled the Church of England under the crown and saw off the Spanish Armada in 1588.',
    sources: ['https://en.wikipedia.org/wiki/Elizabeth_I'],
  },
  alfred: {
    civ: 'england',
    name: 'Alfred the Great',
    years: '871–899',
    gift: 'learning',
    title: 'Books in English',
    manner: 'scholar',
    story:
      'Alfred defeated the Vikings at Edington in 878 and built a network of about 33 fortified towns. He founded a school at his court, and wanted the most necessary books put into English.',
    sources: ['https://en.wikipedia.org/wiki/Alfred_the_Great'],
  },
  'william-i': {
    civ: 'england',
    name: 'William the Conqueror',
    years: '1066–1087',
    gift: 'wealth',
    title: 'Domesday Book',
    manner: 'conqueror',
    story:
      'William of Normandy won the English crown at Hastings in 1066. Twenty years later his Domesday Book listed who held the land, county by county, and what it was worth.',
    sources: ['https://en.wikipedia.org/wiki/William_the_Conqueror'],
  },
  'henry-vii': {
    civ: 'england',
    name: 'Henry VII',
    years: '1485–1509',
    gift: 'trade',
    title: 'The Wool Trade',
    manner: 'trader',
    story:
      'Henry took the crown at Bosworth in 1485 and refilled an almost bankrupt treasury. His trade treaty of 1496 reopened the Netherlands to English merchants, and he supported the wool trade.',
    sources: ['https://en.wikipedia.org/wiki/Henry_VII_of_England'],
  },
  victoria: {
    civ: 'england',
    name: 'Victoria',
    years: '1837–1901',
    gift: 'works',
    title: 'Workshop of the World',
    manner: 'builder',
    story:
      'Victoria reigned for 63 years. In her time Britain became the leading industrial and trading nation, and railways carried goods and people faster than ever before.',
    sources: ['https://en.wikipedia.org/wiki/Victorian_era'],
  },
  cyrus: {
    civ: 'persia',
    name: 'Cyrus the Great',
    years: '550–530 BC',
    gift: 'cheer',
    title: 'Freedom for Captives',
    manner: 'conqueror',
    story:
      'Cyrus founded the Achaemenid Empire in 550 BC and took Sardis and Babylon. He governed through provinces called satrapies and freed the Jews held captive in Babylon.',
    sources: [
      'https://en.wikipedia.org/wiki/Achaemenid_Empire',
      'https://en.wikipedia.org/wiki/Cyrus_the_Great',
    ],
  },
  darius: {
    civ: 'persia',
    name: 'Darius the Great',
    years: '522–486 BC',
    gift: 'wealth',
    title: 'The Daric',
    manner: 'trader',
    story:
      'Darius gave the empire a coin of its own, the daric, and common weights and measures. He improved the Royal Road, built at Persepolis, and opened a canal between the Nile and the Red Sea.',
    sources: ['https://en.wikipedia.org/wiki/Darius_the_Great'],
  },
  'shapur-i': {
    civ: 'persia',
    name: 'Shapur I',
    years: '240–270',
    gift: 'conquest',
    title: 'Emperor in Chains',
    manner: 'conqueror',
    story:
      'Shapur fought three Roman emperors. In 260 he defeated Valerian and took him prisoner. Captured Romans built a dam for him near Shushtar, and he founded the city of Bishapur.',
    sources: ['https://en.wikipedia.org/wiki/Shapur_I'],
  },
  'khosrow-i': {
    civ: 'persia',
    name: 'Khosrow I',
    years: '531–579',
    gift: 'learning',
    title: 'Academy of Gondishapur',
    manner: 'scholar',
    story:
      'Khosrow gave shelter to philosophers after the schools of Athens were closed. He enlarged the academy of Gondishapur, and had Greek, Sanskrit and Syriac books put into Persian.',
    sources: ['https://en.wikipedia.org/wiki/Khosrow_I'],
  },
  abbas: {
    civ: 'persia',
    name: 'Abbas the Great',
    years: '1587–1629',
    gift: 'monuments',
    title: 'Splendour of Isfahan',
    manner: 'builder',
    story:
      'Abbas moved the capital to Isfahan in 1598 and gave it a great square, mosques and palaces. He paid a standing army of his own and made silk a business of the crown.',
    sources: ['https://en.wikipedia.org/wiki/Abbas_the_Great'],
  },
  ashoka: {
    civ: 'maurya',
    name: 'Ashoka',
    years: 'about 268–232 BC',
    gift: 'cheer',
    title: 'Path of Dhamma',
    manner: 'builder',
    story:
      'Ashoka came to the throne in about 268 BC. After a brutal war in Kalinga his edicts spoke of remorse, and he gave himself to dhamma, the path of right living.',
    sources: ['https://en.wikipedia.org/wiki/Ashoka', 'https://en.wikipedia.org/wiki/Maurya_Empire'],
  },
  chandragupta: {
    civ: 'maurya',
    name: 'Chandragupta Maurya',
    years: 'about 320–298 BC',
    gift: 'host',
    title: 'Five Hundred Elephants',
    manner: 'conqueror',
    story:
      'Chandragupta overthrew the Nanda kings and founded the Maurya Empire. In a treaty Seleucus gave up lands west of the Indus to him, and received 500 war elephants.',
    sources: ['https://en.wikipedia.org/wiki/Chandragupta_Maurya'],
  },
  bindusara: {
    civ: 'maurya',
    name: 'Bindusara',
    years: 'about 297–273 BC',
    gift: 'trade',
    title: 'Friends in the West',
    manner: 'trader',
    story:
      'Bindusara held together the empire his father had founded. A Greek ambassador lived at his court, and he is said to have asked King Antiochus for sweet wine, dried figs and a philosopher.',
    sources: ['https://en.wikipedia.org/wiki/Bindusara'],
  },
  dasharatha: {
    civ: 'maurya',
    name: 'Dasharatha Maurya',
    years: 'about 232–224 BC',
    gift: 'arts',
    title: 'The Nagarjuni Caves',
    manner: 'builder',
    story:
      'Dasharatha was a grandson of Ashoka. Soon after he came to the throne he gave three caves in the Nagarjuni Hills to the Ajivikas, a religious sect. The inscriptions can still be read.',
    sources: ['https://en.wikipedia.org/wiki/Dasharatha_Maurya'],
  },
  samprati: {
    civ: 'maurya',
    name: 'Samprati',
    years: 'about 224–215 BC',
    gift: 'frontier',
    title: 'The South Regained',
    manner: 'settler',
    story:
      'Samprati was a grandson of Ashoka. Jain texts, written much later, say that he won back lands in the south that had broken away, sent monks there and built a great many temples.',
    sources: ['https://en.wikipedia.org/wiki/Samprati'],
  },
  pericles: {
    civ: 'greece',
    name: 'Pericles',
    years: 'about 461–429 BC',
    gift: 'monuments',
    title: 'The Parthenon',
    manner: 'builder',
    story:
      'Pericles led Athens from about 461 to 429 BC. He began the building of the Parthenon and turned the Delian League into an Athenian empire.',
    sources: ['https://en.wikipedia.org/wiki/Pericles', 'https://en.wikipedia.org/wiki/Delian_League'],
  },
  alexander: {
    civ: 'greece',
    name: 'Alexander the Great',
    years: '336–323 BC',
    gift: 'conquest',
    title: 'Never Defeated',
    manner: 'conqueror',
    story:
      'Alexander of Macedon never lost a battle. By the age of 30 he ruled from Greece to Egypt and north-western India, and he founded more than twenty cities.',
    sources: ['https://en.wikipedia.org/wiki/Alexander_the_Great'],
  },
  solon: {
    civ: 'greece',
    name: 'Solon',
    years: 'leader in 594 BC',
    gift: 'cheer',
    title: 'Shaking Off of Burdens',
    manner: 'scholar',
    story:
      'Solon was given the task of calming Athens in about 594 BC. He cancelled debts secured on people and land, freed those enslaved for debt, and opened the assembly to all citizens.',
    sources: ['https://en.wikipedia.org/wiki/Solon'],
  },
  themistocles: {
    civ: 'greece',
    name: 'Themistocles',
    years: 'leader from 493 BC',
    gift: 'bulwark',
    title: 'Wooden Walls',
    manner: 'guardian',
    story:
      'Themistocles persuaded Athens to spend new silver on warships. In 480 BC he lured the Persian fleet into the straits of Salamis, and it was beaten. He also fortified the port of Piraeus.',
    sources: ['https://en.wikipedia.org/wiki/Themistocles'],
  },
  kapodistrias: {
    civ: 'greece',
    name: 'Ioannis Kapodistrias',
    years: '1828–1831',
    gift: 'plenty',
    title: 'The Guarded Potatoes',
    manner: 'settler',
    story:
      'Kapodistrias was the first governor of modern Greece. He founded schools and hospitals and brought in the potato. Legend says he had it guarded, so that people would want to steal it.',
    sources: ['https://en.wikipedia.org/wiki/Ioannis_Kapodistrias'],
  },
  taizong: {
    civ: 'china',
    name: 'Taizong of Tang',
    years: '626–649',
    gift: 'learning',
    title: 'Scholars in Office',
    manner: 'scholar',
    story:
      'Taizong helped his father found the Tang dynasty and reigned from 626 to 649. He widened the examinations for choosing officials, and later emperors were measured against him.',
    sources: [
      'https://en.wikipedia.org/wiki/Emperor_Taizong_of_Tang',
      'https://en.wikipedia.org/wiki/Tang_dynasty',
    ],
  },
  'qin-shi-huang': {
    civ: 'china',
    name: 'Qin Shi Huang',
    years: '221–210 BC',
    gift: 'works',
    title: 'One Measure for All',
    manner: 'conqueror',
    story:
      'Qin Shi Huang united China by 221 BC and took the new title of emperor. He set one standard for weights, coins, writing and even the width of axles, and built roads and canals.',
    sources: ['https://en.wikipedia.org/wiki/Qin_Shi_Huang'],
  },
  'wu-zetian': {
    civ: 'china',
    name: 'Wu Zetian',
    years: '690–705',
    gift: 'genius',
    title: 'Merit Before Birth',
    manner: 'builder',
    story:
      'Wu Zetian was the only woman to rule China as emperor. She opened the civil service examinations to commoners and used them to find officials from humbler families.',
    sources: ['https://en.wikipedia.org/wiki/Wu_Zetian'],
  },
  yongle: {
    civ: 'china',
    name: 'Yongle Emperor',
    years: '1402–1424',
    gift: 'trade',
    title: 'The Treasure Fleets',
    manner: 'trader',
    story:
      'Yongle sent Zheng He with a fleet of treasure ships as far as East Africa. He made Beijing his capital, had the Grand Canal rebuilt, and ordered a vast encyclopedia.',
    sources: ['https://en.wikipedia.org/wiki/Yongle_Emperor'],
  },
  kangxi: {
    civ: 'china',
    name: 'Kangxi Emperor',
    years: '1661–1722',
    gift: 'arts',
    title: 'The Great Dictionary',
    manner: 'guardian',
    story:
      'Kangxi reigned for 61 years, longer than anyone else in Chinese history. He put down a great revolt, made peace with Russia, and had a famous dictionary of Chinese characters compiled.',
    sources: ['https://en.wikipedia.org/wiki/Kangxi_Emperor'],
  },
  'menelik-ii': {
    civ: 'ethiopia',
    name: 'Menelik II',
    years: '1889–1913',
    gift: 'bulwark',
    title: 'Stand at Adwa',
    manner: 'guardian',
    story:
      'Menelik became emperor in 1889. In 1896 his army defeated Italy at Adwa and secured Ethiopia’s independence.',
    sources: ['https://en.wikipedia.org/wiki/Menelik_II'],
  },
  ezana: {
    civ: 'ethiopia',
    name: 'Ezana',
    years: 'about 320s–360',
    gift: 'trade',
    title: 'Coins with a Cross',
    manner: 'trader',
    story:
      'Ezana was the first king of Aksum to become a Christian, after his childhood tutor converted him. His coins, which once bore a disc and crescent, then showed a cross.',
    sources: ['https://en.wikipedia.org/wiki/Ezana_of_Axum'],
  },
  lalibela: {
    civ: 'ethiopia',
    name: 'Lalibela',
    years: '1181–1221',
    gift: 'monuments',
    title: 'Churches from the Rock',
    manner: 'builder',
    story:
      'Lalibela is credited with the churches cut out of solid rock in the town that now bears his name. There are eleven of them. A later legend says that angels helped him with the carving.',
    sources: ['https://en.wikipedia.org/wiki/Gebre_Meskel_Lalibela'],
  },
  'zara-yaqob': {
    civ: 'ethiopia',
    name: 'Zara Yaqob',
    years: '1434–1468',
    gift: 'learning',
    title: 'The Book of Light',
    manner: 'scholar',
    story:
      'Zara Yaqob wrote the Book of Light, which explains how he reformed the church. He sent delegates to a council in Florence, and defeated the sultan of Adal in 1445.',
    sources: ['https://en.wikipedia.org/wiki/Zara_Yaqob'],
  },
  'tewodros-ii': {
    civ: 'ethiopia',
    name: 'Tewodros II',
    years: '1855–1868',
    gift: 'host',
    title: 'A Standing Army',
    manner: 'conqueror',
    story:
      'Tewodros ended a long age of divided rule. In place of soldiers lent by local lords he set up a standing army. He died at Magdala in 1868 as British troops stormed it.',
    sources: ['https://en.wikipedia.org/wiki/Tewodros_II'],
  },
  suleiman: {
    civ: 'ottomans',
    name: 'Suleiman the Magnificent',
    years: '1520–1566',
    gift: 'cheer',
    title: 'One Code of Law',
    manner: 'conqueror',
    story:
      'Suleiman reigned from 1520 to 1566, longer than any other Ottoman sultan. He took Belgrade, Rhodes and Baghdad, gave the empire a single code of law and backed the architect Mimar Sinan.',
    sources: ['https://en.wikipedia.org/wiki/Suleiman_the_Magnificent'],
  },
  'mehmed-ii': {
    civ: 'ottomans',
    name: 'Mehmed II',
    years: '1444–1446 and 1451–1481',
    gift: 'genius',
    title: 'Scholars of Every Tongue',
    manner: 'builder',
    story:
      'Mehmed was 21 when he took Constantinople in 1453. He resettled the city with Muslims, Christians and Jews, gathered artists and scholars, and owned over 8,000 manuscripts.',
    sources: ['https://en.wikipedia.org/wiki/Mehmed_II'],
  },
  'osman-i': {
    civ: 'ottomans',
    name: 'Osman I',
    years: 'died 1323 or 1324',
    gift: 'frontier',
    title: 'From Small Beginnings',
    manner: 'settler',
    story:
      'Osman led a small principality in Anatolia that grew into the Ottoman Empire. He beat a Byzantine force at Bapheus in about 1301. Nothing written in his own reign tells us more.',
    sources: ['https://en.wikipedia.org/wiki/Osman_I'],
  },
  'selim-i': {
    civ: 'ottomans',
    name: 'Selim I',
    years: '1512–1520',
    gift: 'host',
    title: 'The Road to Cairo',
    manner: 'conqueror',
    story:
      'Selim reigned for only eight years, but his empire grew by about 70 percent. He defeated the Mamluks in two great battles and entered Cairo in 1517.',
    sources: ['https://en.wikipedia.org/wiki/Selim_I'],
  },
  'mahmud-ii': {
    civ: 'ottomans',
    name: 'Mahmud II',
    years: '1808–1839',
    gift: 'learning',
    title: 'The Age of Reform',
    manner: 'scholar',
    story:
      'Mahmud abolished the Janissaries, the old soldiers of the sultan, in 1826. He founded the first newspaper in Ottoman Turkish and new schools for officials, and made the fez official dress.',
    sources: ['https://en.wikipedia.org/wiki/Mahmud_II'],
  },
  'louis-xiv': {
    civ: 'france',
    name: 'Louis XIV',
    years: '1643–1715',
    gift: 'learning',
    title: 'Academy of Sciences',
    manner: 'scholar',
    story:
      'Louis became king in 1643 and reigned for 72 years. He ruled from Versailles, founded the French Academy of Sciences and had the Canal du Midi dug across the south.',
    sources: ['https://en.wikipedia.org/wiki/Louis_XIV', 'https://en.wikipedia.org/wiki/Canal_du_Midi'],
  },
  napoleon: {
    civ: 'france',
    name: 'Napoleon',
    years: '1804–1815',
    gift: 'host',
    title: 'The Grande Armée',
    manner: 'conqueror',
    story:
      'Napoleon crowned a career as a general by becoming emperor in 1804. He split his army into corps that could march apart and fight together, won at Austerlitz, and lost all at Waterloo.',
    sources: ['https://en.wikipedia.org/wiki/Napoleon'],
  },
  'philip-ii': {
    civ: 'france',
    name: 'Philip II Augustus',
    years: '1180–1223',
    gift: 'bulwark',
    title: 'The Wall of Paris',
    manner: 'guardian',
    story:
      'Philip won Normandy from King John of England by 1204 and beat a coalition at Bouvines in 1214. He paved the main streets of Paris, built a wall round it and began the Louvre as a fortress.',
    sources: ['https://en.wikipedia.org/wiki/Philip_II_of_France'],
  },
  'francis-i': {
    civ: 'france',
    name: 'Francis I',
    years: '1515–1547',
    gift: 'arts',
    title: 'Leonardo’s Host',
    manner: 'builder',
    story:
      'Francis brought Italian artists to France. Leonardo da Vinci spent his last years there, and the Mona Lisa stayed. The king began the castle of Chambord and opened his library to scholars.',
    sources: ['https://en.wikipedia.org/wiki/Francis_I_of_France'],
  },
  'henry-iv': {
    civ: 'france',
    name: 'Henry IV',
    years: '1589–1610',
    gift: 'plenty',
    title: 'Fields and Pastures',
    manner: 'settler',
    story:
      'Henry granted rights to Protestants in the Edict of Nantes in 1598. He had swamps drained and gave away 16,000 copies of a book on farming. The Pont Neuf, his bridge, still stands.',
    sources: ['https://en.wikipedia.org/wiki/Henry_IV_of_France'],
  },
  'jayavarman-vii': {
    civ: 'khmer',
    name: 'Jayavarman VII',
    years: 'from 1181',
    gift: 'plenty',
    title: '102 Hospitals',
    manner: 'builder',
    story:
      'Jayavarman came to power in 1181 and won Angkor back from the Cham. He built Angkor Thom, the Bayon and 102 hospitals.',
    sources: ['https://en.wikipedia.org/wiki/Khmer_Empire'],
  },
  'suryavarman-ii': {
    civ: 'khmer',
    name: 'Suryavarman II',
    years: '1113–1150',
    gift: 'monuments',
    title: 'Angkor Wat',
    manner: 'conqueror',
    story:
      'Suryavarman built Angkor Wat for the god Vishnu. It is the largest Hindu temple in the world, and seems to have been finished after his death. His wars against Dai Viet failed.',
    sources: ['https://en.wikipedia.org/wiki/Suryavarman_II'],
  },
  'jayavarman-ii': {
    civ: 'khmer',
    name: 'Jayavarman II',
    years: 'about 802–850',
    gift: 'frontier',
    title: 'King of Kings',
    manner: 'settler',
    story:
      'In 802 Jayavarman was proclaimed ruler over all other kings in a ceremony on Phnom Kulen. Historians count that day as the beginning of the age of Angkor.',
    sources: ['https://en.wikipedia.org/wiki/Jayavarman_II'],
  },
  'yasovarman-i': {
    civ: 'khmer',
    name: 'Yasovarman I',
    years: '889–910',
    gift: 'works',
    title: 'The East Baray',
    manner: 'scholar',
    story:
      'Yasovarman moved the capital to Angkor and dug a reservoir there with banks 7.5 km long. In his first year as king he built about 100 monasteries across the kingdom.',
    sources: ['https://en.wikipedia.org/wiki/Yasovarman_I'],
  },
  'suryavarman-i': {
    civ: 'khmer',
    name: 'Suryavarman I',
    years: 'about 1006–1050',
    gift: 'cheer',
    title: 'Oath of the Officials',
    manner: 'guardian',
    story:
      'Suryavarman won the throne after a long war. He called some 4,000 officials to his palace to swear loyalty to him, and began the temple of Preah Vihear and the West Baray.',
    sources: ['https://en.wikipedia.org/wiki/Suryavarman_I'],
  },
  pakal: {
    civ: 'maya',
    name: "K'inich Janaab Pakal",
    years: '615–683',
    gift: 'arts',
    title: 'Temple of the Inscriptions',
    manner: 'builder',
    story:
      'Pakal became ruler of Palenque in 615, aged 12, and reigned for 68 years. His carved tomb lay hidden inside the Temple of the Inscriptions until 1952.',
    sources: [
      'https://en.wikipedia.org/wiki/K%CA%BCinich_Janaab%CA%BC_Pakal',
      'https://en.wikipedia.org/wiki/Maya_civilization',
    ],
  },
  jasaw: {
    civ: 'maya',
    name: 'Jasaw Chan K’awiil I',
    years: '682–734',
    gift: 'conquest',
    title: 'Fall of a Rival',
    manner: 'conqueror',
    story:
      'Jasaw became ruler of Tikal in 682. In 695 he defeated Calakmul, the city that had humbled Tikal again and again. The tall pyramid now called Temple I became his tomb.',
    sources: [
      'https://en.wikipedia.org/wiki/Jasaw_Chan_K%CA%BCawiil_I',
      'https://en.wikipedia.org/wiki/Yuknoom_Ch%CA%BCeen_II',
    ],
  },
  yuknoom: {
    civ: 'maya',
    name: 'Yuknoom the Great',
    years: '636–686',
    gift: 'trade',
    title: 'A Web of Allies',
    manner: 'trader',
    story:
      'Yuknoom ruled from Calakmul for about fifty years. Dos Pilas, Cancuen and Caracol were among the cities bound to him, and he defeated Tikal in 657 and again in 677.',
    sources: ['https://en.wikipedia.org/wiki/Yuknoom_Ch%CA%BCeen_II'],
  },
  'lady-six-sky': {
    civ: 'maya',
    name: 'Lady Six Sky',
    years: '682–741',
    gift: 'plenty',
    title: 'A New Dynasty',
    manner: 'settler',
    story:
      'Lady Six Sky came from Dos Pilas to Naranjo in 682 to found a new dynasty, and ruled there. Her son became king at about five years old, and she governed for him.',
    sources: ['https://en.wikipedia.org/wiki/Lady_Six_Sky'],
  },
  uaxaclajuun: {
    civ: 'maya',
    name: 'Uaxaclajuun Ub’aah K’awiil',
    years: '695–738',
    gift: 'monuments',
    title: 'Carvers of Copán',
    manner: 'builder',
    story:
      'No ruler of Copán did more for the arts. Under him sculptors carved deep, flowing figures in stone, and a grand ball court was opened in 738. That year he was captured and killed.',
    sources: ['https://en.wikipedia.org/wiki/Uaxaclajuun_Ub%CA%BCaah_K%CA%BCawiil'],
  },
  'moctezuma-i': {
    civ: 'aztec',
    name: 'Moctezuma I',
    years: '1440–1468',
    gift: 'learning',
    title: 'A School in Every Neighbourhood',
    manner: 'conqueror',
    story:
      'Moctezuma ruled from 1440 to 1468 and pushed the empire towards the Gulf of Mexico and into Oaxaca. Under his laws every neighbourhood had a school.',
    sources: ['https://en.wikipedia.org/wiki/Aztec_Empire'],
  },
  ahuitzotl: {
    civ: 'aztec',
    name: 'Ahuitzotl',
    years: '1486–1502',
    gift: 'conquest',
    title: 'Twice the Empire',
    manner: 'conqueror',
    story:
      'Ahuitzotl more than doubled the lands under Aztec rule, which came to reach the west of Guatemala. In 1487 he oversaw the enlargement of the Great Temple of Tenochtitlan.',
    sources: ['https://en.wikipedia.org/wiki/Ahuitzotl'],
  },
  itzcoatl: {
    civ: 'aztec',
    name: 'Itzcoatl',
    years: '1427–1440',
    gift: 'host',
    title: 'The Triple Alliance',
    manner: 'settler',
    story:
      'Itzcoatl freed Tenochtitlan from the rule of Azcapotzalco. With Texcoco and Tlacopan he then formed the Triple Alliance, from which the Aztec Empire grew.',
    sources: ['https://en.wikipedia.org/wiki/Itzcoatl'],
  },
  nezahualcoyotl: {
    civ: 'aztec',
    name: 'Nezahualcoyotl',
    years: '1431–1472',
    gift: 'works',
    title: 'The Great Dike',
    manner: 'scholar',
    story:
      'Nezahualcoyotl ruled Texcoco, an ally of Tenochtitlan. He built a dike about 16 km long to protect the island city from floods. Poems said to be his are still taught.',
    sources: ['https://en.wikipedia.org/wiki/Nezahualcoyotl_(tlatoani)'],
  },
  axayacatl: {
    civ: 'aztec',
    name: 'Axayacatl',
    years: '1469–1481',
    gift: 'arts',
    title: 'Songs of the King',
    manner: 'builder',
    story:
      'Axayacatl took the neighbouring city of Tlatelolco in 1473. Three years later the Tarascans dealt him the worst defeat the Aztecs had known, and he wrote a lament about it.',
    sources: ['https://en.wikipedia.org/wiki/Axayacatl'],
  },
  sejong: {
    civ: 'korea',
    name: 'Sejong the Great',
    years: '1418–1450',
    gift: 'learning',
    title: 'A New Alphabet',
    manner: 'scholar',
    story:
      'Sejong reigned from 1418 to 1450 and is credited with creating Hangul, the Korean alphabet. He also revived the Hall of Worthies, a government research body, and cut the land tax.',
    sources: ['https://en.wikipedia.org/wiki/Sejong_the_Great'],
  },
  seondeok: {
    civ: 'korea',
    name: 'Queen Seondeok',
    years: '632–647',
    gift: 'monuments',
    title: 'Tower of the Stars',
    manner: 'builder',
    story:
      'Seondeok was the first queen to rule Silla. She had the observatory of Cheomseongdae built, now the oldest in East Asia, and a pagoda of nine storeys.',
    sources: ['https://en.wikipedia.org/wiki/Queen_Seondeok_of_Silla'],
  },
  gwanggaeto: {
    civ: 'korea',
    name: 'Gwanggaeto the Great',
    years: '391–412',
    gift: 'conquest',
    title: 'Sixty-Four Walled Cities',
    manner: 'conqueror',
    story:
      'Gwanggaeto ruled Goguryeo, in the north of Korea and beyond. He is said to have taken 64 walled cities and 1,400 villages. His son raised a great stone in his memory in 414.',
    sources: ['https://en.wikipedia.org/wiki/Gwanggaeto_the_Great'],
  },
  'wang-geon': {
    civ: 'korea',
    name: 'Taejo of Goryeo',
    years: '918–943',
    gift: 'cheer',
    title: 'Three Kingdoms, One Country',
    manner: 'guardian',
    story:
      'Taejo, born Wang Geon, had united Korea’s three kingdoms by 936. He tied local leaders to him by marrying their daughters. The name Korea comes from his kingdom, Goryeo.',
    sources: ['https://en.wikipedia.org/wiki/Taejo_of_Goryeo'],
  },
  jeongjo: {
    civ: 'korea',
    name: 'Jeongjo',
    years: '1776–1800',
    gift: 'trade',
    title: 'Open Markets',
    manner: 'trader',
    story:
      'Jeongjo founded a royal library to bring talented people to his court. A law of 1791 let anyone sell goods at market. He also built the fortress of Hwaseong at Suwon.',
    sources: ['https://en.wikipedia.org/wiki/Jeongjo_of_Joseon'],
  },
  catherine: {
    civ: 'russia',
    name: 'Catherine the Great',
    years: '1762–1796',
    gift: 'arts',
    title: 'The Hermitage',
    manner: 'settler',
    story:
      'Catherine overthrew her husband in 1762 and reigned until 1796. She founded new cities in the south, began the Hermitage collection and was inoculated against smallpox to promote it.',
    sources: ['https://en.wikipedia.org/wiki/Catherine_the_Great'],
  },
  peter: {
    civ: 'russia',
    name: 'Peter the Great',
    years: '1682–1725',
    gift: 'host',
    title: 'Birth of a Navy',
    manner: 'conqueror',
    story:
      'Peter travelled through Western Europe under a false name to learn and to seek allies. He founded the Russian navy, and in 1703 Saint Petersburg, which he made his capital.',
    sources: ['https://en.wikipedia.org/wiki/Peter_the_Great'],
  },
  'ivan-iii': {
    civ: 'russia',
    name: 'Ivan III',
    years: '1462–1505',
    gift: 'frontier',
    title: 'Gathering the Lands',
    manner: 'guardian',
    story:
      'Ivan brought Novgorod and Tver under Moscow. After a stand-off on the river Ugra in 1480 he owed nothing more to the Golden Horde. Italian architects rebuilt the Kremlin for him.',
    sources: ['https://en.wikipedia.org/wiki/Ivan_III_of_Russia'],
  },
  'elizabeth-petrovna': {
    civ: 'russia',
    name: 'Elizabeth of Russia',
    years: '1741–1762',
    gift: 'learning',
    title: 'University of Moscow',
    manner: 'scholar',
    story:
      'Elizabeth, a daughter of Peter the Great, signed the decree that founded the University of Moscow in 1755. She vowed never to sign a death sentence, and is said to have kept her word.',
    sources: ['https://en.wikipedia.org/wiki/Elizabeth_of_Russia'],
  },
  'alexander-ii': {
    civ: 'russia',
    name: 'Alexander II',
    years: '1855–1881',
    gift: 'cheer',
    title: 'Freeing the Serfs',
    manner: 'builder',
    story:
      'Alexander freed the serfs in 1861. His reforms of 1864 brought juries, open courts and local councils. In 1881 revolutionaries killed him with a bomb.',
    sources: ['https://en.wikipedia.org/wiki/Alexander_II_of_Russia'],
  },
  'pedro-ii': {
    civ: 'brazil',
    name: 'Pedro II',
    years: '1831–1889',
    gift: 'learning',
    title: 'Friend of Science',
    manner: 'scholar',
    story:
      'Pedro was emperor of Brazil from 1831 to 1889 and a supporter of science and schools. Slavery was abolished in 1888, near the end of his reign.',
    sources: [
      'https://en.wikipedia.org/wiki/Pedro_II_of_Brazil',
      'https://en.wikipedia.org/wiki/Empire_of_Brazil',
    ],
  },
  'pedro-i': {
    civ: 'brazil',
    name: 'Pedro I',
    years: '1822–1831',
    gift: 'bulwark',
    title: 'War of Independence',
    manner: 'guardian',
    story:
      'Pedro was the son of Portugal’s king, but on 7 September 1822 he declared Brazil independent. By early 1824 the last troops loyal to Portugal had given up, and Brazil had a constitution.',
    sources: ['https://en.wikipedia.org/wiki/Pedro_I_of_Brazil'],
  },
  'john-vi': {
    civ: 'brazil',
    name: 'John VI',
    years: '1808–1821',
    gift: 'trade',
    title: 'Open Ports',
    manner: 'trader',
    story:
      'John moved Portugal’s court to Brazil to escape Napoleon. In 1808 he opened its ports to friendly nations. He founded a national bank and the botanical garden of Rio de Janeiro.',
    sources: ['https://en.wikipedia.org/wiki/John_VI_of_Portugal'],
  },
  isabel: {
    civ: 'brazil',
    name: 'Princess Isabel',
    years: 'regent 1871–1888',
    gift: 'cheer',
    title: 'The Golden Law',
    manner: 'builder',
    story:
      'Isabel was heir to the throne and governed three times while her father, Pedro II, was away. On 13 May 1888 she signed the Golden Law, which ended slavery in Brazil.',
    sources: ['https://en.wikipedia.org/wiki/Isabel,_Princess_Imperial_of_Brazil'],
  },
  'rodrigues-alves': {
    civ: 'brazil',
    name: 'Rodrigues Alves',
    years: '1902–1906',
    gift: 'works',
    title: 'A New Rio',
    manner: 'settler',
    story:
      'While Rodrigues Alves was president, Rio de Janeiro was rebuilt and Oswaldo Cruz drove out yellow fever. Poor families lost their homes, and forced vaccination led to a revolt.',
    sources: ['https://en.wikipedia.org/wiki/Rodrigues_Alves'],
  },
  lincoln: {
    civ: 'america',
    name: 'Abraham Lincoln',
    years: '1861–1865',
    gift: 'cheer',
    title: 'Emancipation',
    manner: 'settler',
    story:
      'Lincoln was president from 1861 until his murder in 1865. He led the country through civil war, issued the Emancipation Proclamation and promoted the amendment that abolished slavery.',
    sources: ['https://en.wikipedia.org/wiki/Abraham_Lincoln'],
  },
  washington: {
    civ: 'america',
    name: 'George Washington',
    years: '1789–1797',
    gift: 'bulwark',
    title: 'First in War',
    manner: 'guardian',
    story:
      'Washington led the army that won independence, then became the first president. He kept out of Europe’s wars. He held many people as slaves, and in his will provided for their freedom.',
    sources: ['https://en.wikipedia.org/wiki/George_Washington'],
  },
  jefferson: {
    civ: 'america',
    name: 'Thomas Jefferson',
    years: '1801–1809',
    gift: 'frontier',
    title: 'The Louisiana Purchase',
    manner: 'settler',
    story:
      'In 1803 Jefferson’s government bought a claim to 828,000 square miles from France, almost doubling the country. The Native peoples who lived there were not asked.',
    sources: ['https://en.wikipedia.org/wiki/Louisiana_Purchase'],
  },
  grant: {
    civ: 'america',
    name: 'Ulysses S. Grant',
    years: '1869–1877',
    gift: 'arts',
    title: 'The First National Park',
    manner: 'builder',
    story:
      'Grant signed the law that made Yellowstone the first national park in 1872. He also used new laws, and the new Department of Justice, to break the power of the Ku Klux Klan.',
    sources: ['https://en.wikipedia.org/wiki/Ulysses_S._Grant'],
  },
  'theodore-roosevelt': {
    civ: 'america',
    name: 'Theodore Roosevelt',
    years: '1901–1909',
    gift: 'trade',
    title: 'The Panama Canal',
    manner: 'conqueror',
    story:
      'Roosevelt began work on the Panama Canal and put about 230 million acres of land under protection. He won the Nobel Peace Prize for helping to end a war between Russia and Japan.',
    sources: ['https://en.wikipedia.org/wiki/Theodore_Roosevelt'],
  },
} as const satisfies Record<string, RulerDef>;

export type RulerId = keyof typeof DEFS;
export const RULERS: Record<RulerId, RulerDef> = DEFS;
export const RULER_IDS = Object.keys(DEFS) as RulerId[];
export const isRuler = (v: unknown): v is RulerId => typeof v === 'string' && Object.hasOwn(DEFS, v);

export const rulersOf = (civ: CivId): RulerId[] => RULER_IDS.filter((id) => RULERS[id].civ === civ);
/** Those a country can begin a match with. */
export const foundersOf = (civ: CivId): RulerId[] => rulersOf(civ).slice(0, CANDIDATES);
