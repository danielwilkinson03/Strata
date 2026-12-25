/**
 * Moments from history that ask a country for a decision. They are called dilemmas in the code, because events
 * there are the news. Each one comes only to a country it fits, and says so in `why`.
 *
 * Every `story` states only what its `sources` say. The rest is what happens in the match. {city} stands for
 * the city it happens in, and {rival} for the other country it is about.
 */
import { type Effects, wiki } from './effects.ts';
import type { Feat } from './feats.ts';

/** What has to be true of a country before a dilemma can come to it. */
export type Need =
  | readonly [feat: Feat, n: number]
  /** At war with a country it has met, or in touch with one it is at peace with. */
  | 'war'
  | 'peace'
  /** A city that is unhappy, that is making a wonder, or that lies beside a river. */
  | 'unhappy'
  | 'raising-wonder'
  | 'river'
  /** More gold saved than it usually takes to answer a dilemma. */
  | 'rich'
  /** It took a city from someone in the last few turns. */
  | 'conquered';

/**
 * What an answer brings. Gold, science, culture and faith are shares of what is usual in the country's era, so
 * that 1 is about as good in the first era as in the last: see `AMOUNTS`.
 */
export interface Gives {
  /** Below 0 it is the price. */
  gold?: number;
  science?: number;
  culture?: number;
  faith?: number;
  /** Goodwill in every independent town the country knows. */
  towns?: number;
  /** Works like a policy for a while. */
  effects?: Effects;
  /** How long that lasts, in turns at standard speed. */
  turns?: number;
}
export interface Later {
  /** Turns until it happens, at standard speed. */
  after: number;
  /** What happens then. */
  text: string;
  gives: Gives;
  /** A feat that doubles it. It counts if the country has done it by then. */
  twice?: readonly [feat: Feat, n: number];
}
export interface AnswerDef {
  name: string;
  /** What the country does. */
  text: string;
  now?: Gives;
  later?: Later;
}
export interface DilemmaDef {
  name: string;
  /** The first and last era of a country it can come to. */
  eras: readonly [from: number, to: number];
  needs: readonly Need[];
  why: string;
  scene: string;
  story: string;
  sources: readonly string[];
  /** Two or three. The last one costs nothing, and is what happens if nobody chooses. */
  answers: Readonly<Record<string, AnswerDef>>;
}

const all = (percent: NonNullable<Effects['everywherePercent']>): Effects => ({ everywherePercent: percent });

const DEFS = {
  comet: {
    name: 'A comet in the sky',
    eras: [0, 4],
    needs: [],
    why: 'Your people watch the sky.',
    scene:
      'A star with a tail hangs over {city} night after night. Some call it a warning. Others want to know what it is.',
    story:
      'A comet seen in 1066 was taken for an omen, and is stitched into the Bayeux Tapestry. Edmond Halley worked out that it comes back. It did, on 25 December 1758, as he had predicted.',
    sources: wiki('Halley%27s_Comet'),
    answers: {
      watch: {
        name: 'Pay people to study it',
        text: 'Watchers write down where it stands every night.',
        now: { gold: -0.6 },
        later: {
          after: 25,
          text: 'The comet is back, on the very night your astronomers named.',
          gives: { science: 1.3 },
          twice: ['building:library', 2],
        },
      },
      calm: {
        name: 'Calm the crowds',
        text: 'Priests hold a feast under the open sky, and fear turns into song.',
        now: { gold: -0.3, faith: 0.8, effects: { happiness: 1 }, turns: 12 },
      },
      wait: { name: 'Let it pass', text: 'It fades, and the poets keep it.', now: { culture: 0.6 } },
    },
  },
  'unpaid-builders': {
    name: 'The builders lay down their tools',
    eras: [0, 3],
    needs: ['raising-wonder'],
    why: '{city} is building a wonder.',
    scene:
      'The builders of the wonder in {city} sit down in the shade. Their grain has not come, and they will not lift a stone.',
    story:
      'Around 1158 BC the craftsmen who made the royal tombs of Egypt stopped work, because their grain had not been paid. It is thought to be the first strike on record. In the end they were paid in full.',
    sources: wiki('Deir_el-Medina_strikes'),
    answers: {
      pay: {
        name: 'Pay them in full',
        text: 'Carts of grain roll in before evening, with something extra on top.',
        now: { gold: -0.7, effects: { making: { wonder: 30 } }, turns: 15 },
      },
      listen: {
        name: 'Hear them out, and write it down',
        text: 'Scribes record every complaint and every promise.',
        now: { culture: 0.7 },
        later: {
          after: 20,
          text: 'The promises to the builders were kept, and masters from far away now want to work for you.',
          gives: { effects: { making: { building: 15 } }, turns: 20 },
        },
      },
      wait: {
        name: 'Let the foremen settle it',
        text: 'It takes a few days, and then the hammers are heard again.',
        now: { effects: { making: { wonder: 10 } }, turns: 12 },
      },
    },
  },
  'laws-in-stone': {
    name: 'Laws in stone',
    eras: [0, 1],
    needs: [['cities', 2]],
    why: 'You rule more than one city.',
    scene:
      'The same theft costs a fine in one of your cities and a hand in the next. Judges in {city} ask for one law.',
    story:
      'Hammurabi of Babylon had his laws carved into a block of basalt more than two metres tall. It says that the gods made him king to keep the strong from oppressing the weak.',
    sources: wiki('Code_of_Hammurabi'),
    answers: {
      carve: {
        name: 'Carve one law for all',
        text: 'A tall black stone goes up where everyone can see it.',
        now: { gold: -0.5, effects: { happiness: 1 }, turns: 10 },
        later: {
          after: 20,
          text: 'Judges still quote the stone with your laws, and scholars come to copy it.',
          gives: { culture: 1.2 },
          twice: ['cities', 5],
        },
      },
      custom: {
        name: 'Respect local customs',
        text: 'Every city keeps its own ways.',
        now: { culture: 1 },
      },
    },
  },
  'the-gauge': {
    name: 'How high will the river rise?',
    eras: [0, 2],
    needs: ['river', ['land:farm', 1]],
    why: '{city} lies by a river, and you have farms.',
    scene:
      'Some years the river near {city} feeds the fields, and some years it drowns them. A mason offers to build a stair into the water, with marks to read.',
    story:
      'Egypt measured the yearly flood of the Nile with nilometers: marked columns, stairways or wells. The readings also helped to set taxes. They were in use until the Aswan Dam made them needless in the 1960s.',
    sources: wiki('Nilometer'),
    answers: {
      build: {
        name: 'Build the gauge',
        text: 'Every year a clerk goes down the steps and calls out the mark.',
        now: { gold: -0.6 },
        later: {
          after: 15,
          text: 'After years of readings, your farmers know what the river will do.',
          gives: { science: 0.5, effects: { growth: 15 }, turns: 15 },
          twice: ['land:farm', 5],
        },
      },
      tax: {
        name: 'Tax by the look of the fields',
        text: 'The collectors guess, and they guess high.',
        now: { gold: 1.2, effects: { happiness: -1 }, turns: 10 },
      },
      wait: {
        name: 'Trust the old farmers',
        text: 'They have seen many floods.',
        now: { effects: { growth: 10 }, turns: 10 },
      },
    },
  },
  'sky-iron': {
    name: 'Iron from the sky',
    eras: [0, 1],
    needs: [['land:mine', 1]],
    why: 'You have miners who know metal.',
    scene:
      'Miners bring a heavy black stone to {city}. It fell from the sky, they say, and it is harder than any bronze.',
    story:
      'A dagger buried with Tutankhamun has a blade of iron from a meteorite. Its nickel gives it away. In the Bronze Age iron was rare, and thought more precious than gold.',
    sources: wiki('Tutankhamun%27s_meteoric_iron_dagger'),
    answers: {
      forge: {
        name: 'Forge a blade for the ruler',
        text: 'Nobody else has a dagger from heaven.',
        now: { culture: 1, faith: 0.5 },
      },
      study: {
        name: 'Let the smiths try everything',
        text: 'They heat it, hammer it and ruin most of it.',
        now: { gold: -0.4, science: 0.7 },
        later: {
          after: 15,
          text: 'The smiths who learned on the stone from the sky have taught a whole generation.',
          gives: { effects: { making: { unit: 25 } }, turns: 20 },
        },
      },
      sell: { name: 'Sell it', text: 'A merchant pays without haggling.', now: { gold: 0.5 } },
    },
  },
  eclipse: {
    name: 'Day turns into night',
    eras: [0, 2],
    needs: ['war'],
    why: 'You are at war with {rival}.',
    scene:
      'In the middle of the war with {rival}, the sun goes dark at noon. Soldiers on both sides stare at the sky.',
    story:
      'Herodotus writes that the Lydians and the Medes were in the middle of a battle when day suddenly became night. They stopped fighting and made peace. The eclipse is usually dated to 585 BC.',
    sources: wiki('Eclipse_of_Thales'),
    answers: {
      sign: {
        name: 'Call it a sign to go home',
        text: 'Half the army helps with the harvest.',
        now: { effects: { happiness: 1, growth: 15 }, turns: 12 },
      },
      omen: {
        name: 'Call it an omen of victory',
        text: 'Your priests find the right words, and the forges stay lit.',
        now: { gold: -0.4, effects: { making: { unit: 25 }, training: 5 }, turns: 12 },
      },
      wait: { name: 'Ask how it happened', text: 'Someone starts to count the days.', now: { science: 0.6 } },
    },
  },
  'free-grain': {
    name: 'Bread for the city',
    eras: [1, 3],
    needs: [['metropolis', 7]],
    why: '{city} has grown large.',
    scene:
      '{city} is too big to feed itself. When the grain ships are late, people gather in front of the granaries.',
    story:
      'Rome gave out grain, free or at a low price. Under Augustus about 200,000 men received it. The practice went back to a law of 123 BC, and later the grain became bread.',
    sources: wiki('Cura_annonae'),
    answers: {
      dole: {
        name: 'Hand out grain',
        text: 'Everyone on the list gets a sack a month.',
        now: { gold: -0.7, effects: { happiness: 1, growth: 15 }, turns: 12 },
      },
      port: {
        name: 'Pay for bigger granaries',
        text: 'It does not help today, but it will.',
        now: { gold: -0.4 },
        later: {
          after: 20,
          text: 'The great granaries are full, and prices stay low even in a bad year.',
          gives: { gold: 0.7, effects: { growth: 20 }, turns: 15 },
        },
      },
      wait: {
        name: 'Let merchants handle it',
        text: 'Bread is dear, and some of them grow rich.',
        now: { gold: 0.4 },
      },
    },
  },
  'ship-books': {
    name: 'Books in the harbour',
    eras: [1, 3],
    needs: [
      ['building:library', 1],
      ['coasts', 1],
    ],
    why: 'You have a library, and ships call at your coast.',
    scene:
      'A ship in {city} carries scrolls that no library of yours has. The captain sails with the next tide.',
    story:
      'By order of Ptolemy II, books found on ships in the port of Alexandria were taken to its library and copied. The library kept the originals, and the owners got the copies.',
    sources: wiki('Library_of_Alexandria'),
    answers: {
      keep: {
        name: 'Copy them, and keep the originals',
        text: 'The captain notices only when he is far out at sea.',
        now: { science: 1, effects: { abroad: { gold: -1 } }, turns: 12 },
      },
      copy: {
        name: 'Pay for copies',
        text: 'Every scribe in the city works through the night.',
        now: { gold: -0.5, science: 0.5 },
        later: {
          after: 25,
          text: 'Word got round that you give books back. Scholars now bring you theirs.',
          gives: { science: 1.1 },
          twice: ['routes', 3],
        },
      },
      wait: { name: 'Wish the captain well', text: 'He tells you what is in them.', now: { culture: 0.6 } },
    },
  },
  'far-west': {
    name: 'The envoy who came back',
    eras: [1, 2],
    needs: ['peace', ['routes', 1]],
    why: 'You trade, and you know {rival}.',
    scene:
      'An envoy you sent out years ago walks into {city}, thin and sunburnt. He speaks of rich countries beyond {rival}.',
    story:
      'In 138 BC Emperor Wu of China sent Zhang Qian west to look for allies. The Xiongnu held him captive for years. He came home in 125 BC with news of rich lands, and the Silk Road later grew from routes he opened.',
    sources: wiki('Zhang_Qian'),
    answers: {
      again: {
        name: 'Send him out again',
        text: 'This time with a hundred men, and gifts.',
        now: { gold: -0.7 },
        later: {
          after: 20,
          text: 'Your envoy’s road is busy now. Caravans bring goods that nobody here had seen.',
          gives: { gold: 1.2, effects: { abroad: { gold: 3, culture: 1 } }, turns: 20 },
          twice: ['routes', 4],
        },
      },
      write: {
        name: 'Have it all written down',
        text: 'Peoples, prices, rivers and passes.',
        now: { gold: -0.2, science: 0.6, culture: 0.4 },
      },
      wait: { name: 'Let him rest', text: 'He tells his stories in the market.', now: { culture: 0.6 } },
    },
  },
  silkworms: {
    name: 'The monks and the silkworms',
    eras: [1, 3],
    needs: ['peace', ['neighbours', 3]],
    why: 'You know {rival} and other peoples.',
    scene:
      'Two monks come to see you in {city}. They know how {rival} makes its finest cloth, and could bring the secret in a hollow cane.',
    story:
      'Around 552 two monks offered Emperor Justinian the secret of silk. They brought silkworm eggs out of the east inside bamboo canes. The Byzantine Empire then made silk of its own.',
    sources: wiki('Smuggling_of_silkworm_eggs_into_the_Byzantine_Empire'),
    answers: {
      smuggle: {
        name: 'Pay for the journey',
        text: 'They set off with new walking sticks.',
        now: { gold: -0.8 },
        later: {
          after: 25,
          text: 'The monks are back, and so are their canes. Your weavers have a new trade.',
          gives: { gold: 1.5, effects: all({ gold: 10 }), turns: 20 },
        },
      },
      buy: {
        name: 'Trade for the cloth instead',
        text: 'It is honest, and people love the colours.',
        now: { gold: -0.3, effects: { happiness: 1 }, turns: 15, culture: 0.4 },
      },
      wait: {
        name: 'Send them on their way',
        text: 'They leave you a blessing.',
        now: { faith: 0.6, culture: 0.6 },
      },
    },
  },
  remorse: {
    name: 'After the battle',
    eras: [0, 6],
    needs: ['conquered'],
    why: 'You have just taken {city}.',
    scene:
      '{city} is yours. Smoke still hangs over the streets, and nobody there looks your soldiers in the eye.',
    story:
      'Ashoka conquered Kalinga around 261 BC. In an edict carved in rock he counts 100,000 killed and 150,000 driven from their homes, and writes of his deep remorse. He then gave up conquest.',
    sources: wiki('Kalinga_War'),
    answers: {
      edict: {
        name: 'Carve your regret in stone',
        text: 'You promise the people of the city what you promise your own.',
        now: { gold: -0.4, culture: 0.6, effects: { happiness: 2, making: { unit: -10 } }, turns: 15 },
        later: {
          after: 20,
          text: 'Children learn the words you had carved after the war. Towns far away have heard them too.',
          gives: { culture: 0.8, towns: 15 },
        },
      },
      triumph: {
        name: 'Hold a triumph',
        text: 'The army marches through the capital, and every boy wants to join.',
        now: { gold: -0.4, effects: { making: { unit: 25 }, training: 5, freeUnits: 2 }, turns: 15 },
      },
      wait: { name: 'Take what is there', text: 'The treasury is glad.', now: { gold: 0.5 } },
    },
  },
  survey: {
    name: 'Every ox and every plough',
    eras: [2, 3],
    needs: [['cities', 3]],
    why: 'You rule several cities, and nobody knows what they own.',
    scene:
      'Your treasurer cannot say who holds which land around {city}, or what it is worth. A great survey would tell.',
    story:
      'William the Conqueror had England surveyed for the Domesday Book, finished in 1086. It records who held what, down to ploughs and oxen. The English named it after the Last Judgement, because there was no appeal.',
    sources: wiki('Domesday_Book'),
    answers: {
      count: {
        name: 'Count everything',
        text: 'Clerks ride out to every village, and nobody is pleased to see them.',
        now: { gold: -0.4, effects: { happiness: -1 }, turns: 5 },
        later: {
          after: 12,
          text: 'The great survey is done. For once, everyone pays what they owe.',
          gives: { gold: 1.2, effects: all({ gold: 10 }), turns: 20 },
        },
      },
      ask: {
        name: 'Ask the lords for a gift',
        text: 'They pay gladly, as long as nobody counts.',
        now: { gold: 0.9, effects: all({ gold: -5 }), turns: 10 },
      },
      wait: { name: 'Leave the villages in peace', text: 'They drink your health.', now: { culture: 0.6 } },
    },
  },
  charter: {
    name: 'The barons bring a charter',
    eras: [2, 4],
    needs: ['unhappy'],
    why: 'People in {city} are unhappy.',
    scene:
      '{city} is restless. A group of barons rides in with a sheet of parchment. It says what a ruler may not do.',
    story:
      'King John sealed Magna Carta at Runnymede on 15 June 1215. It promised swift justice and protection from unlawful prison. Neither side kept to it, and the pope annulled it, but later kings issued it again.',
    sources: wiki('Magna_Carta'),
    answers: {
      seal: {
        name: 'Put your seal on it',
        text: 'You keep the crown and lose a few habits.',
        now: { effects: { happiness: 2, everywherePercent: { gold: -8 } }, turns: 8 },
        later: {
          after: 30,
          text: 'The old charter is read out in court. People have begun to call it their own.',
          gives: { culture: 1, effects: { happiness: 1 }, turns: 10 },
          twice: ['policies', 7],
        },
      },
      buy: {
        name: 'Win them over with land',
        text: 'It is dear, but it is quiet.',
        now: { gold: -0.7, effects: { happiness: 2 }, turns: 12 },
      },
      wait: {
        name: 'Promise to think about it',
        text: 'They camp outside the walls and argue with each other.',
        now: { effects: { happiness: 1 }, turns: 10 },
      },
    },
  },
  'gold-road': {
    name: 'A journey with too much gold',
    eras: [2, 3],
    needs: ['rich', ['neighbours', 3]],
    why: 'Your treasury is full, and the world is watching.',
    scene:
      'Your ruler wants to travel abroad and show what {city} is made of. The treasurer asks how many camels it will take.',
    story:
      'Mansa Musa of Mali stopped in Cairo on his pilgrimage in 1324. He gave away and spent gold so freely that, one writer says, gold was worth less there for at least twelve years. All of North Africa knew his name.',
    sources: wiki('Mansa_Musa'),
    answers: {
      lavish: {
        name: 'Give gold to all you meet',
        text: 'Whole cities line the road.',
        now: { gold: -1.6, culture: 1, towns: 20 },
        later: {
          after: 20,
          text: 'Mapmakers now draw your ruler with a gold coin in hand, and people come to see for themselves.',
          gives: { gold: 1.2, culture: 1.2 },
        },
      },
      scholars: {
        name: 'Bring back scholars',
        text: 'Gifts go to the wise, and some of them come home with you.',
        now: { gold: -0.9, science: 0.7, effects: { people: 20 }, turns: 15 },
      },
      wait: { name: 'Stay at home', text: 'The gold earns more where it is.', now: { gold: 0.5 } },
    },
  },
  translators: {
    name: 'The house of translators',
    eras: [2, 3],
    needs: [['building:library', 1], 'peace'],
    why: 'You have a library, and {rival} has books you cannot read.',
    scene:
      'The best books on medicine are in the language of {rival}. A doctor in {city} can read them, and asks for a house and helpers.',
    story:
      'In Baghdad, scholars spent about two centuries turning Greek, Syriac and Persian works into Arabic. The doctor Hunayn ibn Ishaq translated 129 works of Galen himself.',
    sources: wiki('House_of_Wisdom', 'Hunayn_ibn_Ishaq'),
    answers: {
      house: {
        name: 'Give them a house',
        text: 'Lamps burn there until morning.',
        now: { gold: -0.7 },
        later: {
          after: 18,
          text: 'The translators have worked through the last shelf, and have begun to write books of their own.',
          gives: { science: 1, effects: all({ science: 8 }), turns: 15 },
          twice: ['building:university', 1],
        },
      },
      medicine: {
        name: 'Only the medical books',
        text: 'Your doctors read them the day they are done.',
        now: { gold: -0.3, effects: { growth: 20 }, turns: 15 },
      },
      wait: { name: 'Let him work alone', text: 'He finishes one book.', now: { science: 0.45 } },
    },
  },
  'fire-medicine': {
    name: 'Fire medicine',
    eras: [2, 3],
    needs: [['people', 1]],
    why: 'Gifted people have settled in your country.',
    scene:
      'Alchemists in {city} were looking for a potion for long life. Instead they burned down their house, and singed their beards.',
    story:
      'Chinese alchemists looking for a potion for long life found gunpowder on the way. A text from the 9th century warns that the mixture burned people’s hands and faces, and even a whole house.',
    sources: wiki('History_of_gunpowder'),
    answers: {
      war: {
        name: 'Show it to the generals',
        text: 'They stand well back, and smile.',
        now: { gold: -0.3, effects: { defence: 10, making: { unit: 25 }, training: 5 }, turns: 15 },
      },
      festival: {
        name: 'Paint the night sky with it',
        text: 'It is loud, bright and useless, and nobody forgets it.',
        now: { gold: -0.3, culture: 0.6, effects: { happiness: 1 }, turns: 12 },
      },
      wait: {
        name: 'Rebuild the house, further away',
        text: 'They promise to be careful, and write down what not to do.',
        later: {
          after: 15,
          text: 'The alchemists have understood what burned their house down.',
          gives: { science: 0.55 },
        },
      },
    },
  },
  quarantine: {
    name: 'Thirty days on an island',
    eras: [2, 4],
    needs: [
      ['coasts', 1],
      ['routes', 1],
    ],
    why: 'You trade, and ships call at {city}.',
    scene:
      'There is sickness in ports abroad. A ship lies off {city}, and its merchants swear that they are healthy.',
    story:
      'From 1377 newcomers to Ragusa, now Dubrovnik, had to spend 30 days on nearby islands, to see if they fell ill. Venice later made it 40 days, quarantena, which gave quarantine its name.',
    sources: wiki('Quarantine'),
    answers: {
      isolate: {
        name: 'Make them wait on an island',
        text: 'The merchants curse. The town sleeps well.',
        now: { gold: -0.6 },
        later: {
          after: 12,
          text: 'Other ports fell ill, and yours did not. Families move to where it is safe.',
          gives: { effects: { growth: 25, happiness: 1 }, turns: 20 },
        },
      },
      open: {
        name: 'Let them in, for a fee',
        text: 'The harbour is full, and so are the beds of the hospital.',
        now: { gold: 1.1, effects: { growth: -20 }, turns: 10 },
      },
      wait: { name: 'Trade from boat to boat', text: 'Coins go through vinegar.', now: { gold: 0.45 } },
    },
  },
  fairs: {
    name: 'Merchants ask for protection',
    eras: [2, 3],
    needs: [['routes', 2]],
    why: 'You run trade routes.',
    scene:
      'Cloth sellers and spice traders would like to meet in {city} every year. They ask who will keep thieves and cheats away.',
    story:
      'In the 12th and 13th centuries, traders from the Low Countries and Italy met at the fairs of Champagne. The counts gave them guards, enforced contracts and checked weights and measures.',
    sources: wiki('Champagne_fairs'),
    answers: {
      guard: {
        name: 'Give them guards and judges',
        text: 'A bad debt is settled before the tents come down.',
        now: { gold: -0.6 },
        later: {
          after: 15,
          text: 'The yearly fair has made its name. Half of what is sold there pays you a toll.',
          gives: { gold: 1.4 },
          twice: ['building:market', 2],
        },
      },
      tolls: {
        name: 'Welcome them, and tax every stall',
        text: 'They come. Some do not come twice.',
        now: { gold: 0.9, effects: { abroad: { gold: -1 } }, turns: 12 },
      },
      wait: {
        name: 'Let them find their own field',
        text: 'They bring news and songs.',
        now: { culture: 0.6 },
      },
    },
  },
  dome: {
    name: 'The dome nobody can build',
    eras: [2, 4],
    needs: [['wonders', 1]],
    why: 'You have a world wonder already, and {city} wants more.',
    scene:
      '{city} has a great hall without a roof. A goldsmith says he can close it with a dome, without any wooden frame. The builders laugh.',
    story:
      'Florence held a competition in 1418 for the dome of its cathedral. Two goldsmiths led the field, and Brunelleschi won. His dome rose without a wooden frame to hold it, took over 4 million bricks, and was done in 1436.',
    sources: wiki('Florence_Cathedral'),
    answers: {
      trust: {
        name: 'Trust the goldsmith',
        text: 'He will not say how he means to do it.',
        now: { gold: -0.8 },
        later: {
          after: 18,
          text: 'The goldsmith’s dome is closed, and it stands. Builders come from everywhere to look up.',
          gives: { culture: 1.8, effects: { making: { wonder: 25, building: 15 } }, turns: 20 },
        },
      },
      contest: {
        name: 'Hold a competition',
        text: 'Models of brick, wood and wax fill the hall.',
        now: { gold: -0.3, culture: 0.4, effects: { people: 25 }, turns: 15 },
      },
      wait: { name: 'Put up a wooden roof', text: 'It keeps the rain out.', now: { gold: 0.4 } },
    },
  },
  tulips: {
    name: 'A fortune for a flower',
    eras: [3, 4],
    needs: [['building:market', 1]],
    why: '{city} has a market where people like to bet.',
    scene:
      'In the taverns of {city} people sell flower bulbs that are still in the ground. Prices double every week.',
    story:
      'In the Dutch Republic some tulip bulbs sold for more than ten times what a skilled craftsman earned in a year. In February 1637 the prices collapsed. Scholars now think that few people were ruined.',
    sources: wiki('Tulip_mania'),
    answers: {
      join: {
        name: 'Let the treasury buy too',
        text: 'It feels like free money. Everyone knows how this ends.',
        now: { gold: 1.6 },
        later: {
          after: 10,
          text: 'Nobody came to the flower auction. Prices fell to nothing in a day, and the treasury’s bulbs with them.',
          gives: { effects: { happiness: -1, everywherePercent: { gold: -12 } }, turns: 14 },
        },
      },
      rules: {
        name: 'Write rules for the traders',
        text: 'Whoever sells a bulb has to own it.',
        now: { gold: -0.4 },
        later: {
          after: 18,
          text: 'The rules you wrote for the flower trade now serve shares, cargo and loans.',
          gives: { gold: 1.4 },
          twice: ['building:bank', 1],
        },
      },
      wait: { name: 'Paint the flowers', text: 'The pictures will last longer.', now: { culture: 0.6 } },
    },
  },
  telescope: {
    name: 'The Earth moves',
    eras: [3, 4],
    needs: [['building:university', 1]],
    why: '{city} has a university.',
    scene:
      'A professor in {city} has looked through a telescope, and says that the Earth goes round the Sun. The priests want him silenced.',
    story:
      'The Church told Galileo in 1616 not to teach that the Earth moves. In 1633 he was sentenced to house arrest for the rest of his life, and his book was banned. It was on the list of banned books until 1835.',
    sources: wiki('Galileo_affair'),
    answers: {
      publish: {
        name: 'Let him publish',
        text: 'The book sells out, and there are fights in the lecture halls.',
        now: { science: 0.8, effects: { happiness: -1, everywherePercent: { science: 5 } }, turns: 12 },
      },
      silence: {
        name: 'Tell him to wait',
        text: 'The priests are grateful. He keeps on looking.',
        now: { faith: 0.7, effects: { happiness: 1 }, turns: 10 },
        later: {
          after: 25,
          text: 'The professor’s hidden papers came to light. Everyone agrees with him now.',
          gives: { science: 0.6 },
        },
      },
      wait: {
        name: 'Look through it yourself',
        text: 'There are moons round Jupiter.',
        now: { science: 0.4 },
      },
    },
  },
  licence: {
    name: 'Who may print?',
    eras: [3, 4],
    needs: [['building:library', 2]],
    why: 'Your people read.',
    scene:
      'Printers in {city} sell sermons, almanacs and jokes about your ministers. The ministers want to see every page first.',
    story:
      'A law of 1643 let nothing be printed in England without approval. John Milton argued against it the next year in Areopagitica, and Parliament did not listen. The law was given up in 1695.',
    sources: wiki('Areopagitica'),
    answers: {
      free: {
        name: 'Let them print',
        text: 'The jokes get worse, and so does your ministers’ mood.',
        now: { culture: 0.7, effects: { happiness: -1 }, turns: 8 },
        later: {
          after: 20,
          text: 'What began with jokes and almanacs is now a country that reads everything, and invents as much.',
          gives: { effects: all({ science: 10, culture: 10 }), turns: 15 },
          twice: ['building:university', 2],
        },
      },
      sell: {
        name: 'Sell licences',
        text: 'Whoever pays may print. Whoever annoys you pays more.',
        now: { gold: 1.1, effects: all({ culture: -8 }), turns: 12 },
      },
      wait: { name: 'Read the jokes', text: 'Some of them are good.', now: { culture: 0.6 } },
    },
  },
  potatoes: {
    name: 'Nobody eats potatoes',
    eras: [3, 4],
    needs: [['land:farm', 3]],
    why: 'You have many farms.',
    scene:
      'A pharmacist in {city} swears by a root from across the sea. It grows in bad soil and feeds a family. Farmers give it to pigs.',
    story:
      'France banned potatoes from 1748 to 1772. Antoine Parmentier fought for them. It is told that he put guards around his field by day and sent them away at night, so that people would steal the plants.',
    sources: wiki('Antoine-Augustin_Parmentier'),
    answers: {
      guard: {
        name: 'Plant a field, and guard it',
        text: 'If soldiers watch it, it must be worth something. The guards sleep at night.',
        now: { gold: -0.4 },
        later: {
          after: 12,
          text: 'The guarded field is empty, and there are potatoes in every garden in the country.',
          gives: { effects: { growth: 30 }, turns: 22 },
          twice: ['land:farm', 10],
        },
      },
      order: {
        name: 'Order everyone to plant them',
        text: 'They do, with long faces.',
        now: { effects: { growth: 25, happiness: -1 }, turns: 15 },
      },
      wait: {
        name: 'Serve them at court',
        text: 'With butter, they are not bad at all.',
        now: { culture: 0.6 },
      },
    },
  },
  coffeehouses: {
    name: 'A penny for coffee and news',
    eras: [3, 4],
    needs: [['routes', 3]],
    why: 'Your traders bring back more than goods.',
    scene:
      'Coffeehouses open all over {city}. For a penny anyone can sit down, read the papers and argue with a professor.',
    story:
      'English coffeehouses let anyone in for a penny, and were called penny universities. At Lloyd’s, merchants and sailors met to hear shipping news. It grew into the insurer Lloyd’s of London.',
    sources: wiki('English_coffeehouses_in_the_17th_and_18th_centuries'),
    answers: {
      shipping: {
        name: 'Send them the shipping news',
        text: 'Merchants, captains and gamblers share a table.',
        now: { gold: -0.4 },
        later: {
          after: 15,
          text: 'One coffeehouse now insures half of all ships. Its owner hardly has time to make coffee.',
          gives: { gold: 1.4 },
          twice: ['ships', 2],
        },
      },
      debate: {
        name: 'Pay speakers to visit',
        text: 'There is a lecture every evening, with interruptions.',
        now: { gold: -0.4, effects: all({ science: 18 }), turns: 18 },
      },
      wait: { name: 'Tax the coffee', text: 'They grumble, and order another.', now: { gold: 0.5 } },
    },
  },
  longitude: {
    name: 'Lost at sea',
    eras: [3, 4],
    needs: [['ships', 1]],
    why: 'You have a fleet.',
    scene:
      'A squadron on its way home to {city} ran onto rocks in the dark. Its captains had no way to tell how far east they were.',
    story:
      'After ships were wrecked on the Isles of Scilly in 1707, Britain offered up to £20,000 for a way to find longitude at sea. John Harrison was paid £23,065 for his work on it, over about 36 years.',
    sources: wiki('Longitude_rewards'),
    answers: {
      prize: {
        name: 'Offer a prize',
        text: 'Astronomers, clockmakers and madmen write to you.',
        now: { gold: -0.8 },
        later: {
          after: 25,
          text: 'A clockmaker has done it. His watch keeps time through any storm, and your captains know where they are.',
          gives: { science: 1.2, effects: { abroad: { gold: 3 } }, turns: 15 },
          twice: ['coasts', 4],
        },
      },
      lights: {
        name: 'Build lighthouses',
        text: 'It saves the ships that get that far.',
        now: { gold: -0.2, effects: { abroad: { gold: 6 } }, turns: 20 },
      },
      wait: {
        name: 'Tell captains to be careful',
        text: 'They add new rocks to the map.',
        now: { science: 0.45 },
      },
    },
  },
  vaccine: {
    name: 'A ship full of vaccine',
    eras: [4, 5],
    needs: [['neighbours', 4]],
    why: 'You know many countries and towns.',
    scene:
      'Doctors in {city} can protect people from smallpox. Now they ask for a ship, to take it to those who have never heard of it.',
    story:
      'From 1803 to 1806 the Balmis expedition took the smallpox vaccine from Spain to the Americas, the Philippines and China. Orphan boys carried it, passed on from one to the next. Hundreds of thousands of people were vaccinated.',
    sources: wiki('Balmis_Expedition'),
    answers: {
      sail: {
        name: 'Send it round the world',
        text: 'The ship leaves with cheering on the quay.',
        now: { gold: -0.7, culture: 0.7, towns: 20 },
        later: {
          after: 15,
          text: 'The vaccine ship is home. Every port it called at remembers its flag.',
          gives: { culture: 1.4, towns: 20 },
        },
      },
      home: {
        name: 'Protect your own people first',
        text: 'Queues form at every town hall.',
        now: { gold: -0.6, effects: { growth: 30, happiness: 1 }, turns: 18 },
      },
      wait: {
        name: 'Let doctors spread the word',
        text: 'It is slow, but it works.',
        now: { effects: { growth: 12 }, turns: 12 },
      },
    },
  },
  luddites: {
    name: 'The machine breakers',
    eras: [4, 5],
    needs: [['building:workshop', 1]],
    why: '{city} has workshops with new machines.',
    scene:
      'By night, weavers in {city} break into the workshops with hammers. One machine does the work of six of them, and does it badly, they say.',
    story:
      'From 1811 to 1816 English textile workers called Luddites smashed the new machines, angry about low pay, poor conditions and shoddy cloth. The government sent about 12,000 troops, and made breaking machines punishable by death.',
    sources: wiki('Luddite'),
    answers: {
      troops: {
        name: 'Guard the machines',
        text: 'Soldiers stand between the looms.',
        now: { effects: { happiness: -1, everywherePercent: { production: 12 } }, turns: 15 },
      },
      hours: {
        name: 'Shorter days and fair pay',
        text: 'The owners complain, and pay.',
        now: { gold: -0.6, effects: { happiness: 2 }, turns: 15 },
        later: {
          after: 18,
          text: 'The grandchildren of the machine breakers run the machines, and keep improving them.',
          gives: { effects: all({ production: 10 }), turns: 15 },
          twice: ['building:factory', 2],
        },
      },
      wait: {
        name: 'Wait until it blows over',
        text: 'The workshops buy stronger doors.',
        now: { effects: all({ production: 5 }), turns: 12 },
      },
    },
  },
  'no-summer': {
    name: 'The year without a summer',
    eras: [4, 5],
    needs: [['land:farm', 4]],
    why: 'Many of your people live from their farms.',
    scene:
      'It snows in June. A volcano on the far side of the world has veiled the sun, and the fields around {city} stay grey.',
    story:
      'Mount Tambora erupted in 1815, and in 1816 crops failed across the northern half of the world. Kept indoors by the rain, Mary Shelley began Frankenstein. The lack of oats for horses may have led to a forerunner of the bicycle.',
    sources: wiki('Year_Without_a_Summer'),
    answers: {
      import: {
        name: 'Buy grain abroad',
        text: 'It costs a fortune, and nobody starves.',
        now: { gold: -0.6, effects: { growth: 20, happiness: 2 }, turns: 15 },
      },
      invent: {
        name: 'Reward clever ideas',
        text: 'Someone rides into town on two wheels, without a horse.',
        now: { gold: -0.4, science: 0.5 },
        later: {
          after: 15,
          text: 'Half the city now rides on two wheels. It began in the summer that never came.',
          gives: { gold: 0.7, effects: { happiness: 1 }, turns: 12 },
        },
      },
      wait: {
        name: 'Stay in and tell ghost stories',
        text: 'One of them is about a doctor and his monster.',
        now: { culture: 0.7 },
      },
    },
  },
  stink: {
    name: 'The great stink',
    eras: [4, 5],
    needs: [['metropolis', 12]],
    why: '{city} has grown faster than its drains.',
    scene:
      'It is a hot summer, and everything {city} washes away floats in the river. Members of parliament hold handkerchiefs to their noses.',
    story:
      'In the summer of 1858 the Thames stank so badly that curtains in Parliament were soaked in lime chloride, which did not help. Joseph Bazalgette’s new sewers did, and the outbreaks of cholera stopped.',
    sources: wiki('Great_Stink'),
    answers: {
      sewers: {
        name: 'Dig sewers under the whole city',
        text: 'Streets are torn open for years. Nobody thanks you yet.',
        now: { gold: -1 },
        later: {
          after: 15,
          text: 'The sewers are finished. The river is clean, and people have stopped falling ill.',
          gives: { effects: { growth: 30, happiness: 2 }, turns: 25 },
        },
      },
      curtains: {
        name: 'Soak the curtains in lime',
        text: 'Now it smells of lime as well.',
        now: { gold: -0.1, effects: { happiness: 1 }, turns: 10, culture: 0.6 },
      },
      wait: { name: 'Pray for rain', text: 'It comes, in the end.', now: { faith: 0.5, culture: 0.6 } },
    },
  },
  suffrage: {
    name: 'A petition as long as the street',
    eras: [4, 5],
    needs: [['citizens', 30]],
    why: 'Your country has many people, and half of them have no vote.',
    scene:
      'Women roll out a petition in front of the town hall of {city}. It goes round the corner. They want to vote.',
    story:
      'In 1893 nearly 32,000 women of New Zealand signed a petition for the vote. On 19 September it became law. No nation before had let all women vote for its parliament.',
    sources: wiki('Women%27s_suffrage_in_New_Zealand'),
    answers: {
      grant: {
        name: 'Pass it now',
        text: 'Some old friends of yours leave the party.',
        now: { gold: -0.7, effects: { happiness: 2 }, turns: 10 },
        later: {
          after: 20,
          text: 'The first girls who grew up with the vote now run laboratories, theatres and ministries.',
          gives: { culture: 0.6, effects: { people: 30, everywherePercent: { science: 6 } }, turns: 15 },
        },
      },
      cities: {
        name: 'Start with city elections',
        text: 'The councils have never been so well run.',
        now: { gold: -0.2, culture: 0.9, effects: { happiness: 1 }, turns: 12 },
      },
      wait: {
        name: 'Set up a committee',
        text: 'It meets and finds that they are right. That takes a while.',
        later: {
          after: 15,
          text: 'The committee has reported, and women have the vote.',
          gives: { culture: 0.9 },
        },
      },
    },
  },
  truce: {
    name: 'Carols from the other trench',
    eras: [4, 6],
    needs: ['war'],
    why: 'You are at war with {rival}.',
    scene:
      'On a cold night at the front, soldiers of {rival} start to sing. Yours sing back. By morning they are sharing cigarettes.',
    story:
      'Around Christmas 1914 roughly 100,000 British and German soldiers stopped fighting. They sang, swapped food and buried their dead together. Commanders on both sides forbade it to happen again.',
    sources: wiki('Christmas_truce'),
    answers: {
      allow: {
        name: 'Look the other way',
        text: 'For one day, nobody writes a report.',
        now: { culture: 0.6, effects: { happiness: 2, making: { unit: -15 } }, turns: 12 },
      },
      forbid: {
        name: 'Forbid it',
        text: 'The guns start again at noon.',
        now: { gold: -0.2, effects: { making: { unit: 25 }, training: 5, defence: 5 }, turns: 12 },
      },
      wait: {
        name: 'Send letters and warm coats',
        text: 'It is what they ask for most.',
        now: { effects: { happiness: 1 }, turns: 12 },
      },
    },
  },
  prohibition: {
    name: 'A country without a drink',
    eras: [5, 6],
    needs: [['building:factory', 1]],
    why: 'Factories need sober workers, say their owners.',
    scene:
      'Preachers, doctors and factory owners of {city} march together for once. They want to ban alcohol.',
    story:
      'The United States banned alcohol from 1920 to 1933. Smugglers and gangs moved in. Taxes on drink had been about 14% of what the state took in, and that was missed once times were hard.',
    sources: wiki('Prohibition_in_the_United_States'),
    answers: {
      ban: {
        name: 'Ban it',
        text: 'The factories run like clockwork. In the cellars, business is good.',
        now: { effects: { everywherePercent: { production: 12 }, happiness: -1 }, turns: 12 },
        later: {
          after: 14,
          text: 'You lift the ban on alcohol. The queues are long, and so is the list of new taxes.',
          gives: { gold: 0.6, effects: { happiness: 1 }, turns: 12 },
        },
      },
      tax: {
        name: 'Tax it instead',
        text: 'Every glass helps to build a road.',
        now: { gold: 0.9 },
      },
      wait: {
        name: 'Let every city decide',
        text: 'The dry ones are quiet. The others have music.',
        now: { culture: 0.7 },
      },
    },
  },
  broadcast: {
    name: 'The Martians have landed',
    eras: [5, 6],
    needs: [['metropolis', 10]],
    why: 'Half of {city} listens to the radio at night.',
    scene:
      'A radio play about an invasion from Mars sounds like the news. In {city} some people pack their bags. The next day the papers write of nothing else.',
    story:
      'On 30 October 1938 Orson Welles staged The War of the Worlds as if it were live news. Some listeners believed it. Historians think the panic was far smaller than the newspapers, radio’s rivals, made it look.',
    sources: wiki('The_War_of_the_Worlds_(1938_radio_drama)'),
    answers: {
      studio: {
        name: 'Hire the people who made it',
        text: 'Whoever can do that can do anything.',
        now: { gold: -0.6 },
        later: {
          after: 15,
          text: 'The team behind the Martians now makes films that the whole world watches.',
          gives: { culture: 1.4, gold: 0.5 },
          twice: ['building:broadcaster', 1],
        },
      },
      rules: {
        name: 'Rules for the radio',
        text: 'News is news, and plays are plays.',
        now: { effects: { happiness: 1, defence: 5 }, turns: 15, gold: 0.2 },
      },
      wait: { name: 'Laugh about it', text: 'It makes a good story.', now: { culture: 0.7 } },
    },
  },
  mould: {
    name: 'The mould that heals',
    eras: [5, 6],
    needs: [['building:university', 1]],
    why: '{city} has a university.',
    scene:
      'A mould in a laboratory in {city} kills the germs that kill people. There is enough of it for one patient. A lawyer brings a patent form.',
    story:
      'Alexander Fleming discovered penicillin in 1928. The Oxford team that turned it into a medicine was told that a patent would be unethical, and took none. By spring 1944 the United States had made 2.3 million doses.',
    sources: wiki('Penicillin'),
    answers: {
      share: {
        name: 'Give it to the world',
        text: 'The recipe is in every journal.',
        now: { towns: 15, culture: 0.3 },
        later: {
          after: 15,
          text: 'Doctors abroad have improved your medicine, and sent back all they learned.',
          gives: { science: 0.4, effects: { growth: 15 }, turns: 15 },
        },
      },
      factory: {
        name: 'Build vats as big as houses',
        text: 'Brewers show the chemists how it is done.',
        now: { gold: -0.6, effects: { growth: 35, happiness: 2 }, turns: 20 },
      },
      patent: { name: 'Sign the patent', text: 'The money goes to the laboratory.', now: { gold: 0.6 } },
    },
  },
  beep: {
    name: 'Something beeps overhead',
    eras: [5, 7],
    needs: ['peace', ['building:public-school', 1]],
    why: 'You have schools, and {rival} for a neighbour.',
    scene:
      'A shining dot crosses the night over {city}, and it beeps. Everyone is sure that {rival} is ahead. Parents ask what their children learn all day.',
    story:
      'The Soviet Union put Sputnik into orbit in 1957. A year later the United States passed a law that paid for science, mathematics and languages in schools, and for student loans. Over a billion dollars went into teaching science.',
    sources: wiki('National_Defense_Education_Act', 'Sputnik_1'),
    answers: {
      schools: {
        name: 'Put the money into schools',
        text: 'Every school gets a laboratory.',
        now: { gold: -0.9 },
        later: {
          after: 18,
          text: 'The children who heard the beep are engineers now.',
          gives: { science: 1, effects: all({ science: 8 }), turns: 15 },
          twice: ['building:public-school', 4],
        },
      },
      crash: {
        name: 'Catch up at any price',
        text: 'Lights burn all night in the workshops.',
        now: { gold: -0.7, science: 1.1 },
      },
      wait: {
        name: 'Listen in with an amateur radio',
        text: 'Thousands do. Some of them get hooked.',
        now: { science: 0.33 },
      },
    },
  },
  handshake: {
    name: 'A handshake in space',
    eras: [6, 8],
    needs: ['peace', ['building:university', 2]],
    why: 'You are at peace with {rival}.',
    scene:
      '{rival} proposes to join two spacecraft in orbit. The engineers in {city} would have to learn a new language and build a new kind of door.',
    story:
      'On 17 July 1975 an American and a Soviet spacecraft docked in orbit. Thomas Stafford and Alexei Leonov shook hands through the open hatch. Later joint missions built on it, up to the International Space Station.',
    sources: wiki('Apollo%E2%80%93Soyuz'),
    answers: {
      dock: {
        name: 'Build the door together',
        text: 'The two teams swap jokes, bread and blueprints.',
        now: { gold: -0.8, culture: 0.7 },
        later: {
          after: 15,
          text: 'People who first met in orbit now build a station together, and share what they find.',
          gives: { science: 1.1, effects: { happiness: 1 }, turns: 15 },
        },
      },
      alone: {
        name: 'Fly alone',
        text: 'It is quicker, and all the glory is yours.',
        now: { gold: -0.5, science: 1 },
      },
      wait: { name: 'Exchange postcards', text: 'They hang in both control rooms.', now: { culture: 0.7 } },
    },
  },
  'last-case': {
    name: 'The last case',
    eras: [6, 7],
    needs: [['neighbours', 4]],
    why: 'You know countries and towns all over the world.',
    scene:
      'Smallpox survives in only a few villages. A doctor from {city} says that it can be wiped out for good, if someone goes to every last one.',
    story:
      'The World Health Organization stepped up its fight against smallpox in 1967. The last natural case was found in October 1977, and in 1980 the disease was declared extinct. It is the only human disease that people have wiped out.',
    sources: wiki('Smallpox'),
    answers: {
      finish: {
        name: 'Go to every last village',
        text: 'Teams travel by jeep, boat and donkey.',
        now: { gold: -0.8, towns: 20 },
        later: {
          after: 14,
          text: 'Two years without a single case. Smallpox is gone from the Earth.',
          gives: { culture: 1.7, effects: { growth: 20, happiness: 1 }, turns: 20 },
        },
      },
      sell: {
        name: 'Send vaccine at cost',
        text: 'Others do the walking.',
        now: { gold: 0.4, towns: 10 },
      },
      wait: { name: 'Publish what you know', text: 'It helps those who go.', now: { science: 0.33 } },
    },
  },
  ozone: {
    name: 'A hole in the sky',
    eras: [6, 8],
    needs: [['building:factory', 2]],
    why: 'You have factories.',
    scene:
      'Gases from fridges and spray cans are eating the layer that keeps out burning sunlight. Factories in {city} make them.',
    story:
      'The Montreal Protocol of 1987 phases out what harms the ozone layer. It was the first treaty of the United Nations that every country ratified. Over most of the world the layer should be back to its state of 1980 around 2040.',
    sources: wiki('Montreal_Protocol'),
    answers: {
      ban: {
        name: 'Stop making them',
        text: 'The factories have to be fitted out again.',
        now: { effects: all({ production: -6 }), turns: 10, culture: 0.7 },
        later: {
          after: 15,
          text: 'The hole in the sky is closing, and your factories sell the new gases to everyone.',
          gives: { gold: 1.2, effects: { happiness: 1 }, turns: 15 },
          twice: ['building:research-lab', 2],
        },
      },
      research: {
        name: 'Pay for something better first',
        text: 'The chemists ask for five years, and get three.',
        now: { gold: -0.6, science: 1 },
      },
      wait: {
        name: 'Follow the others',
        text: 'You sign the treaty with everyone else.',
        now: { culture: 0.6 },
      },
    },
  },
  monuments: {
    name: 'Save it, stone by stone',
    eras: [5, 8],
    needs: [
      ['wonders', 1],
      ['land:mine', 4],
    ],
    why: 'You have a wonder of the world, and a country that keeps on building.',
    scene:
      'A new dam will light up {city}. The lake behind it will swallow temples that have stood for three thousand years.',
    story:
      'When the Aswan High Dam was planned, more than 50 countries paid to rescue the monuments of Nubia. From 1964 to 1968 the temples of Abu Simbel were cut into blocks and put together again 65 metres higher.',
    sources: wiki('International_Campaign_to_Save_the_Monuments_of_Nubia'),
    answers: {
      move: {
        name: 'Cut them up and move them',
        text: 'Every block gets a number.',
        now: { gold: -0.8 },
        later: {
          after: 14,
          text: 'The last block is back in place. On the right day the sun still reaches the altar.',
          gives: { culture: 1.8, gold: 0.7 },
          twice: ['treasures', 3],
        },
      },
      dam: {
        name: 'Build the dam first',
        text: 'The lights go on. Divers will find the rest.',
        now: { effects: { everywherePercent: { production: 12, culture: -6 } }, turns: 15 },
      },
      wait: {
        name: 'Take pictures of everything',
        text: 'And draw what the camera cannot see.',
        now: { culture: 0.7 },
      },
    },
  },
  recombinant: {
    name: 'Scientists ask to be stopped',
    eras: [6, 8],
    needs: [['building:university', 2]],
    why: 'Your universities work at the edge of what is known.',
    scene:
      'Biologists in {city} can cut and join the thread of life. They have stopped by themselves, and ask you what they may do.',
    story:
      'In February 1975 about 140 people met at Asilomar in California. Biologists had paused their own work on joining DNA until they knew the risks. They agreed on guidelines: the riskier an experiment, the safer the laboratory.',
    sources: wiki('Asilomar_Conference_on_Recombinant_DNA'),
    answers: {
      rules: {
        name: 'Write the rules together',
        text: 'Lawyers and doctors sit in as well.',
        now: { gold: -0.5, culture: 0.4 },
        later: {
          after: 14,
          text: 'Because people trust the rules, the laboratories have gone further than anyone dared to hope.',
          gives: { science: 1 },
          twice: ['building:research-lab', 2],
        },
      },
      race: {
        name: 'Go on, faster',
        text: 'Someone will do it. People are uneasy.',
        now: { science: 0.9, effects: { happiness: -1 }, turns: 12 },
      },
      wait: { name: 'Let them decide', text: 'They are careful.', now: { science: 0.33 } },
    },
  },
  'golden-record': {
    name: 'A letter to the stars',
    eras: [6, 8],
    needs: [['wonders', 2]],
    why: 'Your country has made things worth showing.',
    scene:
      'A probe will leave {city} for the stars and never come back. There is room on board for one record. What should be on it?',
    story:
      'Both Voyager probes, launched in 1977, carry a golden record. It has greetings in 55 languages, 116 pictures, and music from Bach to Chuck Berry. In about 40,000 years Voyager 1 will pass another star.',
    sources: wiki('Voyager_Golden_Record'),
    answers: {
      everyone: {
        name: 'Ask the whole world',
        text: 'Greetings come in, in languages nobody in the room speaks.',
        now: { gold: -0.5, towns: 15, culture: 2 },
      },
      science: {
        name: 'Mathematics and a map',
        text: 'It says where we are, in numbers.',
        now: { gold: -0.4, science: 1 },
      },
      wait: {
        name: 'Music, nothing else',
        text: 'It will be playing for a billion years.',
        now: { culture: 0.7 },
      },
    },
  },
  wow: {
    name: 'Seventy-two seconds',
    eras: [6, 8],
    needs: [['citizens', 50]],
    why: 'Your people wonder if they are alone.',
    scene:
      'A radio telescope near {city} hears something from the stars. It lasts 72 seconds. Someone circles it in red.',
    story:
      'On 15 August 1977 the Big Ear telescope in Ohio picked up a strong signal for 72 seconds. Jerry Ehman circled it on the printout and wrote “Wow!” beside it. It has never been heard again.',
    sources: wiki('Wow!_signal'),
    answers: {
      listen: {
        name: 'Build a bigger ear',
        text: 'Dishes grow out of the desert like flowers.',
        now: { gold: -0.7 },
        later: {
          after: 14,
          text: 'The great ear has not heard them again. It has found everything else.',
          gives: { science: 1.4 },
          twice: ['building:research-lab', 2],
        },
      },
      answer: {
        name: 'Send an answer',
        text: 'The whole country helps to write it.',
        now: { gold: -0.3, culture: 1.1, effects: { happiness: 1 }, turns: 12 },
      },
      wait: { name: 'Keep the printout', text: 'It hangs in a museum.', now: { culture: 0.7 } },
    },
  },
  'free-web': {
    name: 'Give it away?',
    eras: [6, 8],
    needs: [
      ['building:university', 2],
      ['policies', 6],
    ],
    why: 'Your universities share what they know.',
    scene:
      'Physicists in {city} have linked their computers, and anyone could join in. The lawyers want to know what it should cost.',
    story:
      'Tim Berners-Lee invented the Web at CERN in 1989. On 30 April 1993 CERN made it free for everyone. Two months before, a rival system had begun to ask for licences, and people soon left it for the Web.',
    sources: wiki('History_of_the_World_Wide_Web'),
    answers: {
      free: {
        name: 'Make it free for all',
        text: 'Nobody pays, so everybody builds.',
        later: {
          after: 12,
          text: 'What you gave away has come back many times over. Everyone builds on it.',
          gives: { culture: 0.5, effects: all({ science: 7, gold: 7, culture: 7 }), turns: 15 },
        },
      },
      licence: {
        name: 'Sell licences',
        text: 'The first cheques arrive. So does a rival.',
        now: { gold: 0.9 },
      },
      wait: {
        name: 'Use it at home',
        text: 'Your researchers have never been faster.',
        now: { science: 0.35 },
      },
    },
  },
  'two-digits': {
    name: 'Two digits short',
    eras: [7, 8],
    needs: [['building:research-lab', 1]],
    why: 'Your country runs on computers.',
    scene:
      'Old programs in {city} write years with two digits. At the turn of the century, banks and power stations may think that it is long ago.',
    story:
      'Before the year 2000 the world spent an estimated 300 billion dollars or more on programs that could not tell it from 1900. When the day came, few things failed. People still argue whether the work prevented it.',
    sources: wiki('Year_2000_problem'),
    answers: {
      fix: {
        name: 'Fix every program',
        text: 'Retired programmers are asked back, at any price.',
        now: { gold: -0.8 },
        later: {
          after: 10,
          text: 'Midnight came, and nothing happened. The cleaned-up machines run better than ever.',
          gives: { effects: all({ gold: 11, production: 9, science: 6 }), turns: 18 },
        },
      },
      vital: {
        name: 'Only power, water and banks',
        text: 'The rest may print funny receipts.',
        now: { gold: -0.2, effects: all({ production: 11 }), turns: 18 },
      },
      wait: { name: 'Hold a party', text: 'Whatever comes, there will be fireworks.', now: { culture: 0.7 } },
    },
  },
  seeds: {
    name: 'A vault for every seed',
    eras: [7, 8],
    needs: [['land:farm', 8]],
    why: 'Your farms feed a great many people.',
    scene:
      'Gene banks lose old kinds of wheat and rice to floods and wars. Someone in {city} proposes to keep a copy of each, deep in frozen rock.',
    story:
      'The Svalbard Global Seed Vault opened in 2008, about 130 metres inside a mountain. It has room for 4.5 million samples. The first were taken out in 2015, because war had cut off a gene bank in Syria.',
    sources: wiki('Svalbard_Global_Seed_Vault'),
    answers: {
      vault: {
        name: 'Dig the vault',
        text: 'Boxes arrive from countries that do not speak to each other.',
        now: { gold: -0.7, towns: 15 },
        later: {
          after: 12,
          text: 'A blight took the wheat. In the vault there was an old kind that does not mind it.',
          gives: { gold: 1, effects: { growth: 35, happiness: 1 }, turns: 20 },
        },
      },
      breed: {
        name: 'Breed something new instead',
        text: 'It grows on salt, sand and stubbornness.',
        now: { gold: -0.4, science: 0.6, effects: { growth: 20 }, turns: 12 },
      },
      wait: {
        name: 'Leave it to gardeners',
        text: 'They swap seeds as they always have.',
        now: { culture: 0.7 },
      },
    },
  },
  asteroid: {
    name: 'A rock the size of a stadium',
    eras: [7, 8],
    needs: [],
    why: 'Your telescopes can now see it coming.',
    scene:
      'Astronomers in {city} have found a rock that will pass close by. It will miss. The next one may not.',
    story:
      'On 26 September 2022 NASA’s DART probe flew into Dimorphos, a small asteroid that was no danger to anyone. The blow shortened its orbit by 32 minutes. It showed that people can push an asteroid aside.',
    sources: wiki('Double_Asteroid_Redirection_Test'),
    answers: {
      push: {
        name: 'Practise on this one',
        text: 'A probe sets out to be destroyed.',
        now: { gold: -0.7 },
        later: {
          after: 10,
          text: 'The probe hit, and the rock moved. For the first time, people have shifted something in the heavens.',
          gives: { science: 0.9, culture: 1 },
          twice: ['building:spaceport', 1],
        },
      },
      watch: {
        name: 'Map every rock out there',
        text: 'It is dull work, and it calms people down.',
        now: { gold: -0.3, science: 0.6, effects: { happiness: 1 }, turns: 12 },
      },
      wait: { name: 'Watch it go by', text: 'Everyone goes up on the roof.', now: { culture: 0.7 } },
    },
  },
  ignition: {
    name: 'More out than in',
    eras: [7, 8],
    needs: [['building:power-plant', 1]],
    why: 'Your power plants cannot keep up.',
    scene:
      'For a moment, a pellet in a laboratory in {city} gave off more energy than the light that hit it. The engineers want to build something that lasts longer.',
    story:
      'On 5 December 2022 a fusion shot in California gave 3.15 megajoules, from 2.05 of laser light. Making that light took about 300. Later shots did better, with 8.6 megajoules in 2025.',
    sources: wiki('National_Ignition_Facility'),
    answers: {
      build: {
        name: 'Build a power station',
        text: 'It is a bet on people who have been ten years away for ages.',
        now: { gold: -1 },
        later: {
          after: 12,
          text: 'The bet on fusion has paid off. The new station is humming.',
          gives: { effects: all({ production: 17, gold: 10 }), turns: 18 },
        },
      },
      share: {
        name: 'Publish every result',
        text: 'Laboratories everywhere send theirs back.',
        now: { gold: -0.2, science: 0.8 },
      },
      wait: {
        name: 'One shot at a time',
        text: 'Each is a little better than the last.',
        now: { science: 0.35 },
      },
    },
  },
} as const satisfies Record<string, DilemmaDef>;

export type DilemmaId = keyof typeof DEFS;
export const DILEMMAS: Record<DilemmaId, DilemmaDef> = DEFS;
export const DILEMMA_IDS = Object.keys(DEFS) as DilemmaId[];

/** What 1 stands for in `Gives`, for a country in each era at standard speed: about two turns of what it makes. */
export const AMOUNTS = {
  gold: [40, 90, 180, 300, 550, 900, 1300, 1700, 2200],
  science: [15, 40, 90, 170, 340, 600, 900, 1200, 1600],
  culture: [16, 40, 85, 140, 260, 420, 550, 700, 900],
  faith: [10, 15, 25, 40, 50, 60, 60, 70, 80],
} as const satisfies Record<string, readonly number[]>;
export type Amount = keyof typeof AMOUNTS;
export const AMOUNT_KEYS = Object.keys(AMOUNTS) as Amount[];

/** How often each country meets one in a match, and the share of the match before the first can come. */
export const DILEMMAS_EACH = 10;
export const QUIET_START = 0.04;
/** Turns to answer in, at standard speed. */
export const TIME_TO_ANSWER = 5;
