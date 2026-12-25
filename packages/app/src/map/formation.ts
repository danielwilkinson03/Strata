import { type CivId, UNITS, type UnitDef } from '@strata/engine';
import { standInFor } from './art/figures.ts';
import { hasModel } from './models.ts';

/** World units for each metre of a unit's model. People are drawn larger than buildings, as on a board game. */
export const METRE = 2.5;

/**
 * How a country's soldiers dress, by part of the world. Countries not listed wear what the others share, which is
 * the dress of the Mediterranean, and of all Europe from the Middle Ages on.
 */
export const DRESS: Partial<Record<CivId, string>> = {
  egypt: 'near-eastern',
  persia: 'near-eastern',
  ottomans: 'near-eastern',
  mali: 'african',
  ethiopia: 'african',
  maurya: 'south-asian',
  khmer: 'south-asian',
  china: 'east-asian',
  japan: 'east-asian',
  korea: 'east-asian',
  inca: 'mesoamerican',
  maya: 'mesoamerican',
  aztec: 'mesoamerican',
  england: 'northern',
  france: 'northern',
  russia: 'northern',
  america: 'northern',
};

/** The model for a unit in its country's dress, or for the closest kind of unit that has one. */
/**
 * How a general travels, from which era on. A rival's era is secret, so this goes by the calendar, which everyone
 * knows, and never by what a country has learned.
 */
const GENERAL_LOOKS = [
  [0, 'general'],
  [3, 'general-officer'],
  [5, 'general-car'],
] as const;

export function unitModel(type: string, civ?: CivId, era = 0): string | null {
  if (type === 'general') {
    const look = [...GENERAL_LOOKS].reverse().find(([from, id]) => era >= from && hasModel(`units/${id}`));
    if (look) return `units/${look[1]}`;
  }
  const dress = civ && DRESS[civ];
  // A country's own unit looks like the one it replaces until it has a model.
  const plain = (UNITS[type as keyof typeof UNITS] as UnitDef | undefined)?.replaces ?? type;
  for (const id of [type, plain, ...standInFor(type)]) {
    if (dress && hasModel(`units/${dress}/${id}`)) return `units/${dress}/${id}`;
    if (hasModel(`units/${id}`)) return `units/${id}`;
  }
  return null;
}

/** Where each figure of a unit stands, in metres from the middle, facing forwards along +y. */
export function ranks(count: number, space: number): { x: number; y: number }[] {
  if (count <= 1) return [{ x: 0, y: 0 }];
  if (count === 2)
    return [
      { x: -space * 0.55, y: -0.15 },
      { x: space * 0.55, y: 0.15 },
    ];
  if (count === 3)
    return [
      { x: 0, y: space * 0.5 },
      { x: -space * 0.62, y: -space * 0.42 },
      { x: space * 0.62, y: -space * 0.36 },
    ];
  const wide = Math.ceil(Math.sqrt(count));
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / wide);
    const inRow = Math.min(wide, count - row * wide);
    const rows = Math.ceil(count / wide);
    return {
      x: ((i % wide) - (inRow - 1) / 2) * space + (row % 2 ? 0.18 : -0.08) * space,
      y: ((rows - 1) / 2 - row) * space * 0.95 + (((i * 37) % 10) / 10 - 0.5) * 0.24 * space,
    };
  });
}

export const isAfloat = (type: string): boolean =>
  (UNITS[type as keyof typeof UNITS] as UnitDef | undefined)?.domain === 'sea';
