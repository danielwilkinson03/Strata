import {
  canResearch,
  ERAS,
  researchCost,
  type SpeedId,
  TECH_IDS,
  type TechId,
  techDef,
} from '@strata/engine';

export interface Spot {
  tech: TechId;
  col: number;
  row: number;
}
export interface TreeLayout {
  spots: Map<TechId, Spot>;
  cols: number;
  rows: number;
  /** Where each era starts and how many columns it fills. */
  eras: { era: number; from: number; width: number }[];
}

/**
 * Places every technology in columns from left to right, so each one sits to the right of all it needs and
 * eras never overlap. Works from the technology list alone, so new technologies need no drawing.
 */
export function layoutTree(ids: readonly TechId[] = TECH_IDS): TreeLayout {
  const col = new Map<TechId, number>();
  const eras: TreeLayout['eras'] = [];
  let start = 0;
  ERAS.forEach((_, era) => {
    const here = ids.filter((t) => techDef(t).era === era);
    if (!here.length) return;
    const place = (t: TechId): number => {
      const known = col.get(t);
      if (known !== undefined) return known;
      const inside = techDef(t).needs.filter((n) => techDef(n).era === era);
      const c = Math.max(start, ...inside.map((n) => place(n) + 1));
      col.set(t, c);
      return c;
    };
    const width = Math.max(...here.map(place)) - start + 1;
    eras.push({ era, from: start, width });
    start += width;
  });

  const spots = new Map<TechId, Spot>();
  const columns = Array.from({ length: start }, (_, c) => ids.filter((t) => col.get(t) === c));
  const rows = Math.max(...columns.map((c) => c.length));
  for (const [c, techs] of columns.entries()) {
    // Next to what they need, as far as there is room.
    const wish = (t: TechId): number => {
      const from = techDef(t).needs.map((n) => spots.get(n)!.row);
      return from.length ? from.reduce((a, b) => a + b, 0) / from.length : (rows - 1) / 2;
    };
    const order = techs.map((tech) => ({ tech, wish: wish(tech) })).sort((a, b) => a.wish - b.wish);
    let free = 0;
    order.forEach(({ tech, wish: w }, i) => {
      const row = Math.min(Math.max(free, Math.round(w)), rows - (order.length - i));
      spots.set(tech, { tech, col: c, row });
      free = row + 1;
    });
  }
  return { spots, cols: start, rows, eras };
}

/** Everything still to learn before `goal`, with the goal itself last. */
export function pathTo(goal: TechId, known: readonly TechId[]): TechId[] {
  const path: TechId[] = [];
  const visit = (t: TechId) => {
    if (known.includes(t) || path.includes(t)) return;
    for (const n of techDef(t).needs) visit(n);
    path.push(t);
  };
  visit(goal);
  return path;
}
/** The cheapest technology that can be studied now and leads to `goal`. */
export const firstStep = (goal: TechId, known: readonly TechId[], speed: SpeedId): TechId | undefined =>
  pathTo(goal, known)
    .filter((t) => canResearch(known, t))
    .sort((a, b) => researchCost(a, speed) - researchCost(b, speed))[0];
