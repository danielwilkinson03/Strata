import {
  type Action,
  FAIR_SHARES,
  followsGeneral,
  heirNeeded,
  type LawId,
  parseVow,
  type View,
  type ViewCoalition,
  type ViewSpy,
  type ViewUnit,
  type VowKey,
  type WonderId,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import type { Audience } from '../../portraits/mood.ts';
import { plural } from '../../text.ts';

export type Send = (action: Action) => Promise<boolean>;

/** The parts of the city screen. */
export type CityTab = 'build' | 'people' | 'trade' | 'about';

/** The parts of the culture screen. */
export type SocietyTab = 'rule' | 'beliefs' | 'people' | 'treasures';

/** The parts of the country screen. */
export type CountryTab = 'cities' | 'units' | 'companies' | 'strengths' | 'goals' | 'age' | 'score';

/** The parts of the rivals screen. */
export type RivalsTab = 'countries' | 'towns' | 'spies' | 'council' | 'winning';

/** What the advisor is asked about: everything, one city or what to study. */
export type AdviceOn = 'all' | 'study' | { city: string };

/** The panels that can be open over the map. Opening one from another stacks them. */
export type Panel =
  | { at: 'research' }
  | { at: 'production'; city: string; tab?: CityTab }
  | { at: 'wonder'; ids: WonderId[] }
  | { at: 'country'; tab?: CountryTab }
  | { at: 'rivals'; tab?: RivalsTab }
  /** `extra` is for one opened on top of news that has not been read yet, which closing it must leave. */
  | { at: 'talk'; seat: number; extra?: boolean }
  | { at: 'standing'; seat: number }
  /** `to` is a seat. Left out, it opens on whatever is new. */
  | { at: 'chat'; to?: number }
  | { at: 'society'; tab?: SocietyTab }
  | { at: 'more' }
  | { at: 'advisor'; about?: AdviceOn }
  | { at: 'places' }
  /** The moment from history that waits for an answer, and the list of all the player had. */
  | { at: 'moment' }
  | { at: 'moments' }
  /** World's Fairs and Olympic Games. */
  | { at: 'fair' }
  /** The crisis going on, and those before it. */
  /** `opened`: by itself, as the turn began. */
  | { at: 'crises'; opened?: true }
  /** A crisis that was announced or is over, over the whole screen. */
  | { at: 'crisis' }
  /** Power, carbon and the sea. */
  | { at: 'climate' }
  /** One place, to read about it or name it. */
  | { at: 'place'; id: string }
  /** Bargaining with the raiders of one camp, by its tile. */
  | { at: 'camp'; tile: number }
  /** What a small town lives from, or would. */
  | { at: 'role'; city: string }
  /** Governors. With a city, one to send there. */
  | { at: 'governors'; city?: string }
  /** Soldiers for rent, for one city. */
  | { at: 'hire'; city: string }
  /** Map views and marks. */
  | { at: 'map' }
  /** The player's own mark on a tile. */
  | { at: 'pin'; tile: number }
  | { at: 'night' }
  | { at: 'news'; since: number; away?: boolean }
  | { at: 'era'; era: number }
  /** Rulers with something to say, one after another. */
  | { at: 'audience'; all: Audience[] }
  | { at: 'age' }
  | { at: 'book' }
  | { at: 'entry'; id: EntryId }
  | { at: 'settings' }
  | { at: 'end' }
  | { at: 'ending' }
  | { at: 'story' }
  /** For a player whose country fell: choosing a town, and later, whom it stands by. */
  | { at: 'lead' };

/** What every panel is given, so it can close, go back and open others. */
export interface Place {
  onClose: () => void;
  onBack: (() => void) | undefined;
  covered: boolean;
  open: (panel: Panel) => void;
}

/** Whoever has already moved this turn is where the player wants them, even if they could go a little further. */
export const needsOrders = (view: View): ViewUnit[] =>
  view.units.filter(
    (u) => u.owner === view.seat && !u.order && !u.auto && u.left === undefined && !followsGeneral(view, u),
  );
/** What the culture screen is waiting for, most pressing first. Nothing is lost by leaving it. */
export function societyNeeds(view: View): { text: string; tab: SocietyTab } | null {
  const s = view.you.society;
  if (s.guests.some((g) => !g.use) && view.cities.some((c) => c.own))
    return { text: 'Great person waiting', tab: 'people' };
  const { culture } = view.you.income;
  if (!s.goal && s.policyChoices.length && s.culture + culture >= s.policyCost)
    return { text: 'Choose a policy', tab: 'rule' };
  if (!s.belief && s.beliefChoices.length && s.faithIncome > 0 && s.faith + s.faithIncome >= s.beliefCost)
    return { text: 'Choose a belief', tab: 'beliefs' };
  return null;
}
/** A spy at home with nothing to do. */
export const isIdle = (s: ViewSpy): boolean => !s.city && !s.next && !s.held;
/** Whether there are goals to choose from. Leaving them for now is a choice too, so it is asked once a turn. */
export const aimNeeds = (view: View): boolean =>
  view.you.feats.offer.length > 0 && !view.you.feats.aim && view.players[view.seat]!.alive;
/** Whether it is time to choose the next ruler. */
export const heirNeeds = (view: View): boolean =>
  heirNeeded(view) && !view.ending && view.players[view.seat]!.alive;
/** Whether this age still has a focus to choose. */
export const ageNeeds = (view: View): boolean => {
  const { options, open, picks } = view.you.ages;
  return Math.min(open, options.length) > picks.length && view.players[view.seat]!.alive;
};
/** Whether a moment from history waits for a decision. */
export const momentNeeds = (view: View): boolean => {
  const { open } = view.you.fate;
  return !!open && !open.answer && !view.ending && view.players[view.seat]!.alive;
};
/**
 * Whether this player gives nothing to an event that has just begun, or that ends this turn with a medal still
 * in reach.
 */
export const fairNeeds = (view: View): boolean => {
  const { now } = view.fairs;
  if (!now) return false;
  const most = now.work + (now.production * Math.max(...FAIR_SHARES) * (100 + now.help)) / 10_000;
  const { bronze } = now.marks;
  return (
    !now.share &&
    view.players[view.seat]!.alive &&
    view.cities.some((c) => c.own) &&
    (view.turn === now.since || (view.turn === now.until && now.work < bronze && most >= bronze))
  );
};
/** Whether the World Council votes as this turn ends. */
export const votesNow = (view: View): boolean => view.council?.next === view.turn;
/** Rules it votes on as this turn ends. */
export const lawsNow = (view: View): LawId[] => {
  const { agenda } = view.laws;
  return agenda?.turn === view.turn ? agenda.laws : [];
};
/** What the player promised others, also in deals accepted this turn. */
const promises = (view: View): { to: string; what: VowKey }[] =>
  view.players.flatMap((p) => [
    ...(p.vows ?? []).filter((v) => v.mine).map((v) => ({ to: p.name, what: v.what })),
    ...(view.you.plan.accept[p.seat] === undefined ? [] : (p.proposal?.take.vows ?? [])).map((what) => ({
      to: p.name,
      what,
    })),
  ]);
/** To whom the player promised a vote on a rule, and which. Everyone was promised the same. */
export const promiseOn = (view: View, law: LawId): { to: string; yes: boolean }[] =>
  promises(view)
    .filter(({ what }) => what === `yes:${law}` || what === `no:${law}`)
    .map(({ to, what }) => ({ to, yes: what === `yes:${law}` }));
/** To whom the player promised a vote for a leader, and whom to elect. */
export const promisedLeader = (view: View): { to: string; seat: number }[] =>
  promises(view).flatMap(({ to, what }) => {
    const { kind, on } = parseVow(what);
    return kind === 'elect' ? [{ to, seat: on! }] : [];
  });
/** Whether the player still has a leader to choose. A promise votes by itself. */
export const leaderOpen = (view: View): boolean =>
  votesNow(view) && view.you.plan.vote === null && !promisedLeader(view).length;
/** Rules the player still has to vote on. */
export const lawsOpen = (view: View): LawId[] =>
  lawsNow(view).filter((law) => view.you.plan.laws[law] === undefined && !promiseOn(view, law).length);
/** Calls to join forces that the player has not answered. */
export const callsOpen = (view: View): ViewCoalition[] =>
  view.coalitions.filter(
    (c) => c.open && !c.members.includes(view.seat) && view.you.plan.join[c.against] === undefined,
  );
/** How many things wait on the council's own page. */
export const toDecide = (view: View): number =>
  Number(leaderOpen(view)) + lawsOpen(view).length + callsOpen(view).length;
/**
 * What waits for an answer from the rivals screen, most pressing first. `seen` holds what the player already
 * looked at this turn, because leaving an offer or a spy alone is a choice too.
 */
export function rivalNeeds(
  view: View,
  seen: readonly string[],
): { text: string; key: string; panel: Panel } | null {
  const { plan, spies } = view.you;
  for (const p of view.players)
    if (p.proposal && p.alive && plan.accept[p.seat] === undefined && !seen.includes(`offer:${p.seat}`))
      return { text: 'Answer an offer', key: `offer:${p.seat}`, panel: { at: 'talk', seat: p.seat } };
  const council: Panel = { at: 'rivals', tab: 'council' };
  if (leaderOpen(view) && !seen.includes('vote'))
    return { text: 'Vote for a leader', key: 'vote', panel: council };
  if (lawsOpen(view).length && !seen.includes('laws'))
    return { text: 'Vote on new rules', key: 'laws', panel: council };
  for (const c of callsOpen(view))
    if (!seen.includes(`call:${c.against}`))
      return { text: 'Answer a call', key: `call:${c.against}`, panel: council };
  if (spies.some(isIdle) && !seen.includes('spies'))
    return { text: 'Send your spy', key: 'spies', panel: { at: 'rivals', tab: 'spies' } };
  return null;
}
export const turnsLeft = (cost: number, done: number, rate: number): string =>
  done >= cost
    ? 'ready'
    : rate <= 0
      ? 'stopped'
      : plural(Math.max(1, Math.ceil((cost - done) / rate)), 'turn');
export const studyTime = (view: View, cost: number, done: number): string =>
  view.you.income.science > 0
    ? turnsLeft(cost, done, view.you.income.science)
    : 'starts with your first city';

/** Below this, seconds are shown too. */
export const COUNT_SECONDS_MS = 10 * 60_000;
/** "9 h 5 min", "4:05" near the end, or null while nobody is being hurried. */
export function timeLeft(deadline: number | null, now: number): string | null {
  if (deadline === null) return null;
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  if (seconds * 1000 < COUNT_SECONDS_MS)
    return `${Math.floor(seconds / 60)}:${`${seconds % 60}`.padStart(2, '0')}`;
  const minutes = Math.ceil(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h${minutes % 60 && hours < 3 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`;
}
