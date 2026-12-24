import type { Action, View, ViewUnit, WonderId } from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { plural } from '../../text.ts';

export type Send = (action: Action) => Promise<boolean>;

/** The parts of the city screen. */
export type CityTab = 'build' | 'people' | 'trade' | 'about';

/** The parts of the culture screen. */
export type SocietyTab = 'rule' | 'beliefs' | 'people' | 'treasures';

/** The parts of the country screen. */
export type CountryTab = 'cities' | 'units' | 'goals' | 'score';

/** The parts of the rivals screen. */
export type RivalsTab = 'countries' | 'towns' | 'spies' | 'winning';

/** The panels that can be open over the map. Opening one from another stacks them. */
export type Panel =
  | { at: 'research' }
  | { at: 'production'; city: string; tab?: CityTab }
  | { at: 'wonder'; ids: WonderId[] }
  | { at: 'country'; tab?: CountryTab }
  | { at: 'rivals'; tab?: RivalsTab }
  | { at: 'talk'; seat: number }
  | { at: 'standing'; seat: number }
  /** `to` is a seat. Left out, it opens on whatever is new. */
  | { at: 'chat'; to?: number }
  | { at: 'society'; tab?: SocietyTab }
  | { at: 'more' }
  | { at: 'places' }
  /** One place, to read about it or name it. */
  | { at: 'place'; id: string }
  | { at: 'night' }
  | { at: 'news'; since: number; away?: boolean }
  | { at: 'era'; era: number }
  | { at: 'book' }
  | { at: 'entry'; id: EntryId }
  | { at: 'settings' }
  | { at: 'end' }
  | { at: 'ending' }
  | { at: 'fallen' };

/** What every panel is given, so it can close, go back and open others. */
export interface Place {
  onClose: () => void;
  onBack: (() => void) | undefined;
  covered: boolean;
  open: (panel: Panel) => void;
}

export const needsOrders = (view: View): ViewUnit[] =>
  view.units.filter((u) => u.owner === view.seat && !u.order && !u.auto);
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
/** Whether there are goals to choose from. Leaving them for now is a choice too, so it is asked once a turn. */
export const aimNeeds = (view: View): boolean =>
  view.you.feats.offer.length > 0 && !view.you.feats.aim && view.players[view.seat]!.alive;
/** Whether the World Council votes as this turn ends. */
export const votesNow = (view: View): boolean => view.council?.next === view.turn;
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
  if (votesNow(view) && plan.vote === null && !seen.includes('vote'))
    return { text: 'Vote for a leader', key: 'vote', panel: { at: 'rivals', tab: 'winning' } };
  if (spies.some((s) => !s.city && !s.next) && !seen.includes('spies'))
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
