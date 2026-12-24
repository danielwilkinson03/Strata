/** Eras in order. `year` is when the match calendar reaches the era on an even pace. */
export interface EraDef {
  id: string;
  name: string;
  year: number;
}

export const ERAS = [
  { id: 'ancient', name: 'Ancient Era', year: -4000 },
  { id: 'classical', name: 'Classical Era', year: -800 },
  { id: 'medieval', name: 'Medieval Era', year: 500 },
  { id: 'renaissance', name: 'Renaissance Era', year: 1400 },
  { id: 'industrial', name: 'Industrial Era', year: 1760 },
  { id: 'modern', name: 'Modern Era', year: 1900 },
  { id: 'atomic', name: 'Atomic Era', year: 1945 },
  { id: 'information', name: 'Information Era', year: 1980 },
  { id: 'future', name: 'Future Era', year: 2030 },
] as const satisfies readonly EraDef[];

export const LAST_YEAR = 2100;

/** The calendar year shown for a turn. Each era gets an equal share of the match. */
export function yearOf(turn: number, turnLimit: number): number {
  const at = (Math.min(Math.max(turn - 1, 0), turnLimit) / turnLimit) * ERAS.length;
  const era = Math.min(Math.floor(at), ERAS.length - 1);
  const from = ERAS[era]!.year;
  const to = ERAS[era + 1]?.year ?? LAST_YEAR;
  const year = from + (to - from) * Math.min(at - era, 1);
  const step = to - from > 1000 ? 20 : to - from > 300 ? 5 : 1;
  return Math.round(year / step) * step || 1;
}
