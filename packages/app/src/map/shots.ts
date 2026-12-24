import { UNITS, type UnitDef } from '@strata/engine';
import { hasModel } from './models.ts';

/** What flies from a unit that strikes from a distance. "volley" is three rockets, and "own" is part of the unit's model. */
export type Shot = 'arrow' | 'rocket' | 'volley' | 'beam' | 'ball' | 'own';

/** How a unit's shot looks, and whether it leaves smoke behind. */
export function shotOf(type: string): { kind: Shot; powder: boolean } {
  const kind = kindOf(type);
  return { kind, powder: kind !== 'arrow' && !/catapult|trebuchet/.test(type) };
}

function kindOf(type: string): Shot {
  // Aircraft and rocket launchers show the shot leaving as part of their own model.
  if ((UNITS[type as keyof typeof UNITS] as UnitDef | undefined)?.domain === 'air') return 'own';
  if (/^(rocket-artillery|missile-launcher)$/.test(type) && hasModel(`units/${type}`)) return 'own';
  if (/archer|bowman|atlatl|ballista/.test(type)) return 'arrow';
  if (type === 'hwacha') return 'volley';
  if (/rocket|missile/.test(type)) return 'rocket';
  if (/rail|drone|robot/.test(type)) return 'beam';
  return 'ball';
}
