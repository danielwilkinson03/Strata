/**
 * Independent towns. They never expand or attack. Countries win them over by doing what they ask for (see
 * `asks.ts`), with gifts, or by clearing raider camps nearby, and gain from their friendship. Everything players
 * do here is settled when the turn ends.
 */
import { tell } from '../combat.ts';
import { MAP_SIZES } from '../content/maps.ts';
import { SPEEDS } from '../content/speeds.ts';
import { addYields, noYields, terrainDef, YIELD_KEYS, type Yields } from '../content/terrain.ts';
import { TOWN_IDS, TOWNS } from '../content/towns.ts';
import { UNITS } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { lawOn } from '../laws.ts';
import { type Rng, randomId, randomInt, shuffle } from '../rng.ts';
import { atWar, cityMaxHp, isMilitary, scaled, unitsAt, warKey } from '../rules.ts';
import { townFade, trustOf } from '../standing.ts';
import type { Agreed } from '../turn/deals.ts';
import { freeGold } from '../turn/service.ts';
import type { Action, ActionError, City, GameState, Town, ViewTown } from '../types.ts';
import { askFor, CAMP_NEAR, campCleared, gratefulUntil, nextAsk, raise, resolveAsk } from './asks.ts';
import { calendarEra, FIRST_TOWN, ledFriends, techsOf, townOf } from './owners.ts';
import { addUnit, landSoldiers } from './raiders.ts';

/** Standing at which a town starts to help, and at which it may choose an ally. */
export const FRIEND = 25;
export const ALLY = 60;
/** Gold for one point of standing in the first era, at standard speed. */
const GOLD_PER_POINT = 2;
/** Turns a town stays angry before it accepts peace. */
export const TOWN_WAR_TURNS = 5;
const CAMP_THANKS = 20;

/** How much dearer goodwill is than in the first era. Without this, a rich country could buy every town. */
export const giftScale = (turn: number, turnLimit: number): number => 1 + calendarEra(turn, turnLimit) / 2;
/** Standing that a gift is worth now. */
export const giftWorth = (s: Pick<GameState, 'turn' | 'turnLimit' | 'speed'>, gold: number): number =>
  gold / (GOLD_PER_POINT * giftScale(s.turn, s.turnLimit) * SPEEDS[s.speed].cost);

const round1 = (n: number): number => Math.round(n * 10) / 10;
const free = (state: GameState, t: Town): boolean => state.cities[t.city]?.owner === t.owner;

export function placeTowns(state: GameState, rng: Rng): void {
  const { grid, tiles } = state;
  const taken = Object.values(state.units).map((u) => u.at);
  const spots = shuffle(
    rng,
    tiles.flatMap((t, i) => {
      const good = t.t === 'grassland' || t.t === 'plains' || (t.t === 'desert' && t.rv);
      // Open land all around, so that a town never plugs the only way through.
      const open = neighbours(grid, i).filter((n) => !terrainDef(tiles[n]!.t).impassable).length >= 5;
      return good && !t.r && open ? [i] : [];
    }),
  );
  const ids = shuffle(rng, TOWN_IDS);
  for (const at of spots) {
    if (state.towns.length >= MAP_SIZES[state.world.size].towns) return;
    if (taken.some((o) => distance(grid, o, at) < 7)) continue;
    const id = ids.pop();
    if (!id) return;
    taken.push(at);
    const owner = FIRST_TOWN + state.towns.length;
    const city: City = {
      id: randomId(rng),
      name: TOWNS[id].name,
      owner,
      at,
      size: 3,
      hp: 100,
      food: 0,
      culture: 0,
      claimed: 0,
      making: null,
      queue: [],
      plots: {},
      stock: {},
      buildings: ['walls'],
      wonders: [],
      people: [],
      specialists: {},
      trade: null,
      route: null,
      followers: {},
      small: null,
      drift: null,
    };
    city.hp = cityMaxHp(state, city);
    state.cities[city.id] = city;
    for (const i of disc(grid, at, 1)) Object.assign(tiles[i]!, { o: owner, c: city.id });
    delete tiles[at]!.f;
    state.towns.push({
      id,
      owner,
      city: city.id,
      met: [],
      standing: state.players.map(() => 0),
      ally: null,
      ask: null,
      asked: null,
      asksFrom: nextAsk(state, rng),
      helped: state.players.map(() => 0),
    });
    keepGuard(state, city, rng);
  }
}

/** A town always has a soldier of the age at its gate, and replaces one that falls after a while. */
function keepGuard(state: GameState, city: City, rng: Rng): void {
  const options = landSoldiers(techsOf(state, city.owner), false);
  const best = options.reduce((a, b) => (UNITS[b].cost > UNITS[a].cost ? b : a));
  const guard = unitsAt(state, city.at).find((u) => u.owner === city.owner && isMilitary(u));
  if (guard) {
    if (!options.includes(guard.type)) guard.type = best;
  } else addUnit(state, best, city.owner, city.at, rng).order = { do: 'fortify' };
}

/** Checks one player's plan for a town. Only that player's own knowledge decides the answer. */
export function planTown(
  state: GameState,
  seat: number,
  action: Extract<Action, { type: 'declare-war' | 'offer-peace' | 'gift' }>,
): ActionError | null {
  const owner = action.type === 'gift' ? action.town : action.seat;
  const p = state.players[seat]!;
  const town = townOf(state, owner);
  if (!town?.met.includes(seat)) return 'not-allowed';
  const war = atWar(state, seat, owner);
  if (action.type === 'gift') {
    if (!action.gold) {
      delete p.plan.gifts[owner];
      return null;
    }
    // Gold promised to upgrades or other towns is spoken for. A new gift replaces the last one to this town.
    const mine = Object.values(state.units).filter((u) => u.owner === seat);
    const free = freeGold(p, mine, state.speed) + (p.plan.gifts[owner] ?? 0);
    if (war || p.plan.declare.includes(owner) || action.gold > free) return 'not-allowed';
    p.plan.gifts[owner] = action.gold;
    return null;
  }
  const list = action.type === 'declare-war' ? p.plan.declare : p.plan.peace;
  if (!action.on) {
    if (list.includes(owner)) list.splice(list.indexOf(owner), 1);
    return null;
  }
  if (war === (action.type === 'declare-war')) return 'not-allowed';
  if (action.type === 'declare-war' && lawOn(state, 'free-towns')) return 'law';
  if (action.type === 'offer-peace' && state.turn < peaceFrom(state, seat, owner)) return 'not-allowed';
  if (!list.includes(owner)) list.push(owner);
  if (action.type === 'declare-war') {
    delete p.plan.gifts[owner];
    p.plan.aid = p.plan.aid.filter((o) => o !== owner);
  }
  return null;
}

const peaceFrom = (state: GameState, seat: number, owner: number): number =>
  (state.wars[warKey(seat, owner)] ?? 0) + TOWN_WAR_TURNS;

/**
 * Hands over the gifts players promised. This is the first thing that happens when a turn ends, so upkeep or
 * a raid can never swallow gold that was already on its way.
 */
export function deliverGifts(state: GameState): void {
  for (const t of state.towns)
    for (const p of state.players) {
      const gift = p.plan.gifts[t.owner];
      if (!gift || !p.alive || p.gold < gift || atWar(state, p.seat, t.owner)) continue;
      p.gold = round1(p.gold - gift);
      raise(t, p.seat, giftWorth(state, gift));
    }
}

/** `peace` holds the deals that wait for the fighting to be over: what they promise cannot be lent to a town. */
export function resolveTowns(state: GameState, rng: Rng, peace: readonly Agreed[]): void {
  const pace = SPEEDS[state.speed].cost;
  // The fall of a town is public: everyone who knew it hears the news, though not who did it.
  state.towns = state.towns.filter((t) => {
    if (free(state, t)) return true;
    for (const seat of t.met) tell(state, seat, { type: 'town-fell', town: t.id } as never);
    return false;
  });
  // Towns are patient with a country that keeps its word.
  const fade = state.players.map((p) => townFade(trustOf(state, p.seat)));
  for (const t of state.towns) {
    const city = state.cities[t.city]!;
    // It fades faster the more there is, so nobody can buy a lead that lasts for the rest of the match.
    // A country that helped not long ago is forgotten half as fast.
    t.standing = t.standing.map((s, seat) => {
      const slow = gratefulUntil(state, t, seat) ? 0.5 : 1;
      return Math.max(0, round1(s - ((1 + s * 0.02) * fade[seat]! * slow) / pace));
    });
    for (const p of state.players) {
      if (!p.alive) {
        t.standing[p.seat] = 0;
        continue;
      }
      const key = warKey(p.seat, t.owner);
      if (p.plan.declare.includes(t.owner) && state.wars[key] === undefined) {
        state.wars[key] = state.turn;
        t.standing[p.seat] = 0;
        t.helped[p.seat] = 0;
        state.flows = state.flows.filter((f) => f.from !== p.seat || f.to !== t.owner);
        tell(state, p.seat, { type: 'war', seat: t.owner, byMe: true } as never);
      } else if (p.plan.peace.includes(t.owner) && state.wars[key] !== undefined) {
        delete state.wars[key];
        tell(state, p.seat, { type: 'peace', seat: t.owner } as never);
      }
    }
    resolveAsk(state, t, rng, peace);
    chooseAlly(state, t);
    city.size = Math.max(city.size, 3 + calendarEra(state.turn, state.turnLimit));
    const guarded = unitsAt(state, city.at).some((u) => u.owner === t.owner && isMilitary(u));
    if (guarded || randomInt(rng, scaled(8, state.speed)) === 0) keepGuard(state, city, rng);
  }
}

/** The best friend becomes the ally. A tie changes nothing, so no seat is ever favoured. */
function chooseAlly(state: GameState, t: Town): void {
  const before = t.ally;
  const top = Math.max(...t.standing);
  const leaders = t.standing.flatMap((s, seat) => (s === top ? [seat] : []));
  if (top < ALLY) t.ally = null;
  else if (leaders.length === 1) t.ally = leaders[0]!;
  else if (before !== null && !leaders.includes(before)) t.ally = null;
  if (t.ally === before) return;
  const at = state.cities[t.city]?.at;
  if (before !== null) tell(state, before, { type: 'town-ally', town: t.id, on: false, at } as never);
  if (t.ally !== null) tell(state, t.ally, { type: 'town-ally', town: t.id, on: true, at } as never);
}

/** Towns thank whoever clears a raider camp near them. */
export function befriendNear(state: GameState, seat: number, at: number): void {
  for (const t of state.towns) {
    const city = state.cities[t.city];
    if (!city || !free(state, t) || !t.met.includes(seat) || atWar(state, seat, t.owner)) continue;
    if (distance(state.grid, city.at, at) <= CAMP_NEAR) raise(t, seat, CAMP_THANKS);
  }
  campCleared(state, seat, at);
}

/** What a country gains each turn from its friends and allies. It arrives in the capital. */
export function townGifts(state: GameState, seat: number): Yields {
  const out = noYields();
  const growth = 1 + 0.4 * calendarEra(state.turn, state.turnLimit);
  for (const t of state.towns) {
    if (!free(state, t) || t.standing[seat]! < FRIEND) continue;
    addYields(out, { [TOWNS[t.id].gives]: (t.ally === seat ? 5 : 2) * growth });
  }
  for (const { town } of ledFriends(state, seat)) addYields(out, { [TOWNS[town].gives]: 5 * growth });
  for (const k of YIELD_KEYS) out[k] = round1(out[k]);
  return out;
}

/** The towns this player has met. */
export function townsFor(state: GameState, seat: number): ViewTown[] {
  const p = state.players[seat]!;
  return state.towns.flatMap((t) => {
    if (!t.met.includes(seat)) return [];
    const { at } = state.cities[t.city]!;
    const best = Math.max(0, ...t.standing.filter((_, s) => s !== seat));
    const war = atWar(state, seat, t.owner);
    return [
      {
        id: t.id,
        owner: t.owner,
        at,
        standing: t.standing[seat]!,
        allyAt: Math.max(ALLY, Math.floor(best) + 1),
        ...(t.ally !== null && (t.ally === seat || p.met.includes(t.ally)) ? { ally: t.ally } : {}),
        ...askFor(state, t, seat),
        atWar: war,
        ...(war ? { peaceFrom: peaceFrom(state, seat, t.owner) } : {}),
      },
    ];
  });
}
