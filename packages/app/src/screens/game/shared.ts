import {
  type Action,
  BUILDINGS,
  type itemCost,
  parseItem,
  UNITS,
  type View,
  type ViewUnit,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { plural } from '../../text.ts';

export type Send = (action: Action) => Promise<boolean>;

/** The panels that can be open over the map. Opening one from another stacks them. */
export type Panel =
  | { at: 'research' }
  | { at: 'production'; city: string }
  | { at: 'country' }
  | { at: 'rivals' }
  | { at: 'more' }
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
  view.units.filter((u) => u.owner === view.seat && !u.order);
export const turnsLeft = (cost: number, done: number, rate: number): string =>
  rate <= 0 ? 'stopped' : plural(Math.max(1, Math.ceil((cost - done) / rate)), 'turn');
export const studyTime = (view: View, cost: number, done: number): string =>
  view.you.income.science > 0
    ? turnsLeft(cost, done, view.you.income.science)
    : 'starts with your first city';

export function itemBlurb(item: Parameters<typeof itemCost>[0]): string {
  const { unit, building } = parseItem(item);
  if (unit) {
    const u = UNITS[unit];
    if (u.can?.includes('found')) return 'Founds a new city. Uses 1 citizen.';
    if (u.can?.includes('improve')) return 'Improves the land around your cities.';
    return `Strength ${u.strength}${u.ranged ? `, ranged ${u.ranged.strength}` : ''}, moves ${u.moves}`;
  }
  const b = BUILDINGS[building!];
  const parts = [
    ...Object.entries(b.yields ?? {}).map(([k, n]) => `+${n} ${k}`),
    ...Object.entries(b.percent ?? {}).map(([k, n]) => `+${n}% ${k}`),
    ...(b.defence ? [`+${b.defence} defence`] : []),
    ...(b.upkeep ? [`costs ${b.upkeep} gold a turn`] : []),
  ];
  return parts.join(', ');
}

/** "9 h 5 min", or null while nobody is being hurried. */
export function timeLeft(deadline: number | null, now: number): string | null {
  if (deadline === null) return null;
  const minutes = Math.max(0, Math.ceil((deadline - now) / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h${minutes % 60 && hours < 3 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`;
}
