/**
 * The story of a match: who held which land, how the cities grew, and the great moments of every country. It
 * is kept so that everyone can watch the whole match again once it is over. Until then it is secret, because it
 * covers the whole world.
 */
import { firstTurn } from './content/matchrules.ts';
import type { NaturalWonderId } from './content/natural.ts';
import { TERRAIN_IDS } from './content/terrain.ts';
import type { TownId } from './content/towns.ts';
import type { ProjectId } from './content/victories.ts';
import type { WonderId } from './content/wonders.ts';
import { eraOf, warKey } from './rules.ts';
import type { GameEvent, GameState } from './types.ts';

/** What changed on the map during one turn. Names are short because there are hundreds of these. */
export interface Frame {
  t: number;
  /** Land that changed hands: a tile and its new owner, then the next tile and so on. */
  l?: number[];
  /** Cities that changed: the tile, who rules it and its size, or 0 once it is gone. Then the next city. */
  c?: number[];
  /** What new cities are called, by tile. */
  n?: Record<number, string>;
}
export const NOBODY = -1;

/** `seat` is always the country whose moment it is. */
export type Moment = { turn: number; seat: number; at?: number } & (
  | { what: 'capital'; city: string }
  | { what: 'took'; city: string; from: number }
  | { what: 'given'; city: string; from: number }
  /** A city chose this country. */
  | { what: 'joined'; city: string; from: number }
  | { what: 'fallen' }
  /** A player whose country had fallen took over an independent town. */
  | { what: 'return'; town: TownId; at: number }
  /** `both` is set when neither side can be said to have started it. */
  | { what: 'war'; on: number; both?: true }
  | { what: 'peace'; with: number }
  /** The first country to reach an era. */
  | { what: 'era'; era: number }
  | { what: 'wonder'; wonder: WonderId }
  | { what: 'natural'; wonder: NaturalWonderId }
  | { what: 'nuke'; stopped: boolean }
  | { what: 'project'; project: ProjectId }
  /** One moment for each member of a coalition that reached its aim. */
  | { what: 'coalition'; against: number }
  | { what: 'leader' }
);

export interface Story {
  frames: Frame[];
  moments: Moment[];
  /**
   * The furthest era any country had reached when the last turn ended, or null before the first turn that was
   * written down in a match that began without a story.
   */
  era: number | null;
}
export const newStory = (era: number): Story => ({ frames: [], moments: [], era });

/** Whether a story covers its match from the first turn. One that began before stories were kept does not. */
export const isWhole = (story: Story, first: number): boolean => story.frames[0]?.t === first;

/** The world as a story tells it, one turn after another. */
export class StoryWorld {
  /** Owners by tile, only for land that belongs to someone. */
  readonly land = new Map<number, number>();
  readonly cities = new Map<number, { owner: number; size: number; name: string }>();

  apply({ l = [], c = [], n = {} }: Frame): void {
    for (let i = 0; i < l.length; i += 2)
      if (l[i + 1] === NOBODY) this.land.delete(l[i]!);
      else this.land.set(l[i]!, l[i + 1]!);
    for (let i = 0; i < c.length; i += 3) {
      const [at, owner, size] = [c[i]!, c[i + 1]!, c[i + 2]!];
      if (size) this.cities.set(at, { owner, size, name: n[at] ?? this.cities.get(at)?.name ?? '' });
      else this.cities.delete(at);
    }
  }
}

/** Pairs of countries at war, going by the moments so far. */
function warsIn(moments: readonly Moment[]): Map<string, [number, number]> {
  const wars = new Map<string, [number, number]>();
  for (const m of moments)
    if (m.what === 'war') wars.set(warKey(m.seat, m.on), [m.seat, m.on]);
    else if (m.what === 'peace') wars.delete(warKey(m.seat, m.with));
    // The wars of a country end with it. Its player may come back later and fight new ones.
    else if (m.what === 'fallen') for (const [key, pair] of wars) if (pair.includes(m.seat)) wars.delete(key);
  return wars;
}

/** Writes down the turn that is ending. Called once, after everything else in it has happened. */
export function recordStory(state: GameState): void {
  const { story, turn } = state;
  const world = new StoryWorld();
  for (const f of story.frames) world.apply(f);

  const l: number[] = [];
  state.tiles.forEach(({ o = NOBODY }, at) => {
    if (o !== (world.land.get(at) ?? NOBODY)) l.push(at, o);
  });
  const c: number[] = [];
  const n: Record<number, string> = {};
  const standing = new Set<number>();
  for (const { at, owner, size, name } of Object.values(state.cities)) {
    standing.add(at);
    const old = world.cities.get(at);
    if (old?.owner === owner && old.size === size && old.name === name) continue;
    c.push(at, owner, size);
    if (old?.name !== name) n[at] = name;
  }
  for (const [at, { owner }] of world.cities) if (!standing.has(at)) c.push(at, owner, 0);
  // The first turn is always written down, which shows that the story is whole.
  if (l.length || c.length || !story.frames.length)
    story.frames.push({
      t: turn,
      ...(l.length ? { l } : {}),
      ...(c.length ? { c } : {}),
      ...(Object.keys(n).length ? { n } : {}),
    });

  recordMoments(state);
}

function recordMoments(state: GameState): void {
  const { story, turn, players } = state;
  const add = (m: Moment) => story.moments.push(m);
  const news = players.map((p) => p.events.filter((e) => e.turn === turn));

  // Whoever takes over a town is back before its wars become theirs.
  for (const { seat } of players)
    for (const e of news[seat]!) {
      const m = e.type === 'town-lead' ? momentIn(e, seat) : null;
      if (m) add({ turn, seat, ...m } as Moment);
    }

  // Wars are read from the match and not from the news, so that none is missed, however it began or ended.
  const before = warsIn(story.moments);
  for (const a of players)
    for (const b of players) {
      if (a.seat >= b.seat) continue;
      const key = warKey(a.seat, b.seat);
      const now = state.wars[key] !== undefined && a.alive && b.alive;
      if (now === before.has(key)) continue;
      if (!now) {
        // When a country falls, that is the moment. The war simply stops.
        if (a.alive && b.alive) add({ turn, what: 'peace', seat: a.seat, with: b.seat });
        continue;
      }
      const began = (by: number, on: number) =>
        news[by]!.some((e) => e.type === 'war' && e.seat === on && e.byMe && !e.town) ||
        news[on]!.some((e) => e.type === 'ally-war' && e.seat === by);
      const [first, second] = [began(a.seat, b.seat), began(b.seat, a.seat)];
      add({
        turn,
        what: 'war',
        ...(second && !first ? { seat: b.seat, on: a.seat } : { seat: a.seat, on: b.seat }),
        ...(first === second ? { both: true as const } : {}),
      });
    }

  const capitals = new Set(Object.values(state.cities).flatMap((c) => (c.capital ? [c.at] : [])));
  for (const { seat } of players)
    for (const e of news[seat]!) {
      if (e.type === 'town-lead') continue;
      if (e.type === 'founded' && !capitals.has(e.at)) continue;
      if (e.type === 'era' && (story.era === null || e.era <= story.era)) continue;
      const m = momentIn(e, seat);
      if (m) add({ turn, seat, ...m } as Moment);
    }
  story.era = Math.max(story.era ?? 0, ...players.map((p) => eraOf(p.techs)));
}

type Told<T> = T extends unknown ? Omit<T, 'turn' | 'seat'> : never;

/** The great moment that a piece of a country's own news stands for, if any. To add a moment, add it here. */
function momentIn(e: GameEvent, seat: number): Told<Moment> | null {
  switch (e.type) {
    case 'founded':
      return { what: 'capital', city: e.city, at: e.at };
    case 'took-city':
      return { what: 'took', city: e.city, from: e.from, at: e.at };
    case 'ceded':
      return e.to === seat ? { what: 'given', city: e.city, from: e.from, at: e.at } : null;
    case 'joined-city':
      return e.to === seat ? { what: 'joined', city: e.city, from: e.from, at: e.at } : null;
    case 'eliminated':
      return e.seat === seat ? { what: 'fallen' } : null;
    case 'town-lead':
      return e.seat === seat ? { what: 'return', town: e.town, at: e.at! } : null;
    case 'era':
      return { what: 'era', era: e.era };
    case 'wonder-built':
      return e.seat === seat ? { what: 'wonder', wonder: e.wonder, at: e.at! } : null;
    case 'wonder':
      return e.first ? { what: 'natural', wonder: e.wonder, at: e.at } : null;
    case 'nuke':
      return e.by === seat ? { what: 'nuke', stopped: e.stopped, at: e.at! } : null;
    case 'project':
      return e.seat === seat ? { what: 'project', project: e.project, at: e.at! } : null;
    case 'coalition':
      return e.end === 'won' && e.mine ? { what: 'coalition', against: e.against } : null;
    case 'council':
      return e.leader === seat ? { what: 'leader' } : null;
    default:
      return null;
  }
}

/** The longest time each country went without a war against another, in turns. Null without a whole story. */
export function longestPeace(state: GameState): number[] | null {
  const { story, players, turn } = state;
  const first = firstTurn(state.rules, state.turnLimit);
  if (!isWhole(story, first)) return null;
  return players.map(({ seat }) => {
    const wars = new Set<number>();
    let since = first - 1;
    let best = 0;
    let end = turn;
    for (const m of story.moments) {
      const other =
        m.what === 'war' || m.what === 'peace'
          ? [m.seat, m.what === 'war' ? m.on : m.with].filter((s) => s !== seat)
          : [];
      if (m.what === 'fallen') {
        if (m.seat === seat) {
          if (!wars.size) best = Math.max(best, m.turn - since);
          end = m.turn;
        }
        // Its wars end with it.
        else if (wars.delete(m.seat) && !wars.size) since = m.turn;
      }
      if (m.what === 'return' && m.seat === seat) {
        // Time without a country is no peace.
        wars.clear();
        since = m.turn;
        end = turn;
      }
      if (other.length !== 1) continue;
      if (m.what === 'war') {
        if (!wars.size) best = Math.max(best, m.turn - since);
        wars.add(other[0]!);
      } else if (wars.delete(other[0]!) && !wars.size) since = m.turn;
    }
    return wars.size ? best : Math.max(best, end - since);
  });
}

/** A story as sent to the players once the match is over, with the land it took place on. */
export interface ViewStory extends Story {
  /** One character for each tile, see `terrainIn`. */
  terrain: string;
  /** Independent towns: the owner numbers that appear in the story, with their names. */
  towns: { owner: number; id: GameState['towns'][number]['id'] }[];
}

const FIRST_LETTER = 48;
export const storyOf = (state: GameState): ViewStory => ({
  ...structuredClone(state.story),
  terrain: state.tiles
    .map(({ t, h }) => String.fromCharCode(FIRST_LETTER + TERRAIN_IDS.indexOf(t) * 2 + (h ? 1 : 0)))
    .join(''),
  towns: state.towns.map(({ owner, id }) => ({ owner, id })),
});
export function terrainIn(story: Pick<ViewStory, 'terrain'>, at: number) {
  const code = story.terrain.charCodeAt(at) - FIRST_LETTER;
  return { t: TERRAIN_IDS[code >> 1]!, h: code % 2 === 1 };
}
