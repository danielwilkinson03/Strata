/**
 * Crises as a turn ends: they are announced, begin, spread or move on, and are settled when their era is over.
 * Every country gets its own share of the trouble, by the number of its cities.
 */
import { bury, tell } from '../combat.ts';
import {
  ALONE_TURNS,
  CATCH,
  CRISIS_KINDS,
  CRISIS_TURNS,
  type CrisisGrade,
  FIRST_ILL,
  FOLK_FAR,
  FOLK_NEAR,
  FOLK_PER,
  FOLK_STEPS,
  GUIDE_TURNS,
  HEALERS_PER,
  ILL_TURNS,
  MOST_FOLK,
  MOST_HEALERS,
  NEAR,
  PATIENCE,
  RELIEF_TURNS,
  SMALLEST,
  WELCOME_SIZE,
} from '../content/crises.ts';
import { terrainDef } from '../content/terrain.ts';
import {
  type Crisis,
  careFor,
  crisisDates,
  crisisDue,
  crisisGrade,
  hostFor,
  isIll,
  newTally,
  riskOf,
  spell,
  welcomePrice,
} from '../crises.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Rng, randomInt, shuffle } from '../rng.ts';
import { isAircraft, isMilitary, makeUnit, scaled, slotOf, unitsAt } from '../rules.ts';
import type { City, GameState, Unit } from '../types.ts';
import { visibleTo } from '../vision.ts';
import { isSeat, RAIDERS, techsOf } from '../world/owners.ts';
import { landSoldiers } from '../world/raiders.ts';
import { recordDeed } from './standing.ts';

const citiesOf = (state: GameState, seat: number): City[] =>
  Object.values(state.cities).filter((c) => c.owner === seat);
/** A share for a country of this size: always at least one, and never more than `most`. */
const shareOf = (cities: number, per: number, most = Number.POSITIVE_INFINITY): number =>
  cities ? Math.min(most, Math.ceil(cities / per)) : 0;

/** Call after everyone has moved and fought, and before cities bring in what they made. */
export function resolveCrises(state: GameState, rng: Rng): void {
  const { crises, turn } = state;
  if (!crises) return;
  const { now } = crises;
  if (!now) {
    announce(state, rng);
    return;
  }
  if (turn < now.starts - 1) return;
  if (turn === now.starts - 1) begin(state, now, rng);
  else if (now.kind === 'plague') spread(state, now, rng);
  else wander(state, now, rng);
  if (turn >= now.ends) settle(state, now);
}

function announce(state: GameState, rng: Rng): void {
  const { crises, turn, turnLimit, speed } = state;
  // As this turn ends, for the one that players see next.
  const era = crisisDue(turn + 1, turnLimit, speed);
  if (era === undefined) return;
  const { starts, ends } = crisisDates(era, turnLimit, speed);
  // A match sees both kinds before either comes back.
  const met = crises!.past.map((p) => p.kind);
  const fresh = CRISIS_KINDS.filter((k) => !met.includes(k));
  const kinds = fresh.length ? fresh : CRISIS_KINDS;
  const kind = kinds[randomInt(rng, kinds.length)]!;
  crises!.now = { kind, era, starts, ends, tally: state.players.map(newTally) };
  for (const p of state.players) if (p.alive) tell(state, p.seat, { type: 'crisis-omen', kind, era, starts });
}

/** At the end of the turn before the first, so that everyone finds it on the map as that turn begins. */
function begin(state: GameState, now: Crisis, rng: Rng): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    const mine = citiesOf(state, p.seat);
    let healers = 0;
    if (now.kind === 'plague') {
      const trades = (c: City) =>
        c.route !== null || Object.values(state.cities).some((o) => o.route === c.id);
      const open = shuffle(rng, mine).sort((a, b) => Number(trades(b)) - Number(trades(a)));
      const first = open.slice(0, shareOf(mine.length, FIRST_ILL));
      for (const c of first) infect(state, now, c, 'start');
      for (let n = 0; n < shareOf(mine.length, HEALERS_PER, MOST_HEALERS); n++) {
        // Each group to another city that is ill, as long as there are any.
        const from = n % first.length;
        if (sendHealers(state, [...first.slice(from), ...open], p.seat, rng)) healers++;
      }
    } else
      for (let n = shareOf(mine.length, FOLK_PER, MOST_FOLK); n > 0; n--)
        // To another city, if there is no way to the first.
        if (shuffle(rng, mine).some((c) => sendFolk(state, p.seat, c, rng))) now.tally[p.seat]!.all += 1;
    tell(state, p.seat, { type: 'crisis', kind: now.kind, era: now.era, ...(healers ? { healers } : {}) });
  }
}

// ---- Plague ----

function infect(state: GameState, now: Crisis, city: City, by: 'start' | 'trade' | 'near'): void {
  city.ill = { left: spell(ILL_TURNS, state.speed), alone: 0, lost: 0, help: [], seat: city.owner };
  now.tally[city.owner]!.all += 1;
  tell(state, city.owner, { type: 'sick', city: city.name, at: city.at, by });
}

/** Healers report to a city, as near as there is room. */
function sendHealers(state: GameState, cities: readonly City[], seat: number, rng: Rng): boolean {
  const taken = new Set(Object.values(state.cities).flatMap((c) => (c.owner === seat ? [] : [c.at])));
  for (const c of cities)
    for (const at of disc(state.grid, c.at, 1)) {
      const t = terrainDef(state.tiles[at]!.t);
      if (t.water || t.impassable || taken.has(at)) continue;
      if (unitsAt(state, at).some((u) => u.owner !== seat || slotOf(u) === 'civilian')) continue;
      const u = makeUnit(rng, 'healers', seat, at);
      state.units[u.id] = u;
      return true;
    }
  return false;
}

function spread(state: GameState, now: Crisis, rng: Rng): void {
  const cities = Object.values(state.cities);
  // Everyone who is ill as the turn ends can pass it on, whether or not they recover now.
  const open = cities.filter((c) => isIll(c) && !c.closed);
  for (const c of cities) if (isIll(c)) care(state, now, c);

  // The same chance over the whole crisis, however few turns it has.
  const pace = CRISIS_TURNS[0] / spell(CRISIS_TURNS, state.speed);
  const caught: [City, 'trade' | 'near'][] = [];
  // Nobody falls ill so late that it is over before anyone could help, or fail to.
  const late = state.turn > now.ends - ALONE_TURNS;
  for (const c of cities) {
    if (late || c.ill || c.closed || !isSeat(c.owner)) continue;
    const risk = riskOf(c) * pace;
    let by: 'trade' | 'near' | null = null;
    for (const from of open) {
      const trade = c.route === from.id || from.route === c.id;
      if (!trade && distance(state.grid, c.at, from.at) > NEAR) continue;
      if (rng() < (trade ? CATCH.trade : CATCH.near) * risk) by ??= trade ? 'trade' : 'near';
    }
    if (by) caught.push([c, by]);
  }
  for (const [c, by] of caught) infect(state, now, c, by);

  // It takes a turn to close the gates, so a city that has only just fallen ill may still pass it on.
  for (const c of cities)
    if (c.shut) c.closed = true;
    else delete c.closed;
}

/** One turn of a city's illness. */
function care(state: GameState, now: Crisis, city: City): void {
  const ill = city.ill!;
  const near = careFor(state, city);
  for (const { owner } of near) if (owner !== city.owner && !ill.help.includes(owner)) ill.help.push(owner);
  ill.left -= near.length ? 2 : 1;
  if (!near.length) {
    ill.alone += 1;
    if (ill.alone % ALONE_TURNS === 0 && city.size > SMALLEST) {
      city.size -= 1;
      ill.lost += 1;
    }
  }
  if (ill.left <= 0) recover(state, now, city);
}

function recover(state: GameState, now: Crisis, city: City): void {
  const ill = city.ill!;
  ill.left = 0;
  // A city that changed hands counts for whoever looked after it to the end.
  now.tally[ill.seat]!.all -= 1;
  now.tally[city.owner]!.all += 1;
  if (!ill.lost) now.tally[city.owner]!.good += 1;
  const { met } = state.players[city.owner]!;
  tell(state, city.owner, {
    type: 'recovered',
    city: city.name,
    at: city.at,
    lost: ill.lost,
    help: ill.help.filter((s) => met.includes(s)),
  });
  for (const seat of ill.help) {
    if (seat === city.owner || !state.players[seat]!.alive) continue;
    now.tally[seat]!.abroad += 1;
    recordDeed(state, seat, city.owner, 'healed');
    tell(state, seat, { type: 'healed', city: city.name, at: city.at, seat: city.owner });
  }
}

// ---- Peoples on the move ----

/** Where a people on foot can be. They leave everyone room. */
const footing = (state: GameState): ((i: number) => boolean) => {
  const taken = new Set([
    ...Object.values(state.cities).map((c) => c.at),
    ...state.camps.map((c) => c.at),
    ...Object.values(state.units).map((u) => u.at),
  ]);
  return (i) => {
    const t = terrainDef(state.tiles[i]!.t);
    return !t.water && !t.impassable && !taken.has(i);
  };
};

/** Steps to a city from everywhere they could walk from, up to `most` away. */
function stepsTo(state: GameState, city: number, most: number, free: (i: number) => boolean) {
  const steps = new Map([[city, 0]]);
  for (const [at, n] of steps)
    if (n < most)
      for (const i of neighbours(state.grid, at)) if (!steps.has(i) && free(i)) steps.set(i, n + 1);
  return steps;
}

/** A people sets out for a city, from as far away as there is a way from, and out of its country's sight if possible. */
function sendFolk(state: GameState, seat: number, city: City, rng: Rng): boolean {
  const steps = stepsTo(state, city.at, FOLK_FAR, footing(state));
  const seen = visibleTo(state, seat);
  const homes = Object.values(state.cities);
  const spots = [...steps].filter(
    ([i, n]) => n >= FOLK_NEAR && homes.every((c) => distance(state.grid, c.at, i) >= FOLK_NEAR),
  );
  if (!spots.length) return false;
  const value = ([i, n]: readonly [number, number]) => n + (seen[i] ? 0 : 20);
  const best = Math.max(...spots.map(value));
  const at = spots.filter((s) => value(s) >= best - 1);
  const u = makeUnit(rng, 'migrants', RAIDERS, at[randomInt(rng, at.length)]![0]);
  u.folk = { to: city.id, seat, waited: 0, guided: 0 };
  state.units[u.id] = u;
  return true;
}

/** A people is the concern of whoever holds the city it is heading for, also after that has changed hands. */
function followCities(state: GameState, now: Crisis): void {
  for (const { folk } of Object.values(state.units)) {
    const holder = folk && state.cities[folk.to]?.owner;
    if (!folk || holder === undefined || holder === folk.seat || !isSeat(holder)) continue;
    now.tally[folk.seat]!.all -= 1;
    now.tally[holder]!.all += 1;
    folk.seat = holder;
  }
}

function wander(state: GameState, now: Crisis, rng: Rng): void {
  followCities(state, now);
  welcome(state, now, rng);
  const folk = Object.values(state.units).filter((u) => u.folk);
  for (const u of shuffle(rng, folk)) {
    const f = u.folk!;
    if (guide(state, now, u, rng)) continue;
    const goal = state.cities[f.to];
    if (!goal || !isSeat(goal.owner)) {
      leave(state, now, u);
      continue;
    }
    const here = u.at;
    if (distance(state.grid, u.at, goal.at) > 1) walk(state, u, goal);
    f.stuck = u.at === here || distance(state.grid, u.at, goal.at) <= 1;
    if (!f.stuck) continue;
    f.waited += 1;
    if (f.waited < spell(PATIENCE, state.speed)) live(state, u);
    else riseUp(state, now, u, rng);
  }
}

/** Moves a people a day's walk nearer, if there is a way. */
function walk(state: GameState, u: Unit, goal: City): void {
  const free = footing(state);
  const steps = stepsTo(state, goal.at, FOLK_FAR * 2, (i) => i === u.at || free(i));
  for (let n = 0; n < FOLK_STEPS; n++) {
    const now = steps.get(u.at);
    if (now === undefined || now <= 1) return;
    const next = neighbours(state.grid, u.at).find((i) => steps.get(i) === now - 1);
    if (next === undefined) return;
    u.at = next;
  }
}

/** Countries that offered a home. The nearest city takes them in, and chance decides between equals. */
function welcome(state: GameState, now: Crisis, rng: Rng): void {
  const gold = welcomePrice(now.era, state.speed);
  const offers = state.players.flatMap((p) =>
    p.alive ? Object.keys(p.plan.welcome).map((id) => ({ p, id })) : [],
  );
  const far = ({ p, id }: (typeof offers)[number]): number => {
    const u = state.units[id];
    const host = u?.folk && hostFor(state, p.seat, u.at);
    return host ? distance(state.grid, host.at, u.at) : Number.POSITIVE_INFINITY;
  };
  const order = shuffle(rng, offers)
    .map((o) => ({ ...o, far: far(o) }))
    .sort((a, b) => a.far - b.far);
  for (const { p, id } of order) {
    const u = state.units[id];
    // Looked up again, because others may have found a home in the meantime.
    const host = u?.folk && hostFor(state, p.seat, u.at);
    if (!u || !host || p.gold < gold) {
      tell(state, p.seat, { type: 'folk-missed', poor: !!host });
      continue;
    }
    p.gold = Math.round((p.gold - gold) * 10) / 10;
    host.size += WELCOME_SIZE;
    credit(now, u, p.seat);
    tell(state, p.seat, { type: 'folk-home', city: host.name, at: host.at, size: WELCOME_SIZE, gold });
    delete state.units[u.id];
  }
}

/** Whoever helps a people that was heading for someone else helped abroad. */
function credit(now: Crisis, u: Unit, seat: number): void {
  if (u.folk!.seat === seat) now.tally[seat]!.good += 1;
  else {
    now.tally[seat]!.abroad += 1;
    // It is no longer the other country's concern.
    now.tally[u.folk!.seat]!.all -= 1;
  }
}

/** Soldiers beside them see them safely on. Returns whether they are in good hands this turn. */
function guide(state: GameState, now: Crisis, u: Unit, rng: Rng): boolean {
  const f = u.folk!;
  const escorts = disc(state.grid, u.at, 1)
    .flatMap((i) => unitsAt(state, i))
    .filter((o) => isSeat(o.owner) && isMilitary(o) && !isAircraft(o));
  if (!escorts.length) return false;
  f.guided += 1;
  if (f.guided < spell(GUIDE_TURNS, state.speed)) return true;
  // The country they came to is asked first, then whoever is there.
  const by = escorts.find((o) => o.owner === f.seat) ?? escorts[randomInt(rng, escorts.length)]!;
  credit(now, u, by.owner);
  tell(state, by.owner, { type: 'folk-guided', at: u.at });
  delete state.units[u.id];
  return true;
}

/** They take what they need from the land they are on. */
function live(state: GameState, u: Unit): void {
  const tile = state.tiles[u.at]!;
  if (!tile.i || tile.i === 'fort' || tile.o === undefined || !isSeat(tile.o)) return;
  tell(state, tile.o, { type: 'folk-stripped', what: tile.i, at: u.at });
  delete tile.i;
  delete tile.w;
}

/** Nobody helped, so they take up arms. Out of sight of the country they came to, they simply move on. */
function riseUp(state: GameState, now: Crisis, u: Unit, rng: Rng): void {
  const { seat } = u.folk!;
  if (!visibleTo(state, seat)[u.at]) {
    leave(state, now, u);
    return;
  }
  delete state.units[u.id];
  const options = landSoldiers(techsOf(state, RAIDERS), false);
  const raider = makeUnit(rng, options[randomInt(rng, options.length)]!, RAIDERS, u.at);
  state.units[raider.id] = raider;
  tell(state, seat, { type: 'folk-risen', at: u.at });
}

function leave(state: GameState, now: Crisis, u: Unit): void {
  now.tally[u.folk!.seat]!.all -= 1;
  delete state.units[u.id];
}

// ---- The end ----

function settle(state: GameState, now: Crisis): void {
  for (const c of Object.values(state.cities)) {
    if (isIll(c)) recover(state, now, c);
    delete c.ill;
    delete c.shut;
    delete c.closed;
  }
  for (const u of Object.values(state.units)) {
    if (u.folk) leave(state, now, u);
    else if (u.type === 'healers') bury(state, u);
  }
  // Nobody goes on believing that a city far away is still ill.
  for (const p of state.players)
    for (const k of p.known)
      if (k && k.city) {
        delete k.city.sick;
        delete k.city.closed;
      }
  const until = state.turn + scaled(RELIEF_TURNS, state.speed);
  const { kind, era } = now;
  const grades = state.players.map((p): CrisisGrade | null => {
    if (!p.alive) return null;
    const tally = now.tally[p.seat]!;
    const grade = crisisGrade(tally);
    if (grade && grade !== 'poor') p.society.boons.push({ crisis: kind, grade, until });
    tell(state, p.seat, { type: 'crisis-over', kind, era, grade, ...tally });
    return grade;
  });
  state.crises!.past.push({ kind, era, grades });
  state.crises!.now = null;
}
