/**
 * Raider camps in the wild. Raiders choose their moves before anything else happens in a turn, from where
 * everyone stood when it began, so they never react to orders that players keep secret.
 */
import { tell, unitStrength } from '../combat.ts';
import { MAP_SIZES } from '../content/maps.ts';
import { MORE_RAIDERS, turnsPlayed } from '../content/matchrules.ts';
import type { TechId } from '../content/techs.ts';
import { terrainDef } from '../content/terrain.ts';
import { type Role, UNIT_IDS, UNITS, type UnitTypeId, upgradesOf } from '../content/units.ts';
import { isWreckable, wreckDistrict } from '../districts.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Rng, randomInt } from '../rng.ts';
import { cityMaxHp, isAircraft, isMilitary, makeUnit, scaled, unitsAt } from '../rules.ts';
import { planPath } from '../turn/movement.ts';
import { recordDeed } from '../turn/standing.ts';
import type { Camp, City, GameState, Unit } from '../types.ts';
import { seesUnit, visibleTo } from '../vision.ts';
import { endBargains, JOB_RANGE, loseCamp } from './bargains.ts';
import { calendarEra, isSeat, RAIDERS, techsOf } from './owners.ts';
import { berth, isShip, pirateShip, planPirate, plunder } from './pirates.ts';
import { befriendNear } from './towns.ts';
import { campOf, inTruce, isPaid } from './truces.ts';

/** All in turns at standard speed. */
const CALM_START = 15;
const PACE = 14;
const NEW_CAMP = 12;
const RAIDERS_PER_CAMP = 3;
const CAPTIVITY = 10;
const ROAM = 7;
/** Raiders a camp raises at once when it is paid for a job. */
const HIRED_HANDS = 2;

/** Only what an army in the field would march with. */
const SOLDIERS: readonly Role[] = ['melee', 'spear', 'ranged', 'siege', 'mounted', 'armour'];

/** Soldiers an army with these technologies would field today. */
export const landSoldiers = (
  techs: readonly TechId[],
  ranged: boolean,
  /** Only those that need no resource. */
  free = false,
): UnitTypeId[] => {
  const known = (id: UnitTypeId) =>
    (!UNITS[id].tech || techs.includes(UNITS[id].tech)) && !(free && UNITS[id].resource);
  return UNIT_IDS.filter((id) => {
    const u = UNITS[id];
    // Raiders and towns belong to no country, so they never field one's own soldiers.
    return (
      !u.civ && SOLDIERS.includes(u.role) && !u.ranged === !ranged && known(id) && !upgradesOf(id).some(known)
    );
  });
};

/** The best soldiers of the time for close and for ranged combat, among those that need no resource. */
export function plainSoldiers(techs: readonly TechId[]): UnitTypeId[] {
  return [false, true].flatMap((ranged) =>
    landSoldiers(techs, ranged, true)
      .filter((id) => UNITS[id].role !== 'siege')
      .sort((a, b) => UNITS[b].cost - UNITS[a].cost)
      // Without Archery there is nobody to shoot.
      .slice(0, 1),
  );
}

export function addUnit(state: GameState, type: UnitTypeId, owner: number, at: number, rng: Rng): Unit {
  const u = makeUnit(rng, type, owner, at);
  state.units[u.id] = u;
  return u;
}

function sendRaider(state: GameState, camp: Camp, at: number, rng: Rng): void {
  const techs = techsOf(state, RAIDERS);
  const options = [...landSoldiers(techs, false), ...landSoldiers(techs, true)];
  addUnit(state, options[randomInt(rng, options.length)]!, RAIDERS, at, rng).camp = camp.at;
}

/** Puts one more raider beside a camp, if there is room. */
function gather(state: GameState, camp: Camp, rng: Rng): boolean {
  const free = [camp.at, ...neighbours(state.grid, camp.at)].find(
    (i) =>
      openGround(state, i) &&
      !unitsAt(state, i).length &&
      !Object.values(state.cities).some((c) => c.at === i),
  );
  if (free !== undefined) sendRaider(state, camp, free, rng);
  return free !== undefined;
}

/** Sends a pirate ship out from a camp by the sea, unless it already has one. */
function launch(state: GameState, camp: Camp, rng: Rng): boolean {
  const type = pirateShip(state);
  if (!type || Object.values(state.units).some((u) => u.camp === camp.at && isShip(u))) return false;
  const at = berth(state, camp.at);
  if (at === undefined) return false;
  addUnit(state, type, RAIDERS, at, rng).camp = camp.at;
  return true;
}

/** A camp paid for a job raises more people at once, and a ship if it can. */
export function reinforce(state: GameState, camp: Camp, rng: Rng): void {
  launch(state, camp, rng);
  for (let n = 0; n < HIRED_HANDS; n++) gather(state, camp, rng);
}

/** Early on raiders keep to their camps, and nobody can pay them to do otherwise. */
export const isCalm = (state: Pick<GameState, 'turn' | 'turnLimit' | 'speed' | 'rules'>): boolean =>
  turnsPlayed(state) < scaled(CALM_START * (state.rules.raiders ? MORE_RAIDERS.calm : 1), state.speed);

/** The most camps there can be at once. */
const mostCamps = (state: GameState): number =>
  Math.round(MAP_SIZES[state.world.size].camps * (state.rules.raiders ? MORE_RAIDERS.camps : 1));
const paceOf = (state: GameState, turns: number): number =>
  scaled(turns * (state.rules.raiders ? MORE_RAIDERS.pace : 1), state.speed);

const openGround = (state: GameState, i: number): boolean => {
  const t = terrainDef(state.tiles[i]!.t);
  return !t.water && !t.impassable;
};

/** Puts a new camp somewhere wild, away from everyone and out of every country's sight. */
export function pitchCamp(state: GameState, rng: Rng): void {
  const { grid } = state;
  const watched = state.players.filter((p) => p.alive).map((p) => visibleTo(state, p.seat));
  const far = (i: number, others: readonly { at: number }[], steps: number) =>
    others.every((o) => distance(grid, o.at, i) >= steps);
  const cities = Object.values(state.cities);
  const units = Object.values(state.units);
  const spots = state.tiles.flatMap((t, i) =>
    t.o === undefined &&
    openGround(state, i) &&
    !t.i &&
    !state.finds.some((f) => f.at === i) &&
    !watched.some((seen) => seen[i]) &&
    far(i, cities, 6) &&
    far(i, units, 5) &&
    far(i, state.camps, 7)
      ? [i]
      : [],
  );
  if (!spots.length) return;
  const at = spots[randomInt(rng, spots.length)]!;
  const camp: Camp = { at, ready: 0 };
  state.camps.push(camp);
  sendRaider(state, camp, at, rng);
}

export function pitchFirstCamps(state: GameState, rng: Rng): void {
  for (let n = 0; n < mostCamps(state); n++) pitchCamp(state, rng);
}

/** Raiders never take the settlers of a country that has no city yet, so nobody is out before they begin. */
export const spared = (state: GameState, u: Unit): boolean =>
  !isMilitary(u) && !Object.values(state.cities).some((c) => c.owner === u.owner);

/** Whom a raider may attack: every country, except those its camp was paid to spare or not paid to bother. */
const fairTo =
  (state: GameState) =>
  (u: Unit): ((owner: number) => boolean) => {
    const job = campOf(state, u)?.job;
    return (owner) => isSeat(owner) && (!job || job.against === owner) && !inTruce(state, u, owner);
  };

export function planRaiders(state: GameState, rng: Rng): void {
  const raiders = Object.values(state.units).filter((u) => u.owner === RAIDERS && !u.folk);
  if (!raiders.length) return;
  const { grid } = state;
  const calm = isCalm(state);
  const seen = visibleTo(state, RAIDERS);
  const prey = Object.values(state.units).filter(
    (u) => isSeat(u.owner) && !isAircraft(u) && seesUnit(state, RAIDERS, u, seen) && !spared(state, u),
  );
  const cities = Object.values(state.cities).filter((c) => isSeat(c.owner));
  const guarded = new Set<number>();

  for (const u of raiders) {
    u.order = { do: 'fortify' };
    if (!isMilitary(u)) continue;
    const camp = campOf(state, u);
    const fair = fairTo(state)(u);
    const ranged = UNITS[u.type].ranged;
    const inRange =
      ranged &&
      [...prey, ...(isShip(u) ? [] : cities)].filter(
        (x) => fair(x.owner) && seen[x.at] && distance(grid, u.at, x.at) <= ranged.range,
      );
    if (inRange?.length) {
      u.order = { do: 'shoot', to: inRange[randomInt(rng, inRange.length)]!.at };
      continue;
    }
    if (state.camps.some((c) => c.at === u.at) && !guarded.has(u.at)) {
      guarded.add(u.at);
      continue;
    }
    if (u.hp < 45) continue;
    if (isShip(u)) {
      planPirate(state, u, prey, camp, seen, fair, rng);
      continue;
    }
    const here = state.tiles[u.at]!;
    if (isWreckable(here) && here.o !== undefined && fair(here.o)) {
      // Staying put on someone's farm or mine wrecks it.
      u.order = { do: 'wait' };
      continue;
    }
    const goals: { at: number; d: number }[] = [];
    const goal = (at: number, reach: number, bonus = 0) => {
      const d = distance(grid, u.at, at);
      if (d <= reach) goals.push({ at, d: d - bonus });
    };
    const roam = camp?.job ? JOB_RANGE : ROAM;
    if (!calm) {
      const mine = unitStrength(state, u, 'attack');
      // Judged as if they had no orders. What a player has ordered this turn is still a secret.
      for (const p of prey)
        if (
          fair(p.owner) &&
          (!isMilitary(p) || mine > unitStrength(state, { ...p, order: null }, 'defend') * 0.75)
        )
          goal(p.at, 3, 1);
      for (const i of disc(grid, u.at, roam)) {
        const t = state.tiles[i]!;
        if (isWreckable(t) && t.i !== 'fort' && t.o !== undefined && fair(t.o)) goal(i, roam);
      }
      for (const c of cities) if (fair(c.owner) && (camp?.job || c.hp < 60 || rng() < 0.3)) goal(c.at, roam);
    }
    goals.sort((a, b) => a.d - b.d);
    const target = goals.slice(0, 3).find((x) => planPath(state, u, x.at, seen)?.length);
    if (target) {
      u.order = { do: 'move', to: target.at };
      continue;
    }
    const home = camp ?? nearestCamp(state, u.at);
    const wander = disc(grid, home?.at ?? u.at, calm ? 2 : 5);
    const to = wander[randomInt(rng, wander.length)]!;
    if (rng() < 0.6 && to !== u.at && openGround(state, to) && planPath(state, u, to, seen)?.length)
      u.order = { do: 'move', to };
  }
}

const nearestCamp = (state: GameState, at: number): Camp | undefined =>
  [...state.camps].sort((a, b) => distance(state.grid, a.at, at) - distance(state.grid, b.at, at))[0];

/** After everyone has moved: camps fall, farms burn, and new raiders gather. */
export function resolveCamps(state: GameState, rng: Rng): void {
  const era = calendarEra(state.turn, state.turnLimit);
  state.camps = state.camps.filter((camp) => {
    const victor = unitsAt(state, camp.at).find(
      (u) => isSeat(u.owner) && isMilitary(u) && !isPaid(camp, u.owner, state.turn),
    );
    // Settling on top of a camp, or claiming its land, ends it too, but without a reward.
    if (!victor) {
      if (state.tiles[camp.at]!.o === undefined) return true;
      loseCamp(state, camp);
      return false;
    }
    const p = state.players[victor.owner]!;
    const gold = scaled(30 + 20 * era, state.speed);
    p.gold = Math.round((p.gold + gold) * 10) / 10;
    // Whoever these raiders were sent against finds out who paid them, if they take the camp themselves.
    const by = camp.job?.against === p.seat && p.met.includes(camp.job.by) ? { by: camp.job.by } : {};
    if (by.by !== undefined) recordDeed(state, by.by, p.seat, 'sent-raiders');
    tell(state, p.seat, { type: 'camp-cleared', gold, at: camp.at, ...by } as never);
    loseCamp(state, camp, p.seat);
    befriendNear(state, p.seat, camp.at);
    return false;
  });

  const fair = fairTo(state);
  plunder(state, fair, rng);
  const raiders = Object.values(state.units).filter((u) => u.owner === RAIDERS && !u.folk);
  for (const u of raiders) {
    const tile = state.tiles[u.at]!;
    if (isShip(u) || u.order?.do !== 'wait' || !isWreckable(tile) || tile.o === undefined || !fair(u)(tile.o))
      continue;
    tell(state, tile.o, { type: 'pillaged', what: tile.i ?? tile.q, at: u.at } as never);
    if (tile.i) delete tile.i;
    else wreckDistrict(state, tile);
    delete tile.w;
  }

  // Captives can be won back for a while, and then they are gone.
  for (const u of raiders)
    if (!isMilitary(u) && rng() < 1 / scaled(CAPTIVITY, state.speed)) delete state.units[u.id];

  endBargains(state);

  const jobs = state.camps.filter((c) => c.job).length;
  let room =
    state.camps.length * (RAIDERS_PER_CAMP + (state.rules.raiders ? MORE_RAIDERS.perCamp : 0)) +
    jobs * HIRED_HANDS -
    raiders.filter((u) => isMilitary(u) && !isShip(u)).length;
  for (const camp of state.camps) {
    camp.ready += camp.job ? 2 : 1;
    if (camp.ready < paceOf(state, PACE)) continue;
    if (rng() < 0.5 && launch(state, camp, rng)) {
      camp.ready = 0;
      continue;
    }
    if (room <= 0 || !gather(state, camp, rng)) continue;
    camp.ready = 0;
    room--;
  }
  if (state.camps.length < mostCamps(state) && rng() < 1 / paceOf(state, NEW_CAMP)) pitchCamp(state, rng);

  joinCamps(state);
}

/**
 * Raiders whose camp is gone join the nearest one, and its bargains then hold for them too. Captives belong
 * to no camp, so that whoever paid one can still win their own people back.
 */
export function joinCamps(state: GameState): void {
  for (const u of Object.values(state.units))
    if (u.owner === RAIDERS && isMilitary(u) && !campOf(state, u)) {
      const next = nearestCamp(state, u.at);
      if (next) u.camp = next.at;
      else delete u.camp;
    }
}

/** Raiders do not hold cities. They grab what they can carry and vanish with it. */
export function sackCity(state: GameState, city: City, by: Unit): void {
  const p = state.players[city.owner]!;
  const gold = Math.floor(p.gold * 0.3);
  p.gold = Math.round((p.gold - gold) * 10) / 10;
  city.size = Math.max(1, city.size - 1);
  city.hp = Math.round(cityMaxHp(state, city) / 2);
  delete state.units[by.id];
  tell(state, p.seat, { type: 'sacked', city: city.name, gold, at: city.at } as never);
}
