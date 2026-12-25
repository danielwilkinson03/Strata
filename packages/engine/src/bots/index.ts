/**
 * The bot player. It receives a View, exactly what a person in its seat would be sent, and returns the same
 * actions a person's app would send. It cannot reach the match itself, so it cannot cheat.
 *
 * `skill.ts` holds the difficulty levels and `leaders.ts` the personalities. To teach bots a new system, add
 * a file with a function that takes the `Mind`, and call it below in the order it should think about it.
 */
import type { Rng } from '../rng.ts';
import type { Action, View } from '../types.ts';
import { chooseFocus } from './ages.ts';
import { assignGuards, chooseTarget, commandArmy } from './army.ts';
import { manageCities } from './cities.ts';
import { runCompanies } from './companies.ts';
import { answerCalls, voteOnLaws } from './council.ts';
import { closeGates, sendHealers, welcomeFolk } from './crises.ts';
import { runDeals } from './deals.ts';
import { answerDilemma } from './dilemmas.ts';
import { runDiplomacy } from './diplomacy.ts';
import { takeShelter } from './disasters.ts';
import { joinFair } from './fairs.ts';
import { chooseAim } from './feats.ts';
import { commandAircraft, commandShips, improveForces } from './forces.ts';
import { commandGenerals, generalsOf } from './generals.ts';
import { placeGovernors } from './governors.ts';
import { bargainWithRaiders, hireSoldiers } from './hire.ts';
import { createMind } from './mind.ts';
import { openParks } from './parks.ts';
import { sendPilgrims } from './pilgrims.ts';
import { chooseProduction, wantedCities } from './production.ts';
import { chooseResearch } from './research.ts';
import { runTowns } from './roles.ts';
import { chooseHeir } from './rulers.ts';
import { commandScouts } from './scouting.ts';
import { commandSettlers, commandWorkers, findSites, goodSites } from './settling.ts';
import { runCountry } from './society.ts';
import { runSpies } from './spies.ts';
import { runStanding } from './standing.ts';
import { courtTowns } from './towns.ts';
import { voteForLeader } from './victory.ts';

export type BotPlan = Action[];

/** `cover` finishes a turn for a player who ran out of time: it never starts wars or replaces choices. */
export function planTurn(view: View, rng: Rng, mode: 'play' | 'cover'): BotPlan {
  const m = createMind(view, rng, mode);
  chooseResearch(m);

  if (mode === 'play') {
    runDeals(m);
    answerDilemma(m);
  }

  // Looking for places to settle is slow, so it is skipped when nobody will go there.
  const settling =
    m.mine.some((u) => u.type === 'settler' && m.free(u)) ||
    (m.progress < 0.75 && m.myCities.length < wantedCities(m));
  const sites = settling ? findSites(m) : new Map<number, number>();
  const idle = commandSettlers(m, sites);
  const started = chooseProduction(m, goodSites(sites), idle);
  // Someone else's gold, routes and citizens are not for a stand-in to rearrange.
  if (mode === 'play') {
    hireSoldiers(m);
    openParks(m);
    runCompanies(m);
    manageCities(m, started);
    placeGovernors(m, runTowns(m));
    runCountry(m, started);
    sendPilgrims(m);
    chooseAim(m);
    chooseHeir(m);
    chooseFocus(m);
    joinFair(m);
    closeGates(m);
  }

  m.target = chooseTarget(m);
  const homes = assignGuards(m);
  if (mode === 'play') runDiplomacy(m, homes);
  improveForces(m, [...m.army, ...m.ships, ...m.planes, ...generalsOf(m)]);
  takeShelter(m);
  sendHealers(m);
  welcomeFolk(m, homes);
  // Everything that strikes from afar goes first, because its hits land before anyone moves.
  commandAircraft(m, m.planes);
  commandShips(m, m.ships);
  commandArmy(m, homes);
  commandGenerals(m);
  commandScouts(m);
  commandWorkers(m);
  if (mode === 'play') {
    bargainWithRaiders(m);
    courtTowns(m);
    runStanding(m);
    runSpies(m);
    voteForLeader(m);
    voteOnLaws(m);
    answerCalls(m);
  }
  return m.plan;
}
