/** What the home screen widget shows. It has no rules or texts of its own, so older apps keep showing the truth. */
import type { Summary } from '@strata/match';

/** Stands before the key, to tell it from a sign-in token. */
export const WIDGET = 'widget.';
export const WIDGET_KEY_LENGTH = 32;
export const isWidgetKey = (v: unknown): v is string =>
  typeof v === 'string' && v.length === WIDGET_KEY_LENGTH && /^[a-z0-9]+$/.test(v);

/** Phones have installed apps that read this. Only ever add to it. */
export interface WidgetMatch {
  id: string;
  /** Who you play with. */
  title: string;
  /** Such as "Your move". */
  status: string;
  /** 0 before the match starts. */
  turn: number;
  yourMove: boolean;
  /** When the turn ends, or null if nothing is counting down. */
  deadline: number | null;
}

/** The largest widget has room for fewer. */
const MOST = 10;
const list = new Intl.ListFormat('en-GB');

function statusOf(s: Summary): string {
  if (s.status === 'lobby') return 'Waiting to start';
  if (s.holidayUntil !== null) return 'A bot is playing for you';
  if (s.yourMove) return 'Your move';
  return s.waitingFor.length > 0 ? `Waiting for ${list.format(s.waitingFor)}` : 'Turn is ending';
}

/** The matches being played, with what is most urgent first. */
export function forWidget(summaries: Summary[]): WidgetMatch[] {
  const rank = (s: Summary) => (s.status === 'lobby' ? 2 : s.yourMove ? 0 : 1);
  const ends = (s: Summary) => s.deadline ?? Number.MAX_SAFE_INTEGER;
  return summaries
    .filter((s) => s.status !== 'finished' && !s.away)
    .sort((a, b) => rank(a) - rank(b) || ends(a) - ends(b))
    .slice(0, MOST)
    .map((s) => ({
      id: s.id,
      title: list.format(s.players.filter((_, i) => i !== s.seat)) || 'Only bots',
      status: statusOf(s),
      turn: s.turn,
      yourMove: s.yourMove,
      deadline: s.status === 'playing' ? s.deadline : null,
    }));
}
