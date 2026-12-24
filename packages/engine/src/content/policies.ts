/**
 * Policies: real laws, customs and programmes a country can adopt with its culture. Every `story` states
 * only what its `sources` say. The game effects are ours.
 */
import { type Effects, wiki } from './effects.ts';
import type { TechId } from './techs.ts';

export interface PolicyDef {
  name: string;
  tech: TechId;
  effects: Effects;
  story: string;
  sources: readonly string[];
}

const DEFS = {
  corvee: {
    name: 'Work Levy',
    tech: 'masonry',
    effects: { everywhere: { production: 1 } },
    story:
      'Rulers called up unpaid labour for public works. Egypt built pyramids, temples, canals and roads this way, and Chinese dynasties used it for the Great Wall and the Grand Canal.',
    sources: wiki('Corv%C3%A9e'),
  },
  scribes: {
    name: 'State Scribes',
    tech: 'writing',
    effects: { everywhere: { science: 1 } },
    story:
      'Egyptian scribes recorded the work of government and supervised great building projects. In return they paid no taxes and were spared both army service and forced labour.',
    sources: wiki('Scribe'),
  },
  'citizen-soldiers': {
    name: 'Citizen Soldiers',
    tech: 'bronze-working',
    effects: { freeUnits: 3, making: { unit: 10 } },
    story:
      'The hoplites of the Greek city-states were citizens, mainly farmers and craftsmen, who paid for their own shield, spear and armour. They fought side by side in a close formation, the phalanx.',
    sources: wiki('Hoplite'),
  },
  'frontier-walls': {
    name: 'Frontier Walls',
    tech: 'engineering',
    effects: { defence: 8 },
    story:
      'Rome guarded its borders with roads, forts, walls, ditches and watchtowers. The frontier ran for over 10,000 km, from northern Britain to the Black Sea, the Red Sea and North Africa.',
    sources: wiki('Limes_(Roman_Empire)'),
  },
  coinage: {
    name: 'Common Coinage',
    tech: 'currency',
    effects: { everywhere: { gold: 1 }, everywherePercent: { gold: 5 } },
    story:
      'Around 210 BC the First Emperor, Qin Shi Huang, made the round bronze banliang coin the first currency for all of China. Its square hole let people carry coins on a string.',
    sources: wiki('Ban_Liang'),
  },
  'state-granaries': {
    name: 'State Granaries',
    tech: 'irrigation',
    effects: { growth: 15 },
    story:
      'In 54 BC China built the first ever-normal granary. The state bought grain when it was cheap and sold it when it was dear, which kept the price steady.',
    sources: wiki('Ever-normal_granary'),
  },
  'grain-dole': {
    name: 'Grain Dole',
    tech: 'concrete',
    effects: { happiness: 1 },
    story:
      'In 123 BC Gaius Gracchus brought in a law that gave citizens of Rome cheap grain. About 40,000 men could claim it at first, and about 200,000 under Augustus.',
    sources: wiki('Cura_annonae'),
  },
  'imperial-exams': {
    name: 'Imperial Examinations',
    tech: 'paper',
    effects: { everywherePercent: { science: 8 }, people: 10 },
    story:
      'China chose its officials by written examination. The system took shape under the Tang dynasty, tested knowledge of the Confucian classics, and was not abolished until 1905.',
    sources: wiki('Imperial_examination'),
  },
  'open-fields': {
    name: 'Open Fields',
    tech: 'crop-rotation',
    effects: { everywhere: { food: 2 } },
    story:
      'Villages in medieval Europe divided large shared fields into narrow strips. Each family held scattered strips, good and poor, and one field in two or three rested each year.',
    sources: wiki('Open-field_system'),
  },
  'guild-charters': {
    name: 'Guild Charters',
    tech: 'guilds',
    effects: { jobs: { engineer: { production: 1 }, merchant: { gold: 1 } } },
    story:
      'Medieval guilds of craftsmen and merchants ran the trade of their town under charters that gave them special rights. Members rose from apprentice to journeyman to master.',
    sources: wiki('Guild'),
  },
  'safe-roads': {
    name: 'Safe Roads',
    tech: 'compass',
    effects: { routes: 1, everywhere: { gold: 1 } },
    story:
      'In the 13th and 14th centuries the Mongol Empire ruled across Eurasia. Its rule made trade routes such as the Silk Road safer, and a relay system carried messages along them.',
    sources: wiki('Pax_Mongolica'),
  },
  'arts-patronage': {
    name: 'Patronage of the Arts',
    tech: 'perspective',
    effects: { jobs: { artist: { culture: 2 } }, treasures: 1, people: 10 },
    story:
      'Rulers, popes and wealthy families paid for the work of artists, musicians and writers. The Medici of Florence are among the best known, and Leonardo and Michelangelo both had patrons.',
    sources: wiki('Patronage'),
  },
  mercantilism: {
    name: 'Mercantilism',
    tech: 'banking',
    effects: { everywherePercent: { gold: 12 } },
    story:
      'From about the 16th to the 18th century, European states tried to sell more abroad than they bought. They used high tariffs, trade monopolies and bans on sending gold and silver out.',
    sources: wiki('Mercantilism'),
  },
  'standing-army': {
    name: 'Standing Army',
    tech: 'gunpowder',
    effects: { freeUnits: 6, making: { unit: 15 } },
    story:
      'A standing army serves full time, in peace as well as war. The Ottoman Janissaries date from the 14th century, and Charles VII of France set up a paid standing force of his own in the 15th.',
    sources: wiki('Standing_army'),
  },
  'press-freedom': {
    name: 'Freedom of the Press',
    tech: 'printing-press',
    effects: { everywhere: { science: 1, culture: 2 } },
    story:
      'In 1766 Sweden became the first country to protect the freedom of the press by law. Criticism of the king and the church was still left out.',
    sources: wiki('Freedom_of_the_press'),
  },
  'royal-academies': {
    name: 'Academies of Science',
    tech: 'scientific-method',
    effects: { jobs: { scholar: { science: 2 } }, people: 15 },
    story:
      'Louis XIV founded the French Academy of Sciences in 1666, at the suggestion of his minister Colbert, to encourage and protect scientific research in France.',
    sources: wiki('French_Academy_of_Sciences'),
  },
  'free-trade': {
    name: 'Free Trade',
    tech: 'economics',
    effects: { routes: 1, everywhere: { gold: 3 } },
    story:
      'From 1815 Britain’s Corn Laws taxed imported grain and kept its price high, which favoured landowners. Prime Minister Robert Peel had them repealed in 1846, a turn towards free trade.',
    sources: wiki('Corn_Laws'),
  },
  abolition: {
    name: 'Abolition of Slavery',
    tech: 'economics',
    effects: { happiness: 1, everywhere: { culture: 2 } },
    story:
      'Haiti won its independence in 1804 after a revolution against slavery. Britain passed its Slavery Abolition Act in 1833, the United States ended slavery in 1865 and Brazil in 1888.',
    sources: wiki('Abolitionism'),
  },
  'factory-acts': {
    name: 'Factory Acts',
    tech: 'industrialization',
    effects: { happiness: 1, everywhere: { production: 2 } },
    story:
      'Britain limited factory work by law from 1802. The act of 1833 barred children under 9 from most mills, cut the hours of older children and sent inspectors to check.',
    sources: wiki('Factory_Acts'),
  },
  'public-schooling': {
    name: 'Compulsory Schooling',
    tech: 'railways',
    effects: { everywherePercent: { science: 12 } },
    story:
      'Denmark-Norway made schooling compulsory in 1739. In 1763 Frederick the Great brought in general school regulations that gave Prussia a modern system of compulsory education.',
    sources: wiki('Compulsory_education'),
  },
  'public-health': {
    name: 'Public Health',
    tech: 'germ-theory',
    effects: { growth: 20, everywhere: { food: 3 } },
    story:
      'After outbreaks of cholera, an act of 1848 let towns in England and Wales set up boards to look after sewers, water supply and street cleaning. Edwin Chadwick had campaigned for it.',
    sources: wiki('Public_Health_Act_1848'),
  },
  'votes-for-women': {
    name: "Women's Suffrage",
    tech: 'radio',
    effects: { happiness: 1, everywhere: { science: 3, culture: 3 } },
    story:
      'In 1893 New Zealand, then a self-governing British colony, was the first country to give women the vote in national elections. Finland was the first place in Europe, in 1906.',
    sources: wiki('Women%27s_suffrage'),
  },
  'eight-hour-day': {
    name: 'Eight-Hour Day',
    tech: 'mass-production',
    effects: { happiness: 2 },
    story:
      'By 1817 Robert Owen was calling for eight hours of labour, eight of recreation and eight of rest. In 1856 stonemasons in Melbourne marched for an eight-hour day and won it.',
    sources: wiki('Eight-hour_day_movement'),
  },
  'war-economy': {
    name: 'War Economy',
    tech: 'combustion',
    effects: { making: { unit: 30 }, everywhere: { production: 2 } },
    story:
      'In a long war the state turns its economy to making weapons and often rations goods. By the end of 1943, two thirds of the American economy was part of the war effort.',
    sources: wiki('War_economy'),
  },
  'public-works': {
    name: 'Public Works',
    tech: 'refrigeration',
    effects: { making: { building: 20 }, everywhere: { gold: 2 } },
    story:
      'In 1933, during the Great Depression, the United States set up the Public Works Administration. It spent over 6 billion dollars on dams, bridges, hospitals and schools.',
    sources: wiki('Public_Works_Administration'),
  },
  'civil-defence': {
    name: 'Civil Defence',
    tech: 'nuclear-fission',
    effects: { defence: 25, freeUnits: 4 },
    story:
      'After the air raids of the First World War, Britain began to plan how to protect civilians. In the Second, wardens, rescue teams and fire guards dealt with raids, and people were given gas masks.',
    sources: wiki('Civil_defense'),
  },
  'space-agency': {
    name: 'Space Agency',
    tech: 'rocketry',
    effects: { everywherePercent: { science: 15, production: 5 } },
    story:
      'The United States formed NASA in 1958 to lead its civil space programme. Its Apollo 11 mission, commanded by Neil Armstrong, made the first landing of people on the Moon.',
    sources: wiki('NASA'),
  },
  'world-heritage': {
    name: 'World Heritage',
    tech: 'satellites',
    effects: { treasures: 3, everywherePercent: { culture: 15 } },
    story:
      'UNESCO adopted the World Heritage Convention in 1972 to protect important places of nature and culture. By 2024, 196 states had ratified it.',
    sources: wiki('World_Heritage_Convention'),
  },
  'open-source': {
    name: 'Open Source',
    tech: 'internet',
    effects: { everywhere: { science: 8 }, people: 20 },
    story:
      'Anyone may use, study, change and share open-source software. The term was made official in 1998, and the Linux kernel and the Firefox browser are both built this way.',
    sources: wiki('Open-source_software'),
  },
  'climate-accord': {
    name: 'Climate Accord',
    tech: 'solar-power',
    effects: { everywhere: { food: 4, production: 8 } },
    story:
      'The Paris Agreement took effect on 4 November 2016. Countries aim to keep global warming well below 2 °C, and each sets its own targets every five years.',
    sources: wiki('Paris_Agreement'),
  },
  'basic-income': {
    name: 'Basic Income',
    tech: 'autonomous-robotics',
    effects: { happiness: 3, everywhere: { culture: 10 } },
    story:
      'Everyone receives a regular payment, with no test of means and no duty to work. No country has a full basic income yet, but Finland and Kenya are among those that have run trials.',
    sources: wiki('Universal_basic_income'),
  },
} as const satisfies Record<string, PolicyDef>;

export type PolicyId = keyof typeof DEFS;
export const POLICIES: Record<PolicyId, PolicyDef> = DEFS;
export const POLICY_IDS = Object.keys(DEFS) as PolicyId[];
