/**
 * Great people from real history. Each can join one country in a match. None of them is still alive. Every
 * `story` states only what its `sources` say.
 */
import { wiki } from './effects.ts';
import type { SpecialistId } from './specialists.ts';
import type { YieldKey, Yields } from './terrain.ts';
import type { TreasureId } from './treasures.ts';

export type PersonKind = 'scientist' | 'engineer' | 'merchant' | 'artist' | 'commander';
export interface PersonKindDef {
  name: string;
  plural: string;
  /** Citizens in this job bring one closer. Commanders come from won battles and military schools instead. */
  job?: SpecialistId;
  /** For good, in the city where they settle. */
  settle: {
    yields?: Partial<Yields>;
    percent?: Partial<Record<YieldKey, number>>;
    defence?: number;
  };
}
export const PERSON_KINDS: Record<PersonKind, PersonKindDef> = {
  scientist: {
    name: 'Scientist',
    plural: 'Scientists',
    job: 'scholar',
    settle: { yields: { science: 4 }, percent: { science: 10 } },
  },
  engineer: {
    name: 'Engineer',
    plural: 'Engineers',
    job: 'engineer',
    settle: { yields: { production: 4 }, percent: { production: 10 } },
  },
  merchant: {
    name: 'Merchant',
    plural: 'Merchants',
    job: 'merchant',
    settle: { yields: { gold: 6 }, percent: { gold: 10 } },
  },
  artist: {
    name: 'Artist',
    plural: 'Artists',
    job: 'artist',
    settle: { yields: { culture: 4 }, percent: { culture: 10 } },
  },
  commander: {
    name: 'Commander',
    plural: 'Commanders',
    settle: { yields: { production: 2 }, defence: 20 },
  },
};
export const PERSON_KIND_IDS = Object.keys(PERSON_KINDS) as PersonKind[];

export interface PersonDef {
  name: string;
  kind: PersonKind;
  era: number;
  /** Artists only: what they can make for a museum. */
  work?: TreasureId;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  euclid: {
    name: 'Euclid',
    kind: 'scientist',
    era: 1,
    story:
      'Around 300 BC Euclid, a Greek mathematician who probably worked in Alexandria, built geometry up from a few simple rules. His Elements led the subject until the early 19th century.',
    sources: wiki('Euclid'),
  },
  'zhang-heng': {
    name: 'Zhang Heng',
    kind: 'scientist',
    era: 1,
    story:
      'Zhang Heng (AD 78 to 139), a scientist and statesman of Han China, made the first instrument to detect earthquakes and show their direction. He also catalogued about 2,500 stars.',
    sources: wiki('Zhang_Heng'),
  },
  'al-khwarizmi': {
    name: 'al-Khwarizmi',
    kind: 'scientist',
    era: 2,
    story:
      'Al-Khwarizmi worked at the House of Wisdom in Baghdad around 820. The word algebra comes from the title of one of his books, and the word algorithm from his own name.',
    sources: wiki('Al-Khwarizmi'),
  },
  'ibn-al-haytham': {
    name: 'Ibn al-Haytham',
    kind: 'scientist',
    era: 2,
    story:
      'Ibn al-Haytham, born in what is now Iraq around 965, is called the father of modern optics. His Book of Optics argued that we see because light enters the eye.',
    sources: wiki('Ibn_al-Haytham'),
  },
  galileo: {
    name: 'Galileo Galilei',
    kind: 'scientist',
    era: 3,
    story:
      'With his telescope, Galileo found the four largest moons of Jupiter in 1610. In 1633 the Inquisition tried him for his views and held him under house arrest for the rest of his life.',
    sources: wiki('Galileo_Galilei'),
  },
  newton: {
    name: 'Isaac Newton',
    kind: 'scientist',
    era: 3,
    story:
      'His Principia, published in 1687, set out the laws of motion and of gravity. Newton also studied light, built the first reflecting telescope and helped develop calculus.',
    sources: wiki('Isaac_Newton'),
  },
  darwin: {
    name: 'Charles Darwin',
    kind: 'scientist',
    era: 4,
    story:
      'Darwin sailed round the world on HMS Beagle from 1831 to 1836. On the Origin of Species, published in 1859, argued that species share ancestors and change through natural selection.',
    sources: wiki('Charles_Darwin'),
  },
  curie: {
    name: 'Marie Curie',
    kind: 'scientist',
    era: 5,
    story:
      'Born in Warsaw in 1867, Marie Curie discovered polonium and radium with her husband Pierre. She won Nobel Prizes in both physics, in 1903, and chemistry, in 1911.',
    sources: wiki('Marie_Curie'),
  },
  'chien-shiung-wu': {
    name: 'Chien-Shiung Wu',
    kind: 'scientist',
    era: 6,
    story:
      'Her experiment of 1956 and 1957 showed that nature can tell left from right in some particle decays. Two colleagues won the Nobel Prize for the idea, but Wu was left out.',
    sources: wiki('Chien-Shiung_Wu'),
  },
  'vera-rubin': {
    name: 'Vera Rubin',
    kind: 'scientist',
    era: 7,
    story:
      'The American astronomer Vera Rubin (1928 to 2016) found that galaxies turn too fast for the matter we can see. Her work is key evidence for dark matter, and an observatory in Chile bears her name.',
    sources: wiki('Vera_Rubin'),
  },
  imhotep: {
    name: 'Imhotep',
    kind: 'engineer',
    era: 0,
    story:
      'Imhotep served King Djoser of Egypt in the 27th century BC and is credited with designing his step pyramid at Saqqara. Long after his death he was worshipped as a god of healing.',
    sources: wiki('Imhotep'),
  },
  archimedes: {
    name: 'Archimedes',
    kind: 'engineer',
    era: 1,
    story:
      'Archimedes of Syracuse (about 287 to 212 BC) worked out the area of a circle and the volume of a sphere, and designed screw pumps and pulleys. He was killed in the Roman siege of his city.',
    sources: wiki('Archimedes'),
  },
  'al-jazari': {
    name: 'Ismail al-Jazari',
    kind: 'engineer',
    era: 2,
    story:
      'In 1206 al-Jazari finished his book of ingenious mechanical devices. It describes 50 machines and how to build them, among them water clocks and devices for raising water.',
    sources: wiki('Ismail_al-Jazari'),
  },
  brunelleschi: {
    name: 'Filippo Brunelleschi',
    kind: 'engineer',
    era: 3,
    story:
      'Brunelleschi designed the dome of Florence Cathedral, built from 1420 to 1436 as two shells without buttresses. He is also credited with working out the rules of perspective.',
    sources: wiki('Filippo_Brunelleschi'),
  },
  sinan: {
    name: 'Mimar Sinan',
    kind: 'engineer',
    era: 3,
    story:
      'Sinan was chief architect to three Ottoman sultans and is credited with more than 300 major buildings. The Selimiye Mosque in Edirne is considered his masterpiece.',
    sources: wiki('Mimar_Sinan'),
  },
  watt: {
    name: 'James Watt',
    kind: 'engineer',
    era: 4,
    story:
      'The Scottish engineer James Watt (1736 to 1819) gave the steam engine a separate condenser, which made it far more efficient. The unit of power, the watt, is named after him.',
    sources: wiki('James_Watt'),
  },
  brunel: {
    name: 'Isambard Kingdom Brunel',
    kind: 'engineer',
    era: 4,
    story:
      'Brunel (1806 to 1859) built the Great Western Railway from London to Bristol. He also designed the Clifton Suspension Bridge and three great steamships, among them the SS Great Britain.',
    sources: wiki('Isambard_Kingdom_Brunel'),
  },
  tesla: {
    name: 'Nikola Tesla',
    kind: 'engineer',
    era: 5,
    story:
      'Tesla, born in 1856, helped shape the alternating current that supplies homes today. Westinghouse licensed his motor and power patents in 1888, and a unit of magnetism is named after him.',
    sources: wiki('Nikola_Tesla'),
  },
  korolev: {
    name: 'Sergei Korolev',
    kind: 'engineer',
    era: 6,
    story:
      'Korolev was the lead designer of the Soviet space programme, behind both Sputnik 1 and the flight of Yuri Gagarin, the first human in space. His name was kept secret until after his death in 1966.',
    sources: wiki('Sergei_Korolev'),
  },
  'fazlur-khan': {
    name: 'Fazlur Rahman Khan',
    kind: 'engineer',
    era: 6,
    story:
      'Born in Dhaka in 1929, Fazlur Khan found that a skyscraper could stand like a hollow tube. His designs include the John Hancock Center and the Willis Tower in Chicago.',
    sources: wiki('Fazlur_Rahman_Khan'),
  },
  'ea-nasir': {
    name: 'Ea-nāṣir',
    kind: 'merchant',
    era: 0,
    story:
      'Around 1750 BC a customer named Nanni sent this copper merchant of Ur a clay tablet. It complains of poor copper and late deliveries, and asks for the money back. The tablet still exists.',
    sources: wiki('Complaint_tablet_to_Ea-n%C4%81%E1%B9%A3ir'),
  },
  'zhang-qian': {
    name: 'Zhang Qian',
    kind: 'merchant',
    era: 1,
    story:
      'In 138 BC the Han emperor Wu sent Zhang Qian west to look for allies. The Xiongnu held him captive for years, but his journeys helped to open the Silk Road.',
    sources: wiki('Zhang_Qian'),
  },
  'marco-polo': {
    name: 'Marco Polo',
    kind: 'merchant',
    era: 2,
    story:
      'Marco Polo left Venice in 1271, reached the court of Kublai Khan about 1275 and came home in 1295. Later, in a prison in Genoa, he dictated the story of his travels to a fellow inmate.',
    sources: wiki('Marco_Polo'),
  },
  'ibn-battuta': {
    name: 'Ibn Battuta',
    kind: 'merchant',
    era: 2,
    story:
      'Born in Tangier in 1304, Ibn Battuta set out in 1325 and travelled for most of the next 29 years, covering about 117,000 km. Late in life he dictated a book about it, the Rihla.',
    sources: wiki('Ibn_Battuta'),
  },
  'zheng-he': {
    name: 'Zheng He',
    kind: 'merchant',
    era: 3,
    story:
      'Admiral Zheng He led seven great voyages for Ming China between 1405 and 1433. His fleets reached Southeast Asia, India, Arabia and the Horn of Africa.',
    sources: wiki('Zheng_He'),
  },
  fugger: {
    name: 'Jakob Fugger',
    kind: 'merchant',
    era: 3,
    story:
      'Jakob Fugger of Augsburg (1459 to 1525) was a merchant, mine owner and banker. His money helped Charles V to be elected in 1519, and he founded the Fuggerei, a housing estate, in 1521.',
    sources: wiki('Jakob_Fugger'),
  },
  'adam-smith': {
    name: 'Adam Smith',
    kind: 'merchant',
    era: 4,
    story:
      'The Wealth of Nations, which the Scottish thinker Adam Smith published in 1776, explained how dividing up labour makes a country richer. It also spoke of the invisible hand of the market.',
    sources: wiki('Adam_Smith'),
  },
  tata: {
    name: 'Jamsetji Tata',
    kind: 'merchant',
    era: 4,
    story:
      'Jamsetji Tata (1839 to 1904) began with a trading company in 1868, which grew into the Tata Group. He ran cotton mills and opened the Taj Mahal Hotel in Mumbai in 1903.',
    sources: wiki('Jamsetji_Tata'),
  },
  'madam-walker': {
    name: 'Madam C. J. Walker',
    kind: 'merchant',
    era: 5,
    story:
      'Madam C. J. Walker, born Sarah Breedlove in 1867, built a hair care business for Black women. She is recorded as the first American woman to become a millionaire by her own work.',
    sources: wiki('Madam_C._J._Walker'),
  },
  honda: {
    name: 'Soichiro Honda',
    kind: 'merchant',
    era: 6,
    story:
      'At 15 Soichiro Honda left home to become an apprentice in a Tokyo garage. In 1948 he founded Honda Motor, which began by making bicycle motors in a wooden shack.',
    sources: wiki('Soichiro_Honda'),
  },
  enheduanna: {
    name: 'Enheduanna',
    kind: 'artist',
    era: 0,
    work: 'exaltation-of-inanna',
    story:
      'Enheduanna was high priestess of the moon god at Ur around 2300 BC, and a daughter of Sargon of Akkad. She is often called the first author known by name, though scholars debate what she wrote.',
    sources: wiki('Enheduanna'),
  },
  virgil: {
    name: 'Virgil',
    kind: 'artist',
    era: 1,
    work: 'aeneid',
    story:
      'The Roman poet Virgil (70 to 19 BC) wrote the Eclogues and the Georgics. He spent the last eleven years of his life on the Aeneid.',
    sources: wiki('Virgil'),
  },
  murasaki: {
    name: 'Murasaki Shikibu',
    kind: 'artist',
    era: 2,
    work: 'tale-of-genji',
    story:
      'Murasaki Shikibu was a lady-in-waiting to Empress Shōshi of Japan from about 1005. She wrote The Tale of Genji, a diary and poems. Her real first name is not known.',
    sources: wiki('Murasaki_Shikibu'),
  },
  'fan-kuan': {
    name: 'Fan Kuan',
    kind: 'artist',
    era: 2,
    work: 'travelers-among-mountains',
    story:
      'Fan Kuan (about 960 to 1030) painted landscapes in Song China, with nature’s grandeur as the main theme. Travelers Among Mountains and Streams may be his only work to survive.',
    sources: wiki('Fan_Kuan'),
  },
  leonardo: {
    name: 'Leonardo da Vinci',
    kind: 'artist',
    era: 3,
    work: 'mona-lisa',
    story:
      'Leonardo (1452 to 1519) painted the Mona Lisa and The Last Supper. He was also an engineer, scientist and architect, and his notebooks range from anatomy to maps and the stars.',
    sources: wiki('Leonardo_da_Vinci'),
  },
  shakespeare: {
    name: 'William Shakespeare',
    kind: 'artist',
    era: 3,
    work: 'hamlet',
    story:
      'Shakespeare (1564 to 1616), from Stratford-upon-Avon, left some 39 plays and 154 sonnets. His theatre company was known as the King’s Men from 1603.',
    sources: wiki('William_Shakespeare'),
  },
  hokusai: {
    name: 'Hokusai',
    kind: 'artist',
    era: 4,
    work: 'great-wave',
    story:
      'Born in Edo in 1760, Hokusai made over 30,000 paintings, sketches and prints and used at least thirty names. His best-known series is Thirty-Six Views of Mount Fuji.',
    sources: wiki('Hokusai'),
  },
  beethoven: {
    name: 'Ludwig van Beethoven',
    kind: 'artist',
    era: 4,
    work: 'ninth-symphony',
    story:
      'Born in Bonn in 1770, Beethoven wrote nine symphonies. He began to lose his hearing around 1798, and it grew worse for the rest of his life, but he went on composing.',
    sources: wiki('Ludwig_van_Beethoven'),
  },
  'van-gogh': {
    name: 'Vincent van Gogh',
    kind: 'artist',
    era: 4,
    work: 'starry-night',
    story:
      'Van Gogh made about 2,100 works in just over ten years, most of them in the last two years of his life. He won little recognition before he died in 1890, aged 37.',
    sources: wiki('Vincent_van_Gogh'),
  },
  kahlo: {
    name: 'Frida Kahlo',
    kind: 'artist',
    era: 5,
    work: 'two-fridas',
    story:
      'The Mexican painter Frida Kahlo (1907 to 1954) began to paint in bed after a bus accident at 18 left her in lifelong pain. She is known for her many self-portraits.',
    sources: wiki('Frida_Kahlo'),
  },
  kurosawa: {
    name: 'Akira Kurosawa',
    kind: 'artist',
    era: 6,
    work: 'seven-samurai',
    story:
      'Kurosawa (1910 to 1998) directed 30 films. Rashomon won the Golden Lion in Venice in 1951 and opened Western cinemas to Japanese films. George Lucas drew on his work for Star Wars.',
    sources: wiki('Akira_Kurosawa'),
  },
  makeba: {
    name: 'Miriam Makeba',
    kind: 'artist',
    era: 6,
    work: 'pata-pata',
    story:
      'The South African singer Miriam Makeba (1932 to 2008), known as Mama Africa, spoke at the United Nations against apartheid. Her citizenship was taken away, and she lived in exile until 1990.',
    sources: wiki('Miriam_Makeba'),
  },
  thutmose: {
    name: 'Thutmose III',
    kind: 'commander',
    era: 0,
    story:
      'Pharaoh Thutmose III ruled Egypt in the 15th century BC and fought at least 17 campaigns. His victory at Megiddo gave him control of northern Canaan.',
    sources: wiki('Thutmose_III'),
  },
  'sun-tzu': {
    name: 'Sun Tzu',
    kind: 'commander',
    era: 1,
    story:
      'By tradition Sun Tzu served the king of Wu around 500 BC and wrote The Art of War. Since the 12th century, scholars have doubted whether he lived at all.',
    sources: wiki('Sun_Tzu'),
  },
  hannibal: {
    name: 'Hannibal',
    kind: 'commander',
    era: 1,
    story:
      'Hannibal of Carthage crossed the Alps with war elephants in 218 BC and crushed a Roman army at Cannae two years later. Scipio finally beat him at Zama in 202 BC.',
    sources: wiki('Hannibal'),
  },
  saladin: {
    name: 'Saladin',
    kind: 'commander',
    era: 2,
    story:
      'Saladin was the first sultan of Egypt and Syria. In 1187 he won the Battle of Hattin and took Jerusalem. Both Muslim and European writers remember him as generous and chivalrous.',
    sources: wiki('Saladin'),
  },
  subutai: {
    name: 'Subutai',
    kind: 'commander',
    era: 2,
    story:
      'Subutai (about 1175 to 1248) was chief strategist to Genghis Khan and his son Ögedei. He directed more than 20 campaigns and led the Mongols into Hungary, winning at Mohi in 1241.',
    sources: wiki('Subutai'),
  },
  'joan-of-arc': {
    name: 'Joan of Arc',
    kind: 'commander',
    era: 3,
    story:
      'In 1429 Joan, a teenager from the village of Domrémy, helped lift the siege of Orléans and turn the war for France. She was burned at the stake in 1431 and made a saint in 1920.',
    sources: wiki('Joan_of_Arc'),
  },
  'yi-sun-sin': {
    name: 'Yi Sun-sin',
    kind: 'commander',
    era: 3,
    story:
      'Admiral Yi defended Korea against Japan’s invasions from 1592 to 1598. At Myeongnyang he faced at least 133 warships with only 13 of his own. He died in his last battle.',
    sources: wiki('Yi_Sun-sin'),
  },
  toussaint: {
    name: 'Toussaint Louverture',
    kind: 'commander',
    era: 4,
    story:
      'Toussaint Louverture was the best-known leader of the Haitian Revolution and became governor-general for life. He was seized in 1802 and died in a French prison the next year.',
    sources: wiki('Toussaint_Louverture'),
  },
  zhukov: {
    name: 'Georgy Zhukov',
    kind: 'commander',
    era: 5,
    story:
      'Marshal Zhukov (1896 to 1974) led Soviet armies in the battles of Moscow, Stalingrad, Kursk and Berlin. He accepted the German surrender in Berlin in 1945.',
    sources: wiki('Georgy_Zhukov'),
  },
  eisenhower: {
    name: 'Dwight D. Eisenhower',
    kind: 'commander',
    era: 5,
    story:
      'As Supreme Commander of the Allied forces in western Europe, Eisenhower led the landings in Normandy in June 1944. He was president of the United States from 1953 to 1961.',
    sources: wiki('Dwight_D._Eisenhower'),
  },
} as const satisfies Record<string, PersonDef>;

export type PersonId = keyof typeof DEFS;
export const PEOPLE: Record<PersonId, PersonDef> = DEFS;
export const PERSON_IDS = Object.keys(DEFS) as PersonId[];
