/**
 * The technology tree. Every `story` states only what its `sources` say, in our own words. Technologies in
 * the Future Era have not arrived yet, so their stories describe the real work they grow from.
 */
export interface TechDef {
  name: string;
  /** Index into ERAS. */
  era: number;
  needs: readonly string[];
  /** One or two sentences of real history, shown when the technology is learned and in the encyclopedia. */
  story: string;
  sources: readonly string[];
}

export const TECHS = {
  agriculture: {
    name: 'Agriculture',
    era: 0,
    needs: [],
    story:
      'Farming appeared first in West Asia, roughly 10,000 years ago. Among the earliest crops were wheat, barley, lentils, peas and flax.',
    sources: ['https://en.wikipedia.org/wiki/Neolithic_Revolution'],
  },
  pottery: {
    name: 'Pottery',
    era: 0,
    needs: ['agriculture'],
    story:
      'The oldest known pottery vessels were found in Jiangxi, China, and are far older than farming: they date to about 18,000 BC.',
    sources: ['https://en.wikipedia.org/wiki/Pottery'],
  },
  mining: {
    name: 'Mining',
    era: 0,
    needs: ['agriculture'],
    story:
      'The oldest known mine, Ngwenya in Eswatini, is more than 40,000 years old. Neolithic miners later dug for flint at places such as Grimes Graves and Krzemionki.',
    sources: ['https://en.wikipedia.org/wiki/Mining'],
  },
  'animal-husbandry': {
    name: 'Animal Husbandry',
    era: 0,
    needs: ['agriculture'],
    story:
      'Dogs came first, at least 15,000 years ago. Goats, sheep, pigs and cattle followed in the Fertile Crescent about 10,000 to 11,000 years ago.',
    sources: ['https://en.wikipedia.org/wiki/Domestication_of_animals'],
  },
  archery: {
    name: 'Archery',
    era: 0,
    needs: ['agriculture'],
    story:
      'The oldest bows known for certain were preserved in the Holmegaard swamp in Denmark for about 8,000 years.',
    sources: ['https://en.wikipedia.org/wiki/History_of_archery'],
  },
  weaving: {
    name: 'Weaving',
    era: 0,
    needs: ['agriculture'],
    story:
      'An impression found at Dolní Věstonice hints that people wove as early as 27,000 years ago. The oldest textiles known in the Americas come from Guitarrero Cave in Peru.',
    sources: ['https://en.wikipedia.org/wiki/Weaving'],
  },
  wheel: {
    name: 'The Wheel',
    era: 0,
    needs: ['pottery', 'animal-husbandry'],
    story:
      'A clay pot from Bronocice in southern Poland, made between about 3631 and 3380 BC, carries one of the earliest pictures of a wheeled vehicle.',
    sources: ['https://en.wikipedia.org/wiki/Wheel'],
  },
  writing: {
    name: 'Writing',
    era: 0,
    needs: ['pottery'],
    story:
      'Writing is thought to have been invented separately at least four times: in Mesopotamia, Egypt, China and Mesoamerica. Sumerian cuneiform took shape between about 3400 and 3100 BC.',
    sources: ['https://en.wikipedia.org/wiki/History_of_writing'],
  },
  irrigation: {
    name: 'Irrigation',
    era: 0,
    needs: ['pottery'],
    story:
      'Farmers in Khuzistan, in the south-west of Iran, were already irrigating their land in the 6th millennium BC.',
    sources: ['https://en.wikipedia.org/wiki/Irrigation'],
  },
  masonry: {
    name: 'Masonry',
    era: 0,
    needs: ['mining'],
    story:
      "Djoser's step pyramid in Egypt, built in the 27th century BC, is considered the earliest large building of cut stone. Many Egyptologists credit its design to his vizier, Imhotep.",
    sources: ['https://en.wikipedia.org/wiki/Pyramid_of_Djoser'],
  },
  'bronze-working': {
    name: 'Bronze Working',
    era: 0,
    needs: ['mining'],
    story:
      'Bronze is copper alloyed with tin, arsenic or other metals. The Bronze Age began in West Asia and the Near East, and by 3000 BC had reached much of the Old World.',
    sources: ['https://en.wikipedia.org/wiki/Bronze_Age'],
  },
  sailing: {
    name: 'Sailing',
    era: 0,
    needs: ['pottery', 'weaving'],
    story: 'A picture made in Egypt around 3100 BC is the earliest known image of a sail.',
    sources: ['https://en.wikipedia.org/wiki/Sailing'],
  },
  calendar: {
    name: 'Calendar',
    era: 0,
    needs: ['irrigation'],
    story:
      'The Egyptian year had three seasons of four months, each 30 days long. Five extra days brought the total from 360 to 365.',
    sources: ['https://en.wikipedia.org/wiki/Egyptian_calendar'],
  },
  'law-codes': {
    name: 'Law Codes',
    era: 0,
    needs: ['writing'],
    story:
      'The Code of Hammurabi was carved into a basalt pillar 2.25 metres tall in about 1753 BC. It was not the first: the Code of Ur-Nammu is older still.',
    sources: ['https://en.wikipedia.org/wiki/Code_of_Hammurabi'],
  },

  'iron-working': {
    name: 'Iron Working',
    era: 1,
    needs: ['bronze-working'],
    story: 'By about 1000 BC, people from Greece to India were smelting iron from ore.',
    sources: ['https://en.wikipedia.org/wiki/Ferrous_metallurgy'],
  },
  mathematics: {
    name: 'Mathematics',
    era: 1,
    needs: ['writing', 'masonry', 'calendar'],
    story:
      "Euclid's Elements, written in about 300 BC, set out geometry and number theory in 13 books. It is often called the most successful textbook ever written.",
    sources: ['https://en.wikipedia.org/wiki/Euclid%27s_Elements'],
  },
  currency: {
    name: 'Currency',
    era: 1,
    needs: ['bronze-working', 'law-codes'],
    story:
      'Some of the first coins were struck in the kingdom of Lydia, in what is now Turkey, in the late 7th century BC. They were made of electrum, a natural mix of gold and silver.',
    sources: ['https://en.wikipedia.org/wiki/Coin'],
  },
  philosophy: {
    name: 'Philosophy',
    era: 1,
    needs: ['law-codes'],
    story:
      'Confucius, the Buddha and Plato all lived between about the 8th and 3rd centuries BC. Karl Jaspers named this the Axial Age, although historians dispute the idea.',
    sources: ['https://en.wikipedia.org/wiki/Axial_Age'],
  },
  'horse-riding': {
    name: 'Horse Riding',
    era: 1,
    needs: ['animal-husbandry', 'wheel'],
    story:
      "Genetic studies trace today's horses to the steppe between the Volga and the Don, around 2200 BC. Horses pulled chariots into battle long before cavalry became a major force in the Iron Age.",
    sources: ['https://en.wikipedia.org/wiki/Domestication_of_the_horse'],
  },
  engineering: {
    name: 'Engineering',
    era: 1,
    needs: ['mathematics', 'iron-working'],
    story:
      "Rome's first aqueduct opened in 312 BC, and by the 3rd century AD the city had eleven. Gravity alone carried the water, mostly through buried channels.",
    sources: ['https://en.wikipedia.org/wiki/Roman_aqueduct'],
  },
  roads: {
    name: 'Paved Roads',
    era: 1,
    needs: ['wheel', 'masonry'],
    story:
      'The Appian Way dates to 312 BC. At its height the Roman network ran for more than 400,000 kilometres, of which about 80,500 were paved with stone.',
    sources: ['https://en.wikipedia.org/wiki/Roman_roads'],
  },
  'war-galleys': {
    name: 'War Galleys',
    era: 1,
    needs: ['sailing', 'bronze-working'],
    story:
      "About 170 rowers in three rows drove a trireme. Athens built some 200 of them with silver from its mines, and they helped defeat Persia's fleet at Salamis.",
    sources: ['https://en.wikipedia.org/wiki/Trireme'],
  },
  concrete: {
    name: 'Concrete',
    era: 1,
    needs: ['engineering'],
    story:
      "Roman builders mixed volcanic ash into their concrete, which was in wide use from about 150 BC. The Pantheon's dome is still the largest ever made of unreinforced concrete.",
    sources: ['https://en.wikipedia.org/wiki/Roman_concrete'],
  },
  medicine: {
    name: 'Medicine',
    era: 1,
    needs: ['philosophy'],
    story:
      'About 60 early Greek medical works are linked to Hippocrates, though most were written by others. They looked for natural causes of disease instead of divine ones.',
    sources: ['https://en.wikipedia.org/wiki/Hippocratic_Corpus'],
  },

  'heavy-plough': {
    name: 'Heavy Plough',
    era: 2,
    needs: ['iron-working', 'irrigation'],
    story:
      'The mouldboard plough turned the soil over, burying weeds and draining the field. Han China had heavy iron ones by the 1st or 2nd century AD, and northern Europe adopted its own from the late 8th century.',
    sources: ['https://en.wikipedia.org/wiki/Plough'],
  },
  steelmaking: {
    name: 'Steelmaking',
    era: 2,
    needs: ['engineering'],
    story:
      'Steel ingots from southern India were shipped to the Middle East and forged into Damascus blades, known for patterns like flowing water.',
    sources: ['https://en.wikipedia.org/wiki/Damascus_steel'],
  },
  stirrups: {
    name: 'Stirrups',
    era: 2,
    needs: ['horse-riding', 'iron-working'],
    story:
      'The earliest reliable evidence of paired stirrups comes from a tomb near Nanjing, China, dated to 322 AD. They reached Europe in the late 6th or early 7th century.',
    sources: ['https://en.wikipedia.org/wiki/Stirrup'],
  },
  paper: {
    name: 'Papermaking',
    era: 2,
    needs: ['weaving', 'philosophy'],
    story:
      'Tradition credits paper to Cai Lun, an official of the Han court, in about 105 AD. The craft reached Samarkand in the 8th century and spread west from there.',
    sources: ['https://en.wikipedia.org/wiki/Papermaking'],
  },
  algebra: {
    name: 'Algebra',
    era: 2,
    needs: ['mathematics', 'paper'],
    story:
      'Al-Khwarizmi wrote his book on solving equations in Baghdad in about 820. The word algebra comes from its title, al-Jabr.',
    sources: ['https://en.wikipedia.org/wiki/Al-Jabr'],
  },
  universities: {
    name: 'Universities',
    era: 2,
    needs: ['medicine', 'algebra'],
    story:
      'Teaching began at Bologna in about 1088 and at Oxford by 1096. Both had grown into organised universities by the early 13th century.',
    sources: ['https://en.wikipedia.org/wiki/List_of_oldest_universities_in_continuous_operation'],
  },
  guilds: {
    name: 'Guilds',
    era: 2,
    needs: ['currency', 'roads'],
    story:
      'Guilds set prices and standards for their trade and cared for sick members. Craftspeople rose from apprentice to journeyman to master.',
    sources: ['https://en.wikipedia.org/wiki/Guild'],
  },
  compass: {
    name: 'Magnetic Compass',
    era: 2,
    needs: ['war-galleys', 'mathematics'],
    story:
      'Compasses were first made in Han dynasty China. Chinese sailors were steering by them by the 11th century, and a European writer described one in about 1190.',
    sources: ['https://en.wikipedia.org/wiki/History_of_the_compass'],
  },
  windmills: {
    name: 'Windmills',
    era: 2,
    needs: ['engineering', 'heavy-plough'],
    story:
      'The first practical windmills turned in Persia between about 700 and 900 AD. A mill at Weedley in Yorkshire, recorded in 1185, is the earliest certain one in northern Europe.',
    sources: ['https://en.wikipedia.org/wiki/Windmill'],
  },
  'crop-rotation': {
    name: 'Crop Rotation',
    era: 2,
    needs: ['heavy-plough'],
    story:
      'Under the three-field system, each field was planted two years out of three. Peas, beans and lentils helped to restore the soil.',
    sources: ['https://en.wikipedia.org/wiki/Three-field_system'],
  },
  castles: {
    name: 'Castles',
    era: 2,
    needs: ['concrete', 'archery', 'stirrups'],
    story:
      'Castles rose in Europe in the 9th and 10th centuries, as the Carolingian Empire broke up among local lords. Many early ones were earth and timber, later rebuilt in stone.',
    sources: ['https://en.wikipedia.org/wiki/Castle'],
  },
  'mechanical-clocks': {
    name: 'Mechanical Clocks',
    era: 2,
    needs: ['windmills', 'algebra'],
    story:
      'The verge escapement, which let falling weights drive a steady tick, appeared in Europe in the late 1200s. The clock at Dunstable Priory in England, built in 1283, may be one of the first.',
    sources: ['https://en.wikipedia.org/wiki/Verge_escapement'],
  },

  gunpowder: {
    name: 'Gunpowder Weapons',
    era: 3,
    needs: ['steelmaking', 'castles'],
    story:
      'Gunpowder was invented in China, where a military manual of 1044 recorded the earliest surviving formula. Guns took off in Europe from the 1320s.',
    sources: ['https://en.wikipedia.org/wiki/History_of_gunpowder'],
  },
  'printing-press': {
    name: 'Printing Press',
    era: 3,
    needs: ['universities', 'guilds'],
    story:
      "Korea's Jikji, printed with metal type in 1377, is the oldest surviving book of its kind. After Gutenberg built his press in about 1440, western Europe printed over 20 million copies by 1500.",
    sources: ['https://en.wikipedia.org/wiki/Printing_press'],
  },
  banking: {
    name: 'Banking',
    era: 3,
    needs: ['guilds', 'algebra'],
    story:
      'The Medici Bank of Florence, founded in 1397, became the largest and most respected in Europe. It helped to advance double-entry bookkeeping.',
    sources: ['https://en.wikipedia.org/wiki/Medici_Bank'],
  },
  navigation: {
    name: 'Ocean Navigation',
    era: 3,
    needs: ['compass'],
    story:
      'Five ships and about 270 men left Spain with Magellan in 1519. Three years later Elcano brought one ship home with 18 of them, the first voyage around the world.',
    sources: ['https://en.wikipedia.org/wiki/Magellan_expedition'],
  },
  astronomy: {
    name: 'Astronomy',
    era: 3,
    needs: ['universities', 'compass', 'mechanical-clocks'],
    story:
      'In a book printed in Nuremberg in 1543, Copernicus argued that the Earth spins daily and circles the Sun with the other planets.',
    sources: ['https://en.wikipedia.org/wiki/De_revolutionibus_orbium_coelestium'],
  },
  metallurgy: {
    name: 'Metallurgy',
    era: 3,
    needs: ['gunpowder', 'windmills'],
    story:
      'China had blast furnaces by the 1st century AD, more than a thousand years before Europe. In 1709 Abraham Darby began smelting iron with coke instead of charcoal at Coalbrookdale.',
    sources: ['https://en.wikipedia.org/wiki/Blast_furnace'],
  },
  perspective: {
    name: 'Perspective Drawing',
    era: 3,
    needs: ['guilds', 'algebra'],
    story:
      'Brunelleschi is said to have shown linear perspective with a painting of the Florence Baptistery in about 1420. Alberti set out how it works in a book in about 1435.',
    sources: ['https://en.wikipedia.org/wiki/Perspective_(graphical)'],
  },
  anatomy: {
    name: 'Anatomy',
    era: 3,
    needs: ['perspective', 'universities'],
    story:
      'Vesalius dissected bodies himself and published what he saw in 1543. He is said to have corrected about 300 errors made by Galen, the authority until then.',
    sources: ['https://en.wikipedia.org/wiki/De_humani_corporis_fabrica'],
  },
  'star-forts': {
    name: 'Star Forts',
    era: 3,
    needs: ['gunpowder', 'perspective'],
    story:
      'Cannon made tall castle walls easy targets. Italian builders answered in the late 15th and early 16th centuries with low, thick walls and angled bastions that left attackers nowhere to hide.',
    sources: ['https://en.wikipedia.org/wiki/Bastion_fort'],
  },
  'scientific-method': {
    name: 'Scientific Method',
    era: 3,
    needs: ['astronomy', 'printing-press'],
    story:
      'Ibn al-Haytham was testing ideas about light with controlled experiments in the early 11th century. Francis Bacon and Galileo helped put experiment at the heart of the Scientific Revolution.',
    sources: ['https://en.wikipedia.org/wiki/Scientific_method'],
  },
  calculus: {
    name: 'Calculus',
    era: 3,
    needs: ['scientific-method'],
    story:
      'Newton and Leibniz each worked out calculus on their own in the late 17th century. Leibniz published first, and the quarrel over credit lasted until his death in 1716.',
    sources: ['https://en.wikipedia.org/wiki/History_of_calculus'],
  },

  'steam-power': {
    name: 'Steam Power',
    era: 4,
    needs: ['metallurgy', 'scientific-method'],
    story:
      'James Watt thought of the separate condenser in 1765 while working on a model Newcomen engine. It kept the cylinder hot and cut the coal needed. His engines went on sale in 1776.',
    sources: ['https://en.wikipedia.org/wiki/Watt_steam_engine'],
  },
  economics: {
    name: 'Economics',
    era: 4,
    needs: ['banking', 'navigation'],
    story:
      "Adam Smith's The Wealth of Nations came out in March 1776. It argued that dividing up labour is the main source of rising output.",
    sources: ['https://en.wikipedia.org/wiki/The_Wealth_of_Nations'],
  },
  industrialization: {
    name: 'Industrialization',
    era: 4,
    needs: ['steam-power', 'economics'],
    story:
      "Richard Arkwright's water-powered cotton mill at Cromford, begun in 1771, was copied widely. It ran day and night in 12-hour shifts, and most of its first workers were women and children.",
    sources: ['https://en.wikipedia.org/wiki/Cromford_Mill'],
  },
  rifling: {
    name: 'Rifling',
    era: 4,
    needs: ['metallurgy', 'star-forts'],
    story:
      'Spiral grooves in a barrel spin the bullet and keep it on course. Gunsmiths knew this by the 16th century, but rifling only became common in the mid-19th.',
    sources: ['https://en.wikipedia.org/wiki/Rifling'],
  },
  fertilizer: {
    name: 'Fertilizer',
    era: 4,
    needs: ['crop-rotation', 'economics'],
    story:
      'In the 1840s John Bennet Lawes treated fossilised dung with acid at Rothamsted, England. The result, superphosphate, was the first chemical fertilizer made on an industrial scale.',
    sources: ['https://en.wikipedia.org/wiki/Superphosphate'],
  },
  electricity: {
    name: 'Electricity',
    era: 4,
    needs: ['steam-power', 'calculus'],
    story:
      'In 1831 Michael Faraday showed that a changing magnetic field makes electric current. Generators, motors and transformers all rely on it.',
    sources: ['https://en.wikipedia.org/wiki/Electromagnetic_induction'],
  },
  vaccination: {
    name: 'Vaccination',
    era: 4,
    needs: ['anatomy', 'scientific-method'],
    story:
      'In 1796 Edward Jenner showed that catching mild cowpox protected against deadly smallpox. The last natural case of smallpox was in 1977.',
    sources: ['https://en.wikipedia.org/wiki/Smallpox_vaccine'],
  },
  railways: {
    name: 'Railways',
    era: 4,
    needs: ['industrialization'],
    story:
      "The Stockton and Darlington Railway opened in England on 27 September 1825. It was the world's first public railway to use steam locomotives.",
    sources: ['https://en.wikipedia.org/wiki/Stockton_and_Darlington_Railway'],
  },
  photography: {
    name: 'Photography',
    era: 4,
    needs: ['perspective', 'scientific-method'],
    story:
      'The oldest surviving photograph taken with a camera was made by Niépce in 1826 or 1827, on a pewter plate. Daguerre announced his own process in 1839.',
    sources: ['https://en.wikipedia.org/wiki/History_of_photography'],
  },
  telegraph: {
    name: 'Telegraph',
    era: 4,
    needs: ['electricity', 'railways'],
    story:
      'Cooke and Wheatstone had a telegraph working beside the railway out of London in 1838. In 1844 Morse sent "What hath God wrought" from Washington to Baltimore.',
    sources: ['https://en.wikipedia.org/wiki/Electrical_telegraph'],
  },
  'bulk-steel': {
    name: 'Bulk Steel',
    era: 4,
    needs: ['industrialization'],
    story:
      "Henry Bessemer's process, patented in 1856, blew air through molten iron to burn off impurities. Steel fell from about £40 a ton to £6 or £7.",
    sources: ['https://en.wikipedia.org/wiki/Bessemer_process'],
  },
  'germ-theory': {
    name: 'Germ Theory',
    era: 4,
    needs: ['vaccination'],
    story:
      "Louis Pasteur's flask experiments showed that microbes reach a broth from outside instead of forming by themselves. In 1884 Robert Koch set out rules for proving which germ causes a disease.",
    sources: ['https://en.wikipedia.org/wiki/Germ_theory_of_disease'],
  },
  dynamite: {
    name: 'Dynamite',
    era: 4,
    needs: ['rifling', 'fertilizer'],
    story:
      'Alfred Nobel patented dynamite in 1867, soaking nitroglycerin into an absorbent such as clay. It was used above all to blast rock in mines and construction.',
    sources: ['https://en.wikipedia.org/wiki/Dynamite'],
  },

  combustion: {
    name: 'Internal Combustion',
    era: 5,
    needs: ['bulk-steel', 'electricity'],
    story:
      'Carl Benz filed the patent for his motor car in 1886. Two years later Bertha Benz drove it about 50 miles to her mother, clearing a blocked fuel line with a hatpin.',
    sources: ['https://en.wikipedia.org/wiki/Benz_Patent-Motorwagen'],
  },
  flight: {
    name: 'Flight',
    era: 5,
    needs: ['combustion'],
    story:
      'On 17 December 1903 Orville Wright flew for 12 seconds near Kitty Hawk, North Carolina. By the end of the day Wilbur had stayed up for 59.',
    sources: ['https://en.wikipedia.org/wiki/Wright_Flyer'],
  },
  radio: {
    name: 'Radio',
    era: 5,
    needs: ['telegraph'],
    story:
      'Heinrich Hertz proved in the late 1880s that radio waves exist. By the end of 1895 Guglielmo Marconi was sending signals about a mile and a half.',
    sources: ['https://en.wikipedia.org/wiki/Invention_of_radio'],
  },
  refrigeration: {
    name: 'Refrigeration',
    era: 5,
    needs: ['electricity', 'germ-theory'],
    story:
      'In 1882 the ship Dunedin carried frozen meat from New Zealand to London. By 1940 more than half of homes in the United States had a refrigerator.',
    sources: ['https://en.wikipedia.org/wiki/Refrigeration'],
  },
  'mass-production': {
    name: 'Mass Production',
    era: 5,
    needs: ['combustion', 'rifling'],
    story:
      "Ford's moving assembly line started in October 1913. By 1914 the time to build a Model T had dropped from twelve and a half hours to 93 minutes.",
    sources: ['https://en.wikipedia.org/wiki/Ford_Model_T'],
  },
  plastics: {
    name: 'Plastics',
    era: 5,
    needs: ['electricity', 'fertilizer'],
    story:
      'Leo Baekeland invented Bakelite in Yonkers, New York, in 1907. It is widely seen as the first commercial synthetic plastic.',
    sources: ['https://en.wikipedia.org/wiki/Bakelite'],
  },
  relativity: {
    name: 'Relativity',
    era: 5,
    needs: ['electricity', 'photography'],
    story:
      "Einstein's general relativity, published in 1916, describes gravity as the curving of space and time. In 1919 Arthur Eddington's eclipse expedition confirmed that the Sun bends starlight.",
    sources: ['https://en.wikipedia.org/wiki/General_relativity'],
  },
  television: {
    name: 'Television',
    era: 5,
    needs: ['radio', 'photography'],
    story:
      'John Logie Baird showed a moving face on television in London in January 1926. The BBC began a regular high-definition service ten years later.',
    sources: ['https://en.wikipedia.org/wiki/Television'],
  },
  antibiotics: {
    name: 'Antibiotics',
    era: 5,
    needs: ['germ-theory', 'refrigeration'],
    story:
      'In 1928 Alexander Fleming noticed a mould killing bacteria in a dish. Howard Florey and Ernst Chain led the Oxford team that turned penicillin into a medicine.',
    sources: ['https://en.wikipedia.org/wiki/Penicillin'],
  },
  radar: {
    name: 'Radar',
    era: 5,
    needs: ['radio', 'flight'],
    story:
      "In 1935 Arnold Wilkins detected a bomber using a BBC transmitter. Britain's chain of radar stations was running by 1938, and Germany underestimated it in the Battle of Britain.",
    sources: ['https://en.wikipedia.org/wiki/History_of_radar'],
  },

  'nuclear-fission': {
    name: 'Nuclear Fission',
    era: 6,
    needs: ['relativity', 'mass-production'],
    story:
      "On 2 December 1942 Enrico Fermi's team started the first self-sustaining nuclear chain reaction made by people, under the stands of a Chicago sports field.",
    sources: ['https://en.wikipedia.org/wiki/Chicago_Pile-1'],
  },
  rocketry: {
    name: 'Rocketry',
    era: 6,
    needs: ['flight', 'radio', 'dynamite'],
    story:
      "Germany's V-2 became the first made object to reach space in June 1944. It was a weapon fired at cities, and about 20,000 prisoners died at Mittelbau-Dora, the camp whose inmates were forced to build it.",
    sources: ['https://en.wikipedia.org/wiki/V-2_rocket'],
  },
  computers: {
    name: 'Electronic Computers',
    era: 6,
    needs: ['television', 'mass-production'],
    story:
      'ENIAC, finished in Pennsylvania in 1945, weighed over 30 tons and held about 18,000 vacuum tubes. Its original programmers were six women.',
    sources: ['https://en.wikipedia.org/wiki/ENIAC'],
  },
  transistors: {
    name: 'Transistors',
    era: 6,
    needs: ['radio', 'plastics'],
    story:
      'The first working transistor was shown at Bell Laboratories in New Jersey in December 1947. Bardeen, Brattain and Shockley shared a Nobel Prize for it in 1956.',
    sources: ['https://en.wikipedia.org/wiki/History_of_the_transistor'],
  },
  'jet-engines': {
    name: 'Jet Engines',
    era: 6,
    needs: ['flight', 'mass-production'],
    story:
      'Frank Whittle filed a patent for his jet engine in 1930, and Hans von Ohain built his own in Germany. The first jet plane, the Heinkel He 178, flew in August 1939.',
    sources: ['https://en.wikipedia.org/wiki/Jet_engine'],
  },
  'dna-structure': {
    name: 'Structure of DNA',
    era: 6,
    needs: ['antibiotics', 'photography'],
    story:
      "Watson and Crick published the double helix in April 1953. An X-ray image taken by Raymond Gosling under Rosalind Franklin's supervision was critical to getting it right.",
    sources: ['https://en.wikipedia.org/wiki/DNA'],
  },
  'green-revolution': {
    name: 'Green Revolution',
    era: 6,
    needs: ['fertilizer', 'mass-production'],
    story:
      "Norman Borlaug's work on wheat helped Mexico feed itself by 1956. New varieties then spread to India and beyond, and he won the Nobel Peace Prize in 1970.",
    sources: ['https://en.wikipedia.org/wiki/Green_Revolution'],
  },
  satellites: {
    name: 'Satellites',
    era: 6,
    needs: ['rocketry', 'radar', 'transistors'],
    story:
      'The Soviet Union launched Sputnik 1, the first artificial satellite, on 4 October 1957. The 58-centimetre sphere sent radio signals for 22 days.',
    sources: ['https://en.wikipedia.org/wiki/Sputnik_1'],
  },
  spaceflight: {
    name: 'Crewed Spaceflight',
    era: 6,
    needs: ['satellites', 'computers', 'jet-engines'],
    story:
      'Neil Armstrong and Buzz Aldrin landed on the Moon on 20 July 1969 and stayed for just over 21 hours, while Michael Collins kept watch in orbit.',
    sources: ['https://en.wikipedia.org/wiki/Apollo_11'],
  },

  microchips: {
    name: 'Microchips',
    era: 7,
    needs: ['transistors', 'computers'],
    story:
      'The Intel 4004 of November 1971 put a whole processor on one chip, using 2,300 transistors. It was the first microprocessor sold for general use.',
    sources: ['https://en.wikipedia.org/wiki/Intel_4004'],
  },
  internet: {
    name: 'The Internet',
    era: 7,
    needs: ['microchips', 'satellites'],
    story:
      'Tim Berners-Lee invented the World Wide Web at CERN in 1989, and it opened to the public in 1993. It runs on top of the Internet, the network that joins the computers together.',
    sources: ['https://en.wikipedia.org/wiki/World_Wide_Web'],
  },
  'mobile-phones': {
    name: 'Mobile Phones',
    era: 7,
    needs: ['microchips'],
    story:
      'Martin Cooper of Motorola showed off the first handheld mobile phone in New York in April 1973. It weighed about 2 kilograms, and the first one on sale followed in 1983.',
    sources: ['https://en.wikipedia.org/wiki/Mobile_phone'],
  },
  'lithium-batteries': {
    name: 'Lithium-ion Batteries',
    era: 7,
    needs: ['microchips', 'plastics'],
    story:
      "Sony sold the first commercial lithium-ion batteries in 1991, using Akira Yoshino's design. Whittingham, Goodenough and Yoshino shared the 2019 Nobel Prize in Chemistry for the work.",
    sources: ['https://en.wikipedia.org/wiki/Lithium-ion_battery'],
  },
  'solar-power': {
    name: 'Solar Power',
    era: 7,
    needs: ['microchips'],
    story:
      'Bell Laboratories showed the first practical solar cell in 1954. Panels cost $96 per watt in the mid-1970s and about 20 cents by 2020.',
    sources: ['https://en.wikipedia.org/wiki/Solar_cell'],
  },
  'satellite-navigation': {
    name: 'Satellite Navigation',
    era: 7,
    needs: ['spaceflight', 'microchips'],
    story:
      'The first GPS satellite was launched in 1978, and 24 were in service by the end of 1993. Until May 2000 the signal was deliberately made less accurate for civilians.',
    sources: ['https://en.wikipedia.org/wiki/Global_Positioning_System'],
  },
  'gene-editing': {
    name: 'Gene Editing',
    era: 7,
    needs: ['dna-structure', 'microchips', 'green-revolution'],
    story:
      'In 2012 Jennifer Doudna and Emmanuelle Charpentier showed that CRISPR-Cas9 could be programmed to edit DNA. The first treatment based on it was approved in the UK in 2023.',
    sources: ['https://en.wikipedia.org/wiki/CRISPR_gene_editing'],
  },
  'machine-learning': {
    name: 'Machine Learning',
    era: 7,
    needs: ['internet', 'mobile-phones'],
    story:
      'In 2012 a neural network called AlexNet won a major image recognition contest by a wide margin. Networks like it learn what to look for from examples instead of hand-written rules.',
    sources: ['https://en.wikipedia.org/wiki/Deep_learning'],
  },
  'reusable-rockets': {
    name: 'Reusable Rockets',
    era: 7,
    needs: ['satellite-navigation'],
    story:
      'A Falcon 9 booster landed after launching satellites in December 2015. In March 2017 a used booster flew again for the first time.',
    sources: ['https://en.wikipedia.org/wiki/Falcon_9'],
  },

  'fusion-power': {
    name: 'Fusion Power',
    era: 8,
    needs: ['nuclear-fission', 'solar-power', 'machine-learning'],
    story:
      'In December 2022 a US laboratory got 3.15 megajoules of fusion energy from 2.05 megajoules of laser light. The lasers used about 300 to make that pulse, so a power station is still a long way off.',
    sources: ['https://en.wikipedia.org/wiki/National_Ignition_Facility'],
  },
  'autonomous-robotics': {
    name: 'Autonomous Robotics',
    era: 8,
    needs: ['machine-learning', 'lithium-batteries'],
    story:
      "Elmer and Elsie, W. Grey Walter's light-seeking tortoises of the late 1940s, were the first robots to act on their own. Rovers on Mars have since found their own way across another planet.",
    sources: ['https://en.wikipedia.org/wiki/Autonomous_robot'],
  },
  'quantum-computing': {
    name: 'Quantum Computing',
    era: 8,
    needs: ['machine-learning'],
    story:
      "Peter Shor showed in 1994 that a large enough quantum computer could break widely used codes. Today's machines are still experimental and make too many errors to do it.",
    sources: ['https://en.wikipedia.org/wiki/Quantum_computing'],
  },
  'carbon-capture': {
    name: 'Carbon Capture',
    era: 8,
    needs: ['solar-power', 'lithium-batteries'],
    story:
      'Orca, the first large plant to pull carbon dioxide straight from the air, opened in Iceland in 2021. It was meant to remove 4,000 tonnes a year but has averaged about 600.',
    sources: ['https://en.wikipedia.org/wiki/Direct_air_capture'],
  },
  'neural-interfaces': {
    name: 'Neural Interfaces',
    era: 8,
    needs: ['gene-editing', 'machine-learning'],
    story:
      'In 2005 Matt Nagle, who was paralysed, controlled an artificial hand through an implant in his brain. By 2021 another volunteer was writing sentences at about 18 words a minute.',
    sources: ['https://en.wikipedia.org/wiki/Brain%E2%80%93computer_interface'],
  },
  'orbital-solar': {
    name: 'Orbital Solar Power',
    era: 8,
    needs: ['solar-power', 'reusable-rockets'],
    story:
      'Peter Glaser proposed solar power satellites in 1968. In March 2023 a Caltech experiment beamed power through space without wires for the first time, though only a trace reached the ground.',
    sources: ['https://en.wikipedia.org/wiki/Space-based_solar_power'],
  },
  'asteroid-mining': {
    name: 'Asteroid Mining',
    era: 8,
    needs: ['autonomous-robotics', 'reusable-rockets'],
    story:
      'OSIRIS-REx touched the asteroid Bennu in 2020 and dropped 121.6 grams of it into the Utah desert in 2023. Mining would need the same trick at a vastly larger scale.',
    sources: ['https://en.wikipedia.org/wiki/OSIRIS-REx'],
  },
  'mars-settlement': {
    name: 'Mars Settlement',
    era: 8,
    needs: ['fusion-power', 'autonomous-robotics', 'gene-editing', 'reusable-rockets'],
    story:
      'Between 2021 and 2023 an instrument on the Perseverance rover made about 122 grams of oxygen from the air of Mars, a first step towards living off the land there.',
    sources: ['https://en.wikipedia.org/wiki/Mars_Oxygen_ISRU_Experiment'],
  },
} as const satisfies Record<string, TechDef>;

export type TechId = keyof typeof TECHS;
export const TECH_IDS = Object.keys(TECHS) as TechId[];
export const techDef = (id: TechId): Omit<TechDef, 'needs'> & { needs: readonly TechId[] } => TECHS[id];

/** Research cost by era at Standard speed. */
export const TECH_COST_BY_ERA = [25, 58, 112, 258, 550, 1290, 2370, 3850, 6100] as const;
export const techCost = (id: TechId): number => TECH_COST_BY_ERA[TECHS[id].era]!;
export const STARTING_TECHS: readonly TechId[] = ['agriculture'];
