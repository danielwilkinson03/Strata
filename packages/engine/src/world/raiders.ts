/**
 * Raider camps in the wild. Raiders choose their moves before anything else happens in a turn, from where
 * everyone stood when it began, so they never react to orders that players keep secret.
 */
import { tell, unitStrength } from '../combat.ts';
import { MAP_SIZES } from '../content/maps.ts';
import type { TechId } from '../content/techs.ts';
import { terrainDef } from '../content/terrain.ts';
import { type Role, UNIT_IDS, UNITS, type UnitTypeId, upgradesOf } from '../content/units.ts';
import { disc, distance, neighbours } from '../hex.ts';
import { type Rng, randomInt } from '../rng.ts';
import { cityMaxHp, isAircraft, isMilitary, makeUnit, scaled, unitsAt } from '../rules.ts';
import { planPath } from '../turn/movement.ts';
import type { Camp, City, GameState, Unit } from '../types.ts';
import { seesUnit, visibleTo } from '../vision.ts';
import { calendarEra, isSeat, RAIDERS, techsOf } from './owners.ts';
import { befriendNear } from './towns.ts';

/** All in turns at standard speed. */
const CALM_START = 15;
const PACE = 14;
const NEW_CAMP = 12;
const RAIDERS_PER_CAMP = 3;
const CAPTIVITY = 10;
const ROAM = 7;

/** Only what an army in the field would march with. */
const SOLDIERS: readonly Role[] = ['melee', 'spear', 'ranged', 'siege', 'mounted', 'armour'];

/** Soldiers an army with these technologies would field today. */
export const landSoldiers = (techs: readonly TechId[], ranged: boolean): UnitTypeId[] => {
  const known = (id: UnitTypeId) => !UNITS[id].tech || techs.includes(UNITS[id].tech);
  return UNIT_IDS.filter((id) => {
    const u = UNITS[id];
    // Raiders and towns belong to no country, so they never field one's own soldiers.
    return (
      !u.civ && SOLDIERS.includes(u.role) && !u.ranged === !ranged && known(id) && !upgradesOf(id).some(known)
    );
  });
};

export function addUnit(state: GameState, type: UnitTypeId, owner: number, at: number, rng: Rng): Unit {
  const u = makeUnit(rng, type, owner, at);
  state.units[u.id] = u;
  return u;
}

function sendRaider(state: GameState, at: number, rng: Rng): void {
  const techs = techsOf(state, RAIDERS);
  const options = [...landSoldiers(techs, false), ...landSoldiers(techs, true)];
  addUnit(state, options[randomInt(rng, options.length)]!, RAIDERS, at, rng);
}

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
  state.camps.push({ at, ready: 0 });
  sendRaider(state, at, rng);
}

export function pitchFirstCamps(state: GameState, rng: Rng): void {
  for (let n = 0; n < MAP_SIZES[state.world.size].camps; n++) pitchCamp(state, rng);
}

/** Raiders never take the settlers of a country that has no city yet, so nobody is out before they begin. */
export const spared = (state: GameState, u: Unit): boolean =>
  !isMilitary(u) && !Object.values(state.cities).some((c) => c.owner === u.owner);

export function planRaiders(state: GameState, rng: Rng): void {
  const raiders = Object.values(state.units).filter((u) => u.owner === RAIDERS);
  if (!raiders.length) return;
  const { grid } = state;
  const calm = state.turn <= scaled(CALM_START, state.speed);
  const seen = visibleTo(state, RAIDERS);
  const prey = Object.values(state.units).filter(
    (u) => isSeat(u.owner) && !isAircraft(u) && seesUnit(state, RAIDERS, u, seen) && !spared(state, u),
  );
  const cities = Object.values(state.cities).filter((c) => isSeat(c.owner));
  const guarded = new Set<number>();

  for (const u of raiders) {
    u.order = { do: 'fortify' };
    if (!isMilitary(u)) continue;
    const ranged = UNITS[u.type].ranged;
    const inRange =
      ranged && [...prey, ...cities].filter((x) => seen[x.at] && distance(grid, u.at, x.at) <= ranged.range);
    if (inRange?.length) {
      u.order = { do: 'shoot', to: inRange[randomInt(rng, inRange.length)]!.at };
      continue;
    }
    if (state.camps.some((c) => c.at === u.at) && !guarded.has(u.at)) {
      guarded.add(u.at);
      continue;
    }
    if (u.hp < 45) continue;
    const here = state.tiles[u.at]!;
    if (here.i && here.o !== undefined && isSeat(here.o)) {
      // Staying put on someone's farm or mine wrecks it.
      u.order = { do: 'wait' };
      continue;
    }
    const goals: { at: number; d: number }[] = [];
    const goal = (at: number, reach: number, bonus = 0) => {
      const d = distance(grid, u.at, at);
      if (d <= reach) goals.push({ at, d: d - bonus });
    };
    if (!calm) {
      const mine = unitStrength(state, u, 'attack');
      // Judged as if they had no orders. What a player has ordered this turn is still a secret.
      for (const p of prey)
        if (!isMilitary(p) || mine > unitStrength(state, { ...p, order: null }, 'defend') * 0.75)
          goal(p.at, 3, 1);
      for (const i of disc(grid, u.at, ROAM)) {
        const t = state.tiles[i]!;
        if (t.i && t.o !== undefined && isSeat(t.o)) goal(i, ROAM);
      }
      for (const c of cities) if (c.hp < 60 || rng() < 0.3) goal(c.at, ROAM);
    }
    goals.sort((a, b) => a.d - b.d);
    const target = goals.slice(0, 3).find((x) => planPath(state, u, x.at, seen)?.length);
    if (target) {
      u.order = { do: 'move', to: target.at };
      continue;
    }
    const home = nearestCamp(state, u.at);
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
    const victor = unitsAt(state, camp.at).find((u) => isSeat(u.owner) && isMilitary(u));
    // Settling on top of a camp, or claiming its land, ends it too, but without a reward.
    if (!victor) return state.tiles[camp.at]!.o === undefined;
    const p = state.players[victor.owner]!;
    const gold = scaled(30 + 20 * era, state.speed);
    p.gold = Math.round((p.gold + gold) * 10) / 10;
    tell(state, p.seat, { type: 'camp-cleared', gold, at: camp.at } as never);
    befriendNear(state, p.seat, camp.at);
    return false;
  });

  const raiders = Object.values(state.units).filter((u) => u.owner === RAIDERS);
  for (const u of raiders) {
    const tile = state.tiles[u.at]!;
    if (u.order?.do !== 'wait' || !tile.i || tile.o === undefined || !isSeat(tile.o)) continue;
    tell(state, tile.o, { type: 'pillaged', what: tile.i, at: u.at } as never);
    delete tile.i;
    delete tile.w;
  }

  // Captives can be won back for a while, and then they are gone.
  for (const u of raiders)
    if (!isMilitary(u) && rng() < 1 / scaled(CAPTIVITY, state.speed)) delete state.units[u.id];

  let room = state.camps.length * RAIDERS_PER_CAMP - raiders.filter(isMilitary).length;
  for (const camp of state.camps) {
    camp.ready += 1;
    if (camp.ready < scaled(PACE, state.speed) || room <= 0) continue;
    const free = [camp.at, ...neighbours(state.grid, camp.at)].find(
      (i) =>
        openGround(state, i) &&
        !unitsAt(state, i).length &&
        !Object.values(state.cities).some((c) => c.at === i),
    );
    if (free === undefined) continue;
    camp.ready = 0;
    room--;
    sendRaider(state, free, rng);
  }
  const most = MAP_SIZES[state.world.size].camps;
  if (state.camps.length < most && rng() < 1 / scaled(NEW_CAMP, state.speed)) pitchCamp(state, rng);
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
