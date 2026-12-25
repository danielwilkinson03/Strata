/** What countries remember about each other, and how much each thing adds to or takes from trust. */

export interface DeedDef {
  /** As a list shows it, after the name of whoever did it. */
  name: string;
  /** Points of trust on the day itself. It fades evenly from there. */
  trust: number;
  /** Turns until it is forgotten, at standard speed. */
  turns: number;
  /** Gives whoever it was done to a reason for war. */
  reason?: true;
  /** Known only to the two countries it is about. Everything else is heard by all who have met both. */
  quiet?: true;
}

const DEFS = {
  'surprise-war': { name: 'Attacked without a reason', trust: -30, turns: 60, reason: true },
  'warned-war': { name: 'Attacked after condemning them', trust: -15, turns: 40, reason: true },
  'just-war': { name: 'Went to war for a good reason', trust: -5, turns: 20 },
  'broke-promise': { name: 'Broke a promise', trust: -25, turns: 60, reason: true },
  'broke-deal': { name: 'Did not keep up a deal', trust: -12, turns: 40, reason: true },
  'spy-caught': { name: 'Was caught spying', trust: -6, turns: 40, reason: true },
  'sent-raiders': { name: 'Paid raiders to attack them', trust: -15, turns: 40, reason: true },
  // Not true, but nobody else can know that. It is recorded against the country it is about.
  rumour: { name: 'Is said to cheat its partners', trust: -10, turns: 30 },
  'took-city': { name: 'Took a city', trust: 0, turns: 40, reason: true, quiet: true },
  nuke: { name: 'Used a nuclear weapon', trust: -35, turns: 80, reason: true },
  'kept-promise': { name: 'Kept a promise', trust: 12, turns: 60 },
  'stood-up': { name: 'Stood up to a threat with others', trust: 15, turns: 60 },
  healed: { name: 'Sent healers in a plague', trust: 10, turns: 60 },
  'kept-deal': { name: 'Kept a deal to the end', trust: 6, turns: 40 },
} as const satisfies Record<string, DeedDef>;

export type DeedId = keyof typeof DEFS;
export const DEEDS: Record<DeedId, DeedDef> = DEFS;
export const DEED_IDS = Object.keys(DEFS) as DeedId[];
