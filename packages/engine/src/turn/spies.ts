/** Spies at work. Everything they do is decided by chance on the server, once the turn has ended. */

import { tell } from '../combat.ts';
import type { MissionId } from '../content/missions.ts';
import type { TechId } from '../content/techs.ts';
import type { TreasureId } from '../content/treasures.ts';
import {
  allied,
  MOST_SKILL,
  missionOdds,
  missionTurns,
  recruitTurns,
  type Spy,
  SWAY,
  spiesAllowed,
} from '../diplomacy.ts';
import { postIn } from '../governors.ts';
import { type Rng, randomId, randomInt, shuffle } from '../rng.ts';
import { atWar, eraOf, itemCost, researchable, researchCost, scaled } from '../rules.ts';
import { treasuresIn } from '../society.ts';
import { vowBetween } from '../standing.ts';
import type { City, GameState, Item, Player } from '../types.ts';
import { isSeat, isTown, townOf } from '../world/owners.ts';
import { cityReport } from './economy.ts';
import { arrangeTreasures } from './society.ts';
import { breakVow, recordDeed } from './standing.ts';

const round1 = (n: number): number => Math.round(n * 10) / 10;
/** Chance in a hundred that a spy whose mission fails is caught. */
const CAUGHT = 50;

/** Whether a mission can be carried out in a city, given who owns it. */
export function missionFits(
  state: GameState,
  seat: number,
  mission: MissionId,
  { id, owner }: Pick<City, 'id' | 'owner'>,
): boolean {
  switch (mission) {
    case 'guard':
      return owner === seat;
    case 'sway':
      return isTown(owner) && !!townOf(state, owner)?.met.includes(seat) && !atWar(state, seat, owner);
    case 'rescue':
      return state.players[seat]!.spies.some((s) => s.held?.city === id && s.held.by === owner);
    default:
      return isSeat(owner) && owner !== seat && !allied(state, seat, owner);
  }
}

export function resolveSpies(state: GameState, rng: Rng): void {
  freeHeld(state);
  const working = state.players.filter((p) => p.alive).flatMap((p) => p.spies.map((spy) => ({ p, spy })));
  // Two spies may be after the same gold, so chance decides who gets to it first.
  for (const { p, spy } of shuffle(rng, working)) work(state, p, spy, rng);
  for (const { p, spy } of working) sendOut(state, p, spy);
  for (const p of state.players) if (p.alive) recruit(state, p, rng);
}

/** Spies who were caught come home if nobody holds them any more. */
function freeHeld(state: GameState): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    for (const spy of p.spies) {
      if (!spy.held) continue;
      const { city: id, by } = spy.held;
      const city = state.cities[id];
      if (city?.owner === by && !allied(state, p.seat, by)) continue;
      delete spy.held;
      tell(state, p.seat, { type: 'spy-free', city: city?.name ?? '' } as never);
    }
  }
}

function goHome(state: GameState, p: Player, spy: Spy, name: string): void {
  Object.assign(spy, { city: null, mission: null, due: null });
  tell(state, p.seat, { type: 'spy-home', city: name } as never);
}

function work(state: GameState, p: Player, spy: Spy, rng: Rng): void {
  if (!spy.city || !spy.mission) return;
  const city = state.cities[spy.city];
  // The city may have changed hands, or become an ally's.
  if (!city || !missionFits(state, p.seat, spy.mission, city)) {
    goHome(state, p, spy, city?.name ?? '');
    return;
  }
  if (spy.due === null || spy.due > state.turn) return;
  const { mission } = spy;
  const guarded = !!state.players[city.owner]?.spies.some((o) => o.city === city.id && o.mission === 'guard');
  const place = { mission, city: city.name, at: city.at };
  if (randomInt(rng, 100) < missionOdds(mission, spy.skill, guarded, postIn(state, city).vigilance)) {
    const loot = succeed(state, p, city, mission, rng);
    spy.skill = Math.min(MOST_SKILL, spy.skill + 1);
    tell(state, p.seat, { type: 'spy-done', ...place, ...loot } as never);
    // Whoever lost something notices, but not who took it.
    if (loot.tech || loot.amount || loot.treasure || mission === 'rumour' || mission === 'rescue')
      tell(state, city.owner, { type: 'spied', ...place, worked: true, ...loot } as never);
  } else {
    const caught = isSeat(city.owner) && randomInt(rng, 100) < CAUGHT;
    tell(state, p.seat, { type: 'spy-failed', ...place, caught } as never);
    if (caught) {
      tell(state, city.owner, { type: 'spied', ...place, worked: false, seat: p.seat } as never);
      const vow = vowBetween(state, p.seat, city.owner, 'no-spies');
      if (vow) breakVow(state, vow);
      else recordDeed(state, p.seat, city.owner, 'spy-caught');
      const held = { city: city.id, by: city.owner, until: state.turn + recruitTurns(state.speed) };
      Object.assign(spy, { city: null, mission: null, due: null, next: null, report: null, held });
      return;
    }
  }
  // Until told otherwise, a spy keeps an eye on a rival city, and goes on courting a town.
  spy.mission = mission === 'sway' ? 'sway' : 'watch';
  const turns = missionTurns(spy.mission, state.speed);
  spy.due = turns === null ? null : state.turn + turns;
}

function succeed(
  state: GameState,
  p: Player,
  city: City,
  mission: MissionId,
  rng: Rng,
): { tech?: TechId; amount?: number; item?: Item; treasure?: TreasureId } {
  const victim = state.players[city.owner];
  switch (mission) {
    case 'plans': {
      const known = researchable(p.techs, state.tree).filter((t) => victim!.techs.includes(t));
      const tech = known[randomInt(rng, known.length)];
      if (!tech) return {};
      const cost = researchCost(tech, state.speed);
      // Never quite the whole of it: the last step is always made at home.
      const done = p.progress[tech] ?? 0;
      p.progress[tech] = round1(Math.max(done, Math.min(cost * 0.95, done + cost / 2)));
      return { tech };
    }
    case 'gold': {
      const most = scaled(100 + 60 * eraOf(victim!.techs), state.speed);
      const amount = Math.floor(Math.min(victim!.gold / 5, most));
      victim!.gold = round1(victim!.gold - amount);
      p.gold = round1(p.gold + amount);
      return { amount };
    }
    case 'sabotage': {
      const item = city.making;
      const done = item ? (city.stock[item] ?? 0) : 0;
      const amount = Math.round(done / 2);
      if (!item || !amount) return {};
      city.stock[item] = round1(done - amount);
      return { amount, item };
    }
    case 'sway': {
      const town = townOf(state, city.owner)!;
      town.standing[p.seat] = round1(town.standing[p.seat]! + SWAY);
      return { amount: SWAY };
    }
    case 'rumour': {
      recordDeed(state, city.owner, null, 'rumour');
      for (const o of state.players)
        if (o.alive && o !== p && o !== victim && o.met.includes(city.owner))
          tell(state, o.seat, { type: 'rumour', seat: city.owner } as never);
      return {};
    }
    case 'heist': {
      const shown = treasuresIn(state, city.id);
      const treasure = shown[randomInt(rng, shown.length)];
      if (!treasure) return {};
      state.treasures[treasure] = { owner: p.seat, city: null };
      arrangeTreasures(state, p.seat);
      return { treasure };
    }
    case 'rescue': {
      const freed = p.spies.find((s) => s.held?.city === city.id);
      if (freed) delete freed.held;
      return {};
    }
    default:
      return {};
  }
}

/** Writes down what each spy sees once everything else this turn has happened. */
export function writeReports(state: GameState): void {
  for (const p of state.players)
    for (const spy of p.spies) {
      const city = spy.city ? state.cities[spy.city] : undefined;
      spy.report =
        city && isSeat(city.owner) && city.owner !== p.seat
          ? {
              making: city.making,
              done: city.making ? (city.stock[city.making] ?? 0) : 0,
              cost: city.making ? itemCost(city.making, state.speed) : 0,
              buildings: [...city.buildings],
              yields: cityReport(state, city).yields,
              treasures: treasuresIn(state, city.id),
            }
          : null;
    }
}

/** Follows the orders given this turn. The journey is part of the mission. */
function sendOut(state: GameState, p: Player, spy: Spy): void {
  const { next } = spy;
  spy.next = null;
  if (!next || spy.held) return;
  if (next === 'home') {
    if (spy.city) Object.assign(spy, { city: null, mission: null, due: null });
    return;
  }
  const city = state.cities[next.city];
  if (!city || !missionFits(state, p.seat, next.mission, city)) {
    goHome(state, p, spy, city?.name ?? '');
    return;
  }
  const turns = missionTurns(next.mission, state.speed);
  spy.city = city.id;
  spy.mission = next.mission;
  spy.due = turns === null ? null : state.turn + turns;
}

function recruit(state: GameState, p: Player, rng: Rng): void {
  // Only now, so that a rescue on the very last turn still counts.
  p.spies = p.spies.filter((s) => !s.held || s.held.until > state.turn);
  p.recruits = p.recruits.filter((turn) => turn > state.turn);
  while (p.spies.length + p.recruits.length < spiesAllowed(p.techs)) {
    p.spies.push({
      id: randomId(rng),
      skill: 0,
      city: null,
      mission: null,
      due: null,
      next: null,
      report: null,
    });
    tell(state, p.seat, { type: 'spy-new' } as never);
  }
}
