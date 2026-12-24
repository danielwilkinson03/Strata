/** What a bot knows and has decided so far this turn. Every part of the bot reads it and adds to its plan. */
import { UNITS } from '../content/units.ts';
import { distance } from '../hex.ts';
import { type Enemies, enemiesOf } from '../preview.ts';
import type { Rng } from '../rng.ts';
import { enterCost, findPath } from '../rules.ts';
import type { Action, Order, View, ViewCity, ViewUnit } from '../types.ts';
import { isSeat } from '../world/owners.ts';
import { LEADERS, MANNERS, type Manner, NEUTRAL } from './leaders.ts';
import { DIFFICULTIES, type Skill } from './skill.ts';

export interface Mind {
  view: View;
  rng: Rng;
  mode: 'play' | 'cover';
  skill: Skill;
  manner: Manner;
  plan: Action[];
  /** How much of the match has been played, from 0 to 1. */
  progress: number;
  /** Turns at this speed that match one at standard speed. */
  pace: number;
  mine: readonly ViewUnit[];
  army: readonly ViewUnit[];
  ships: readonly ViewUnit[];
  planes: readonly ViewUnit[];
  myCities: readonly ViewCity[];
  /** Countries at war with this one. */
  atWar: ReadonlySet<number>;
  /** Everyone it may attack, raiders included. */
  enemies: Enemies;
  /** Enemy units in sight. Their health is lowered as shots are planned, so nobody aims at a lost unit. */
  foes: ViewUnit[];
  foeCities: ViewCity[];
  /** The enemy city the army is heading for. */
  target: ViewCity | undefined;
  /** Gold not promised to anything yet. */
  gold: number;
  /** Tiles already promised to a unit this turn, so the bot does not get in its own way. */
  claimed: Set<number>;
  occupied: ReadonlySet<number>;
  cityAt: ReadonlyMap<number, ViewCity>;
  add(a: Action): void;
  order(u: ViewUnit, o: Order): void;
  dig(u: ViewUnit): void;
  /** Whether the unit may be given a new order now. */
  free(u: ViewUnit): boolean;
  reach(u: ViewUnit, to: number): number[] | null;
  go(u: ViewUnit, to: number): boolean;
  canStand(u: ViewUnit, at: number): boolean;
  /** A value as this bot sees it: harder bots misjudge less. */
  guess(value: number): number;
}

export function createMind(given: View, rng: Rng, mode: 'play' | 'cover'): Mind {
  // Units and cities are copied, because planned shots lower the health the bot expects to find.
  const view: View = {
    ...given,
    units: given.units.map((u) => ({ ...u })),
    cities: given.cities.map((c) => ({ ...c })),
  };
  const me = view.seat;
  const { grid, tiles } = view;
  // Someone standing in for a person plays carefully and well, whatever level the bots are at.
  const skill = DIFFICULTIES[mode === 'cover' ? 'hard' : view.bots];
  const manner = mode === 'cover' ? NEUTRAL : MANNERS[LEADERS[view.players[me]!.civ]];
  const mine = view.units.filter((u) => u.owner === me);
  const military = (domain: 'land' | 'sea' | 'air') =>
    mine.filter((u) => UNITS[u.type].kind === 'military' && UNITS[u.type].domain === domain);
  const enemies = enemiesOf(view);
  const atWar = new Set([...enemies].filter(isSeat));
  const cityAt = new Map(view.cities.map((c) => [c.at, c]));
  const occupied = new Set(view.units.filter((u) => u.owner !== me).map((u) => u.at));
  const plan: Action[] = [];
  const busy = new Set<string>();
  const claimed = new Set(
    mine
      .filter((u) => UNITS[u.type].kind === 'civilian' && u.order && u.order.do !== 'move')
      .map((u) => u.at),
  );

  const m: Mind = {
    view,
    rng,
    mode,
    skill,
    manner,
    plan,
    progress: view.turn / view.turnLimit,
    pace: view.turnLimit / 300,
    mine,
    army: military('land').filter((u) => UNITS[u.type].role !== 'recon'),
    ships: military('sea'),
    planes: military('air'),
    myCities: view.cities.filter((c) => c.own),
    atWar,
    enemies,
    foes: view.units.filter((u) => u.owner !== me && enemies.has(u.owner)),
    foeCities: view.cities.filter((c) => atWar.has(c.owner)),
    target: undefined,
    gold: view.you.gold,
    claimed,
    occupied,
    cityAt,
    add: (a) => plan.push(a),
    order(u, o) {
      busy.add(u.id);
      plan.push({ type: 'order', unit: u.id, order: o });
      u.order = o;
      if (o.do === 'move') claimed.add(o.to);
    },
    dig(u) {
      if (u.order?.do === 'fortify') busy.add(u.id);
      else m.order(u, { do: 'fortify' });
    },
    free: (u) => !busy.has(u.id) && (mode === 'play' || !u.order),
    reach(u, to) {
      const def = UNITS[u.type];
      return findPath({
        grid,
        tile: (i) => tiles[i] ?? null,
        mover: { def, techs: view.you.techs },
        from: u.at,
        to,
        ownCity: (i) => cityAt.get(i)?.owner === me,
        blocked: (i) => {
          const c = cityAt.get(i);
          const o = tiles[i]?.o;
          if (occupied.has(i) || (c && c.owner !== me)) return true;
          return (
            o !== undefined && o !== me && !enemies.has(o) && !def.crossesBorders && tiles[u.at]?.o !== o
          );
        },
      });
    },
    go(u, to) {
      if (to === u.at || !m.reach(u, to)?.length) return false;
      m.order(u, { do: 'move', to });
      return true;
    },
    canStand(u, at) {
      const t = tiles[at];
      return (
        !!t &&
        !occupied.has(at) &&
        !claimed.has(at) &&
        enterCost(t, { def: UNITS[u.type], techs: view.you.techs }) !== null
      );
    },
    guess: (value) => value * (1 + (rng() - 0.5) * 2 * skill.noise * 0.8),
  };
  return m;
}

/** The own city closest to a place, or undefined without one. */
export const nearestCity = (m: Mind, at: number): ViewCity | undefined => closest(m.view, m.myCities, at);
export function closest<T extends { at: number }>(
  view: Pick<View, 'grid'>,
  list: readonly T[],
  at: number,
): T | undefined {
  let best: T | undefined;
  let d = Number.POSITIVE_INFINITY;
  for (const x of list) {
    const next = distance(view.grid, x.at, at);
    if (next < d) [best, d] = [x, next];
  }
  return best;
}
