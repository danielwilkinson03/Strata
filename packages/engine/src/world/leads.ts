/**
 * A role for the defeated. A real player whose country has fallen may take over an independent town and play on
 * from there, by the same rules as any country. A town cannot win or send out settlers, but it can help one
 * country with all that its allies got from it before, and trade, fight and vote as it likes. With enough
 * cities it is a country again, in all but its start. Bots stay out once they have fallen, so that real
 * players find towns left to lead.
 */

import { tell } from '../combat.ts';
import { BUILDING_IDS, BUILDINGS } from '../content/buildings.ts';
import { techDef } from '../content/techs.ts';
import { UNITS } from '../content/units.ts';
import { leaveCrisis } from '../crises.ts';
import { type Rng, shuffle } from '../rng.ts';
import { atWar, canMake, cityMaxHp, isMilitary, scaled, unitsAt, warKey } from '../rules.ts';
import { goToWar, meet } from '../turn/diplomacy.ts';
import { rejoinFair } from '../turn/fairs.ts';
import { roomFor } from '../turn/hire.ts';
import { catchUpRuler } from '../turn/rulers.ts';
import type { Action, ActionError, GameState, Player, Town, ViewLead } from '../types.ts';
import { calendarEra, ledTown, techsOf } from './owners.ts';
import { addUnit, landSoldiers } from './raiders.ts';

/** Gold in a town's treasury in the first era, at standard speed. It grows with the eras. */
const TREASURY = 60;

/** Whether the match waits for this seat to end its turn: a country, or someone who may choose a town now. */
export const takesTurn = (p: Pick<Player, 'alive' | 'choosing'>): boolean => p.alive || p.choosing;

const freeTowns = (state: GameState): Town[] =>
  state.towns.filter((t) => state.cities[t.city]?.owner === t.owner);
const knownTowns = (state: GameState, seat: number): Town[] =>
  freeTowns(state).filter((t) => t.met.includes(seat));

/** Whether there is anything to choose for someone who has just fallen. */
export const mayChoose = (state: GameState, p: Player): boolean =>
  p.kind === 'human' && !p.alive && freeTowns(state).length > 0;

/** Checks and notes which town someone without a country wants to lead. It is settled as the turn ends. */
export function planLead(state: GameState, p: Player, town: number | 'any' | null): ActionError | null {
  if (town !== null) {
    if (!mayChoose(state, p)) return 'not-allowed';
    const known = knownTowns(state, p.seat);
    // Only someone who knows no town at all is sent to one they have never seen.
    if (town === 'any' ? known.length : !known.some((t) => t.owner === town)) return 'not-allowed';
  }
  p.plan.lead = town;
  return null;
}

/** Checks and notes which country a town should stand by. */
export function planFriend(
  state: GameState,
  p: Player,
  { seat }: Extract<Action, { type: 'befriend' }>,
): ActionError | null {
  if (!p.leads || !ledTown(state, p)) return 'not-allowed';
  if (seat !== null) {
    if (seat === p.seat || !p.met.includes(seat) || !state.players[seat]?.alive) return 'not-allowed';
    if (atWar(state, p.seat, seat) || p.plan.declare.includes(seat)) return 'not-allowed';
  }
  if (seat === p.leads.friend) delete p.plan.friend;
  else p.plan.friend = seat;
  return null;
}

/** What someone without a country can choose from, or null for everyone else. */
export function leadFor(state: GameState, seat: number): ViewLead | null {
  const p = state.players[seat]!;
  if (state.ending || !mayChoose(state, p)) return null;
  const towns = knownTowns(state, seat).map((t) => t.owner);
  return { towns, any: !towns.length, open: !(p.choosing && p.confirmed) };
}

/** Settles who leads and befriends whom. Runs once the towns have settled their own affairs for the turn. */
export function resolveLeads(state: GameState, rng: Rng): void {
  for (const p of state.players) if (p.alive && p.leads) settleFriend(state, p, p.leads);
  // Two people may want the same town, so chance decides who gets there first.
  for (const p of shuffle(rng, state.players)) {
    const { lead } = p.plan;
    if (p.alive) continue;
    if (lead === null) {
      // Whoever let a whole turn go by is not waited for again, but may still take over a town later.
      const justFell = p.events.some(
        (e) => e.turn === state.turn && e.type === 'eliminated' && e.seat === p.seat,
      );
      if (!justFell) p.choosing = false;
      continue;
    }
    const options = lead === 'any' ? freeTowns(state) : freeTowns(state).filter((t) => t.owner === lead);
    const town = shuffle(rng, options)[0];
    if (town) takeOver(state, p, town, rng);
    else {
      p.choosing = true;
      tell(state, p.seat, { type: 'lead-failed' } as never);
    }
  }
  for (const p of state.players) if (!mayChoose(state, p)) p.choosing = false;
}

function settleFriend(state: GameState, p: Player, leads: NonNullable<Player['leads']>): void {
  const before = leads.friend;
  const next = p.plan.friend === undefined ? before : p.plan.friend;
  const fits =
    next !== null && !!ledTown(state, p) && state.players[next]!.alive && !atWar(state, p.seat, next);
  leads.friend = fits ? next : null;
  if (leads.friend === before) return;
  const news = (seat: number, on: boolean) =>
    tell(state, seat, { type: 'town-friend', seat: p.seat, town: leads.town, on } as never);
  if (before !== null) news(before, false);
  if (leads.friend !== null) news(leads.friend, true);
}

/**
 * Corrects the map of someone whose country fell: what they still remember as theirs belongs to whoever took it,
 * as their own news told them. What has happened to it since stays hidden.
 */
export function forgetLand(state: GameState, p: Player): void {
  const takers = new Map<number, number>();
  for (const e of p.events)
    if (e.type === 'lost-city' || ((e.type === 'ceded' || e.type === 'joined-city') && e.from === p.seat))
      takers.set(e.at, e.to);
  p.known.forEach((memory, i) => {
    if (!memory) return;
    const taker = takers.get(state.cities[state.tiles[i]!.c ?? '']?.at ?? -1);
    if (memory.o === p.seat) {
      if (taker === undefined) delete memory.o;
      else memory.o = taker;
    }
    if (memory.city?.owner !== p.seat) return;
    const by = takers.get(i);
    if (by === undefined) delete memory.city;
    else {
      memory.city.owner = by;
      delete memory.city.capital;
    }
  });
}

/** Hands a town to its new leader, with its land, its garrison, its friends and its wars. */
function takeOver(state: GameState, p: Player, town: Town, rng: Rng): void {
  const { seat } = p;
  const city = state.cities[town.city]!;
  const era = calendarEra(state.turn, state.turnLimit);

  // Nothing is left of the wars, promises and trade of the country that fell. Its reputation is.
  const mine = (key: string) => key.split('-').map(Number).includes(seat);
  for (const key of Object.keys(state.wars)) if (mine(key)) delete state.wars[key];
  state.pacts = state.pacts.filter((x) => !x.pair.includes(seat));
  state.vows = state.vows.filter((v) => v.by !== seat && v.to !== seat);
  state.flows = state.flows.filter((f) => ![f.from, f.to].some((o) => o === seat || o === town.owner));
  for (const o of state.players) {
    delete o.offers[seat];
    delete o.proposals[seat];
    const key = warKey(o.seat, town.owner);
    if (state.wars[key] === undefined) continue;
    delete state.wars[key];
    if (!o.alive) continue;
    goToWar(state, o.seat, seat);
    tell(state, seat, { type: 'war', seat: o.seat, byMe: true, town: town.id } as never);
    tell(state, o.seat, { type: 'war', seat, byMe: false, town: town.id } as never);
  }

  forgetLand(state, p);
  const learned = new Set([...p.techs, ...techsOf(state, town.owner)]);
  const ally = town.ally !== null && town.ally !== seat && state.players[town.ally]!.alive ? town.ally : null;
  // Whoever is helped always knows by whom.
  if (ally !== null) meet(state, seat, ally);
  Object.assign(p, {
    alive: true,
    choosing: false,
    leads: { town: town.id, city: city.id, friend: ally },
    techs: [...learned],
    research: null,
    goal: null,
    progress: Object.fromEntries(Object.entries(p.progress).filter(([t]) => !learned.has(t as never))),
    gold: scaled(TREASURY * (1 + era), state.speed),
    offers: {},
    proposals: {},
  });

  for (const u of Object.values(state.units)) if (u.owner === town.owner) u.owner = seat;
  state.tiles.forEach((t, i) => {
    if (t.c !== city.id) return;
    t.o = seat;
    // Everyone who knows the town also knows who leads it now.
    for (const { known } of state.players) {
      const memory = known[i];
      // A tile known only from an old chart says nothing about its owner, and must stay that way.
      if (!memory) continue;
      if (memory.o === town.owner) memory.o = seat;
      if (memory.city?.owner === town.owner) memory.city.owner = seat;
    }
  });
  Object.assign(city, { owner: seat, capital: true });
  state.towns = state.towns.filter((t) => t !== town);
  // The fame of the country that fell brings no age to the town. It joins this era like a latecomer.
  p.society.age = { kind: 'steady', era, focus: [] };
  Object.assign(p.ages, { era: null, picks: [], glories: p.ages.glories.map((g) => ({ ...g, fame: 0 })) });
  // What history asked of the old country, and what was still to come of its answers, went with it.
  Object.assign(p.fate, { open: null, coming: [] });
  p.society.boons = [];
  leaveCrisis(state, seat);
  p.society.power = null;
  catchUpRuler(state, p);
  settleIn(state, p, city.id, era, rng);
  rejoinFair(state, seat, city);

  for (const o of state.players)
    tell(state, o.seat, {
      type: 'town-lead',
      seat,
      town: town.id,
      ...(o === p || town.met.includes(o.seat) ? { at: city.at } : {}),
    } as never);
}

/** A town as old as the match has more than its walls: buildings from past eras, a Worker and two soldiers. */
function settleIn(state: GameState, p: Player, id: string, era: number, rng: Rng): void {
  const city = state.cities[id]!;
  const old = BUILDING_IDS.filter((b) => {
    const { tech } = BUILDINGS[b];
    return tech ? techDef(tech).era < era - 1 : era > 0;
  });
  const health = city.hp / cityMaxHp(state, city);
  // Some buildings need another one first, and lists are not always in that order.
  for (let before = -1; before !== city.buildings.length; ) {
    before = city.buildings.length;
    for (const b of old) if (canMake(state, city, `building:${b}`)) city.buildings.push(b);
  }
  city.hp = Math.round(cityMaxHp(state, city) * Math.min(1, health));
  const options = landSoldiers(p.techs, false);
  const best = options.reduce((a, b) => (UNITS[b].cost > UNITS[a].cost ? b : a));
  const guards = unitsAt(state, city.at).filter((u) => u.owner === p.seat && isMilitary(u));
  if (!guards.length) addUnit(state, best, p.seat, city.at, rng);
  for (const u of guards) u.order = null;
  for (const type of [best, 'worker'] as const) {
    const at = roomFor(state, p.seat, city.at, type);
    if (at !== undefined) addUnit(state, type, p.seat, at, rng);
  }
}
