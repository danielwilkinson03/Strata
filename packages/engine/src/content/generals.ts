/**
 * Real commanders from the history of each country. A new general is one of them, so every country has at least
 * as many as it can have at once. None of them is still alive, and none is also a great person or a ruler in
 * the game. Every `story` states only what its `sources` say.
 */
import type { CivId } from './civs.ts';
import { wiki } from './effects.ts';

export interface GeneralDef {
  name: string;
  civ: CivId;
  /** The era of the game that fits their own time best. */
  era: number;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  horemheb: {
    name: 'Horemheb',
    civ: 'egypt',
    era: 0,
    story:
      'Horemheb led the armies of Egypt under Tutankhamun and Ay, then became pharaoh himself, around 1319 BC. He brought order back to the country and reformed its courts.',
    sources: wiki('Horemheb'),
  },
  baybars: {
    name: 'Baybars',
    civ: 'egypt',
    era: 2,
    story:
      'Baybars rose from slavery to rule Egypt and Syria from 1260 to 1277. In 1260 he led the vanguard at Ain Jalut, where the Mamluks beat the Mongols.',
    sources: wiki('Baybars'),
  },
  'ibrahim-pasha': {
    name: 'Ibrahim Pasha',
    civ: 'egypt',
    era: 4,
    story:
      'Ibrahim Pasha led the armies of his father, Muhammad Ali, in Arabia, Greece and Syria. In 1839 he beat the Ottomans at Nezib.',
    sources: wiki('Ibrahim_Pasha_of_Egypt'),
  },
  scipio: {
    name: 'Scipio Africanus',
    civ: 'rome',
    era: 1,
    story:
      'Scipio took command in Spain in 210 BC, during the Second Punic War. In 202 BC he defeated Hannibal at Zama, which earned him the name Africanus.',
    sources: wiki('Scipio_Africanus'),
  },
  agrippa: {
    name: 'Marcus Agrippa',
    civ: 'rome',
    era: 1,
    story:
      'Agrippa won the sea battles of Mylae and Naulochus in 36 BC. His victory at Actium in 31 BC made Octavian, later called Augustus, the master of Rome.',
    sources: wiki('Marcus_Vipsanius_Agrippa'),
  },
  belisarius: {
    name: 'Belisarius',
    civ: 'rome',
    era: 2,
    story:
      'Belisarius served the eastern Roman emperor Justinian. In 533 and 534 he conquered the Vandal Kingdom in North Africa and took its king prisoner.',
    sources: wiki('Belisarius'),
  },
  sundiata: {
    name: 'Sundiata Keita',
    civ: 'mali',
    era: 2,
    story:
      'Around 1235 Sundiata Keita defeated King Soumaoro Kanté of Sosso at Kirina. He became the first Mansa of the Mali Empire.',
    sources: wiki('Sundiata_Keita'),
  },
  tiramakhan: {
    name: 'Tiramakhan Traore',
    civ: 'mali',
    era: 2,
    story:
      'Oral history tells that Tiramakhan Traore, a general of Sundiata Keita, marched west around 1235 and founded Kaabu.',
    sources: wiki('Tiramakhan_Traore'),
  },
  samori: {
    name: 'Samori Ture',
    civ: 'mali',
    era: 4,
    story:
      'Samori Ture built an empire across parts of today’s Guinea, Mali and their neighbours. He held out against the French from 1882 until they caught him in 1898.',
    sources: wiki('Samori_Ture'),
  },
  yoshitsune: {
    name: 'Minamoto no Yoshitsune',
    civ: 'japan',
    era: 2,
    story:
      'Yoshitsune fought for the Minamoto in the Genpei War of 1180 to 1185. His victory at Dan-no-ura in 1185 ended the power of the Taira.',
    sources: wiki('Minamoto_no_Yoshitsune'),
  },
  nobunaga: {
    name: 'Oda Nobunaga',
    civ: 'japan',
    era: 3,
    story:
      'Nobunaga surprised and beat Imagawa Yoshimoto at Okehazama in 1560. At Nagashino in 1575 his soldiers used firearms against the Takeda.',
    sources: wiki('Oda_Nobunaga'),
  },
  saigo: {
    name: 'Saigō Takamori',
    civ: 'japan',
    era: 4,
    story:
      'Saigō led imperial forces in the Boshin War and arranged the surrender of Edo Castle in 1868. He died in 1877, leading the Satsuma Rebellion.',
    sources: wiki('Saig%C5%8D_Takamori'),
  },
  quizquiz: {
    name: 'Quizquiz',
    civ: 'inca',
    era: 3,
    story:
      'Quizquiz served Huayna Capac and then Atahualpa. In 1532 he and Chalcuchimac captured Atahualpa’s rival Huáscar at Quipaipan and took Cuzco.',
    sources: wiki('Quizquiz'),
  },
  ruminawi: {
    name: 'Rumiñawi',
    civ: 'inca',
    era: 3,
    story:
      'After the death of Atahualpa in 1533, Rumiñawi led the resistance against the Spanish conquest of Quito. The Spanish executed him in 1535.',
    sources: wiki('Rumi%C3%B1awi_(Inca_warrior)'),
  },
  'tupac-amaru': {
    name: 'Túpac Amaru II',
    civ: 'inca',
    era: 4,
    story:
      'In November 1780 Túpac Amaru II began a great rebellion in the Andes against Spanish rule. He was captured and executed in Cusco in 1781.',
    sources: wiki('T%C3%BApac_Amaru_II'),
  },
  'black-prince': {
    name: 'Edward the Black Prince',
    civ: 'england',
    era: 2,
    story:
      'Edward commanded the vanguard at Crécy in 1346. Ten years later, at Poitiers, he captured King John II of France.',
    sources: wiki('Edward_the_Black_Prince'),
  },
  marlborough: {
    name: 'Duke of Marlborough',
    civ: 'england',
    era: 3,
    story:
      'John Churchill, Duke of Marlborough, was commissioned in 1667. He won his most famous victory at Blenheim in 1704, in the War of the Spanish Succession.',
    sources: wiki('John_Churchill,_1st_Duke_of_Marlborough'),
  },
  wellington: {
    name: 'Duke of Wellington',
    civ: 'england',
    era: 4,
    story:
      'Arthur Wellesley, Duke of Wellington, joined the army in 1787. In 1815 he and the Prussians under Blücher defeated Napoleon at Waterloo.',
    sources: wiki('Arthur_Wellesley,_1st_Duke_of_Wellington'),
  },
  surena: {
    name: 'Surena',
    civ: 'persia',
    era: 1,
    story:
      'Surena was a commander of the Parthians. In 53 BC, at Carrhae, his forces beat a larger Roman army under Crassus.',
    sources: wiki('Surena'),
  },
  bahram: {
    name: 'Bahram Chobin',
    civ: 'persia',
    era: 2,
    story:
      'In 588 Bahram Chobin was sent to Khorasan to stop an invasion from the east. The next year he retook Balkh and beat the Turks beyond the Oxus.',
    sources: wiki('Bahram_Chobin'),
  },
  'nader-shah': {
    name: 'Nader Shah',
    civ: 'persia',
    era: 3,
    story:
      'Nader began his rise by retaking Mashhad in 1726. As shah he invaded India, and defeated the Mughals at Karnal in 1739.',
    sources: wiki('Nader_Shah'),
  },
  chandragupta: {
    name: 'Chandragupta Maurya',
    civ: 'maurya',
    era: 1,
    story:
      'Chandragupta overthrew the Nanda dynasty and founded the Maurya Empire around 320 BC. Around 305 BC he gained land from Seleucus I.',
    sources: wiki('Chandragupta_Maurya'),
  },
  bajirao: {
    name: 'Bajirao I',
    civ: 'maurya',
    era: 3,
    story:
      'Bajirao was Peshwa of the Marathas from 1720 to 1740. He is best known for the Palkhed campaign, in which he defeated the Nizam of Hyderabad in 1728.',
    sources: wiki('Bajirao_I'),
  },
  lakshmibai: {
    name: 'Rani Lakshmibai',
    civ: 'maurya',
    era: 4,
    story:
      'Lakshmibai, the Rani of Jhansi, led her state in the Indian Rebellion of 1857. She died in battle against the British at Gwalior in 1858.',
    sources: wiki('Rani_of_Jhansi'),
  },
  miltiades: {
    name: 'Miltiades',
    civ: 'greece',
    era: 1,
    story:
      'Miltiades was one of the generals of Athens in 490 BC. He pressed for an attack on the Persians at Marathon, and the Greeks won.',
    sources: wiki('Miltiades'),
  },
  epaminondas: {
    name: 'Epaminondas',
    civ: 'greece',
    era: 1,
    story:
      'Epaminondas of Thebes beat the Spartan army at Leuctra in 371 BC. He died at the Battle of Mantinea in 362 BC.',
    sources: wiki('Epaminondas'),
  },
  kolokotronis: {
    name: 'Theodoros Kolokotronis',
    civ: 'greece',
    era: 4,
    story:
      'Kolokotronis was a commander in the Greek War of Independence. In August 1822 his fighters trapped and beat an Ottoman army at Dervenakia.',
    sources: wiki('Theodoros_Kolokotronis'),
  },
  'han-xin': {
    name: 'Han Xin',
    civ: 'china',
    era: 1,
    story:
      'Han Xin served Liu Bang, the first emperor of the Han. In 204 BC, at Jingxing, he won with a river at his back against a far larger army.',
    sources: wiki('Han_Xin'),
  },
  'yue-fei': {
    name: 'Yue Fei',
    civ: 'china',
    era: 2,
    story:
      'Yue Fei led armies of the Song against the Jin dynasty. He was put to death on a false charge in 1142, and is remembered as a national hero.',
    sources: wiki('Yue_Fei'),
  },
  'qi-jiguang': {
    name: 'Qi Jiguang',
    civ: 'china',
    era: 3,
    story:
      'From 1553 Qi Jiguang led Ming forces against pirates on the coast of China. He also strengthened the Great Wall and wrote handbooks for soldiers.',
    sources: wiki('Qi_Jiguang'),
  },
  'amda-seyon': {
    name: 'Amda Seyon I',
    civ: 'ethiopia',
    era: 2,
    story:
      'Amda Seyon was Emperor of Ethiopia from 1314 to 1344. His campaigns made the empire much larger, and a chronicle tells of his victories.',
    sources: wiki('Amda_Seyon_I'),
  },
  alula: {
    name: 'Ras Alula',
    civ: 'ethiopia',
    era: 4,
    story:
      'Ras Alula served Emperor Yohannes IV and fought at Gundet and Gura in 1875 and 1876. In 1887 he destroyed an Italian column at Dogali.',
    sources: wiki('Ras_Alula'),
  },
  'abebe-aregai': {
    name: 'Abebe Aregai',
    civ: 'ethiopia',
    era: 5,
    story:
      'Abebe Aregai led resistance fighters in Menz during the Italian occupation. He became Minister of War in 1941 and Prime Minister in 1957.',
    sources: wiki('Abebe_Aregai'),
  },
  evrenos: {
    name: 'Evrenos Bey',
    civ: 'ottomans',
    era: 2,
    story:
      'Evrenos commanded on the Ottoman frontier in the Balkans. He fought at Kosovo in 1389 and at Nicopolis in 1396, and took Corinth in 1397.',
    sources: wiki('Evrenos'),
  },
  'pargali-ibrahim': {
    name: 'Pargalı Ibrahim Pasha',
    civ: 'ottomans',
    era: 3,
    story:
      'Ibrahim Pasha was the first grand vizier whom Suleiman appointed, and served from 1523 to 1536. In 1527 he put down a rebellion.',
    sources: wiki('Pargal%C4%B1_Ibrahim_Pasha'),
  },
  'osman-nuri': {
    name: 'Osman Nuri Pasha',
    civ: 'ottomans',
    era: 4,
    story:
      'In 1877 Osman Nuri held the town of Plevna for about five months against stronger Russian and Romanian forces.',
    sources: wiki('Osman_Nuri_Pasha'),
  },
  'du-guesclin': {
    name: 'Bertrand du Guesclin',
    civ: 'france',
    era: 2,
    story:
      'Du Guesclin was Constable of France from 1370, in the Hundred Years’ War. He avoided pitched battles where he could.',
    sources: wiki('Bertrand_du_Guesclin'),
  },
  turenne: {
    name: 'Viscount of Turenne',
    civ: 'france',
    era: 3,
    story:
      'Turenne became Marshal of France in 1643. He won the Battle of the Dunes in 1658, and was killed by a cannonball in 1675.',
    sources: wiki('Henri_de_La_Tour_d%27Auvergne,_Viscount_of_Turenne'),
  },
  napoleon: {
    name: 'Napoleon Bonaparte',
    civ: 'france',
    era: 4,
    story:
      'Napoleon began as an artillery officer and made his name at Toulon in 1793. He won at Austerlitz in 1805 and lost at Waterloo in 1815.',
    sources: wiki('Napoleon'),
  },
  'jayavarman-ii': {
    name: 'Jayavarman II',
    civ: 'khmer',
    era: 2,
    story:
      'Jayavarman II brought local rulers across Cambodia under him. In 802 he was proclaimed king on Phnom Kulen, which began the Khmer Empire.',
    sources: wiki('Jayavarman_II'),
  },
  'suryavarman-ii': {
    name: 'Suryavarman II',
    civ: 'khmer',
    era: 2,
    story:
      'Suryavarman II ruled from 1113 to about 1150 and built Angkor Wat. In 1145 he sacked Vijaya, the capital of Champa.',
    sources: wiki('Suryavarman_II'),
  },
  'ponhea-yat': {
    name: 'Ponhea Yat',
    civ: 'khmer',
    era: 3,
    story:
      'Ponhea Yat was the last king of the Khmer Empire. He moved the capital from Angkor to what is now Phnom Penh.',
    sources: wiki('Ponhea_Yat'),
  },
  'siyaj-kak': {
    name: 'Siyaj K’ak’',
    civ: 'maya',
    era: 1,
    story:
      'Siyaj K’ak’, whose name means “Fire is Born”, was a warlord who may have come from Teotihuacan. In 378 he conquered Tikal.',
    sources: wiki('Siyaj_K%CA%BCak%CA%BC'),
  },
  yuknoom: {
    name: 'Yuknoom Ch’een II',
    civ: 'maya',
    era: 2,
    story: 'Yuknoom Ch’een II ruled Calakmul from 636 to about 686. In 657 he defeated its rival Tikal.',
    sources: wiki('Yuknoom_Ch%CA%BCeen_II'),
  },
  'tecun-uman': {
    name: 'Tecun Uman',
    civ: 'maya',
    era: 3,
    story:
      'Legend tells that Tecun Uman of the K’iche’ Maya fell in 1524, fighting the Spanish under Pedro de Alvarado. Historians debate whether that was his name.',
    sources: wiki('Tecun_Uman'),
  },
  tlacaelel: {
    name: 'Tlacaelel',
    civ: 'aztec',
    era: 2,
    story:
      'Tlacaelel was the chief adviser of four Aztec rulers, from the late 1420s until he died in 1487, and the main architect of their alliance of three cities.',
    sources: wiki('Tlacaelel'),
  },
  ahuitzotl: {
    name: 'Ahuitzotl',
    civ: 'aztec',
    era: 3,
    story:
      'Ahuitzotl more than doubled the lands under Aztec rule, as far as western Guatemala. He also enlarged the Templo Mayor, in 1487.',
    sources: wiki('Ahuitzotl'),
  },
  cuitlahuac: {
    name: 'Cuitláhuac',
    civ: 'aztec',
    era: 3,
    story:
      'Cuitláhuac led the Aztecs against the Spanish after the death of Moctezuma II. He ruled for 80 days in 1520 and probably died of smallpox.',
    sources: wiki('Cuitl%C3%A1huac'),
  },
  'eulji-mundeok': {
    name: 'Eulji Mundeok',
    civ: 'korea',
    era: 2,
    story:
      'Eulji Mundeok defended Goguryeo against the Sui dynasty of China with feigned retreats and ambushes. He won his greatest victory at Salsu in 612.',
    sources: wiki('%C5%AClchi_Mund%C5%8Fk'),
  },
  'gang-gam-chan': {
    name: 'Gang Gam-chan',
    civ: 'korea',
    era: 2,
    story:
      'Gang Gam-chan, an official of Goryeo, took command in 1018 at the age of seventy-one. In 1019 he defeated the Khitan army at Gwiju.',
    sources: wiki('Gang_Gam-chan'),
  },
  'gwon-yul': {
    name: 'Gwon Yul',
    civ: 'korea',
    era: 3,
    story:
      'Gwon Yul was a senior commander against the Japanese invasions of Korea. In 1593 about 2,800 of his troops threw back a far larger army at Haengju.',
    sources: wiki('Gwon_Yul'),
  },
  nevsky: {
    name: 'Alexander Nevsky',
    civ: 'russia',
    era: 2,
    story:
      'Alexander beat Swedish invaders on the Neva in 1240, which gave him his name. In 1242 he defeated German crusaders in the Battle on the Ice.',
    sources: wiki('Alexander_Nevsky'),
  },
  suvorov: {
    name: 'Alexander Suvorov',
    civ: 'russia',
    era: 4,
    story:
      'Suvorov joined the army in 1745 and never lost a major battle. He won at Rymnik and Izmail, and crossed the Alps in 1799.',
    sources: wiki('Alexander_Suvorov'),
  },
  rokossovsky: {
    name: 'Konstantin Rokossovsky',
    civ: 'russia',
    era: 5,
    story:
      'Rokossovsky commanded fronts at Moscow, Stalingrad and Kursk. In 1944 he argued for two breakthroughs instead of one in Operation Bagration, and got his way.',
    sources: wiki('Konstantin_Rokossovsky'),
  },
  caxias: {
    name: 'Duke of Caxias',
    civ: 'brazil',
    era: 4,
    story:
      'Luís Alves de Lima e Silva, Duke of Caxias, led Brazilian forces in the Platine War and the Paraguayan War. He is the patron of the Brazilian army.',
    sources: wiki('Lu%C3%ADs_Alves_de_Lima_e_Silva,_Duke_of_Caxias'),
  },
  osorio: {
    name: 'Manuel Luís Osório',
    civ: 'brazil',
    era: 4,
    story:
      'Osório joined the army in 1823, at the age of fifteen. In 1866 he commanded the Brazilian centre at Tuyutí, the largest battle in South American history.',
    sources: wiki('Manuel_Lu%C3%ADs_Os%C3%B3rio,_Marquis_of_Erval'),
  },
  mascarenhas: {
    name: 'Mascarenhas de Morais',
    civ: 'brazil',
    era: 5,
    story:
      'Mascarenhas de Morais commanded the Brazilian Expeditionary Force in Italy, from June 1944 until the enemy surrendered there in May 1945.',
    sources: wiki('Mascarenhas_de_Morais'),
  },
  washington: {
    name: 'George Washington',
    civ: 'america',
    era: 4,
    story:
      'Washington led the Continental Army from 1775 to 1783. In 1781 he and his French allies won the decisive victory at Yorktown.',
    sources: wiki('George_Washington'),
  },
  grant: {
    name: 'Ulysses S. Grant',
    civ: 'america',
    era: 4,
    story:
      'Grant won at Fort Donelson in 1862 and took Vicksburg in 1863. In April 1865 Lee surrendered to him at Appomattox.',
    sources: wiki('Ulysses_S._Grant'),
  },
  patton: {
    name: 'George S. Patton',
    civ: 'america',
    era: 5,
    story:
      'Patton took Messina in 1943 with the Seventh Army. In 1944 he led the Third Army across France, and it relieved Bastogne that December.',
    sources: wiki('George_S._Patton'),
  },
} as const satisfies Record<string, GeneralDef>;

export type GeneralId = keyof typeof DEFS;
export const GENERALS: Record<GeneralId, GeneralDef> = DEFS;
export const GENERAL_IDS = Object.keys(DEFS) as GeneralId[];
export const generalsFrom = (civ: CivId): GeneralId[] => GENERAL_IDS.filter((id) => GENERALS[id].civ === civ);
