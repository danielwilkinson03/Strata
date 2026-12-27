import {
  armyOf,
  autoTask,
  bestRoad,
  CIVS,
  COMPANY_SOURCES,
  canServe,
  DISASTERS,
  digsTrenches,
  distance,
  GATHER_REACH,
  type GoodId,
  heirNeeded,
  heldTiles,
  hostile,
  isGeneral,
  isIdleCity,
  isWalled,
  knowsPact,
  missingLinks,
  parkPlots,
  pilgrimGoals,
  RAIDERS,
  RESOURCES,
  rescueInTime,
  terrainDef,
  tradePartners,
  turnsPlayed,
  UNITS,
  type View,
  type ViewCity,
  type ViewUnit,
} from '@strata/engine';
import { powerName } from '../text.ts';
import { recall, remember } from '../ui/storage.ts';

export interface Moment {
  view: View;
  /** The player's own unit that is selected. */
  unit?: ViewUnit | undefined;
  /** The city that is selected. */
  city?: ViewCity | undefined;
  /** Nothing is left to do but end the turn. */
  ready: boolean;
}
export interface Tip {
  id: string;
  text: string | ((m: Moment) => string);
  /** The part of the screen to outline, by its data-hint. */
  hint?: string;
  when: (m: Moment) => boolean;
  /** Set when the player learns this by doing it. Other tips wait for "Got it". */
  done?: (m: Moment) => boolean;
}

const mine = (m: Moment) => m.view.units.filter((u) => u.owner === m.view.seat);
const cities = (m: Pick<Moment, 'view'>) => m.view.cities.filter((c) => c.own);
/** Which turn of the match this is, wherever the count began. */
const turn = (m: Moment) => turnsPlayed(m.view) + 1;
const can = (m: Moment, what: 'found' | 'improve') => !!m.unit && !!UNITS[m.unit.type].can?.includes(what);
const rivals = (m: Moment) => m.view.players.filter((p) => p.seat !== m.view.seat && p.alive);

/** Where trenches can be dug: on land, outside cities and forts. */
const openGround = (view: View, at: number) => {
  const tile = view.tiles[at];
  return (
    !!tile && !isWalled(tile, view.seat) && !terrainDef(tile.t).water && !view.cities.some((c) => c.at === at)
  );
};

/** A luxury the player could found a company for now. */
const foundable = ({ you }: View): GoodId | undefined =>
  you.companies.used < you.companies.room
    ? you.companies.open.find((o) => o.sources >= COMPANY_SOURCES)?.good
    : undefined;

/** The first match teaches itself: the first tip here that fits the moment is shown. */
export const TIPS: readonly Tip[] = [
  {
    id: 'welcome',
    text: ({ view }) =>
      `You lead ${CIVS[view.players[view.seat]!.civ].name}, starting with a few people and an empty map. You have ${view.turnLimit - view.turn + 1} turns to build a great country. Drag to look around, and pinch to zoom.`,
    when: (m) => turn(m) === 1 && !cities(m).length,
  },
  {
    id: 'found',
    text: 'Everything starts with a city. Starting places are chosen to be good, so tap Found city, and then Confirm.',
    hint: 'found',
    when: (m) => can(m, 'found') && !m.unit!.order && !cities(m).length,
    done: (m) => cities(m).length > 0 || mine(m).some((u) => u.order?.do === 'found'),
  },
  {
    id: 'late-start',
    text: 'This match starts in a later era, so you have several Settlers. Spread them out: every city needs land of its own. Your people have saved up culture for policies too.',
    when: (m) => m.view.rules.era > 0 && turn(m) < 4 && cities(m).length > 0,
  },
  {
    id: 'research',
    text: 'Your people are ready to learn something. Tap here to choose what they study.',
    hint: 'research',
    when: (m) => !m.view.you.research && m.view.you.choices.length > 0,
    done: (m) => !!m.view.you.research,
  },
  {
    id: 'move',
    text: 'Tap a bright tile and then Confirm to send this unit there. Exploring early finds good land and other countries.',
    when: (m) => !!m.unit && !m.unit.order && UNITS[m.unit.type].kind === 'military',
    done: (m) => mine(m).some((u) => u.order?.do === 'move' || u.left !== undefined),
  },
  {
    id: 'explore',
    text: 'A Scout can also explore alone. Tap here, and it finds its own way every turn until you call it back.',
    hint: 'alone',
    when: (m) => turn(m) > 1 && !!m.unit && !m.unit.order && autoTask(m.unit.type) === 'explore',
    done: (m) => mine(m).some((u) => u.auto && autoTask(u.type) === 'explore'),
  },
  {
    id: 'find',
    text: 'You can see an abandoned settlement. The first to end a turn there finds knowledge, gold or a map, so send your Scout before someone else does.',
    when: (m) => m.view.tiles.some((t) => t?.find),
    done: (m) => m.view.you.events.some((e) => e.type === 'find'),
  },
  {
    id: 'end',
    text: 'All set. Everyone plays the same turn at once, and others see what you did only when it ends. Check your plans first: an ended turn cannot be reopened.',
    hint: 'next',
    when: (m) => m.ready && turn(m) === 1,
    done: (m) => turn(m) > 1,
  },
  {
    id: 'produce',
    text: 'Your city is waiting to be told what to make. A Warrior keeps it safe, and a Worker improves the land.',
    hint: 'next',
    when: (m) => cities(m).some((c) => isIdleCity(m.view, c)),
    done: (m) => cities(m).some((c) => c.own!.making),
  },
  {
    id: 'advisor',
    text: 'Not sure what to do next? Ask your advisor here at any time. It suggests what to build, what to study and what to watch out for, and says why.',
    hint: 'advisor',
    when: (m) => turn(m) >= 2 && cities(m).length > 0,
  },
  {
    id: 'strengths',
    text: ({ view }) =>
      `${CIVS[view.players[view.seat]!.civ].name} has an ability, a unit and a building that no other country has. Open Country, then Strengths, to plan around them.`,
    hint: 'country',
    when: (m) => turn(m) >= 3 && cities(m).length > 0,
  },
  {
    id: 'realistic-power',
    text: ({ view }) =>
      `In this match, countries are as strong as they were in real history. Yours is ${powerName(view.players[view.seat]!.power!.level)} in this era, and that will change. Open Country, then Strengths, and tap your power to see what comes.`,
    hint: 'country',
    when: (m) => turn(m) > 1 && !!m.view.players[m.view.seat]!.power,
  },
  {
    id: 'losing-gold',
    text: 'You are spending more gold than you earn. If it runs out, soldiers start to leave. Markets and fewer units both help.',
    hint: 'country',
    when: (m) => m.view.you.income.gold < 0,
  },
  {
    id: 'unhappy',
    text: 'One of your cities is unhappy, so it works and grows more slowly. Select it and tap its mood to see why. An Amphitheatre, a Courthouse or a luxury resource can help.',
    when: (m) => cities(m).some((c) => c.own!.happiness.total < 0),
  },
  {
    id: 'moment',
    text: 'Moments from real history now and then ask you to decide. Some answers bring something many turns later. Open More, then Events from history, to see what is still to come.',
    hint: 'more',
    when: (m) => m.view.you.fate.coming.length > 0,
  },
  {
    id: 'policy',
    text: 'Your people have enough culture for a policy. Policies help the whole country, and your government decides how many you can use at once.',
    hint: 'society',
    when: (m) =>
      m.view.you.society.policies.length === 0 && m.view.you.society.culture >= m.view.you.society.policyCost,
    done: (m) => m.view.you.society.goal !== null || m.view.you.society.policies.length > 0,
  },
  {
    id: 'name',
    text: 'You were the first to find a place, so your people gave it a name. Open More, then Discoveries, if you would like another one.',
    hint: 'more',
    when: (m) => turn(m) > 2 && m.view.places.some((p) => p.options && p.options.length > 1),
    done: (m) => Object.keys(m.view.you.plan.names).length > 0,
  },
  {
    id: 'pirates',
    text: 'Pirates are at sea near you. They rob trade and wreck farms by the water. A warship can sink them, or you can pay the camp they come from under Rivals, Others.',
    hint: 'rivals',
    when: ({ view }) =>
      view.units.some((u) => u.owner === RAIDERS && !u.truce && UNITS[u.type].domain === 'sea'),
  },
  {
    id: 'pay-raiders',
    text: 'Raiders are hurting you. Clear their camp with a soldier, or pay them to leave you alone. Open Rivals, then Others.',
    hint: 'rivals',
    when: ({ view }) =>
      view.camps.length > 0 && view.you.events.some((e) => e.type === 'pillaged' || e.type === 'sacked'),
    done: (m) => Object.keys(m.view.you.plan.camps).length > 0,
  },
  {
    id: 'hire',
    text: 'You can hire soldiers for a while. Select one of your cities and tap Hire soldiers. They come as soon as this turn ends.',
    hint: 'hire',
    when: (m) =>
      rivals(m).some((p) => p.atWar) &&
      m.view.you.hire.options.some((o) => o.cost <= m.view.you.gold) &&
      m.view.you.hire.used === 0,
    done: (m) => m.view.you.hire.used > 0,
  },
  {
    id: 'person',
    text: 'A great person from history has come to you. Open Culture to decide how they help.',
    hint: 'society',
    when: (m) => m.view.you.society.guests.some((g) => !g.use),
    done: (m) => m.view.you.society.guests.some((g) => g.use),
  },
  {
    id: 'dig',
    text: 'Your scholars know where real artifacts lie buried. Send a Worker to a marked tile to dig one up, and build a Museum to show it.',
    hint: 'society',
    when: (m) => m.view.tiles.some((t) => t?.dig),
    done: (m) => mine(m).some((u) => u.order?.do === 'dig'),
  },
  {
    id: 'trade',
    text: 'You can open a trade route. Select a city, tap its mood, and then tap Trade to choose a partner.',
    when: ({ view }) =>
      view.you.routes.used < view.you.routes.limit &&
      view.cities.some((c) => c.own && !c.own.trade && tradePartners(view, c).length > 0),
    done: (m) => m.view.you.routes.used > 0,
  },
  {
    id: 'company',
    text: ({ view }) =>
      `You have enough ${RESOURCES[foundable(view)!].name.toLowerCase()} to found a company. It earns more the longer it lasts. Open Country, then Companies.`,
    hint: 'country',
    when: ({ view }) => !!foundable(view) && view.you.gold >= view.you.companies.cost,
    done: ({ view }) => view.you.companies.own.length > 0 || Object.keys(view.you.plan.companies).length > 0,
  },
  {
    id: 'war',
    text: 'You are at war. Red tiles are ones you can attack. Units on hills, in forests or fortified are harder to beat.',
    when: (m) => rivals(m).some((p) => p.atWar),
  },
  {
    id: 'line',
    text: 'An enemy soldier is close. Nobody can walk past a soldier: whoever comes next to one stops there. Attack with a friend on another side of it, and you hit harder.',
    when: ({ view, unit }) =>
      !!unit &&
      UNITS[unit.type].kind === 'military' &&
      UNITS[unit.type].domain === 'land' &&
      heldTiles(
        view.grid,
        (i) => view.tiles[i],
        view.units.filter((u) => hostile(view, u.owner) && !u.truce),
      ).has(unit.at),
    done: (m) => m.view.you.events.some((e) => e.type === 'fight' && e.flank),
  },
  {
    id: 'trenches',
    text: 'Expecting a fight? Tap Fortify and stay put. After two turns this unit has trenches, which help much more. They are gone once it moves.',
    hint: 'fortify',
    when: (m) =>
      rivals(m).some((p) => p.atWar) &&
      !!m.unit &&
      !m.unit.order &&
      digsTrenches(m.unit.type) &&
      openGround(m.view, m.unit.at),
    done: (m) => mine(m).some((u) => !!u.dug),
  },
  {
    id: 'general',
    text: 'Your general makes soldiers nearby stronger. Tap Form an army, and one order moves everyone together.',
    hint: 'army',
    when: ({ view, unit }) =>
      !!unit &&
      isGeneral(unit) &&
      !armyOf(view.units, unit).length &&
      view.units.some(
        (u) => u.owner === view.seat && canServe(u) && distance(view.grid, u.at, unit.at) <= GATHER_REACH,
      ),
    done: (m) => mine(m).some((u) => !!u.army),
  },
  {
    id: 'guard-general',
    text: 'Your general stands alone. Keep a soldier on the same tile, because anyone who catches a general without a guard drives them off.',
    when: ({ view, unit }) =>
      !!unit &&
      isGeneral(unit) &&
      !unit.order &&
      view.players.some((p) => p.atWar) &&
      !view.cities.some((c) => c.at === unit.at) &&
      !view.units.some((u) => u.owner === view.seat && u.at === unit.at && canServe(u)),
  },
  {
    id: 'fort',
    text: 'Your Workers can build forts. Put one in a pass or on a border and keep a soldier in it, and it is very hard to get past.',
    hint: 'fort',
    when: (m) =>
      can(m, 'improve') &&
      !m.unit!.order &&
      m.view.you.techs.includes('masonry') &&
      rivals(m).some((p) => p.met) &&
      turn(m) > 25,
    done: (m) => m.view.tiles.some((t) => t?.i === 'fort' && t.o === m.view.seat),
  },
  {
    id: 'districts',
    text: 'Your cities can now build a district, such as a campus or a garrison, on a tile of its own. Choose one under Build, and the map shows which places suit it best.',
    when: (m) => cities(m).some((c) => c.own!.options.some((o) => o.item.startsWith('district:'))),
    done: (m) =>
      m.view.tiles.some((t) => !!t?.q && t.o === m.view.seat) ||
      cities(m).some((c) => c.own!.making?.startsWith('district:')),
  },
  {
    id: 'small-towns',
    text: 'This settlement can stay a small town. It then does one job, such as farming or mining, and never asks for anything. That keeps a large country quick to play.',
    hint: 'role',
    when: ({ view, city }) =>
      !!city?.own &&
      cities({ view }).length > 3 &&
      !city.own.obstacles.length &&
      !city.own.making &&
      !city.own.small,
    done: ({ view }) => cities({ view }).some((c) => c.own!.small),
  },
  {
    id: 'governors',
    text: 'You can put a governor in charge of a city. Each is good at one thing and gets better with time. Open Country and tap Governors.',
    hint: 'country',
    when: ({ view }) => view.you.offices > view.you.governors.length && cities({ view }).length > 0,
    done: ({ view }) => view.you.governors.length > 0 || Object.keys(view.you.plan.governors).length > 0,
  },
  {
    id: 'drift',
    text: 'One of your cities is unhappy and looks to a neighbour whose culture is stronger. It may join them. Select it to see how long you have, and make it happier with luxuries or buildings such as an Amphitheatre.',
    when: (m) => cities(m).some((c) => !!c.own!.drift?.n),
    done: (m) => m.view.you.events.some((e) => e.type === 'drift' && e.owner === m.view.seat && !e.on),
  },
  {
    id: 'parks',
    text: 'There is beautiful land near this city. Protect it as a national park, and it brings culture and visitors for good.',
    hint: 'park',
    when: ({ view, city }) => !!city?.own && parkPlots(view, city, view.you.techs).length > 0,
    done: ({ view }) =>
      Object.keys(view.you.plan.parks).length > 0 || view.tiles.some((t) => !!t?.pk && t.o === view.seat),
  },
  {
    id: 'met',
    text: 'You have met another country. Open Rivals to compare scores, make deals or declare war.',
    hint: 'rivals',
    when: (m) => rivals(m).some((p) => p.met),
  },
  {
    id: 'town-asks',
    text: 'An independent town asks for help. Open Rivals, then Others, to see what it wants. Towns you help become friends, and send you something every turn.',
    hint: 'rivals',
    when: (m) => m.view.towns.some((t) => t.ask && !t.ask.done),
    done: (m) => m.view.towns.some((t) => t.ask?.done || t.grateful),
  },
  {
    id: 'chat',
    text: 'You are playing with friends. Tap here to write to everyone, or to one of them in private.',
    hint: 'chat',
    when: (m) => turn(m) > 1 && m.view.players.some((p) => p.kind === 'human' && p.seat !== m.view.seat),
  },
  {
    id: 'offer',
    text: 'Another country offers you a deal. Open Rivals to read it. It runs out when this turn ends.',
    hint: 'rivals',
    when: (m) => rivals(m).some((p) => p.proposal),
    done: (m) => Object.keys(m.view.you.plan.accept).length > 0,
  },
  {
    id: 'treaty',
    text: 'You can now sign treaties. Open Rivals and tap Treaties and trade to offer open borders, an alliance or a trade.',
    hint: 'rivals',
    when: (m) =>
      rivals(m).some((p) => p.met && !p.atWar) &&
      (['borders', 'alliance'] as const).some((id) => knowsPact(m.view.you.techs, id)),
    done: (m) => rivals(m).some((p) => p.pacts?.some((x) => x.kind !== 'truce')),
  },
  {
    id: 'peace-terms',
    text: 'Wars can end in a bargain. Open Rivals and tap Treaties and trade to offer or ask for gold, cities or promises along with peace.',
    hint: 'rivals',
    when: (m) => rivals(m).some((p) => p.atWar && p.met) && m.view.you.events.some((e) => e.type === 'fight'),
    done: (m) => Object.values(m.view.you.plan.deals).some((d) => d.pacts.includes('peace')),
  },
  {
    id: 'reputation',
    text: 'Countries remember what others do. Open Rivals and tap a country’s trust to see why, and to praise, condemn or stop trading with them.',
    hint: 'rivals',
    when: (m) => rivals(m).some((p) => p.met && !!p.deeds?.some((d) => d.points !== 0)),
    done: (m) => Object.keys(m.view.you.plan.words).length > 0,
  },
  {
    id: 'spy',
    text: 'You have a spy. Open Rivals, then Spies, to send them to a rival city or to guard one of yours.',
    hint: 'rivals',
    when: (m) => m.view.you.spies.length > 0,
    done: (m) => m.view.you.spies.some((s) => s.next || s.city),
  },
  {
    id: 'pilgrims',
    text: 'You have enough faith to send pilgrims. Open Culture, then Beliefs, to win over a city abroad. It brings you gold and culture once enough people there share your beliefs.',
    hint: 'society',
    when: (m) =>
      m.view.you.society.faith >= m.view.you.society.pilgrimCost && pilgrimGoals(m.view).length > 0,
    done: (m) => m.view.you.plan.pilgrims !== null,
  },
  {
    id: 'held-spy',
    text: 'One of your spies was caught and is held abroad. Another spy can free them: open Rivals, then Spies.',
    hint: 'rivals',
    when: (m) =>
      m.view.you.spies.some((s) => rescueInTime(s, m.view.turn, m.view.speed)) &&
      m.view.you.spies.some((s) => !s.held),
    done: (m) => m.view.you.spies.some((s) => s.next && s.next !== 'home' && s.next.mission === 'rescue'),
  },
  {
    id: 'coalition',
    text: 'Someone went too far, and others can join forces against them. Open Rivals, then Council, to see the aim and the reward.',
    hint: 'rivals',
    when: (m) => m.view.coalitions.some((c) => c.open),
    done: (m) => Object.keys(m.view.you.plan.join).length > 0,
  },
  {
    id: 'laws',
    text: 'The World Council will vote on rules that count for everyone. Open Rivals, then Council, to read them. Until the vote, you can bargain for votes under Treaties and trade.',
    hint: 'rivals',
    when: (m) => !!m.view.laws.agenda,
    done: (m) => Object.keys(m.view.you.plan.laws).length > 0,
  },
  {
    id: 'winning',
    text: 'The match can be won before its last turn. Open Rivals, then Winning, to see how close everyone is.',
    hint: 'rivals',
    when: (m) => m.view.wins.length > 0 && turn(m) > 5 && m.view.turn > m.view.turnLimit / 2,
  },
  {
    id: 'disaster',
    text: ({ view }) =>
      `Nature gives a warning: ${DISASTERS[view.disasters![0]!.kind].name.toLowerCase()} is coming. The marked land is in danger. Move units off it, or into a city, before it strikes.`,
    when: (m) => !!m.view.disasters?.length,
  },
  {
    id: 'plague',
    text: 'A plague has come. Send this group of Healers into a city that is ill, or beside it. Tap a city to close its gates, which keeps the plague out.',
    when: (m) => m.unit?.type === 'healers' && m.unit.owner === m.view.seat,
  },
  {
    id: 'folk',
    text: 'These people are looking for a home. Take them in for gold, or let a soldier stand beside them until they are safely on their way.',
    when: (m) => m.view.units.some((u) => u.folk?.host),
    done: (m) => Object.keys(m.view.you.plan.welcome).length > 0,
  },
  {
    id: 'power',
    text: 'Factories need power, and give only half without it. Any city can build a power station, and all your cities share what it makes. Open Country, then Power and climate, to see how much you need.',
    hint: 'country',
    when: (m) => !!m.view.climate && m.view.you.grid.share < 1,
  },
  {
    id: 'sea',
    text: 'The world is warming, because of the coal and oil that countries burn. Once it is warm enough, the sea rises and floods low land. Open Map, then Rising sea, to see where. Sea Walls keep a city’s land dry.',
    hint: 'map',
    when: (m) => !!m.view.climate && (m.view.climate.warmth >= 0.6 || m.view.climate.rises !== null),
  },
  {
    id: 'worker',
    text: 'Workers improve land inside your borders. Send this one to a tile near your city, then choose what to build.',
    when: (m) => can(m, 'improve') && !m.unit!.order && cities(m).length > 0,
    done: (m) => mine(m).some((u) => u.order?.do === 'improve'),
  },
  {
    id: 'road',
    text: 'You can now build roads. Units go twice as fast on them, and trade along them earns more. Select a Worker in a city and send it to another one, or tap any place and choose to build a road on the way.',
    when: (m) => can(m, 'improve') && !!bestRoad(m.view.you.techs) && missingLinks(m.view).length > 0,
    done: (m) => mine(m).some((u) => u.order?.do === 'road'),
  },
  {
    id: 'work-alone',
    text: 'Workers can look after your land alone. Tap Work alone, and this one chooses its own jobs until you call it back.',
    hint: 'alone',
    when: (m) => can(m, 'improve') && !m.unit!.order && turn(m) > 20,
    done: (m) => mine(m).some((u) => u.auto && autoTask(u.type) === 'improve'),
  },
  {
    id: 'list',
    text: 'You can line up what a city makes next. Select a city, tap Change, and tap + beside anything to add it to the list.',
    when: (m) => cities(m).length > 1,
    done: (m) => cities(m).some((c) => c.own!.queue.length > 0),
  },
  {
    id: 'goal',
    text: 'Research can follow a plan. Open the technology tree, tap something far away and choose Work towards this.',
    hint: 'research',
    when: (m) => turn(m) > 12,
    done: (m) => m.view.you.goal !== null,
  },
  {
    id: 'heir',
    text: 'Your country will soon get a new ruler. Open Country, then Strengths, to choose between two. Each brings something else, so think about what comes next.',
    hint: 'country',
    when: (m) => heirNeeded(m.view),
    done: (m) => !!m.view.you.society.heir,
  },
  {
    id: 'aim',
    text: 'Your people suggest goals. Open Country, then Goals, and take one on. Reaching it helps you for the rest of the match.',
    hint: 'country',
    when: (m) => m.view.you.feats.offer.length > 0,
    done: (m) => !!m.view.you.feats.aim,
  },
  {
    id: 'fame',
    text: 'Great deeds bring fame. How much you earn in an era decides whether a golden or a dark age comes next. Open Country, then Age, to see how you are doing.',
    hint: 'country',
    when: (m) => m.view.you.ages.glories.length > 0,
  },
  {
    id: 'age-focus',
    text: 'This age has a focus for you to choose. Open Country, then Age.',
    hint: 'country',
    when: (m) => m.view.you.ages.options.length > 0 && !m.view.you.ages.picks.length,
    done: (m) => m.view.you.society.age.focus.length > 0,
  },
  {
    id: 'fair',
    text: 'Every country can take part in this event. Open More, then Fairs and Games, and choose how much of your production to give. Even a small country can win a medal.',
    hint: 'more',
    when: (m) => !!m.view.fairs.now && cities(m).length > 0,
    done: (m) => !!m.view.fairs.now?.share,
  },
  {
    id: 'head-start',
    text: 'What you do can speed up research. Open Research to see the small task that gives a head start on each technology.',
    hint: 'research',
    when: (m) => turn(m) > 6,
    done: (m) => m.view.you.feats.starts.length > 3,
  },
  {
    id: 'map-views',
    text: 'The map can show more. Tap here to colour it by resources, good places for cities, danger or trade, or to put a mark on it for later.',
    hint: 'map',
    when: (m) => turn(m) > 6 && cities(m).length > 0,
    done: (m) => m.view.pins.some((p) => p.by === m.view.seat),
  },
  {
    id: 'town-friend',
    text: 'Your town can stand by one country, which then gets what its allies used to get. Open Rivals, then Your town, to choose.',
    hint: 'rivals',
    when: (m) => {
      const me = m.view.players[m.view.seat]!;
      return m.view.you.holdsTown && me.friend === undefined && rivals(m).some((p) => p.met && !p.atWar);
    },
    done: (m) => m.view.players[m.view.seat]!.friend !== undefined || m.view.you.plan.friend != null,
  },
  {
    id: 'hurt',
    text: 'This unit is hurt. Units heal when they stay still and out of a fight, fastest inside a city.',
    when: (m) => !!m.unit && m.unit.hp < 60,
  },
  {
    id: 'expand',
    text: 'One city is a start. Make a Settler to found another, before someone else takes the land.',
    when: (m) =>
      cities(m).length === 1 && cities(m)[0]!.size > 1 && turn(m) > 8 && !m.view.players[m.view.seat]!.leads,
    done: (m) => cities(m).length > 1,
  },
  {
    id: 'book',
    text: 'Want to know more about anything? The encyclopedia under More explains every unit, building and rule.',
    hint: 'more',
    when: (m) => turn(m) > 5,
  },
];

export const readTips = (): string[] => {
  const saved = recall<unknown>('tips', []);
  return Array.isArray(saved) ? saved.filter((t) => typeof t === 'string') : [];
};
export const saveTips = (read: readonly string[]): void => remember('tips', read);

/** Tips the player has just shown they know. */
export const learned = (m: Moment, read: readonly string[]): string[] =>
  TIPS.filter((t) => !read.includes(t.id) && t.done?.(m)).map((t) => t.id);
export const tipFor = (m: Moment, read: readonly string[]): Tip | undefined =>
  m.view.you.confirmed || m.view.ending || !m.view.players[m.view.seat]!.alive
    ? undefined
    : TIPS.find((t) => !read.includes(t.id) && t.when(m));
