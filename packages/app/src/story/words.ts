import {
  CIVS,
  ERAS,
  MAP_TYPES,
  type Moment,
  NATURAL_WONDERS,
  PROJECTS,
  SPEEDS,
  TOWNS,
  type VictoryId,
  WONDERS,
} from '@strata/engine';
import { capital, landOf, listText } from '../text.ts';
import type { IconName } from '../ui/Icon.tsx';
import type { Beat, Finished } from './board.ts';

type Cast = Pick<Finished, 'players' | 'story'>;

const ICONS: Record<Moment['what'], IconName> = {
  capital: 'city',
  took: 'strength',
  given: 'city',
  joined: 'people',
  fallen: 'remove',
  return: 'city',
  war: 'strength',
  peace: 'done',
  era: 'up',
  wonder: 'wonder',
  natural: 'sight',
  nuke: 'strength',
  project: 'science',
  coalition: 'shield',
  leader: 'people',
};
export const iconOf = (m: Moment): IconName => ICONS[m.what];

/**
 * Players by name alone: the scores beside the film say which country is theirs. Bots go by their country,
 * because their ruler may have been someone else at the time.
 */
const nameIn = ({ players, story }: Cast, owner: number): string => {
  const town = story.towns.find((t) => t.owner === owner);
  const p = players[owner];
  if (p?.kind === 'bot') return landOf(p.civ);
  return p?.name ?? (town ? TOWNS[town.id].name : 'raiders');
};

/** A caption may begin with "the Aztec Empire". */
const sentence = (text: string): string => (text.startsWith('the ') ? capital(text) : text);

export const momentText = (m: Moment, cast: Cast): string => sentence(textOf(m, cast));
function textOf(m: Moment, cast: Cast): string {
  const who = nameIn(cast, m.seat);
  switch (m.what) {
    case 'capital':
      return `${who} founds ${m.city}`;
    case 'took':
      return `${who} captures ${m.city} from ${nameIn(cast, m.from)}`;
    case 'given':
      return `${m.city} passes from ${nameIn(cast, m.from)} to ${who}`;
    case 'joined':
      return `${m.city} leaves ${nameIn(cast, m.from)} to join ${who}`;
    case 'fallen':
      return cast.players[m.seat]!.kind === 'bot'
        ? `${who} falls, and is out of the match`
        : `${CIVS[cast.players[m.seat]!.civ].name} falls, and ${who} is out of the match`;
    case 'return':
      return `${who} comes back as the leader of ${TOWNS[m.town].name}`;
    case 'war':
      return m.both
        ? `War breaks out between ${who} and ${nameIn(cast, m.on)}`
        : `${who} goes to war with ${nameIn(cast, m.on)}`;
    case 'peace':
      return `${who} and ${nameIn(cast, m.with)} make peace`;
    case 'era':
      return `${who} is the first to enter the ${ERAS[m.era]!.name}`;
    case 'wonder':
      return `${who} completes a wonder: ${WONDERS[m.wonder].name}`;
    case 'natural':
      return `${who} is the first to find ${NATURAL_WONDERS[m.wonder].name}`;
    case 'nuke':
      return m.stopped
        ? `${who} launches a nuclear weapon, but it is shot down`
        : `${who} uses a nuclear weapon`;
    case 'project':
      return `${who} completes a space project: ${PROJECTS[m.project].name}`;
    case 'coalition':
      return `${who} and others stand up to ${nameIn(cast, m.against)}, and succeed`;
    case 'leader':
      return `${who} is elected leader of the World Council`;
  }
}

/** The caption of a stop. Countries that did the same thing together share one sentence. */
export function beatText({ moments }: Beat, cast: Cast): string {
  const first = moments[0]!;
  const same = moments.filter((m) => m.what === first.what);
  const names = listText([...new Set(same.map((m) => nameIn(cast, m.seat)))]);
  if (same.length > 1 && first.what === 'capital') return `The first cities of ${names}`;
  if (same.length > 1 && first.what === 'coalition')
    return sentence(`${names} stand up to ${nameIn(cast, first.against)} together, and succeed`);
  const eras = same.flatMap((m) =>
    m.what === 'era' && first.what === 'era' && m.era === first.era ? [m] : [],
  );
  if (eras.length > 1 && first.what === 'era')
    return sentence(`${names} are the first to enter the ${ERAS[first.era]!.name}`);
  return momentText(first, cast);
}

const BY: Record<VictoryId, string> = {
  science: 'by reaching Mars',
  culture: 'with the favourite culture of the world',
  diplomacy: 'as leader of the World Council',
};
export function endingText({ ending, players }: Pick<Finished, 'ending' | 'players'>): string {
  const { name, civ } = players[ending.winner]!;
  const how =
    ending.reason === 'time'
      ? 'with the highest score'
      : ending.reason === 'conquest'
        ? 'as the last country standing'
        : BY[ending.reason];
  return `${name} of ${CIVS[civ].name} wins ${how}`;
}
export const matchText = ({ speed, world }: Pick<Finished, 'speed' | 'world'>): string =>
  `${SPEEDS[speed].name} match, ${MAP_TYPES[world.type].name}`;
