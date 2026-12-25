/**
 * How another country's ruler looks at the player, and what they say. It rests only on what is already known
 * between the two, never on what a player or a bot is thinking, so a face can never give anything away.
 */
import type { GameEvent, RulerId, View } from '@strata/engine';
import type { Mood } from './face.ts';
import { lineOf, type Moment } from './lines.ts';

/** Below this, someone's word counts for little. */
const DOUBTED = 25;

export function moodOf(view: View, seat: number): Mood {
  const p = view.players[seat]!;
  if (seat === view.seat) return 'calm';
  if (p.atWar) return p.offersPeace || p.proposal ? 'wary' : 'angry';
  if (p.pacts?.some((x) => x.kind === 'alliance') || p.proposal) return 'pleased';
  const refuses = p.embargoes?.includes(view.seat) || view.players[view.seat]!.embargoes?.includes(seat);
  const scolded = p.statements?.some((s) => s.on === view.seat && s.say === 'condemn');
  const shunned = (view.players[view.seat]!.trust ?? 100) < DOUBTED;
  if (refuses || scolded || shunned || p.pacts?.some((x) => x.kind === 'truce')) return 'wary';
  return p.pacts?.length ? 'pleased' : 'calm';
}

/** What fits between the two countries now. `talking` is while the player looks at treaties and trade. */
export function momentOf(view: View, seat: number, talking = false): Moment {
  const p = view.players[seat]!;
  if (p.atWar) return p.offersPeace || p.proposal?.pacts.includes('peace') ? 'peace' : 'war';
  if (p.proposal) return 'trade';
  if (p.pacts?.some((x) => x.kind === 'truce')) return 'peace';
  return talking ? 'trade' : 'meet';
}

/** Something to say about a turn that just passed. */
export interface Audience {
  seat: number;
  ruler: RulerId;
  what: 'met' | 'war' | 'peace';
  /** What happened, for the words above the portrait. */
  event: GameEvent;
}
const MOST = 3;
const WEIGHT = { war: 0, peace: 1, met: 2 };
const LOOK: Record<Audience['what'], [Mood, Moment]> = {
  met: ['calm', 'meet'],
  war: ['angry', 'war'],
  peace: ['pleased', 'peace'],
};
export const said = (a: Audience): { mood: Mood; line: string } => {
  const [mood, moment] = LOOK[a.what];
  return { mood, line: lineOf(a.ruler, moment) };
};

/**
 * The rulers who have something to say since a turn: those the player met, went to war with or made peace with.
 * Each speaks once, about what still holds now.
 */
export function audiences(view: View, since: number): Audience[] {
  const out = new Map<number, Audience>();
  for (const e of view.you.events) {
    if (e.turn < since || e.turn >= view.turn) continue;
    if (e.type !== 'met' && e.type !== 'war' && e.type !== 'ally-war' && e.type !== 'peace') continue;
    const what = e.type === 'ally-war' ? 'war' : e.type;
    // Independent towns have wars and peace too, but no ruler.
    const p = view.players[e.seat];
    if (!p?.alive || !p.reign || (what === 'war') !== p.atWar) continue;
    // In whatever order they happened, a war or a peace says more than having met.
    if (what === 'met' && out.has(e.seat)) continue;
    const { ruler } = p.reign;
    out.set(e.seat, { seat: e.seat, ruler, what, event: e });
  }
  return [...out.values()].sort((a, b) => WEIGHT[a.what] - WEIGHT[b.what]).slice(0, MOST);
}
