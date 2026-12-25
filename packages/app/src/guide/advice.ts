/** What the advisor says. The thinking is done in the engine, in `bots/advisor.ts`. */
import {
  BUILDINGS,
  type BuildReason,
  CRISES,
  DISASTERS,
  DISTRICTS,
  GOVERNMENTS,
  IMPROVEMENTS,
  type Item,
  ownerLook,
  POLICIES,
  parseItem,
  type StudyReason,
  TECHS,
  UNITS,
  type VictoryId,
  type View,
  type ViewCity,
  type Warning,
  WONDERS,
} from '@strata/engine';
import { bondName, listText, plural, threatText } from '../text.ts';

const YIELD_USE = {
  food: 'More food, so the city grows faster.',
  production: 'More production, so the city makes everything faster.',
  gold: 'More gold, for upkeep and for buying things.',
  science: 'More science, so you learn new technologies sooner.',
  culture: 'More culture, for borders and policies.',
} as const;

const cityName = (view: View, id: string): string => view.cities.find((c) => c.id === id)?.name ?? 'A city';
const unitName = (view: View, id: string): string => {
  const u = view.units.find((o) => o.id === id);
  return u ? UNITS[u.type].name : 'A unit';
};
/** "ends this turn" or "when turn 40 ends" */
const endOf = (view: View, turn: number): string =>
  turn <= view.turn ? 'when this turn ends' : `when turn ${turn} ends`;

/** Why a city should make something, as a sentence. */
export function buildReason(city: ViewCity, item: Item, r: BuildReason): string {
  switch (r.why) {
    case 'threat':
      return `Enemies near ${city.name} are stronger than its guards.`;
    case 'unguarded':
      return `No soldier is near ${city.name} to protect it.`;
    case 'pirates':
      return 'Pirates are about, and you have no warship.';
    case 'space':
      return 'The next step to a science victory, in your strongest city.';
    case 'settle':
      return `There is good free land for a new city, ${plural(r.away, 'tile')} away.`;
    case 'work':
      return `${plural(r.tiles, 'tile')} of your land could still be improved.`;
    case 'lead':
      return `You have ${plural(r.soldiers, 'soldier')}, and they fight better with a general.`;
    case 'army':
      return `You have ${plural(r.have, 'soldier')}. For a country your size${r.war ? ' at war' : ''}, about ${r.want} would be safe.`;
    case 'output':
      return YIELD_USE[r.of];
    case 'feat':
      return 'It also brings you closer to a head start, a goal or a great deed.';
    case 'town':
      return 'An independent town asks for one, and will thank you for it.';
    case 'use':
      return helpText(city, item, r.use);
  }
}

function helpText(city: ViewCity, item: Item, use: Extract<BuildReason, { why: 'use' }>['use']): string {
  const { building } = parseItem(item);
  const guards = building && BUILDINGS[building].guards;
  switch (use) {
    case 'power':
      return building && BUILDINGS[building].captures
        ? 'It takes carbon out of the air.'
        : 'Your cities share its power, and factories need that.';
    case 'sea':
      return 'It keeps the rising sea off your land.';
    case 'happiness':
      return (city.own?.happiness.total ?? 0) < 0
        ? `${city.name} is unhappy, and this helps.`
        : 'Happier people, which leaves the city room to grow.';
    case 'faith':
      return 'More faith, for beliefs that help your whole country.';
    case 'display':
      return 'Room to show treasures, which bring culture and gold.';
    case 'defence':
      return 'It makes the city harder to capture.';
    case 'training':
      return 'New soldiers start with more experience.';
    case 'district':
      return 'It makes a district of this city better.';
    case 'routes':
      return 'Room for another trade route.';
    case 'safety':
      return guards
        ? `It keeps the city safe from ${DISASTERS[guards].name.toLowerCase()}s.`
        : 'It keeps the city safe from disasters.';
    case 'jobs':
      return 'It gives your citizens skilled jobs.';
    case 'growth':
      return 'All your cities grow faster.';
  }
}

/** Why a technology is worth studying. Reasons of the same kind share a sentence. */
export function studyReasons(all: readonly StudyReason[]): string {
  const kinds = new Map<string, StudyReason[]>();
  for (const r of all) kinds.set(r.for, [...(kinds.get(r.for) ?? []), r]);
  return [...kinds.values()]
    .flatMap((same) => {
      const names = same.flatMap((r) => nameOf(r) ?? []);
      return names.length > 1 ? [studyReason(same[0]!, names.join(' or '))] : same.map((r) => studyReason(r));
    })
    .join(' ');
}

/** What a technology offers, where two of a kind fit in one sentence. */
function nameOf(r: StudyReason): string | null {
  switch (r.for) {
    case 'building':
      return BUILDINGS[r.id].name;
    case 'district':
      return DISTRICTS[r.id].name;
    case 'wonder':
      return WONDERS[r.id].name;
    case 'soldier':
      return UNITS[r.id].name;
    case 'policy':
      return POLICIES[r.id].name;
    case 'government':
      return GOVERNMENTS[r.id].name;
    default:
      return null;
  }
}

function studyReason(r: StudyReason, names = nameOf(r)): string {
  switch (r.for) {
    case 'goal':
      return `It is the next step to ${TECHS[r.tech].name}, which you are working towards.`;
    case 'head-start':
      return 'You have already earned a head start on it.';
    case 'next':
      return `It leads to ${TECHS[r.tech].name}.`;
    case 'building':
      return `Your cities can then build: ${names}.`;
    case 'district':
      return `Your cities can then build a district: ${names}.`;
    case 'wonder':
      return `It opens up a world wonder: ${names}.`;
    case 'soldier':
      return `You can then train a new unit: ${names}.`;
    case 'land':
      return `Workers can then build this: ${IMPROVEMENTS[r.id].name}.${r.tiles ? ` ${plural(r.tiles, 'tile')} of your land with something valuable on it ${r.tiles === 1 ? 'waits' : 'wait'} for that.` : ''}`;
    case 'better-land':
      return `Land you have improved gives more: ${IMPROVEMENTS[r.id].name}, on ${plural(r.tiles, 'tile')}.`;
    case 'policy':
      return `It offers a new policy: ${names}.`;
    case 'government':
      return `It offers a new government: ${names}.`;
    case 'digging':
      return 'It shows where real artifacts lie buried.';
    case 'renown':
      return 'It helps your culture become admired abroad.';
    case 'parks':
      return 'It lets you open national parks.';
    case 'sailing':
      return 'Your people can then cross water.';
    case 'trade':
      return 'It allows more trade.';
  }
}

/** What to watch out for: a short title, and what to do about it. */
export function warningText(view: View, w: Warning): { title: string; advice: string } {
  switch (w.kind) {
    case 'enemies': {
      const where = listText(w.cities.map((id) => cityName(view, id)));
      const type = UNITS[w.strongest].name;
      return {
        title: w.count === 1 ? `Enemy ${type} near ${where}` : `${w.count} enemy soldiers near ${where}`,
        advice: `${w.count === 1 ? '' : `The strongest: ${type}. `}${
          w.exposed
            ? 'Your guards there are weaker. Send soldiers into the city, make some there, or hire them.'
            : 'Your guards should hold. Keep them in the city, or fortify them.'
        }`,
      };
    }
    case 'ships':
      return {
        title: `${w.pirates ? 'Pirates' : 'Enemy ships'} near ${cityName(view, w.city)}`,
        advice: w.pirates
          ? 'They rob trade and wreck farms by the water. Sink them with a warship, or pay the camp they come from.'
          : 'They can shoot at the city and at units by the coast. Warships and stronger walls help.',
      };
    case 'camp':
      return {
        title: `A raider camp near ${cityName(view, w.city)}`,
        advice: `It is ${plural(w.away, 'tile')} away. Send a soldier to clear it out for gold, or pay the raiders to leave you alone.`,
      };
    case 'unguarded':
      return {
        title: `No soldiers at ${listText(w.cities.slice(0, 3).map((id) => cityName(view, id)))}${w.cities.length > 3 ? ` or ${w.cities.length - 3} more` : ''}`,
        advice: 'Raiders and rivals look for cities like that. One soldier in the city makes a difference.',
      };
    case 'alone': {
      const many = w.units.length > 1;
      return {
        title: many
          ? `${w.units.length} unarmed units in danger`
          : `${unitName(view, w.units[0]!)} in danger`,
        advice: many
          ? 'Enemies or raiders may be close, and these cannot fight. Move them into a city, or put a soldier on the same tile.'
          : 'Enemies or raiders may be close, and it cannot fight. Move it into a city, or put a soldier on the same tile.',
      };
    }
    case 'wounded':
      return {
        title: `${unitName(view, w.unit)} is badly hurt`,
        advice: 'An enemy is close. Pull it back to one of your cities to recover.',
      };
    case 'fallout':
      return {
        title: `${plural(w.units.length, 'unit')} in nuclear fallout`,
        advice: 'It hurts them every turn. Move them off that land.',
      };
    case 'disaster': {
      const what = DISASTERS[w.disaster].name;
      const hit = [
        ...(w.units.length ? [plural(w.units.length, 'unit')] : []),
        ...w.cities.map((id) => cityName(view, id)),
      ];
      return {
        title: `${what} expected ${endOf(view, w.strikes)}`,
        advice: `In its way: ${listText(hit)}. ${threatText(w.disaster)}`,
      };
    }
    case 'leaving':
      return {
        title: `${cityName(view, w.city)} may join ${ownerLook(view, w.to).name}`,
        advice: `Its people are unhappy, and leave in about ${plural(w.turns, 'turn')}. Make them content with a luxury or a building such as an Amphitheatre, and keep soldiers there.`,
      };
    case 'unhappy':
      return {
        title: `${cityName(view, w.city)} is ${w.mood === 'unrest' ? 'in unrest' : 'unhappy'}`,
        advice:
          'It works and grows more slowly. A luxury, or a building such as an Amphitheatre, makes people happier.',
      };
    case 'plague':
      return {
        title: `${cityName(view, w.city)} is ill`,
        advice: 'Without Healers people will die. Send Healers into the city or beside it.',
      };
    case 'crisis':
      return {
        title: `${CRISES[w.crisis][w.era].name} from turn ${w.starts}`,
        advice:
          w.crisis === 'plague'
            ? 'Healers will come to help. Healthy buildings such as an Aqueduct make your cities safer.'
            : 'Save some gold to give people a home, and keep soldiers near your cities to guide the others.',
      };
    case 'folk':
      return {
        title: 'A people without a home',
        advice: `They take up arms in ${plural(w.patience, 'turn')} unless you offer them a home, or a soldier stands beside them.`,
      };
    case 'sea':
      return {
        title: `The sea rises ${endOf(view, w.rises)}`,
        advice: `${plural(w.tiles, 'tile')} of your land will flood. Sea Walls keep a city’s land dry.`,
      };
    case 'broke':
      return {
        title: w.turns ? `Your gold runs out in ${plural(w.turns, 'turn')}` : 'Your gold runs out this turn',
        advice: 'After that, soldiers start to leave. Markets, trade routes and fewer units all help.',
      };
    case 'winning':
      return { title: winning(view, w), advice: WAYS_TO_STOP[w.how] };
    case 'treaty':
      return {
        title: `${bondName(w.pact)} with ${ownerLook(view, w.seat).name} ends soon`,
        advice:
          w.pact === 'truce'
            ? `It ends ${endOf(view, w.until)}. After that, either of you can declare war again.`
            : `It ends ${endOf(view, w.until)}. You can offer them a new one under Treaties and trade.`,
      };
  }
}

function winning(view: View, w: Extract<Warning, { kind: 'winning' }>): string {
  const who = ownerLook(view, w.seat).name;
  if (w.how === 'science')
    return w.lands === undefined
      ? `${who} is close to flying to Mars`
      : `${who} lands on Mars ${endOf(view, w.lands)}`;
  if (w.how === 'culture') return `${who} is admired almost everywhere`;
  return `${who} leads the World Council`;
}
const WAYS_TO_STOP: Record<VictoryId, string> = {
  science: 'That wins the match. Only capturing the city that guides the ship can stop it.',
  culture: 'That can win the match. More culture of your own makes it harder for them.',
  diplomacy:
    'Being elected once more wins the match. Vote for someone else, and win over towns for more votes.',
};
