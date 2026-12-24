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
  euclid: { name: 'Euclid', kind: 'scientist', era: 1, story: 'TODO euclid', sources: wiki('Euclid') },
  'zhang-heng': {
    name: 'Zhang Heng',
    kind: 'scientist',
    era: 1,
    story: 'TODO zhang-heng',
    sources: wiki('Zhang_Heng'),
  },
  'al-khwarizmi': {
    name: 'al-Khwarizmi',
    kind: 'scientist',
    era: 2,
    story: 'TODO al-khwarizmi',
    sources: wiki('Al-Khwarizmi'),
  },
  'ibn-al-haytham': {
    name: 'Ibn al-Haytham',
    kind: 'scientist',
    era: 2,
    story: 'TODO ibn-al-haytham',
    sources: wiki('Ibn_al-Haytham'),
  },
  galileo: {
    name: 'Galileo Galilei',
    kind: 'scientist',
    era: 3,
    story: 'TODO galileo',
    sources: wiki('Galileo_Galilei'),
  },
  newton: {
    name: 'Isaac Newton',
    kind: 'scientist',
    era: 3,
    story: 'TODO newton',
    sources: wiki('Isaac_Newton'),
  },
  darwin: {
    name: 'Charles Darwin',
    kind: 'scientist',
    era: 4,
    story: 'TODO darwin',
    sources: wiki('Charles_Darwin'),
  },
  curie: {
    name: 'Marie Curie',
    kind: 'scientist',
    era: 5,
    story: 'TODO curie',
    sources: wiki('Marie_Curie'),
  },
  'chien-shiung-wu': {
    name: 'Chien-Shiung Wu',
    kind: 'scientist',
    era: 6,
    story: 'TODO chien-shiung-wu',
    sources: wiki('Chien-Shiung_Wu'),
  },
  'vera-rubin': {
    name: 'Vera Rubin',
    kind: 'scientist',
    era: 7,
    story: 'TODO vera-rubin',
    sources: wiki('Vera_Rubin'),
  },
  imhotep: { name: 'Imhotep', kind: 'engineer', era: 0, story: 'TODO imhotep', sources: wiki('Imhotep') },
  archimedes: {
    name: 'Archimedes',
    kind: 'engineer',
    era: 1,
    story: 'TODO archimedes',
    sources: wiki('Archimedes'),
  },
  'al-jazari': {
    name: 'Ismail al-Jazari',
    kind: 'engineer',
    era: 2,
    story: 'TODO al-jazari',
    sources: wiki('Ismail_al-Jazari'),
  },
  brunelleschi: {
    name: 'Filippo Brunelleschi',
    kind: 'engineer',
    era: 3,
    story: 'TODO brunelleschi',
    sources: wiki('Filippo_Brunelleschi'),
  },
  sinan: { name: 'Mimar Sinan', kind: 'engineer', era: 3, story: 'TODO sinan', sources: wiki('Mimar_Sinan') },
  watt: { name: 'James Watt', kind: 'engineer', era: 4, story: 'TODO watt', sources: wiki('James_Watt') },
  brunel: {
    name: 'Isambard Kingdom Brunel',
    kind: 'engineer',
    era: 4,
    story: 'TODO brunel',
    sources: wiki('Isambard_Kingdom_Brunel'),
  },
  tesla: {
    name: 'Nikola Tesla',
    kind: 'engineer',
    era: 5,
    story: 'TODO tesla',
    sources: wiki('Nikola_Tesla'),
  },
  korolev: {
    name: 'Sergei Korolev',
    kind: 'engineer',
    era: 6,
    story: 'TODO korolev',
    sources: wiki('Sergei_Korolev'),
  },
  'fazlur-khan': {
    name: 'Fazlur Rahman Khan',
    kind: 'engineer',
    era: 6,
    story: 'TODO fazlur-khan',
    sources: wiki('Fazlur_Rahman_Khan'),
  },
  'ea-nasir': {
    name: 'Ea-nāṣir',
    kind: 'merchant',
    era: 0,
    story: 'TODO ea-nasir',
    sources: wiki('Complaint_tablet_to_Ea-n%C4%81%E1%B9%A3ir'),
  },
  'zhang-qian': {
    name: 'Zhang Qian',
    kind: 'merchant',
    era: 1,
    story: 'TODO zhang-qian',
    sources: wiki('Zhang_Qian'),
  },
  'marco-polo': {
    name: 'Marco Polo',
    kind: 'merchant',
    era: 2,
    story: 'TODO marco-polo',
    sources: wiki('Marco_Polo'),
  },
  'ibn-battuta': {
    name: 'Ibn Battuta',
    kind: 'merchant',
    era: 2,
    story: 'TODO ibn-battuta',
    sources: wiki('Ibn_Battuta'),
  },
  'zheng-he': {
    name: 'Zheng He',
    kind: 'merchant',
    era: 3,
    story: 'TODO zheng-he',
    sources: wiki('Zheng_He'),
  },
  fugger: {
    name: 'Jakob Fugger',
    kind: 'merchant',
    era: 3,
    story: 'TODO fugger',
    sources: wiki('Jakob_Fugger'),
  },
  'adam-smith': {
    name: 'Adam Smith',
    kind: 'merchant',
    era: 4,
    story: 'TODO adam-smith',
    sources: wiki('Adam_Smith'),
  },
  tata: {
    name: 'Jamsetji Tata',
    kind: 'merchant',
    era: 4,
    story: 'TODO tata',
    sources: wiki('Jamsetji_Tata'),
  },
  'madam-walker': {
    name: 'Madam C. J. Walker',
    kind: 'merchant',
    era: 5,
    story: 'TODO madam-walker',
    sources: wiki('Madam_C._J._Walker'),
  },
  honda: {
    name: 'Soichiro Honda',
    kind: 'merchant',
    era: 6,
    story: 'TODO honda',
    sources: wiki('Soichiro_Honda'),
  },
  enheduanna: {
    name: 'Enheduanna',
    kind: 'artist',
    era: 0,
    work: 'exaltation-of-inanna',
    story: 'TODO enheduanna',
    sources: wiki('Enheduanna'),
  },
  virgil: {
    name: 'Virgil',
    kind: 'artist',
    era: 1,
    work: 'aeneid',
    story: 'TODO virgil',
    sources: wiki('Virgil'),
  },
  murasaki: {
    name: 'Murasaki Shikibu',
    kind: 'artist',
    era: 2,
    work: 'tale-of-genji',
    story: 'TODO murasaki',
    sources: wiki('Murasaki_Shikibu'),
  },
  'fan-kuan': {
    name: 'Fan Kuan',
    kind: 'artist',
    era: 2,
    work: 'travelers-among-mountains',
    story: 'TODO fan-kuan',
    sources: wiki('Fan_Kuan'),
  },
  leonardo: {
    name: 'Leonardo da Vinci',
    kind: 'artist',
    era: 3,
    work: 'mona-lisa',
    story: 'TODO leonardo',
    sources: wiki('Leonardo_da_Vinci'),
  },
  shakespeare: {
    name: 'William Shakespeare',
    kind: 'artist',
    era: 3,
    work: 'hamlet',
    story: 'TODO shakespeare',
    sources: wiki('William_Shakespeare'),
  },
  hokusai: {
    name: 'Hokusai',
    kind: 'artist',
    era: 4,
    work: 'great-wave',
    story: 'TODO hokusai',
    sources: wiki('Hokusai'),
  },
  beethoven: {
    name: 'Ludwig van Beethoven',
    kind: 'artist',
    era: 4,
    work: 'ninth-symphony',
    story: 'TODO beethoven',
    sources: wiki('Ludwig_van_Beethoven'),
  },
  'van-gogh': {
    name: 'Vincent van Gogh',
    kind: 'artist',
    era: 4,
    work: 'starry-night',
    story: 'TODO van-gogh',
    sources: wiki('Vincent_van_Gogh'),
  },
  kahlo: {
    name: 'Frida Kahlo',
    kind: 'artist',
    era: 5,
    work: 'two-fridas',
    story: 'TODO kahlo',
    sources: wiki('Frida_Kahlo'),
  },
  kurosawa: {
    name: 'Akira Kurosawa',
    kind: 'artist',
    era: 6,
    work: 'seven-samurai',
    story: 'TODO kurosawa',
    sources: wiki('Akira_Kurosawa'),
  },
  makeba: {
    name: 'Miriam Makeba',
    kind: 'artist',
    era: 6,
    work: 'pata-pata',
    story: 'TODO makeba',
    sources: wiki('Miriam_Makeba'),
  },
  thutmose: {
    name: 'Thutmose III',
    kind: 'commander',
    era: 0,
    story: 'TODO thutmose',
    sources: wiki('Thutmose_III'),
  },
  'sun-tzu': { name: 'Sun Tzu', kind: 'commander', era: 1, story: 'TODO sun-tzu', sources: wiki('Sun_Tzu') },
  hannibal: {
    name: 'Hannibal',
    kind: 'commander',
    era: 1,
    story: 'TODO hannibal',
    sources: wiki('Hannibal'),
  },
  saladin: { name: 'Saladin', kind: 'commander', era: 2, story: 'TODO saladin', sources: wiki('Saladin') },
  subutai: { name: 'Subutai', kind: 'commander', era: 2, story: 'TODO subutai', sources: wiki('Subutai') },
  'joan-of-arc': {
    name: 'Joan of Arc',
    kind: 'commander',
    era: 3,
    story: 'TODO joan-of-arc',
    sources: wiki('Joan_of_Arc'),
  },
  'yi-sun-sin': {
    name: 'Yi Sun-sin',
    kind: 'commander',
    era: 3,
    story: 'TODO yi-sun-sin',
    sources: wiki('Yi_Sun-sin'),
  },
  toussaint: {
    name: 'Toussaint Louverture',
    kind: 'commander',
    era: 4,
    story: 'TODO toussaint',
    sources: wiki('Toussaint_Louverture'),
  },
  zhukov: {
    name: 'Georgy Zhukov',
    kind: 'commander',
    era: 5,
    story: 'TODO zhukov',
    sources: wiki('Georgy_Zhukov'),
  },
  eisenhower: {
    name: 'Dwight D. Eisenhower',
    kind: 'commander',
    era: 5,
    story: 'TODO eisenhower',
    sources: wiki('Dwight_D._Eisenhower'),
  },
} as const satisfies Record<string, PersonDef>;

export type PersonId = keyof typeof DEFS;
export const PEOPLE: Record<PersonId, PersonDef> = DEFS;
export const PERSON_IDS = Object.keys(DEFS) as PersonId[];
