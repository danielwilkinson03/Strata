/** Everything about how a country is run that changes as a turn ends. */
import { gainXp, tell } from '../combat.ts';
import { GOVERNMENTS } from '../content/governments.ts';
import { governsAtOnce } from '../content/matchrules.ts';
import { PEOPLE, PERSON_IDS, PERSON_KIND_IDS, type PersonId, type PersonKind } from '../content/people.ts';
import { TREASURES, type TreasureId } from '../content/treasures.ts';
import { type Rng, randomInt, shuffle } from '../rng.ts';
import { eraOf, isMilitary, MAX_HP } from '../rules.ts';
import { pilgrimCost } from '../sharing.ts';
import {
  BATTLE_POINTS,
  beliefCost,
  beliefOptions,
  governmentOptions,
  MOST_BELIEFS,
  nearestKind,
  personCost,
  personGift,
  policyCost,
  policyOptions,
  settlingTurns,
  treasureRoom,
  treasuresIn,
} from '../society.ts';
import type { City, GameState, Player } from '../types.ts';

const round1 = (n: number): number => Math.round(n * 10) / 10;
const citiesOf = (state: GameState, seat: number): City[] =>
  Object.values(state.cities).filter((c) => c.owner === seat);

/** What a country's cities brought in this turn. */
export interface Harvest {
  culture: number;
  faith: number;
  points: Record<PersonKind, number>;
  /** Production given to a World's Fair or Olympic Games. */
  given: number;
}
export const noHarvest = (): Harvest => ({
  culture: 0,
  faith: 0,
  points: { scientist: 0, engineer: 0, merchant: 0, artist: 0, commander: 0 },
  given: 0,
});

/** Great people do what was asked of them, in time for their help to count this turn. */
export function usePeople(state: GameState): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    p.society.guests = p.society.guests.filter((g) => {
      const { use } = g;
      if (!use) return true;
      g.use = null;
      const city = use.city === null ? undefined : state.cities[use.city];
      // The city may have fallen this turn. Then they wait for another task.
      if (use.city !== null && city?.owner !== p.seat) return true;
      if (use.do === 'settle') city!.people.push(g.id);
      else if (!giveAll(state, p, g.id, city)) return true;
      tell(state, p.seat, {
        type: 'person-used',
        person: g.id,
        settled: use.do === 'settle',
        ...(city ? { city: city.name, at: city.at } : {}),
      } as never);
      return false;
    });
  }
}

/** Returns false if there is nothing they could do after all. */
function giveAll(state: GameState, p: Player, id: PersonId, city: City | undefined): boolean {
  const { kind, work } = PEOPLE[id];
  if (work) {
    gainTreasure(state, p.seat, work);
    return true;
  }
  const gift = personGift(kind, eraOf(p.techs), state.speed);
  if (gift.production) {
    // Work on something already paid for would be wasted.
    if (!city?.making || city.paid) return false;
    city.stock[city.making] = round1((city.stock[city.making] ?? 0) + gift.production);
  }
  p.spareScience = round1(p.spareScience + (gift.science ?? 0));
  p.gold = round1(p.gold + (gift.gold ?? 0));
  if (kind === 'commander')
    for (const u of Object.values(state.units))
      if (u.owner === p.seat && isMilitary(u)) {
        u.hp = MAX_HP;
        gainXp(state, u, gift.xp ?? 0);
      }
  return true;
}

export function resolveSociety(state: GameState, harvest: readonly Harvest[], rng: Rng): void {
  for (const p of state.players) {
    if (!p.alive) continue;
    const s = p.society;
    const gain = harvest[p.seat]!;
    s.culture = round1(s.culture + gain.culture);
    // Once there is nothing left to choose, a country saves only enough to send pilgrims. The rest feeds the arts.
    const room = pilgrimCost(eraOf(p.techs), state.speed) - s.faith;
    const saved = s.beliefs.length < MOST_BELIEFS ? gain.faith : Math.max(0, Math.min(gain.faith, room));
    s.faith = round1(s.faith + saved);
    s.culture = round1(s.culture + gain.faith - saved);
    learnPolicy(state, p);
    takeBelief(state, p);
    changeGovernment(state, p);
    enactPolicies(p);
    const won = p.events.filter((e) => e.turn === state.turn && e.type === 'fight' && e.won).length;
    for (const k of PERSON_KIND_IDS) s.points[k] = round1(s.points[k] + gain.points[k]);
    s.points.commander = round1(s.points.commander + won * BATTLE_POINTS);
  }
  // Each great person exists once, so when two countries would get the same one, chance decides.
  for (const p of shuffle(rng, state.players)) if (p.alive) welcome(state, p, rng);
  for (const p of state.players) if (p.alive) arrangeTreasures(state, p.seat);
}

function learnPolicy(state: GameState, p: Player): void {
  const s = p.society;
  const cost = policyCost(s.policies.length, state.speed);
  if (!s.goal || s.culture < cost || !policyOptions(p.techs, s.policies).includes(s.goal)) return;
  s.culture = round1(s.culture - cost);
  s.policies.push(s.goal);
  tell(state, p.seat, { type: 'policy', policy: s.goal } as never);
  s.goal = null;
}

function takeBelief(state: GameState, p: Player): void {
  const s = p.society;
  const cost = beliefCost(s.beliefs.length, state.speed);
  if (!s.belief || s.faith < cost || !beliefOptions(s.beliefs).includes(s.belief)) return;
  s.faith = round1(s.faith - cost);
  s.beliefs.push(s.belief);
  tell(state, p.seat, { type: 'belief', belief: s.belief } as never);
  s.belief = null;
}

function changeGovernment(state: GameState, p: Player): void {
  const s = p.society;
  const next = s.next;
  s.next = null;
  if (!next || !governmentOptions(p.techs, s.government).includes(next)) return;
  s.government = next;
  s.settled = state.turn + 1 + (governsAtOnce(state) ? 0 : settlingTurns(state.speed));
  tell(state, p.seat, { type: 'government', government: next } as never);
}

/** Puts the player's choice in force. A place left empty goes to the newest policy that has none. */
function enactPolicies(p: Player): void {
  const s = p.society;
  const { slots } = GOVERNMENTS[s.government];
  const wanted = s.chosen.filter((id) => s.policies.includes(id)).slice(0, slots);
  for (const id of [...s.policies].reverse())
    if (wanted.length < slots && !wanted.includes(id)) wanted.push(id);
  s.chosen = wanted;
  s.active = [...wanted];
}

function welcome(state: GameState, p: Player, rng: Rng): void {
  const s = p.society;
  const kind = nearestKind(s.points);
  const cost = personCost(s.met, state.speed);
  if (s.points[kind] < cost) return;
  const era = eraOf(p.techs);
  const free = PERSON_IDS.filter((id) => !state.people[id]);
  // Someone of their own time if possible, then anyone earlier, then someone ahead of their time.
  const near = (ids: PersonId[]) => {
    const past = ids.filter((id) => PEOPLE[id].era <= era);
    const best = past.length
      ? Math.max(...past.map((id) => PEOPLE[id].era))
      : Math.min(...ids.map((id) => PEOPLE[id].era));
    return ids.filter((id) => PEOPLE[id].era === best);
  };
  const same = free.filter((id) => PEOPLE[id].kind === kind);
  const choice = near(same.length ? same : free);
  const id = choice[randomInt(rng, choice.length)];
  if (!id) return;
  s.points[kind] = round1(s.points[kind] - cost);
  s.met += 1;
  s.guests.push({ id, use: null });
  state.people[id] = { seat: p.seat, turn: state.turn };
  tell(state, p.seat, { type: 'person', person: id } as never);
}

// ---- Treasures ----

/** Gives a treasure to a country and puts it on display if any city has room. */
export function gainTreasure(state: GameState, seat: number, id: TreasureId, at?: number): void {
  state.treasures[id] = { owner: seat, city: null };
  arrangeTreasures(state, seat);
  const { city } = state.treasures[id]!;
  tell(state, seat, {
    type: 'treasure',
    treasure: id,
    ...(city ? { city: state.cities[city]!.name } : {}),
    ...(at === undefined ? {} : { at }),
  } as never);
}

/** Takes down what no longer has a place, then fills free places from storage. */
export function arrangeTreasures(state: GameState, seat: number): void {
  const mine = (Object.keys(state.treasures) as TreasureId[]).filter(
    (t) => state.treasures[t]!.owner === seat,
  );
  if (!mine.length) return;
  const cities = citiesOf(state, seat).map((c) => ({
    id: c.id,
    room: treasureRoom(c),
    has: treasuresIn(state, c.id),
  }));
  for (const c of cities) for (const t of c.has.splice(c.room)) state.treasures[t]!.city = null;
  for (const t of mine) {
    if (state.treasures[t]!.city) continue;
    const alike = (c: (typeof cities)[number]) =>
      c.has.filter((o) => TREASURES[o].age === TREASURES[t].age).length;
    const open = cities.filter((c) => c.has.length < c.room);
    if (!open.length) return;
    const best = open.reduce((a, b) => (alike(b) > alike(a) ? b : a));
    best.has.push(t);
    state.treasures[t]!.city = best.id;
  }
}

/** What hung in a fallen city goes to whoever took it, and so does the rest once a country's last city falls. */
export function seizeTreasures(state: GameState, city: City, from: number): void {
  const lastCity = !citiesOf(state, from).length;
  for (const id of Object.keys(state.treasures) as TreasureId[]) {
    const t = state.treasures[id]!;
    if (t.city === city.id || (lastCity && t.owner === from)) t.owner = city.owner;
  }
}
