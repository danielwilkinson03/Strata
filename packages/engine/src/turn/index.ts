import type { Rng } from '../rng.ts';
import { scoreOf } from '../rules.ts';
import type { GameState } from '../types.ts';
import { syncVision } from '../vision.ts';
import { findWonders } from '../world/discovery.ts';
import { planRaiders, resolveCamps } from '../world/raiders.ts';
import { deliverGifts, resolveTowns } from '../world/towns.ts';
import { checkEliminated } from './capture.ts';
import { checkEnding, resolveDiplomacy } from './diplomacy.ts';
import { resolveEconomy, resolveHealing } from './economy.ts';
import { resolveMovement } from './movement.ts';
import { resolveRanged } from './ranged.ts';
import { resolveFounding, resolveWork } from './settle.ts';
import { endWarRoutes, resolveTrade } from './trade.ts';

/** How many turns of news each player keeps. */
const NEWS_TURNS = 12;

/**
 * Ends the turn for everyone at once. The order of these steps is the order things happen in the world, and
 * it is the place to add a new system. Nothing in here may depend on who confirmed first.
 */
export function resolveTurn(state: GameState, rng: Rng): void {
  const before = new Map(Object.values(state.units).map((u) => [u.id, { at: u.at, hp: u.hp }]));

  deliverGifts(state);
  planRaiders(state, rng);
  resolveRanged(state, rng);
  resolveMovement(state, rng);
  resolveCamps(state, rng);
  resolveFounding(state, rng);
  resolveWork(state);
  checkEliminated(state);
  resolveTrade(state);
  resolveEconomy(state, rng);

  const units = Object.values(state.units);
  const moved = new Set(units.filter((u) => before.get(u.id)?.at !== u.at).map((u) => u.id));
  const fought = new Set(units.filter((u) => u.hp < (before.get(u.id)?.hp ?? 0)).map((u) => u.id));
  resolveHealing(state, fought, moved);

  resolveTowns(state, rng);
  resolveDiplomacy(state);
  endWarRoutes(state);
  syncVision(state);
  findWonders(state);
  state.history.push(state.players.map((p) => scoreOf(state, p)));
  checkEnding(state, rng);
  if (state.ending) return;

  state.turn += 1;
  for (const p of state.players) {
    p.confirmed = !p.alive;
    p.events = p.events.filter((e) => e.turn >= state.turn - NEWS_TURNS);
  }
}
