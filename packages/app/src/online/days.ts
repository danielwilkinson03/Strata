/** Days away, as a player picks them on a calendar, and as the server keeps them: from one moment to another. */
import type { Holiday } from '@strata/match';

const two = (n: number) => `${n}`.padStart(2, '0');
/** A day the way a date field writes it, such as "2027-01-03", in the player's own time zone. */
export const dayOf = (time: number): string => {
  const d = new Date(time);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
/** Midnight at the start of a day, or of the day a number of days later. */
function midnight(day: string, later = 0): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d! + later).getTime();
}

/** From the start of the first day to the end of the last. Null if they are missing or the wrong way round. */
export function daysAway(first: string, last: string, now: number): Holiday | null {
  if (!first || !last || last < first || last < dayOf(now)) return null;
  return { from: midnight(first), to: midnight(last, 1) };
}
/** The last whole day of it. */
export const lastDay = (until: number): string => dayOf(until - 1);

/** "3 January", in the phone's own language. */
export const dayText = (time: number): string =>
  new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
/** "until the end of 3 January". */
export const untilText = (until: number): string => `until the end of ${dayText(until - 1)}`;
