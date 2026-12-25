/**
 * Paying raiders: to leave a country alone for a while, or to bother a rival. A payment is a plan until the
 * turn ends. Then it is the first thing that happens, so raiders who took the money keep their word at once.
 *
 * Nobody hears of anyone else's bargains. A camp that says no does not say why. The one way to find out who
 * is behind an attack is to take the camp.
 */
import { tell } from '../combat.ts';
import { terrainDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { pactBetween } from '../diplomacy.ts';
import { distance, neighbours } from '../hex.ts';
import { type Rng, shuffle } from '../rng.ts';
import { findPath, scaled } from '../rules.ts';
import { vowBetween } from '../standing.ts';
import { freeGold } from '../turn/service.ts';
import type { ActionError, Camp, GameState, ViewCamp } from '../types.ts';
import { knownTile } from '../view.ts';
import { calendarEra } from './owners.ts';
import { pirateShip } from './pirates.ts';
import { isCalm, joinCamps, reinforce } from './raiders.ts';
import { isPaid } from './truces.ts';

/** How far a camp sends its people for pay, in tiles. */
export const JOB_RANGE = 14;

type Clock = Pick<GameState, 'turn' | 'turnLimit' | 'speed'>;
/** Turns a bargain lasts. Units move no faster in a short match, so there is a least. */
export const bargainTurns = (speed: GameState['speed']): number => Math.max(6, scaled(15, speed));
/** Follows the calendar, like the raiders' weapons, so it says nothing about anyone's progress. */
export const raiderPrice = (s: Clock, job: boolean): number => {
  const era = calendarEra(s.turn, s.turnLimit);
  return scaled(job ? 50 + 45 * era : 25 + 25 * era, s.speed);
};

/** Whether a treaty or a promise forbids a country to send anyone against another. */
const sworn = (state: GameState, by: number, against: number): boolean =>
  !!pactBetween(state, by, against, 'truce') ||
  !!pactBetween(state, by, against, 'alliance') ||
  !!vowBetween(state, by, against, 'no-war');

/** Rivals this camp could be sent against, judged only by what the player knows. */
function targetsOf(state: GameState, seat: number, at: number): number[] {
  if (isCalm(state)) return [];
  const { known, met } = state.players[seat]!;
  const { grid } = state;
  const wet = (i: number) => {
    const t = knownTile(state, seat, i);
    return !!t && !!terrainDef(t.t).water;
  };
  const ships = !!pirateShip(state) && neighbours(grid, at).some(wet);
  const out = new Set<number>();
  known.forEach((k, i) => {
    if (!k || !k.city || out.has(k.city.owner) || !met.includes(k.city.owner)) return;
    const { owner } = k.city;
    if (distance(grid, at, i) > JOB_RANGE || !state.players[owner]!.alive) return;
    if (sworn(state, seat, owner)) return;
    const byLand = () =>
      findPath({
        grid,
        tile: (n) => knownTile(state, seat, n),
        mover: { def: UNITS.warrior, techs: [] },
        from: at,
        to: i,
      });
    if ((ships && neighbours(grid, i).some(wet)) || byLand()) out.add(owner);
  });
  return [...out].sort((a, b) => a - b);
}

/** The camps a player knows of. One that has gone since looks no different until they find out. */
export function campsFor(state: GameState, seat: number): ViewCamp[] {
  const { known } = state.players[seat]!;
  return known.flatMap((k, at) => {
    if (!k || !k.camp) return [];
    const camp = state.camps.find((c) => c.at === at);
    const until = camp?.truces?.[seat];
    const job = camp?.job?.by === seat ? camp.job : undefined;
    return [
      {
        at,
        targets: targetsOf(state, seat, at),
        ...(until !== undefined && until >= state.turn ? { truce: until } : {}),
        ...(job ? { job: { against: job.against, until: job.until } } : {}),
      },
    ];
  });
}

/** Checks one player's plan for a camp. `against` is null to be left alone. */
export function planBargain(
  state: GameState,
  seat: number,
  at: number,
  against: number | null,
  on: boolean,
): ActionError | null {
  const p = state.players[seat]!;
  if (!on) {
    delete p.plan.camps[at];
    return null;
  }
  const k = p.known[at];
  if (!k || !k.camp) return 'not-allowed';
  if (against !== null) {
    const mine = state.camps.some((c) => c.at === at && c.job?.by === seat);
    if (mine || !targetsOf(state, seat, at).includes(against)) return 'not-allowed';
  }
  const gold = raiderPrice(state, against !== null);
  const units = Object.values(state.units).filter((u) => u.owner === seat);
  // A new choice for this camp replaces the last one.
  if (freeGold(p, units, state.speed) + (p.plan.camps[at]?.gold ?? 0) < gold) return 'too-poor';
  p.plan.camps[at] = { gold, against };
  return null;
}

export function resolveBargains(state: GameState, rng: Rng): void {
  // In a match from before camps had people of their own, raiders have not joined one yet.
  joinCamps(state);
  const turns = bargainTurns(state.speed);
  const deals = state.players.flatMap((p) =>
    p.alive
      ? Object.entries(p.plan.camps).map(([at, d]) => ({ p, at: Number(at), ...d, camp: campAt(state, +at) }))
      : [],
  );
  const pay = ({ p, gold }: (typeof deals)[number]) => {
    p.gold = Math.round((p.gold - gold) * 10) / 10;
  };
  /** Running deals are paid first, so the gold may be gone. */
  const broke = ({ p, gold }: (typeof deals)[number]) => {
    if (p.gold >= gold) return false;
    tell(state, p.seat, { type: 'unpaid', what: 'raiders', gold } as never);
    return true;
  };
  const refuse = ({ p, at, camp }: (typeof deals)[number]) => {
    tell(state, p.seat, { type: 'raid-refused', at, gone: !camp } as never);
    if (!camp) forget(state, p.seat, at);
  };

  // Whoever pays to be left alone is, whatever else the camp is asked for this turn.
  for (const d of deals) {
    if (d.against !== null) continue;
    const { p, camp } = d;
    if (!camp) refuse(d);
    if (!camp || broke(d)) continue;
    pay(d);
    camp.truces ??= {};
    const until = Math.max(camp.truces[p.seat] ?? 0, state.turn) + turns;
    camp.truces[p.seat] = until;
    if (camp.job?.against === p.seat) endJob(state, camp, 'early');
    tell(state, p.seat, { type: 'raid-deal', at: d.at, gold: d.gold, until } as never);
  }
  // Two countries may want the same camp. Chance picks, never the order of the seats.
  for (const d of shuffle(rng, deals)) {
    const { p, camp, against } = d;
    if (against === null) continue;
    const free = camp && !camp.job && !isPaid(camp, against, state.turn);
    if (!free || sworn(state, p.seat, against) || !state.players[against]!.alive) {
      refuse(d);
      continue;
    }
    if (broke(d)) continue;
    pay(d);
    const until = state.turn + turns;
    camp.job = { by: p.seat, against, until };
    reinforce(state, camp, rng);
    tell(state, p.seat, { type: 'raid-deal', at: d.at, gold: d.gold, until, seat: against } as never);
  }
}

const campAt = (state: GameState, at: number): Camp | undefined => state.camps.find((c) => c.at === at);

/** A camp that is known to be gone comes off the map. */
function forget(state: GameState, seat: number, at: number): void {
  const k = state.players[seat]!.known[at];
  if (k) delete k.camp;
}

function endJob(state: GameState, camp: Camp, why: 'time' | 'early' | 'gone'): void {
  const { by, against } = camp.job!;
  delete camp.job;
  tell(state, by, { type: 'raid-over', at: camp.at, seat: against, why } as never);
}

/** Bargains that ran out or no longer make sense, once this turn's fighting is over. */
export function endBargains(state: GameState): void {
  for (const camp of state.camps) {
    const { job } = camp;
    if (job) {
      const { by, against, until } = job;
      if (until <= state.turn) endJob(state, camp, 'time');
      else if (sworn(state, by, against) || !state.players[against]!.alive || !state.players[by]!.alive)
        endJob(state, camp, 'early');
    }
    for (const [seat, until] of Object.entries(camp.truces ?? {})) {
      if (until > state.turn) continue;
      delete camp.truces![Number(seat)];
      tell(state, Number(seat), { type: 'raid-over', at: camp.at, why: 'time' } as never);
    }
  }
}

/** A camp fell or was built over. Everyone who had paid it hears that the money is gone. */
export function loseCamp(state: GameState, camp: Camp, victor?: number): void {
  if (camp.job) {
    const { by } = camp.job;
    endJob(state, camp, 'gone');
    forget(state, by, camp.at);
  }
  for (const seat of Object.keys(camp.truces ?? {}).map(Number)) {
    if (seat !== victor) tell(state, seat, { type: 'raid-over', at: camp.at, why: 'gone' } as never);
    forget(state, seat, camp.at);
  }
}
