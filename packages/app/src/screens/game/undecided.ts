import {
  answerDef,
  DILEMMAS,
  defaultAnswer,
  heirsOf,
  isIdleCity,
  nextSuccession,
  RULERS,
  type View,
} from '@strata/engine';
import { lowerFirst, plural, proposalName } from '../../text.ts';
import {
  ageNeeds,
  callsOpen,
  heirNeeds,
  isIdle,
  lawsOpen,
  leaderOpen,
  momentNeeds,
  needsOrders,
} from './shared.ts';

/** What would go undecided if the turn ended now. */
export function undecided(view: View): string[] {
  // Someone without a country has nothing to decide but which town to lead.
  if (!view.players[view.seat]!.alive)
    return [
      view.players.some((p) => p.seat !== view.seat && p.kind === 'human' && p.alive)
        ? 'You have not chosen a town to lead. You can still do that on a later turn.'
        : 'You have not chosen a town to lead. The bots will play the match to its end at once.',
    ];
  const units = needsOrders(view).length;
  const idle = view.cities.filter((c) => isIdleCity(view, c));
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
  if (heirNeeds(view) && nextSuccession(view.turn, view.turnLimit) === view.turn) {
    const first = heirsOf(view.players[view.seat]!.civ, view.you.society.reigns)[0]!;
    out.push(`You have not chosen your next ruler, so ${RULERS[first].name} will follow.`);
  }
  const { open } = view.you.fate;
  if (open && momentNeeds(view) && open.until === view.turn)
    out.push(
      `This is the last turn to decide: ${DILEMMAS[open.id].name}. If you do not, this happens: ${lowerFirst(answerDef(open.id, defaultAnswer(open.id)).name)}.`,
    );
  if (leaderOpen(view))
    out.push('The World Council elects a leader this turn, and you have not chosen anyone.');
  for (const law of lawsOpen(view))
    out.push(
      `The World Council votes this turn, and you have not decided about: ${proposalName(view, law)}.`,
    );
  for (const c of callsOpen(view))
    if (c.until === view.turn)
      out.push(`This is the last turn to join forces against ${view.players[c.against]!.name}.`);
  const angry = view.units.filter(
    (u) =>
      u.folk?.host && u.folk.waiting && u.folk.patience === 1 && view.you.plan.welcome[u.id] === undefined,
  ).length;
  if (angry)
    out.push(
      `${plural(angry, 'people', 'peoples')} near your cities will take up arms if nobody helps before this turn ends.`,
    );
  if (ageNeeds(view)) out.push('Your country can still choose a focus for this age.');
  const spies = view.you.spies.filter(isIdle).length;
  if (spies) out.push(`${plural(spies, 'spy has', 'spies have')} nothing to do.`);
  return out;
}
