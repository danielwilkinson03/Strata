/**
 * What each technology needs first. Most matches use the tree in `content/techs.ts`. In one with a shuffled
 * tree, the technologies of each era trade places. The tree is made when the match is, saved with it, and
 * known to everyone in it.
 */

import { BUILDINGS } from './content/buildings.ts';
import { ERAS } from './content/eras.ts';
import { TASKS } from './content/feats.ts';
import { STARTING_TECHS, TECH_IDS, type TechId, techDef } from './content/techs.ts';
import { IMPROVEMENTS } from './content/terrain.ts';
import { UNITS } from './content/units.ts';
import { type Rng, shuffle } from './rng.ts';

/** What technologies need in this match, or null for the ordinary tree. */
export type Tree = Partial<Record<TechId, readonly TechId[]>> | null;

/** A technology added to the game after the match began is not in its tree, and needs what it always does. */
export const needsOf = (tech: TechId, tree: Tree): readonly TechId[] => tree?.[tech] ?? techDef(tech).needs;

/** The technology a task cannot be done without, if any. */
export function taskNeeds(tech: TechId): TechId | undefined {
  const [kind, id] = TASKS[tech]?.[0].split(':') ?? [];
  const table: object = kind === 'unit' ? UNITS : kind === 'building' ? BUILDINGS : IMPROVEMENTS;
  if (kind !== 'unit' && kind !== 'building' && kind !== 'land') return undefined;
  return (table as Record<string, { tech?: TechId }>)[id!]?.tech;
}
const comesAfter = (later: TechId, first: TechId, tree: Tree): boolean =>
  needsOf(later, tree).some((n) => n === first || comesAfter(n, first, tree));

/** A tree in which every task can be done before the technology it helps with is learned. */
export function shuffleTree(rng: Rng): NonNullable<Tree> {
  for (;;) {
    const tree = mixed(rng);
    const late = (t: TechId) => {
      const need = taskNeeds(t);
      return !!need && (need === t || comesAfter(need, t, tree));
    };
    if (!TECH_IDS.some(late)) return tree;
  }
}

/**
 * Every technology takes the place of another of its era. The tree keeps its shape, so nothing can become
 * impossible to reach, and each era still leads to the next.
 */
function mixed(rng: Rng): NonNullable<Tree> {
  const place = new Map<TechId, TechId>(STARTING_TECHS.map((t) => [t, t]));
  ERAS.forEach((_, era) => {
    const here = TECH_IDS.filter((t) => techDef(t).era === era && !STARTING_TECHS.includes(t));
    const order = shuffle(rng, here);
    here.forEach((t, i) => {
      place.set(t, order[i]!);
    });
  });
  return Object.fromEntries(
    TECH_IDS.map((t) => [place.get(t)!, techDef(t).needs.map((n) => place.get(n)!)]),
  ) as NonNullable<Tree>;
}
