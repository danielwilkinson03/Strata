/** Units that work alone until their player calls them back. */
import { checkOrder } from '../actions.ts';
import { planAuto } from '../bots/auto.ts';
import type { GameState, Unit } from '../types.ts';
import { viewFor } from '../view.ts';

/** Gives these units of one player an order each. Returns those that found nothing left to explore. */
export function orderAuto(state: GameState, seat: number, units: readonly Unit[]): Unit[] {
  // Work already begun goes on, unless it has become dangerous there.
  for (const u of units) if (!u.order || !['improve', 'dig', 'road'].includes(u.order.do)) u.order = null;
  const chosen = new Set(units.map((u) => u.id));
  const view = viewFor(state, seat);
  for (const u of view.units) if (!chosen.has(u.id)) delete u.auto;
  const { plan, done } = planAuto(view);
  for (const a of plan) {
    if (a.type !== 'order' || !chosen.has(a.unit)) continue;
    const u = state.units[a.unit]!;
    u.order = a.order && checkOrder(state, u, a.order) ? null : a.order;
  }
  // Nobody is asked about a unit that is only waiting for something to do.
  for (const u of units) if (!done.includes(u.id)) u.order ??= { do: 'wait' };
  return units.filter((u) => done.includes(u.id));
}

/**
 * Plans the turn that has just begun, so that each player sees what these units are about to do and can
 * still change it.
 */
export function resolveAuto(state: GameState): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    const units = Object.values(state.units).filter((u) => u.owner === p.seat && u.auto);
    if (!units.length) continue;
    try {
      for (const u of orderAuto(state, p.seat, units)) {
        delete u.auto;
        p.events.push({ turn: state.turn - 1, type: 'explored', unit: u.type, at: u.at });
      }
    } catch (error) {
      // Units that work alone must never stop everyone else's match. These ask for orders instead.
      console.error('Could not plan for units that work alone', error);
      for (const u of units) {
        delete u.auto;
        u.order = null;
      }
    }
  }
}
