import type { View } from '@strata/engine';
import { plural } from '../../text.ts';
import { needsOrders } from './shared.ts';

/** What would go undecided if the turn ended now. */
export function undecided(view: View): string[] {
  const units = needsOrders(view).length;
  const idle = view.cities.filter((c) => c.own && !c.own.making);
  const out: string[] = [];
  if (!view.you.research && view.you.choices.length)
    out.push('No research is chosen. Your people will study the cheapest technology.');
  if (idle.length)
    out.push(
      `${idle.length === 1 ? `${idle[0]!.name} is` : `${idle.length} cities are`} making nothing. Production will become a little gold.`,
    );
  if (units) out.push(`${plural(units, 'unit has', 'units have')} no orders and will stay put.`);
  return out;
}
