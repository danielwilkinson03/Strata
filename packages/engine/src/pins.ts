/**
 * Marks that players put on the map: notes for themselves, and plans to show to allies. A mark is a message, not a
 * move: no rule and no bot ever reads one. So an ally sees it at once, as with chat, and it holds only what its
 * author chose and typed.
 */
import { allied } from './diplomacy.ts';
import { inGrid } from './hex.ts';
import type { ActionError, GameState, ViewPin } from './types.ts';

export const PIN_KINDS = ['note', 'city', 'build', 'attack', 'defend', 'meet', 'danger'] as const;
export type PinKind = (typeof PIN_KINDS)[number];

export interface Pin {
  at: number;
  kind: PinKind;
  /** May be empty. */
  note: string;
  /** Allies it is meant for, by seat. Each sees it only while the alliance lasts. */
  to: number[];
}

/** Marks one player may have at a time. */
export const MOST_PINS = 40;
export const LONGEST_NOTE = 60;

/**
 * One line, without characters that are invisible or turn text around. The joiners inside some emoji stay. Null if
 * it is not text or too long.
 */
export function cleanText(text: unknown, longest: number): string | null {
  if (typeof text !== 'string' || text.length > longest * 2) return null;
  const clean = text
    .normalize('NFC')
    .replace(/[\p{Zl}\p{Zp}\s]+/gu, ' ')
    .replace(/[\p{Cc}\p{Co}\p{Cs}\u061C\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu, '')
    .trim();
  return clean.length <= longest ? clean : null;
}

/** Puts a mark on a tile, replaces the one there, or takes it away. */
export function setPin(
  state: GameState,
  seat: number,
  at: number,
  pin: Omit<Pin, 'at'> | null,
): ActionError | null {
  const p = state.players[seat]!;
  if (!inGrid(state.grid, at)) return 'not-allowed';
  const others = p.pins.filter((x) => x.at !== at);
  if (pin) {
    if (pin.to.some((s) => !state.players[s]?.alive || !allied(state, seat, s))) return 'not-allowed';
    if (others.length >= MOST_PINS) return 'too-many-pins';
    others.push({ at, kind: pin.kind, note: pin.note, to: [...pin.to] });
  }
  p.pins = others;
  return null;
}

/** An alliance that ended takes its marks back for good, so that a later one does not bring up old notes. */
export function withdrawPins(state: GameState): void {
  for (const p of state.players)
    for (const x of p.pins) x.to = x.to.filter((s) => state.players[s]?.alive && allied(state, p.seat, s));
}

/** A player's own marks, and those that countries now allied with them meant for them. */
export function pinsFor(state: GameState, seat: number): ViewPin[] {
  return state.players.flatMap((o): ViewPin[] => {
    if (o.seat === seat) return o.pins.map((x) => ({ ...x, by: seat, to: [...x.to] }));
    if (!o.alive || !allied(state, seat, o.seat)) return [];
    // Whom else it was shown to is between the author and them.
    return o.pins.flatMap((x) =>
      x.to.includes(seat) ? [{ at: x.at, kind: x.kind, note: x.note, by: o.seat }] : [],
    );
  });
}
