import type { View } from '@strata/engine';
import { plural, proposalName } from '../../text.ts';
import { ageNeeds, callsOpen, lawsOpen, leaderOpen, needsOrders } from './shared.ts';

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
  for (const p of view.players)
    if (p.proposal && p.alive && view.you.plan.accept[p.seat] === undefined)
      out.push(`The deal ${p.name} offers you runs out when this turn ends.`);
  if (leaderOpen(view))
    out.push('The World Council elects a leader this turn, and you have not chosen anyone.');
  for (const law of lawsOpen(view))
    out.push(
      `The World Council votes this turn, and you have not decided about: ${proposalName(view, law)}.`,
    );
  for (const c of callsOpen(view))
    if (c.until === view.turn)
      out.push(`This is the last turn to join forces against ${view.players[c.against]!.name}.`);
  if (ageNeeds(view)) out.push('Your country can still choose a strength for this age.');
  const spies = view.you.spies.filter((s) => !s.city && !s.next).length;
  if (spies) out.push(`${plural(spies, 'spy has', 'spies have')} nothing to do.`);
  return out;
}
