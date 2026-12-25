/**
 * The hall of fame: what became of every finished online match, and what the group of friends made of it all.
 * The server keeps the results and works out the hall from them each time, so there is nothing to go wrong in
 * between. Accounts and match codes stay on the server.
 */
import {
  type CivId,
  type Ending,
  firstTurn,
  type GameState,
  type Marks,
  MEDAL_IDS,
  MEDALS,
  type MedalId,
  marksOf,
  medalsOf,
  placesOf,
  type SpeedId,
  type World,
} from '@strata/engine';

/** The result of one match, as the server keeps it. Raise the version if its shape changes, and read the old one. */
export interface MatchResult {
  version: 1;
  id: string;
  speed: SpeedId;
  world: World['type'];
  turn: number;
  turnLimit: number;
  /** The turn it began on, if it started in a later era. */
  from?: number;
  /** It was played with realistic power, which is not fair. */
  power?: true;
  reason: Ending['reason'];
  /** Best first, so the winner is at the start. */
  players: {
    /** Null for a bot. */
    uid: string | null;
    name: string;
    civ: CivId;
    /** They had left, so a bot finished the match for them. */
    left: boolean;
    alive: boolean;
    score: number;
    medals: { id: MedalId; value: number }[];
    /** What keeps a record, whether it earned a medal or not. */
    marks: Partial<Record<MedalId, number>>;
  }[];
}

const RECORD_MEDALS = MEDAL_IDS.filter((id) => MEDALS[id].record);

/** Null while the match is still being played. */
export function resultOf(
  id: string,
  state: GameState,
  seats: readonly { uid: string; away: boolean }[],
): MatchResult | null {
  const { ending } = state;
  if (!ending) return null;
  const medals = medalsOf(state);
  const marks: Marks = marksOf(state);
  return {
    version: 1,
    id,
    speed: state.speed,
    world: state.world.type,
    turn: state.turn,
    turnLimit: state.turnLimit,
    ...(state.rules.era ? { from: firstTurn(state.rules, state.turnLimit) } : {}),
    ...(state.rules.power ? { power: true as const } : {}),
    reason: ending.reason,
    players: placesOf(state).map((seat) => {
      const { name, civ, alive } = state.players[seat]!;
      return {
        uid: seats[seat]?.uid ?? null,
        name,
        civ,
        left: seats[seat]?.away ?? false,
        alive,
        score: ending.scores[seat]!,
        medals: medals.filter((m) => m.seat === seat).map((m) => ({ id: m.medal, value: m.value })),
        marks: Object.fromEntries(
          RECORD_MEDALS.flatMap((m) => (marks[m][seat] ? [[m, marks[m][seat]]] : [])),
        ),
      };
    }),
  };
}

export interface HallFriend {
  name: string;
  you: boolean;
  /** Matches with at least one other real player, and how many of them were won. */
  played: number;
  won: number;
  /** The country played most, and how often. */
  favourite: { civ: CivId; times: number } | null;
  medals: { id: MedalId; times: number }[];
}
export type RecordId = MedalId | 'score' | 'early';
/** The best anyone in the group ever did. Several people can share it. */
export interface HallRecord {
  id: RecordId;
  value: number;
  /** What the match was like, because turns mean little without it. */
  speed: SpeedId;
  turnLimit: number;
  /** The turn that match began on, if not the first. */
  from?: number;
  holders: { name: string; civ: CivId; you: boolean }[];
}
export interface HallMatch {
  /** When it ended, in milliseconds. */
  at: number;
  speed: SpeedId;
  world: World['type'];
  turn: number;
  turnLimit: number;
  from?: number;
  power?: true;
  reason: Ending['reason'];
  /** False for a match that is listed but does not count: alone against bots, or with realistic power. */
  counts: boolean;
  players: {
    name: string;
    bot: boolean;
    you: boolean;
    civ: CivId;
    left: boolean;
    alive: boolean;
    score: number;
    medals: { id: MedalId; value: number }[];
  }[];
}
export interface Hall {
  friends: HallFriend[];
  records: HallRecord[];
  /** The newest first. */
  matches: HallMatch[];
  /** All matches there ever were, because only the newest are sent. */
  total: number;
}

const SHOWN = 30;

/**
 * With fewer than two real players there is nobody to win against, and it would be easy to collect wins. With
 * realistic power some countries are far stronger than others, so winning says little about who played best.
 */
export const resultCounts = (r: MatchResult): boolean =>
  !r.power && r.players.filter((p) => p.uid).length > 1;

/**
 * The hall as one of the friends sees it. `names` are the people on the friends list, by account, with the name
 * they use now. Whoever was taken off the list keeps their place in old matches, but is not counted any more.
 */
export function hallFor(
  uid: string,
  results: readonly { at: number; result: MatchResult }[],
  names: ReadonlyMap<string, string>,
): Hall {
  const newest = [...results].sort((a, b) => b.at - a.at);
  const counted = newest.map((r) => r.result).filter(resultCounts);
  const nameOf = (p: MatchResult['players'][number]) => (p.uid && names.get(p.uid)) || p.name;

  const friends = [...names].flatMap(([who, name]): HallFriend[] => {
    const seats = counted.flatMap((r) =>
      r.players.flatMap((p, place) => (p.uid === who ? [{ ...p, place }] : [])),
    );
    if (!seats.length) return [];
    const times = <T>(all: T[]): [T, number][] =>
      // Newest first, so that of two countries played equally often the latest comes up.
      [...all.reduce((n, x) => n.set(x, (n.get(x) ?? 0) + 1), new Map<T, number>())].sort(
        (a, b) => b[1] - a[1],
      );
    // A bot earned what came after someone left.
    const stayed = seats.filter((p) => !p.left);
    const [civ] = times(seats.map((p) => p.civ));
    return [
      {
        name,
        you: who === uid,
        played: seats.length,
        won: stayed.filter((p) => p.place === 0).length,
        favourite: civ ? { civ: civ[0], times: civ[1] } : null,
        medals: times(stayed.flatMap((p) => p.medals.map((m) => m.id))).map(([id, n]) => ({ id, times: n })),
      },
    ];
  });
  friends.sort((a, b) => b.won - a.won || a.played - b.played || a.name.localeCompare(b.name));

  const records = (['score', 'early', ...RECORD_MEDALS] as RecordId[]).flatMap((id): HallRecord[] => {
    const tries = counted.flatMap((r) =>
      r.players.flatMap((p, place) => {
        if (!p.uid || p.left) return [];
        const value =
          id === 'score'
            ? p.score
            : id !== 'early'
              ? p.marks[id]
              : place === 0 && r.reason !== 'time'
                ? r.turn
                : 0;
        if (!value) return [];
        // Turns are compared as a share of the match, or the slowest speed would always hold the record.
        const before = (r.from ?? 1) - 1;
        const length = r.turnLimit - before;
        const share =
          id === 'early'
            ? -(value - before) / length
            : id !== 'score' && MEDALS[id].turns
              ? value / length
              : value;
        return [{ value, share, match: r, civ: p.civ, name: nameOf(p), who: p.uid }];
      }),
    );
    if (!tries.length) return [];
    const best = Math.max(...tries.map((t) => t.share));
    // Whoever did it first is named first, and nobody is named twice.
    const holders = tries.filter((t) => t.share === best).reverse();
    const { value, match } = holders[0]!;
    return [
      {
        id,
        value,
        speed: match.speed,
        turnLimit: match.turnLimit,
        ...(match.from ? { from: match.from } : {}),
        holders: holders
          .filter((h, i) => holders.findIndex((o) => o.who === h.who) === i)
          .map((h) => ({ name: h.name, civ: h.civ, you: h.who === uid })),
      },
    ];
  });

  return {
    friends,
    records,
    total: newest.length,
    matches: newest.slice(0, SHOWN).map(({ at, result: r }) => ({
      at,
      speed: r.speed,
      world: r.world,
      turn: r.turn,
      turnLimit: r.turnLimit,
      ...(r.from ? { from: r.from } : {}),
      ...(r.power ? { power: r.power } : {}),
      reason: r.reason,
      counts: resultCounts(r),
      players: r.players.map((p) => ({
        name: nameOf(p),
        bot: !p.uid,
        you: p.uid === uid,
        civ: p.civ,
        left: p.left,
        alive: p.alive,
        score: p.score,
        medals: p.medals,
      })),
    })),
  };
}
