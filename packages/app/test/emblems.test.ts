import { UNITS, type UnitDef, type UnitTypeId } from '@strata/engine';
import { expect, test } from 'vitest';
import { emblem } from '../src/map/art/emblems.ts';

test('no two kinds of unit share a symbol on the map', () => {
  const units = Object.entries(UNITS) as [UnitTypeId, UnitDef][];
  const seen = new Map<unknown, string>();
  for (const [id, unit] of units) {
    // A country's own unit may look like the one it replaces.
    if (unit.replaces) continue;
    const symbol = emblem(id);
    expect(seen.get(symbol), `${id} needs a symbol of its own`).toBeUndefined();
    seen.set(symbol, id);
  }
});
