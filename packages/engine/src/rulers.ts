/**
 * Who leads a country, and when the next one takes over. Everyone's rulers change on the same turns, which are
 * known from the start. These rules only read the match, so the server, the bots and the app all get the same
 * answers. `turn/rulers.ts` changes things as the turn ends.
 */
import type { CivId } from './content/civs.ts';
import type { Effects } from './content/effects.ts';
import { firstTurn, type MatchRules } from './content/matchrules.ts';
import { type Might, powerProwess } from './content/power.ts';
import { CANDIDATES, GIFTS, type GiftDef, REIGNS, RULERS, type RulerId, rulersOf } from './content/rulers.ts';
import { ABILITIES, type Prowess } from './content/strengths.ts';

/** The time one ruler leads a country. */
export interface Reign {
  ruler: RulerId;
  /** The quarter of the match in which it began, which sets how much the ruler's gift is worth. */
  stage: number;
  /** The first turn of the reign. */
  from: number;
}

/** The last turn of each quarter of the match but the final one. A new ruler leads from the turn after. */
export const successionTurns = (turnLimit: number): number[] =>
  Array.from({ length: REIGNS - 1 }, (_, i) => Math.round((turnLimit * (i + 1)) / REIGNS));
/** The turn whose end brings the next ruler, or null if nobody follows any more. */
export const nextSuccession = (turn: number, turnLimit: number): number | null =>
  successionTurns(turnLimit).find((t) => t >= turn) ?? null;
/** The quarter of the match a turn belongs to. */
export const quarterOf = (turn: number, turnLimit: number): number =>
  successionTurns(turnLimit).filter((t) => t < turn).length;
/** The quarter a match with these rules starts in. */
export const startQuarter = (rules: Pick<MatchRules, 'era'>, turnLimit: number): number =>
  quarterOf(firstTurn(rules, turnLimit), turnLimit);

/**
 * Who can follow, the first of them unless the player chooses. Whoever is passed over can be chosen the next
 * time, and the ruler not taken at the start comes last.
 */
export function heirsOf(civ: CivId, reigns: readonly Pick<Reign, 'ruler'>[]): RulerId[] {
  const all = rulersOf(civ);
  return [...all.slice(CANDIDATES), ...all.slice(0, CANDIDATES)]
    .filter((id) => !reigns.some((r) => r.ruler === id))
    .slice(0, CANDIDATES);
}

export const giftOf = (ruler: RulerId): GiftDef => GIFTS[RULERS[ruler].gift];
/** What a ruler brings the whole country. */
export const reignEffects = (r: Pick<Reign, 'ruler' | 'stage'>): Effects => giftOf(r.ruler).effects[r.stage]!;

/** What a country's soldiers are good at, from its own ability, its ruler and, where that counts, its power. */
export function prowessUnder(
  civ: CivId,
  reign: Reign | undefined,
  power?: Might | null,
): Prowess | undefined {
  const all = [
    ABILITIES[civ].prowess,
    reign && giftOf(reign.ruler).prowess?.[reign.stage],
    power ? powerProwess(power) : undefined,
  ].filter((p) => p !== undefined);
  if (all.length < 2) return all[0];
  const sum = (key: keyof Prowess) => all.reduce((n, p) => n + (p[key] ?? 0), 0);
  return { attack: sum('attack'), defend: sum('defend'), home: sum('home') };
}
