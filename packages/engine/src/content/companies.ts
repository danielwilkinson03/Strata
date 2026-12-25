/**
 * Companies: one for each luxury a country can trade in. How one is founded, grows and earns is worked out in
 * `companies.ts`.
 */
import { wiki } from './effects.ts';
import type { TechId } from './techs.ts';
import { RESOURCE_IDS, type ResourceId, resourceDef, type Yields } from './terrain.ts';

export interface CompanyDef {
  name: string;
  /** Made for each size it has reached, on top of the gold every company earns. */
  extra: Partial<Yields>;
  /** A real business that dealt in the same thing. */
  story: string;
  sources: readonly string[];
}

export const COMPANIES = {
  gold: {
    name: 'Gold Company',
    extra: { gold: 2 },
    story:
      'George Hearst and two partners set up the Homestake Mining Company in 1877, after buying a claim of 10 acres. It became the largest gold mine in the United States.',
    sources: wiki('Homestake_Mining_Company'),
  },
  silk: {
    name: 'Silk Company',
    extra: { culture: 1 },
    story:
      'Japan’s government opened the Tomioka Silk Mill in 1872, with 300 reeling machines from France. The company Mitsui bought it in 1893, and it kept working until 1987.',
    sources: wiki('Tomioka_Silk_Mill'),
  },
  spices: {
    name: 'Spice Company',
    extra: { food: 1 },
    story:
      'The Dutch East India Company was founded in 1602 with a monopoly on trade with Asia for 21 years. Any citizen of the Dutch Republic could buy shares in it.',
    sources: wiki('Dutch_East_India_Company'),
  },
  wine: {
    name: 'Wine Company',
    extra: { culture: 1 },
    story:
      'The Vintners of London received a royal charter in 1363, which in effect gave them a monopoly on wine from Gascony. They still own some of the swans on the Thames.',
    sources: wiki('Worshipful_Company_of_Vintners'),
  },
  cotton: {
    name: 'Cotton Company',
    extra: { production: 1 },
    story:
      'Francis Cabot Lowell and his friends set up the Boston Manufacturing Company in Waltham. It was the first mill in the United States to bring the whole making of cloth together.',
    sources: wiki('Waltham,_Massachusetts'),
  },
  incense: {
    name: 'Incense Company',
    extra: { culture: 1 },
    story:
      'Nippon Kodo of Japan has been in business since 1575. It traces its beginnings to a man known as Koju, who made incense for the emperor.',
    sources: wiki('Nippon_Kodo'),
  },
  salt: {
    name: 'Salt Company',
    extra: { food: 1 },
    story:
      'The Polish Crown created the salt mining company Żupy krakowskie around 1290. It was one of the Crown’s main sources of income until 1772, and mined salt until the late 20th century.',
    sources: wiki('%C5%BBupy_krakowskie'),
  },
  gems: {
    name: 'Gem Company',
    extra: { gold: 2 },
    story:
      'Cecil Rhodes founded De Beers in 1888. For over a century it controlled at least 80% of the trade in rough diamonds. By 2021 its share had fallen to 25%.',
    sources: wiki('De_Beers'),
  },
  furs: {
    name: 'Fur Company',
    extra: { production: 1 },
    story:
      'England chartered the Hudson’s Bay Company in 1670. On paper it had a monopoly on beaver fur from all the land whose rivers flow into Hudson Bay.',
    sources: wiki('North_American_fur_trade'),
  },
  ivory: {
    name: 'Ivory Company',
    extra: { production: 1 },
    story:
      'The village of Ivoryton in Connecticut grew around Comstock, Cheney & Company, which imported ivory. Together with one other firm it controlled all ivory production in the United States.',
    sources: wiki('Ivoryton,_Connecticut'),
  },
  dyes: {
    name: 'Dye Company',
    extra: { culture: 1 },
    story:
      'Friedrich Engelhorn founded BASF in 1865 to make dyes. The search for an artificial indigo began in 1880, and it took until 1897 to bring one to market.',
    sources: wiki('BASF'),
  },
  coffee: {
    name: 'Coffee Company',
    extra: { science: 1 },
    story:
      'Douwe Egberts began as a grocer’s shop called “The White Ox”, which Egbert Douwes opened in the Dutch town of Joure in 1752. Later it dealt in coffee, tea and tobacco.',
    sources: wiki('Douwe_Egberts'),
  },
  tea: {
    name: 'Tea Company',
    extra: { science: 1 },
    story:
      'Thomas Twining opened a tea room at 216 Strand in London in 1706, and it is still there. The company’s logo dates from 1787.',
    sources: wiki('Twinings'),
  },
  cacao: {
    name: 'Cacao Company',
    extra: { food: 1 },
    story:
      'In 1828 Coenraad Johannes van Houten patented a way to press the butter out of cacao. The cocoa powder sold as Van Houten’s was later treated to taste better and look darker.',
    sources: wiki('History_of_chocolate'),
  },
  pearls: {
    name: 'Pearl Company',
    extra: { culture: 1 },
    story:
      'Kokichi Mikimoto raised five half-round pearls in oysters of his own in 1893. Six years later he opened a pearl shop in the Ginza district of Tokyo.',
    sources: wiki('Mikimoto_(company)'),
  },
  marble: {
    name: 'Marble Company',
    extra: { production: 1 },
    story:
      'Redfield Proctor founded the Vermont Marble Company in 1880. It became one of the largest producers of marble in the world, and supplied the United States Supreme Court Building.',
    sources: wiki('Vermont_Marble_Museum'),
  },
} as const satisfies Partial<Record<ResourceId, CompanyDef>>;
export type GoodId = keyof typeof COMPANIES;
/** Every luxury, in the order the content lists them. */
export const GOOD_IDS = RESOURCE_IDS.filter((r): r is GoodId => resourceDef(r).kind === 'luxury');
export const companyDef = (id: GoodId): CompanyDef => COMPANIES[id];

/** Sources a country needs in use on its own land, to found a company and to keep it earning. */
export const COMPANY_SOURCES = 2;
/** Each of these makes room for one more company. */
export const COMPANY_TECHS: readonly TechId[] = ['guilds', 'banking', 'economics'];
/** Gold for a country's first company, on standard speed. The second costs twice as much, and so on. */
export const COMPANY_COST = 100;
/** Turns of business after which a company reaches each size, on standard speed. */
export const COMPANY_GROWTH = [0, 12, 30, 55, 90] as const;
export const LARGEST_COMPANY = COMPANY_GROWTH.length;
/** Gold from each other country that receives the same luxury in a deal. */
export const BUYER_GOLD = 3;
/** Gold for each size it has reached, if its home city has a working Market Quarter. */
export const MARKET_GOLD = 1;
/** What a monopoly multiplies everything by. */
export const MONOPOLY = 2;
