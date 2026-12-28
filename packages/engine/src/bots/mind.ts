/** What a bot knows and has decided so far this turn. Every part of the bot reads it and adds to its plan. */
import { MOVE_PARTS } from '../content/roads.ts';
import { RULERS } from '../content/rulers.ts';
import { UNITS } from '../content/units.ts';
import type { VowKey } from '../content/vows.ts';
import { disc, distance } from '../hex.ts';
import { type Enemies, enemiesOf } from '../preview.ts';
import type { Rng } from '../rng.ts';
import { enterCost, fastestStep, findPath, type Mover, slotOf, stepCost, stepsThisTurn } from '../rules.ts';
import { movesOf, rangeOf } from '../strength.ts';
import { heldTiles, lineFor } from '../tactics.ts';
import type { Action, Order, View, ViewCity, ViewUnit } from '../types.ts';
import { isSeat } from '../world/owners.ts';
import { stormy } from './disasters.ts';
import { MANNERS, type Manner, NEUTRAL } from './leaders.ts';
import { DIFFICULTIES, type Skill } from './skill.ts';

export interface Mind {
  view: View;
  rng: Rng;
  /**
   * `cover` finishes a turn for a player, `auto` only plans for their units that work alone, and `advise` only
   * thinks about what they could do.
   */
  mode: 'play' | 'cover' | 'auto' | 'advise';
  skill: Skill;
  manner: Manner;
  plan: Action[];
  /** How much of the expected turns has been played, from 0 to 1. It stays 1 in a match that takes longer. */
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
  /** Countries it is making a deal with this turn, so it does not attack them as well. */
  talking: Set<number>;
  /** Promises in deals accepted this turn. They are made when it ends. */
  sold: VowKey[];
  /** Tiles already promised to a unit this turn, so the bot does not get in its own way. */
  claimed: Set<number>;
  occupied: ReadonlySet<number>;
  /** Where someone unarmed is likely to be caught: near enemies, raider camps and recent losses. */
  perilous: ReadonlySet<number>;
  /** Where settlers are going this turn, for a soldier to go with them. */
  convoys: number[];
  escorted: Set<number>;
  /** Where each settler with new orders will found its city, by its id. */
  sites: Map<string, number>;
  /** Land too close to where a settler is already heading. */
  spokenFor: Set<number>;
  cityAt: ReadonlyMap<number, ViewCity>;
  add(a: Action): void;
  order(u: ViewUnit, o: Order): void;
  dig(u: ViewUnit): void;
  /** Whether the unit may be given a new order now. */
  free(u: ViewUnit): boolean;
  /** Whether something stops this unit from passing through a tile: a stranger, a border or a danger to avoid. */
  closed(u: ViewUnit, at: number, avoid?: ReadonlySet<number>): boolean;
  /** `byLand` is for building roads, which cannot cross water. */
  reach(u: ViewUnit, to: number, avoid?: ReadonlySet<number>, byLand?: boolean): number[] | null;
  go(u: ViewUnit, to: number): boolean;
  /** Whether it gets all the way there this turn, as far as the bot can see. */
  arrives(u: ViewUnit, to: number): boolean;
  /** Goes there around danger, as far as this turn allows. For anyone who cannot fight. */
  sneak(u: ViewUnit, to: number): boolean;
  canStand(u: ViewUnit, at: number): boolean;
  /** A value as this bot sees it: harder bots misjudge less. */
  guess(value: number): number;
}

export function createMind(given: View, rng: Rng, mode: Mind['mode']): Mind {
  // Units and cities are copied, because planned shots lower the health the bot expects to find.
  const view: View = {
    ...given,
    units: given.units.map((u) => ({ ...u })),
    cities: given.cities.map((c) => ({ ...c })),
  };
  const me = view.seat;
  const { grid, tiles } = view;
  // Someone standing in for a person plays carefully and well, whatever level the bots are at.
  const skill = DIFFICULTIES[mode === 'play' ? view.bots : 'hard'];
  const { reign } = view.players[me]!;
  const manner = mode === 'play' && reign ? MANNERS[RULERS[reign.ruler].manner] : NEUTRAL;
  const mine = view.units.filter((u) => u.owner === me);
  const military = (domain: 'land' | 'sea' | 'air') =>
    mine.filter((u) => UNITS[u.type].kind === 'military' && UNITS[u.type].domain === domain);
  const enemies = enemiesOf(view);
  const atWar = new Set([...enemies].filter(isSeat));
  const open = new Set(
    view.players
      .filter((p) => p.pacts?.some((x) => x.kind === 'borders' || x.kind === 'alliance'))
      .map((p) => p.seat),
  );
  const fastest = fastestStep(tiles);
  const walker = (u: ViewUnit): Mover => ({
    def: UNITS[u.type],
    techs: view.you.techs,
    shut: (o) => enemies.has(o),
  });
  const costs = (u: ViewUnit, path: readonly number[]): number[] =>
    path.map((at, n) => {
      const from = n ? path[n - 1]! : u.at;
      return stepCost(grid, from, at, tiles[from], tiles[at], walker(u), cityAt.has(at)) ?? 999;
    });
  const cityAt = new Map(view.cities.map((c) => [c.at, c]));
  const occupied = new Set(view.units.filter((u) => u.owner !== me).map((u) => u.at));
  const foes = view.units.filter((u) => u.owner !== me && enemies.has(u.owner) && !u.truce);
  /** Where enemy soldiers in sight stop whoever comes by. */
  const held = heldTiles(grid, (i) => tiles[i], foes);
  const foeAt = (i: number) => foes.some((f) => f.at === i) || enemies.has(cityAt.get(i)?.owner ?? view.seat);
  /** How many steps of a path a unit takes this turn. */
  const steps = (u: ViewUnit, path: readonly number[]): number =>
    stepsThisTurn(
      costs(u, path),
      movesOf(u),
      (n) => !!lineFor(u, held, false) && held.has(path[n - 1]!) && !foeAt(path[n]!),
    );
  // Camps it has paid are closed to it for as long as that lasts.
  for (const c of view.camps) if (c.truce !== undefined || c.job) occupied.add(c.at);
  const plan: Action[] = [];
  const busy = new Set<string>();
  const claimed = new Set(
    mine
      .filter((u) => UNITS[u.type].kind === 'civilian' && u.order && u.order.do !== 'move')
      .map((u) => u.at),
  );

  /** Dug in or busy, so nobody else of its kind fits there. */
  const stays = (u: ViewUnit) => u.order?.do === 'fortify' || (busy.has(u.id) && u.order?.do !== 'move');

  /** Generals stand beside a soldier, so only another general is in their way. */
  const taken = (u: ViewUnit, at: number) =>
    slotOf(u) === 'general'
      ? mine.some((o) => o !== u && slotOf(o) === 'general' && o.order?.do === 'move' && o.order.to === at)
      : claimed.has(at);

  const m: Mind = {
    view,
    rng,
    mode,
    skill,
    manner,
    plan,
    progress: Math.min(1, view.turn / view.turnLimit),
    pace: view.turnLimit / 300,
    mine,
    army: military('land').filter((u) => UNITS[u.type].role !== 'recon'),
    ships: military('sea'),
    planes: military('air'),
    myCities: view.cities.filter((c) => c.own),
    atWar,
    enemies,
    foes: [...foes],
    foeCities: view.cities.filter((c) => atWar.has(c.owner)),
    target: undefined,
    // Gold in last turn's offers may be taken up as this turn ends.
    gold: view.you.gold - view.you.plan.pledged,
    talking: new Set(),
    sold: [],
    claimed,
    occupied,
    perilous: perils(view, enemies, mode === 'auto'),
    convoys: [],
    escorted: new Set(),
    sites: new Map(),
    spokenFor: new Set(),
    cityAt,
    add: (a) => plan.push(a),
    order(u, o) {
      busy.add(u.id);
      plan.push({ type: 'order', unit: u.id, order: o });
      u.order = o;
      if (o.do === 'move' && slotOf(u) !== 'general') claimed.add(o.to);
    },
    dig(u) {
      if (u.order?.do === 'fortify') busy.add(u.id);
      else m.order(u, { do: 'fortify' });
    },
    free: (u) =>
      !busy.has(u.id) &&
      (mode === 'auto' ? !!u.auto : mode === 'play' || (!u.order && !(mode === 'advise' && u.auto))) &&
      // Whoever has moved already was moved for a reason, so a stand-in leaves them there.
      !(mode === 'cover' && u.left !== undefined) &&
      u.left !== 0,
    closed(u, i, avoid) {
      // Bots move whoever is in the way. Here the player's other units stay where they are.
      const parked = (o: ViewUnit) =>
        o.at === i && o !== u && o.order?.do !== 'move' && !m.free(o) && slotOf(o) === slotOf(u);
      if (mode === 'auto' && mine.some(parked)) return true;
      const c = cityAt.get(i);
      const o = tiles[i]?.o;
      if (occupied.has(i) || avoid?.has(i) || (c && c.owner !== me)) return true;
      return (
        o !== undefined &&
        o !== me &&
        !enemies.has(o) &&
        !open.has(o) &&
        !UNITS[u.type].crossesBorders &&
        tiles[u.at]?.o !== o
      );
    },
    reach(u, to, avoid, byLand) {
      const mover = walker(u);
      if (byLand) mover.techs = mover.techs.filter((t) => t !== 'sailing');
      return findPath({
        grid,
        tile: (i) => tiles[i] ?? null,
        mover,
        from: u.at,
        to,
        fastest,
        line: lineFor(u, held, foeAt(to)),
        ownCity: (i) => cityAt.get(i)?.owner === me,
        blocked: (i) => m.closed(u, i, avoid),
      });
    },
    go(u, to) {
      if (to === u.at || !m.reach(u, to)?.length) return false;
      m.order(u, { do: 'move', to });
      return true;
    },
    arrives(u, to) {
      const moves = movesOf(u);
      if (distance(grid, u.at, to) * fastest > moves * MOVE_PARTS) return false;
      // The server goes around friends who stay where they are, so their tiles do not count as a way through.
      const parked = new Set(
        mine.filter((o) => o !== u && slotOf(o) === slotOf(u) && o.order?.do !== 'move').map((o) => o.at),
      );
      const path = m.reach(u, to, parked);
      if (!path?.length || path.some((at) => !tiles[at])) return false;
      return steps(u, path) === path.length;
    },
    sneak(u, to) {
      const careful = skill.teamwork && m.myCities.length > 0;
      const direct = m.reach(u, to, careful ? m.perilous : undefined);
      if (!direct?.length) return false;
      // Two who want to trade places would block each other every turn, so they go around if it isn't far.
      const friends = mine.filter((o) => o !== u && slotOf(o) === slotOf(u)).map((o) => o.at);
      const jammed = direct.some((i) => friends.includes(i));
      const around = jammed && m.reach(u, to, new Set([...(careful ? m.perilous : []), ...friends]));
      const path = around && around.length && around.length <= direct.length + DETOUR ? around : direct;
      if (!careful && path === direct) return m.go(u, to);
      // The server picks the shortest way to wherever a unit is sent, so it is sent only as far as it gets.
      const leg = path.slice(0, steps(u, path));
      return m.go(u, leg.findLast((i) => !taken(u, i)) ?? leg[0]!);
    },
    canStand(u, at) {
      const t = tiles[at];
      return (
        !!t &&
        !occupied.has(at) &&
        !taken(u, at) &&
        !mine.some((o) => o !== u && o.at === at && slotOf(o) === slotOf(u) && stays(o)) &&
        enterCost(t, { def: UNITS[u.type], techs: view.you.techs }) !== null
      );
    },
    guess: (value) => value * (1 + (rng() - 0.5) * 2 * skill.noise * 0.8),
  };
  return m;
}

/** How many more steps a unit takes to go around friends in its way. */
const DETOUR = 4;

/** Turns for which a place where someone was attacked is avoided. */
const GRUDGE = 10;

function perils(view: View, enemies: Enemies, fallout: boolean): Set<number> {
  const out = new Set<number>();
  const near = (at: number, steps: number) => {
    for (const i of disc(view.grid, at, steps)) out.add(i);
  };
  for (const u of view.units)
    if (
      enemies.has(u.owner) &&
      !u.truce &&
      UNITS[u.type].kind === 'military' &&
      UNITS[u.type].domain !== 'air'
    )
      near(u.at, Math.max(2, rangeOf(u)));
  const paid = new Set(view.camps.filter((c) => c.truce !== undefined || c.job).map((c) => c.at));
  view.tiles.forEach((t, i) => {
    if (t?.camp && !paid.has(i)) near(i, 3);
    if (fallout && t?.x) out.add(i);
  });
  for (const e of view.you.events)
    if (
      e.turn > view.turn - GRUDGE &&
      ((e.type === 'fight' && e.lost && e.mine && UNITS[e.mine].kind === 'civilian') ||
        (e.type === 'lost-unit' && UNITS[e.unit].kind === 'civilian'))
    )
      near(e.at, 2);
  for (const i of stormy(view)) out.add(i);
  // Nobody is safer outside than behind the walls.
  for (const c of view.cities) if (c.own) out.delete(c.at);
  return out;
}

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
