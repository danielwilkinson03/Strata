/**
 * Works out what to show between two turns. It only compares two things this player was already sent, plus
 * the player's own news, so it can never show more than they were allowed to see.
 */
import {
  type DisasterKind,
  distance,
  enemiesOf,
  FIT_TO_LEAD,
  fastestStep,
  findPath,
  type GameEvent,
  type Grid,
  hostile,
  isGeneral,
  MOVE_PARTS,
  type Mover,
  stepCost,
  UNITS,
  type View,
  type ViewCity,
  type ViewUnit,
} from '@strata/engine';

/** The parts of a view that move, kept from one turn to the next. */
export interface Moment {
  /** Whose view this was. Two friends may share a phone, and must not see each other's units. */
  seat: number;
  turn: number;
  over: boolean;
  units: ViewUnit[];
  cities: Pick<ViewCity, 'id' | 'at' | 'owner' | 'size' | 'name' | 'hp' | 'maxHp' | 'capital'>[];
}
export const momentOf = (v: View): Moment => ({
  seat: v.seat,
  turn: v.turn,
  over: !!v.ending,
  units: v.units.map((u) => ({ ...u })),
  cities: v.cities.map(({ own, ...c }) => c),
});

/** The view as it was when its turn began, before the player did anything: how the last turn ended. */
export function asBegun(view: View, begun: Moment): View {
  const cities = new Set(begun.cities.map((c) => c.id));
  return {
    ...view,
    units: begun.units,
    cities: view.cities.filter((c) => cities.has(c.id)),
    you: { ...view.you, events: view.you.events.filter((e) => e.turn < view.turn || view.ending) },
  };
}

export interface Fight {
  at: number;
  /** Who struck, and from where, when this player could tell. */
  attacker: { id: string; from: number } | null;
  ranged: boolean;
  /** Health lost on the tile itself, and by the side that attacked. */
  hurtThere: number;
  hurtAttacker: number;
  /** Whether the defender or the attacker was lost. */
  killedThere: boolean;
  killedAttacker: boolean;
}
export interface Move {
  id: string;
  path: number[];
  /** The last step waits until the fight for that tile is over. */
  waits: boolean;
}
export interface Woe {
  kind: DisasterKind;
  at: number;
  tiles: number[];
  mine: boolean;
}
/** Things that happen close together and are shown together. */
export interface Scene {
  /** Where to look, or null for quiet moves that need no special attention. */
  at: number | null;
  /** The player's own army marched here. */
  marched?: boolean;
  moves: Move[];
  fights: Fight[];
  /** Units that were there before and are not now. */
  gone: { id: string; died: boolean }[];
  /** Units that were not there before. */
  fresh: string[];
  founded: string[];
  taken: string[];
  /** Nuclear weapons that were launched, and the tiles they hit. */
  launched: string[];
  blasts: number[];
  /** Natural disasters that struck, and whether they cost this player anything. */
  woes: Woe[];
}

/** The turn that ended to produce this view. */
const endedTurn = (v: Pick<View, 'turn' | 'ending'>): number => (v.ending ? v.turn : v.turn - 1);

/** Whether `before` is exactly the turn that led to `after`. */
export const follows = (before: Moment, after: View): boolean =>
  before.seat === after.seat && !before.over && before.turn === endedTurn(after);

/** Someone else's knowledge is not known, so everyone is taken to know what this player does. */
const walker = (view: View, u: ViewUnit): Mover => ({
  def: UNITS[u.type],
  techs: view.you.techs,
  shut: (o) => (u.owner === view.seat ? hostile(view, o) : o === view.seat && hostile(view, u.owner)),
});

/** Whether a unit could have walked up to a tile this turn. The step onto the tile itself is free. */
function walks(view: View, u: ViewUnit, to: number): boolean {
  const { moves } = UNITS[u.type];
  if (distance(view.grid, u.at, to) <= moves + 1) return true;
  const path = [u.at, ...pathOf(view, u, to)];
  if (path.length < 3) return false;
  let spent = 0;
  for (let k = 1; k < path.length - 1; k++) {
    const [a, b] = [path[k - 1]!, path[k]!];
    spent += stepCost(view.grid, a, b, view.tiles[a], view.tiles[b], walker(view, u), true) ?? 999;
  }
  return spent <= moves * MOVE_PARTS;
}

function pathOf(view: View, u: ViewUnit, to: number): number[] {
  if (UNITS[u.type].domain === 'air') return [to];
  const fastest = fastestStep(view.tiles);
  const path = findPath({
    grid: view.grid,
    tile: (i) => view.tiles[i] ?? null,
    mover: walker(view, u),
    from: u.at,
    to,
    fastest,
    ownCity: () => true,
    blocked: () => false,
  });
  // A general goes as fast as the army does.
  if (path && isGeneral(u)) return path;
  return path && path.length <= (UNITS[u.type].moves * MOVE_PARTS) / fastest + 1 ? path : [to];
}

/** Whether a general was driven off. They get away with next to no health, even after a night in the city. */
const fled = (u: ViewUnit, next: ViewUnit): boolean => next.hp < u.hp && next.hp < FIT_TO_LEAD;

const NEAR = 5;
const near = (g: Grid, a: number, b: number): boolean => distance(g, a, b) <= NEAR;

export function scenesBetween(before: Moment, after: View): Scene[] {
  const { grid, seat } = after;
  const now = new Map(after.units.map((u) => [u.id, u]));
  const then = new Map(before.units.map((u) => [u.id, u]));
  const news = after.you.events.filter((e) => e.turn === endedTurn(after));
  const fights = news.filter((e): e is Extract<GameEvent, { type: 'fight' }> => e.type === 'fight');
  const fightTiles = new Set(fights.map((e) => e.at));

  const used = new Set<string>();
  const told: Fight[] = fights.map((e) => {
    const cityHere = before.cities.some((c) => c.at === e.at && c.owner === seat);
    const defending = e.mine
      ? before.units.some((u) => u.owner === seat && u.at === e.at && u.type === e.mine)
      : cityHere;
    const [owner, type] = defending ? [e.seat, e.theirs] : [seat, e.mine];
    const range = (type && UNITS[type].ranged?.range) || 0;
    const flies = !!type && UNITS[type].domain === 'air';
    // Aircraft always strike from where they are based, even when they are shot at.
    const ranged = flies || (range > 0 && (defending ? e.dealt : e.taken) === 0);
    // Whoever struck is of the right kind, was in reach, and was ordered there if it was ours.
    const attacker = before.units
      .filter((u) => u.owner === owner && u.type === type && u.at !== e.at && !used.has(u.id))
      .map((u) => {
        const end = now.get(u.id)?.at;
        const ordered = u.order && 'to' in u.order && u.order.to === e.at;
        return { u, end, ordered, far: distance(grid, u.at, e.at) };
      })
      .filter((x) => (ranged ? x.far <= range : walks(after, x.u, e.at)))
      .sort((a, b) => Number(!!b.ordered) - Number(!!a.ordered) || a.far - b.far)[0];
    let from: number | null = null;
    if (attacker) {
      used.add(attacker.u.id);
      const { u, end } = attacker;
      if (ranged) from = u.at;
      else if (end !== undefined && end !== e.at && distance(grid, end, e.at) === 1) from = end;
      else from = pathOf(after, u, e.at).at(-2) ?? u.at;
      if (!ranged && distance(grid, from, e.at) !== 1) from = null;
    }
    return {
      at: e.at,
      attacker: attacker && from !== null ? { id: attacker.u.id, from } : null,
      ranged,
      hurtThere: defending ? e.taken : e.dealt,
      hurtAttacker: defending ? e.dealt : e.taken,
      killedThere: defending ? e.lost : e.won,
      killedAttacker: defending ? e.won : e.lost,
    };
  });

  const nukes = news.filter((e) => e.type === 'nuke');
  const blasts = nukes.flatMap((e) => (e.at !== undefined && !e.stopped ? [e.at] : []));
  const launched: ViewUnit[] = [];
  const woes: Woe[] = news.flatMap((e) =>
    e.type === 'disaster'
      ? [{ kind: e.kind, at: e.at, tiles: e.tiles, mine: e.hurt + e.land + e.cities.length > 0 }]
      : [],
  );

  const moves: Move[] = [];
  const back: ViewUnit[] = [];
  const gone: { id: string; died: boolean; at: number }[] = [];
  for (const u of before.units) {
    const next = now.get(u.id);
    const fight = told.find((f) => f.attacker?.id === u.id && !f.ranged);
    if (next && next.at !== u.at) {
      const path = pathOf(after, u, next.at);
      // A general who was driven off is gone here and turns up in a city, instead of flying across the map.
      if (isGeneral(u) && fled(u, next)) {
        gone.push({ id: u.id, died: false, at: u.at });
        back.push(next);
        continue;
      }
      moves.push({ id: u.id, path, waits: fightTiles.has(next.at) });
    } else if (!next) {
      const from = fight?.attacker?.from;
      if (from !== undefined && from !== u.at)
        moves.push({ id: u.id, path: pathOf(after, u, from), waits: false });
      if (nukes.some((e) => e.by === u.owner) && UNITS[u.type].nuke) {
        launched.push(u);
        continue;
      }
      // A rival's unit that is missing may only have walked out of sight, so the news has to say it fell.
      const fell =
        blasts.some((at) => distance(grid, at, u.at) <= 1) ||
        told.some((f) => f.at === u.at && f.killedThere) ||
        (u.owner === seat && fightTiles.has(u.at));
      gone.push({ id: u.id, died: fight ? fight.killedAttacker : fell, at: fight?.at ?? u.at });
    }
  }
  const fresh = [...after.units.filter((u) => !then.has(u.id)), ...back];
  // A city founded while the turn was open has been shown already.
  const founded = after.cities.filter(
    (c) =>
      news.some((e) => e.type === 'founded' && e.at === c.at && c.owner === seat) &&
      !before.cities.some((o) => o.id === c.id),
  );
  const taken = after.cities.filter((c) => {
    const old = before.cities.find((o) => o.id === c.id);
    return old && old.owner !== c.owner;
  });

  // An army at war waited for this moment to carry out its orders, so its player gets to watch.
  const orders = new Map(before.units.map((u) => [u.id, u]));
  const marched = moves.flatMap((m) => {
    const u = orders.get(m.id)!;
    const sent = u.owner === seat && u.order?.do === 'move' && !u.auto && UNITS[u.type].kind === 'military';
    return sent && enemiesOf(after).size > 1 ? [m.path.at(-1)!] : [];
  });

  // Nearby events share one scene, so the camera visits each part of the world once.
  const scenes: Scene[] = [];
  const empty = (at: number | null): Scene => ({
    at,
    moves: [],
    fights: [],
    gone: [],
    fresh: [],
    founded: [],
    taken: [],
    launched: [],
    blasts: [],
    woes: [],
  });
  for (const at of [
    ...launched.map((u) => u.at),
    ...blasts,
    ...told.map((f) => f.at),
    ...taken.map((c) => c.at),
    ...founded.map((c) => c.at),
    ...woes.map((w) => w.at),
    ...marched,
  ])
    if (!scenes.some((s) => near(grid, s.at!, at))) scenes.push(empty(at));
  const quiet = empty(null);
  const sceneAt = (at: number): Scene => scenes.find((s) => near(grid, s.at!, at)) ?? quiet;
  for (const u of launched) sceneAt(u.at).launched.push(u.id);
  for (const at of blasts) sceneAt(at).blasts.push(at);
  for (const w of woes) sceneAt(w.at).woes.push(w);
  for (const f of told) sceneAt(f.at).fights.push(f);
  for (const c of taken) sceneAt(c.at).taken.push(c.id);
  for (const c of founded) sceneAt(c.at).founded.push(c.id);
  for (const m of moves) {
    const f = told.find((x) => x.attacker?.id === m.id);
    sceneAt(f?.at ?? m.path.at(-1)!).moves.push(m);
  }
  for (const { id, died, at } of gone) sceneAt(at).gone.push({ id, died });
  for (const u of fresh) sceneAt(u.at).fresh.push(u.id);
  for (const at of marched) sceneAt(at).marched = true;
  const busy = quiet.moves.length + quiet.gone.length + quiet.fresh.length > 0;
  return busy ? [quiet, ...scenes] : scenes;
}

/**
 * What the player just did while the turn is still open: their own units that moved and cities that were founded.
 * Null if nothing on the map changed.
 */
export function sceneNow(before: View, after: View): Scene | null {
  if (before.turn !== after.turn || before.seat !== after.seat || after.ending) return null;
  const own = new Map(after.units.filter((u) => u.owner === after.seat).map((u) => [u.id, u]));
  const moves = before.units.flatMap((u) => {
    const to = u.owner === after.seat ? own.get(u.id)?.at : undefined;
    return to === undefined || to === u.at ? [] : [{ id: u.id, path: pathOf(after, u, to), waits: false }];
  });
  const cities = new Set(before.cities.map((c) => c.id));
  const founded = after.cities.filter((c) => c.owner === after.seat && !cities.has(c.id)).map((c) => c.id);
  if (!moves.length && !founded.length) return null;
  const is = new Set(after.units.map((u) => u.id));
  const was = new Set(before.units.map((u) => u.id));
  return {
    at: null,
    moves,
    fights: [],
    gone: before.units.filter((u) => !is.has(u.id)).map(({ id }) => ({ id, died: false })),
    fresh: after.units.filter((u) => !was.has(u.id)).map((u) => u.id),
    founded,
    taken: [],
    launched: [],
    blasts: [],
    woes: [],
  };
}

/** True when a scene is worth moving the camera for without being asked. */
export const isBig = (s: Scene): boolean =>
  s.at !== null &&
  (s.fights.length + s.taken.length + s.launched.length + s.blasts.length + s.founded.length > 0 ||
    !!s.marched ||
    s.woes.some((w) => w.kind === 'eruption' || (w.mine && w.kind !== 'drought')));

const KEY = 'strata.replays';
const KEEP = 6;
interface Saved {
  before: Moment | null;
  now: Moment;
  /** How this turn began. Missing in what older versions of the app saved. */
  begun?: Moment;
}
/** Remembers the last turn of each match on this phone, so coming back later still shows what changed. */
export const replays = {
  all(): Record<string, Saved> {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '{}');
    } catch {
      return {};
    }
  },
  /** Signing out leaves nothing of the player's matches behind. */
  clear(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Storage that is blocked holds nothing either.
    }
  },
  load(match: string): Saved | null {
    return this.all()[match] ?? null;
  },
  save(match: string, saved: Saved): void {
    const { [match]: _, ...others } = this.all();
    const kept = Object.entries(others).slice(-(KEEP - 1));
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...kept, [match, saved]])));
    } catch {
      // A full phone only costs the replay. The match itself is kept elsewhere.
    }
  },
};
