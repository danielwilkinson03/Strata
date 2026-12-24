import {
  BELIEFS,
  BUILDINGS,
  ERAS,
  type GameEvent,
  GOVERNMENTS,
  IMPROVEMENTS,
  type Item,
  NATURAL_WONDERS,
  type Order,
  ownerLook,
  PEOPLE,
  POLICIES,
  parseItem,
  RAIDERS,
  resourceDef,
  TECHS,
  TOWNS,
  TREASURES,
  UNITS,
  type UnitTypeId,
  type View,
  WONDERS,
} from '@strata/engine';
import type { ClientError } from './client/client.ts';

export const itemName = (item: Item): string => {
  const { unit, building, wonder } = parseItem(item);
  return unit ? UNITS[unit].name : wonder ? WONDERS[wonder].name : BUILDINGS[building!].name;
};
export const yearText = (year: number): string => (year < 0 ? `${-year} BCE` : `${year} CE`);
export const signed = (n: number): string => (n < 0 ? `−${Math.abs(n)}` : `+${n}`);
export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export function orderText(order: Order | null | undefined): string {
  switch (order?.do) {
    case 'move':
      return 'Moving when the turn ends';
    case 'shoot':
      return 'Shooting when the turn ends';
    case 'nuke':
      return 'Launching when the turn ends';
    case 'patrol':
      return 'On patrol: meets enemy aircraft nearby';
    case 'pillage':
      return 'Pillaging when the turn ends';
    case 'upgrade':
      return `Becoming a ${UNITS[order.into].name} when the turn ends`;
    case 'found':
      return 'Founding a city when the turn ends';
    case 'improve':
      return `Building a ${IMPROVEMENTS[order.what].name.toLowerCase()}`;
    case 'dig':
      return 'Digging for artifacts';
    case 'fortify':
      return 'Dug in and holding';
    case 'wait':
      return 'Waiting this turn';
    case 'disband':
      return 'Leaving your service when the turn ends';
    default:
      return 'Needs orders';
  }
}

export interface News {
  text: string;
  tone: 'good' | 'bad' | 'plain';
  at?: number;
}
export function newsFor(e: GameEvent, view: View): News | null {
  const who = (owner: number) => ownerLook(view, owner).name;
  const whose = (owner: number) => (owner === RAIDERS ? "the raiders'" : `${who(owner)}'s`);
  switch (e.type) {
    case 'founded':
      return { text: `${e.city} was founded.`, tone: 'good', at: e.at };
    case 'built':
      return { text: `${e.city} finished: ${itemName(e.item)}.`, tone: 'good', at: e.at };
    case 'learned':
      return { text: `Your people learned ${TECHS[e.tech].name}.`, tone: 'good' };
    case 'era':
      return { text: `You have entered the ${ERAS[e.era]!.name}.`, tone: 'good' };
    case 'met':
      return { text: `You met ${who(e.seat)}.`, tone: 'plain' };
    case 'fight': {
      const mine = e.mine ? `Your ${UNITS[e.mine].name}` : 'Your city';
      const theirs = e.theirs ? `${whose(e.seat)} ${UNITS[e.theirs].name}` : `${whose(e.seat)} city`;
      const end = e.lost ? ' and was lost' : e.won ? ' and won' : '';
      return {
        text: `${mine} fought ${theirs}${end}. Dealt ${e.dealt} damage, took ${e.taken}.`,
        tone: e.lost ? 'bad' : e.won ? 'good' : 'plain',
        at: e.at,
      };
    }
    case 'took-city':
      return { text: `You captured ${e.city} from ${who(e.from)}.`, tone: 'good', at: e.at };
    case 'lost-city':
      return { text: `${who(e.to)} captured ${e.city}.`, tone: 'bad', at: e.at };
    case 'captured':
      return { text: `You captured a ${UNITS[e.unit].name}.`, tone: 'good', at: e.at };
    case 'lost-unit':
      return { text: `Your ${UNITS[e.unit].name} was captured.`, tone: 'bad', at: e.at };
    case 'found-failed':
      return { text: 'A city could not be founded there: another city is too close.', tone: 'bad', at: e.at };
    case 'war':
      return e.byMe
        ? { text: `You are now at war with ${who(e.seat)}.`, tone: 'plain' }
        : { text: `${who(e.seat)} declared war on you. They can attack when this turn ends.`, tone: 'bad' };
    case 'peace':
      return { text: `You are at peace with ${who(e.seat)}.`, tone: 'good' };
    case 'peace-offer':
      return { text: `${who(e.seat)} offers you peace.`, tone: 'plain' };
    case 'covered':
      return { text: 'You ran out of time, so a bot finished that turn for you.', tone: 'bad' };
    case 'eliminated':
      return e.seat === view.seat
        ? { text: 'Your country has fallen.', tone: 'bad' }
        : { text: `${who(e.seat)} is out of the match.`, tone: 'plain' };
    case 'broke':
      return { text: `You ran out of gold, so a ${UNITS[e.unit].name} left.`, tone: 'bad' };
    case 'blocked':
      return {
        text: `Your ${UNITS[e.unit].name} could not move: the way is blocked.`,
        tone: 'bad',
        at: e.at,
      };
    case 'switched':
      return {
        text: `${e.city}: ${itemName(e.from)} is outdated. ${e.to ? `Its progress moved to ${itemName(e.to)}.` : 'Its progress became gold.'}`,
        tone: 'plain',
        at: e.at,
      };
    case 'level':
      return { text: `Your ${UNITS[e.unit].name} has earned a promotion.`, tone: 'good', at: e.at };
    case 'upgraded':
      return { text: `Your ${UNITS[e.from].name} became a ${UNITS[e.to].name}.`, tone: 'good', at: e.at };
    case 'upgrade-failed':
      return {
        text: `Your ${UNITS[e.unit].name} could not be upgraded. No gold was spent on it.`,
        tone: 'bad',
        at: e.at,
      };
    case 'wrecked':
      return {
        text: `You wrecked a ${IMPROVEMENTS[e.what].name.toLowerCase()} belonging to ${who(e.seat)} and took ${e.gold} gold.`,
        tone: 'good',
        at: e.at,
      };
    case 'lost-land':
      return {
        text: `${who(e.seat)} wrecked your ${IMPROVEMENTS[e.what].name.toLowerCase()}.`,
        tone: 'bad',
        at: e.at,
      };
    case 'no-supply':
      return {
        text: `${e.city} stopped making ${itemName(e.item)}: you do not have enough of what it needs. Its progress is kept.`,
        tone: 'bad',
        at: e.at,
      };
    case 'nuke': {
      const by = e.by === view.seat ? 'You' : who(e.by);
      return {
        text: e.stopped
          ? `${by} launched a nuclear weapon, but it was shot down.`
          : `${by} used a nuclear weapon.`,
        tone: 'bad',
        ...(e.at === undefined ? {} : { at: e.at }),
      };
    }
    case 'nuke-loss':
      return {
        text: `Nuclear blast or fallout: ${[
          ...(e.city ? [`${e.city} was devastated`] : []),
          ...(e.units ? [`you lost ${plural(e.units, 'unit')}`] : []),
          ...(e.hurt ? [`${plural(e.hurt, 'unit')} of yours ${e.hurt === 1 ? 'was' : 'were'} hurt`] : []),
          ...(e.land
            ? [`${plural(e.land, 'tile')} of your land ${e.land === 1 ? 'was' : 'were'} ruined`]
            : []),
        ].join(', ')}.`,
        tone: 'bad',
        at: e.at,
      };
    case 'wonder-built': {
      const { name } = WONDERS[e.wonder];
      if (e.seat === view.seat)
        return { text: `${e.city} completed a wonder: ${name}!`, tone: 'good', at: e.at };
      const by = e.seat === null ? 'A country you have not met' : who(e.seat);
      return { text: `${by} completed a wonder: ${name}.`, tone: 'plain' };
    }
    case 'wonder-missed':
      return {
        text: `${e.city} was too late to build ${WONDERS[e.wonder].name}. You got ${e.gold} gold for the work.`,
        tone: 'bad',
        at: e.at,
      };
    case 'trade-ended':
      return { text: `The trade route from ${e.city} to ${e.to} has ended.`, tone: 'bad', at: e.at };
    case 'wonder':
      return {
        text: `You found ${NATURAL_WONDERS[e.wonder].name}, worth ${e.science} science. ${NATURAL_WONDERS[e.wonder].story}`,
        tone: 'good',
        at: e.at,
      };
    case 'camp-cleared':
      return { text: `You cleared a raider camp and took ${e.gold} gold.`, tone: 'good', at: e.at };
    case 'sacked':
      return { text: `Raiders sacked ${e.city} and carried off ${e.gold} gold.`, tone: 'bad', at: e.at };
    case 'pillaged':
      return { text: `Raiders wrecked a ${IMPROVEMENTS[e.what].name.toLowerCase()}.`, tone: 'bad', at: e.at };
    case 'town-met':
      return {
        text: `You met the independent town of ${TOWNS[e.town].name}. ${TOWNS[e.town].story}`,
        tone: 'good',
        at: e.at,
      };
    case 'town-fell':
      return { text: `The independent town of ${TOWNS[e.town].name} has fallen.`, tone: 'plain' };
    case 'town-ally':
      return e.on
        ? { text: `${TOWNS[e.town].name} is now your ally.`, tone: 'good', at: e.at }
        : { text: `${TOWNS[e.town].name} is no longer your ally.`, tone: 'bad', at: e.at };
    case 'policy':
      return { text: `Your people learned a policy: ${POLICIES[e.policy].name}.`, tone: 'good' };
    case 'belief':
      return { text: `Your people took up a belief: ${BELIEFS[e.belief].name}.`, tone: 'good' };
    case 'government':
      return { text: `Your government is now: ${GOVERNMENTS[e.government].name}.`, tone: 'good' };
    case 'person':
      return { text: `${PEOPLE[e.person].name} has come to help your country.`, tone: 'good' };
    case 'person-used': {
      const { name, kind } = PEOPLE[e.person];
      return {
        text: e.settled
          ? `${name} settled in ${e.city}.`
          : `${name} ${{ scientist: 'shared a leap in research', engineer: `sped up the work in ${e.city}`, merchant: 'filled your treasury', artist: 'created a masterpiece', commander: 'healed and trained your army' }[kind]}.`,
        tone: 'good',
        ...(e.at === undefined ? {} : { at: e.at }),
      };
    }
    case 'treasure': {
      const { name, kind } = TREASURES[e.treasure];
      return {
        text: `${kind === 'artifact' ? 'You dug up a treasure' : 'You have a new masterpiece'}: ${name}. ${e.city ? `It is on display in ${e.city}.` : 'It is in storage until a city has room for it.'}`,
        tone: 'good',
        ...(e.at === undefined ? {} : { at: e.at }),
      };
    }
    case 'finished':
      return null;
  }
}

export const ERRORS: Record<ClientError, string> = {
  'bad-request': 'That did not work. Please try again.',
  'wrong-turn': 'The turn had already ended, so that was not used.',
  'already-confirmed': 'You have already ended this turn.',
  'match-over': 'This match is over.',
  eliminated: 'Your country is out of this match.',
  'not-yours': 'That is no longer yours.',
  'not-allowed': 'You cannot do that there.',
  'cannot-reach': 'There is no way to get there.',
  'no-target': 'There is no enemy there.',
  'at-peace': 'You are at peace with them. Declare war first.',
  'too-poor': 'You do not have enough gold.',
  'no-routes': 'All your trade routes are in use.',
  'no-room': 'There is no room for that.',
  'not-found': 'No match was found with that code.',
  'not-a-member': 'You are not in this match.',
  'not-the-host': 'Only the host can start the match.',
  'already-started': 'That match has already started.',
  'not-started': 'The match has not started yet.',
  away: 'A bot is playing for you. Come back first.',
  'match-full': 'That match is full.',
  'country-taken': 'Someone already picked that country.',
  'sign-in-needed': 'Please sign in again.',
  'not-invited': 'You need a match code from a friend to play online.',
  'update-needed': 'This version of the game is out of date. Please get the newest one.',
  'server-error': 'The game server had a problem. Nothing was lost. Please try again.',
  offline: 'No connection. Nothing was lost. Please try again.',
};

export const range = ([low, high]: readonly [number, number]): string =>
  low === high ? `${low}` : `${low} to ${high}`;

/** One line on what a unit does, for its card and the production list. */
export function strengthText(type: UnitTypeId): string {
  const u = UNITS[type];
  const parts = u.nuke
    ? [`nuclear weapon, used once`, `range ${u.nuke.range}`, `blast ${plural(u.nuke.blast, 'tile')}`]
    : [
        ...(u.domain === 'air' ? [] : [`strength ${u.strength}`]),
        ...(u.ranged
          ? [
              `${u.domain === 'air' ? 'strikes' : 'shoots'} for ${u.ranged.strength} within ${plural(u.ranged.range, 'tile')}`,
            ]
          : []),
        ...(u.carries ? [`carries ${u.carries} aircraft`] : []),
        ...(u.guardsAir ? ['fights aircraft'] : []),
        ...(u.hidden ? ['hard to spot'] : []),
      ];
  if (u.resource) parts.push(`needs ${resourceDef(u.resource).name.toLowerCase()}`);
  return parts.join(', ');
}
