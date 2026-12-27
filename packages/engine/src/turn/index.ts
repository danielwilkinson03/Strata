import { withdrawPins } from '../pins.ts';
import type { Rng } from '../rng.ts';
import { scoreOf } from '../rules.ts';
import { recordStory } from '../story.ts';
import type { GameState } from '../types.ts';
import { syncVision } from '../vision.ts';
import { resolveBargains } from '../world/bargains.ts';
import { buryLate, resolveDigs } from '../world/digs.ts';
import { findWonders } from '../world/discovery.ts';
import { resolveFinds } from '../world/finds.ts';
import { resolveLeads, takesTurn } from '../world/leads.ts';
import { findPlaces, settleNames } from '../world/places.ts';
import { planRaiders, resolveCamps } from '../world/raiders.ts';
import { deliverGifts, resolveTowns } from '../world/towns.ts';
import { resolveAges } from './ages.ts';
import { findLandings, resolveAirMoves } from './air.ts';
import { resolveAuto } from './auto.ts';
import { checkEliminated } from './capture.ts';
import { resolveClimate } from './climate.ts';
import { payCompanies, rehouseCompanies, resolveCompanies } from './companies.ts';
import { resolveCrises } from './crises.ts';
import { finishPeace, resolveDeals } from './deals.ts';
import { resolveDilemmas } from './dilemmas.ts';
import { checkEnding, resolveDiplomacy } from './diplomacy.ts';
import { brewDisasters, easeDroughts, strikeDisasters } from './disasters.ts';
import { repairDistricts } from './districts.ts';
import { resolveDrift } from './drift.ts';
import { resolveEconomy } from './economy.ts';
import { resolveFairs } from './fairs.ts';
import { resolveFeats } from './feats.ts';
import { disbandLost } from './generals.ts';
import { resolveHealing } from './healing.ts';
import { payHired, resolveHired } from './hire.ts';
import { resolveLaws } from './laws.ts';
import { resolveMovement } from './movement.ts';
import { liftVeil, restMoves } from './now.ts';
import { resolveFallout, resolveNukes } from './nuclear.ts';
import { resolveParks } from './parks.ts';
import { resolveRanged } from './ranged.ts';
import { resolveRulers, shiftPower } from './rulers.ts';
import { resolvePillage, resolvePromotions, resolveUpgrades } from './service.ts';
import { resolveFounding, resolveWork } from './settle.ts';
import { spreadBeliefs } from './sharing.ts';
import { resolveCityFire } from './siege.ts';
import { resolveSociety, usePeople } from './society.ts';
import { resolveSpies, writeReports } from './spies.ts';
import { resolveGovernors, resolveRoles } from './towns.ts';
import { endClosedRoutes, resolveTrade, resolveTraders } from './trade.ts';
import { resolveTrenches } from './trenches.ts';
import { resolveCouncil, resolveRenown, watchShips } from './victory.ts';

/** How many turns of news each player keeps. */
const NEWS_TURNS = 12;

type Before = Map<string, { at: number; hp: number }>;
const woundedSince = (state: GameState, before: Before): string[] =>
  Object.values(state.units)
    .filter((u) => u.hp < (before.get(u.id)?.hp ?? 0))
    .map((u) => u.id);

/**
 * Ends the turn for everyone at once. The order of these steps is the order things happen in the world, and
 * it is the place to add a new system. Nothing in here may depend on who confirmed first.
 */
export function resolveTurn(state: GameState, rng: Rng): void {
  const before = new Map(Object.values(state.units).map((u) => [u.id, { at: u.at, hp: u.hp }]));

  const early = liftVeil(state);

  buryLate(state, rng);
  settleNames(state);
  const landings = findLandings(state);
  const walls = new Map(Object.values(state.cities).map((c) => [c.id, c.hp]));

  deliverGifts(state);
  const peace = resolveDeals(state, rng);
  resolveBargains(state, rng);
  payHired(state);
  payCompanies(state);
  planRaiders(state, rng);
  resolveRanged(state, rng);
  resolveNukes(state, rng);
  resolveMovement(state, rng);
  restMoves(state);
  resolveCityFire(state, rng);
  resolveAirMoves(state, landings);
  // Noted before pillaging, which restores some health and would hide a wound.
  const wounded = woundedSince(state, before);
  resolvePillage(state);
  resolveCamps(state, rng);
  resolveFinds(state);
  resolveFounding(state, rng);
  resolveWork(state);
  resolveDigs(state);
  resolveUpgrades(state);
  resolveFallout(state);
  strikeDisasters(state, rng);
  checkEliminated(state);
  // Before the harvest, so that people taken in today work today, and the sick do not.
  resolveCrises(state, rng);
  resolveRoles(state);
  resolveGovernors(state);
  resolveParks(state);
  resolveTrade(state);
  resolveTraders(state);
  usePeople(state);
  resolveSpies(state, rng);
  // Before anything new is learned, so that pilgrims cost what their country was told.
  spreadBeliefs(state);
  resolveCompanies(state);
  const harvest = resolveEconomy(state, rng, new Set(peace.flatMap((a) => [a.from, a.to])));
  resolveHired(state, rng);
  easeDroughts(state);
  repairDistricts(state);
  resolveClimate(state);
  resolveSociety(state, harvest, rng);

  const units = Object.values(state.units);
  const moved = new Set([...early, ...units.filter((u) => before.get(u.id)?.at !== u.at).map((u) => u.id)]);
  const fought = new Set([...wounded, ...woundedSince(state, before)]);
  resolveHealing(state, fought, moved, walls);
  resolveTrenches(state, moved);
  resolvePromotions(state);
  disbandLost(state);

  resolveTowns(state, rng, peace);
  // Peace terms may include a promise about today's vote, so they come before it.
  finishPeace(state, peace);
  resolveDrift(state, rng);
  rehouseCompanies(state);
  const elected = resolveCouncil(state);
  resolveLaws(state, rng);
  resolveLeads(state, rng);
  resolveDiplomacy(state);
  withdrawPins(state);
  endClosedRoutes(state);
  syncVision(state, 1);
  findPlaces(state, rng);
  findWonders(state);
  watchShips(state);
  resolveRenown(
    state,
    harvest.map((h) => h.culture),
  );
  resolveFairs(
    state,
    harvest.map((h) => h.given),
    rng,
  );
  resolveFeats(state, rng);
  resolveAges(state);
  resolveDilemmas(state, rng);
  state.history.push(state.players.map((p) => scoreOf(state, p)));
  recordStory(state);
  checkEnding(state, elected, rng);
  if (state.ending) return;

  resolveRulers(state);
  shiftPower(state, rng);
  writeReports(state);
  brewDisasters(state, rng);
  state.turn += 1;
  for (const p of state.players) {
    p.confirmed = !takesTurn(p);
    p.events = p.events.filter((e) => e.turn >= state.turn - NEWS_TURNS);
  }
  resolveAuto(state);
}
