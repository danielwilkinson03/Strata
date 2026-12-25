import type { GameEvent, View, WonderId } from '@strata/engine';
import { topicOf } from '@strata/match';
import { type News, newsFor } from '../text.ts';
import { recall, remember } from '../ui/storage.ts';

export interface TurnNews {
  turn: number;
  items: News[];
}

const WEIGHT = { bad: 0, good: 1, plain: 2 };

/** Names this news for reactions, if a real player other than this one can have heard it too. */
function topicFor(e: GameEvent, view: View): string | null {
  const topic = topicOf(e, view.seat);
  const between =
    e.type === 'took-city'
      ? e.from
      : e.type === 'lost-city'
        ? e.to
        : e.type === 'war' ||
            e.type === 'ally-war' ||
            e.type === 'peace' ||
            e.type === 'deal' ||
            e.type === 'pact'
          ? e.seat
          : null;
  const others = view.players.filter(
    (p) => p.kind === 'human' && p.seat !== view.seat && (between === null || p.seat === between),
  );
  return others.length ? topic : null;
}

/** What happened from turn `since` until now, newest turn first, and the most urgent first within a turn. */
export function newsSince(view: View, since: number): TurnNews[] {
  const turns = new Map<number, News[]>();
  for (const e of view.you.events) {
    const news = e.turn >= since && newsFor(e, view);
    if (!news) continue;
    const topic = topicFor(e, view);
    turns.set(e.turn, [...(turns.get(e.turn) ?? []), topic ? { ...news, topic } : news]);
  }
  return [...turns]
    .sort(([a], [b]) => b - a)
    .map(([turn, items]) => ({ turn, items: items.sort((a, b) => WEIGHT[a.tone] - WEIGHT[b.tone]) }));
}
/** The newest era this player reached since turn `since`, if any. */
export const newEra = (view: View, since: number): number | null =>
  view.you.events.reduce<number | null>(
    (era, e) => (e.type === 'era' && e.turn >= since ? e.era : era),
    null,
  );

/** Whether a golden or a dark age began for this player since turn `since`. */
export const newAge = (view: View, since: number): boolean =>
  view.you.events.some(
    (e) => e.type === 'age' && e.seat === view.seat && e.kind !== 'steady' && e.turn >= since,
  ) && view.you.society.age.kind !== 'steady';

/** The wonders this player finished since turn `since`, oldest first. */
export const wondersSince = (view: View, since: number): WonderId[] =>
  view.you.events.flatMap((e) =>
    e.type === 'wonder-built' && e.seat === view.seat && e.turn >= since && e.turn < view.turn
      ? [e.wonder]
      : [],
  );

const KEPT = 20;
type Visits = [id: string, turn: number][];

/**
 * Notes that this turn has been seen, and returns the turn last seen before it. A match that is new to this
 * phone, or a practice match that replaced an older one, counts as seen up to now.
 */
export function visit(id: string, turn: number): number {
  const all = recall<Visits>('visits', []);
  const visits = Array.isArray(all) ? all : [];
  const last = visits.find(([v]) => v === id)?.[1];
  remember('visits', [[id, turn], ...visits.filter(([v]) => v !== id)].slice(0, KEPT));
  return last === undefined || last > turn ? turn : last;
}
