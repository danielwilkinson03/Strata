/** One ruler following another, in every country on the same turn. */
import { tell } from '../combat.ts';
import { LAST_PEOPLE, mightOf, shiftOf } from '../content/power.ts';
import { RULERS } from '../content/rulers.ts';
import { unitFor } from '../content/units.ts';
import type { Rng } from '../rng.ts';
import { heirsOf, nextSuccession, quarterOf } from '../rulers.ts';
import { heirNotice } from '../society.ts';
import type { GameState, Player } from '../types.ts';
import { calendarEra, inRace } from '../world/owners.ts';
import { addUnit, plainSoldiers } from '../world/raiders.ts';
import { roomFor } from './hire.ts';

/** Countries rise and fall with the calendar in a match with realistic power, all on the same turn. */
export function shiftPower(state: GameState, rng: Rng): void {
  if (!state.rules.power) return;
  const era = calendarEra(state.turn + 1, state.turnLimit);
  for (const p of state.players) {
    // A town that someone took over is no country, whoever leads it, until it has grown into one.
    if (!inRace(state, p.seat)) {
      p.society.power = null;
      continue;
    }
    const was = p.society.power;
    if (was?.era === era) continue;
    const power = mightOf(p.civ, era);
    p.society.power = power;
    if (!was || was.level === power.level) continue;
    move(state, p, shiftOf(was.level, power), rng);
    for (const o of state.players)
      if (o === p || (o.alive && o.met.includes(p.seat) && Math.max(was.level, power.level) === 4))
        tell(state, o.seat, { type: 'power', seat: p.seat, from: was.level, to: power.level } as never);
  }
}

/** How far around the capital there is always room for everyone who gathers there. */
const ROOM = 5;
/** People come or go, and Settlers set out as far as there is room for them around the capital. */
function move(state: GameState, p: Player, shift: ReturnType<typeof shiftOf>, rng: Rng): void {
  const cities = Object.values(state.cities).filter((c) => c.owner === p.seat);
  const home = cities.find((c) => c.capital) ?? cities[0];
  if (!home) return;
  for (const c of cities) c.size = Math.max(Math.min(c.size, LAST_PEOPLE), c.size + shift.people);
  const soldiers = plainSoldiers(p.techs);
  for (let n = 0; n < shift.settlers; n++)
    for (const type of ['settler', soldiers[n % soldiers.length]!] as const) {
      const unit = unitFor(p.civ, type);
      const at = roomFor(state, p.seat, home.at, unit, ROOM);
      if (at !== undefined) addUnit(state, unit, p.seat, at, rng);
    }
}

export function resolveRulers(state: GameState): void {
  const next = nextSuccession(state.turn, state.turnLimit);
  if (next === null) return;
  const players = state.players.filter((p) => p.alive);
  if (state.turn < next) {
    if (state.turn + heirNotice(state.speed) === next)
      for (const p of players) tell(state, p.seat, { type: 'heirs', on: next } as never);
    return;
  }
  for (const p of players) crown(state, p);
}

/** Someone who was without a country when rulers changed gets theirs as they come back. */
export function catchUpRuler(state: GameState, p: Player): void {
  const { turn, turnLimit } = state;
  // On a turn that brings new rulers to everyone, theirs comes along with the rest.
  if (nextSuccession(turn, turnLimit) === turn) return;
  const last = p.society.reigns.at(-1);
  if (last && last.stage < quarterOf(turn, turnLimit)) crown(state, p);
}

function crown(state: GameState, p: Player): void {
  const s = p.society;
  const was = s.reigns.at(-1)?.ruler;
  const ruler = s.heir ?? heirsOf(p.civ, s.reigns)[0];
  if (!ruler) return;
  s.reigns.push({ ruler, stage: quarterOf(state.turn + 1, state.turnLimit), from: state.turn + 1 });
  s.heir = null;
  // A bot goes by the name of whoever leads its country.
  if (p.kind === 'bot' && was && p.name === RULERS[was].name) p.name = RULERS[ruler].name;
  for (const o of state.players)
    if (o === p || (o.alive && o.met.includes(p.seat)))
      tell(state, o.seat, { type: 'ruler', seat: p.seat, ruler, ...(was ? { was } : {}) } as never);
}
