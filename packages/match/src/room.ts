/**
 * One match from lobby to final score: who sits where, saving, turn limits and moving the match along.
 * It has no idea whether it runs on the server or in a test, which is what makes it testable.
 */
import {
  type ActionError,
  applyAction,
  CIVS,
  type CivId,
  coverSeat,
  createMatch,
  DEFAULT_DIFFICULTY,
  DEFAULT_WORLD,
  type Difficulty,
  deserialize,
  type GameEvent,
  type GameState,
  NewerSave,
  nextStep,
  parseAction,
  type Rng,
  runStep,
  SEATS,
  SPEEDS,
  type SpeedId,
  serialize,
  TURN_LIMIT_MS,
  VICTORY_IDS,
  type VictoryId,
  type View,
  viewFor,
  type World,
} from '@strata/engine';
import type { Store } from './store.ts';

/** After this many turns in a row with no real player, the clock stops until someone comes back. */
export const IDLE_TURNS_BEFORE_PAUSE = 3;
/**
 * Far more than anyone needs in one turn. It keeps an altered or broken app from filling the server, which all
 * matches share. Ending the turn is always possible.
 */
export const ACTIONS_PER_TURN = 1000;
const META_VERSION = 5;

interface Seat {
  uid: string;
  name: string;
  civ: CivId | null;
}
interface SavedSeat extends Seat {
  /** This player left a running match. A bot plays for them until they come back. */
  away: boolean;
}
interface Meta {
  version: number;
  id: string;
  status: 'lobby' | 'playing';
  speed: SpeedId;
  world: World;
  /** How well bots play. */
  bots: Difficulty;
  /** Ways to win early. */
  wins: VictoryId[];
  seats: SavedSeat[];
  /** When the current turn runs out, in milliseconds, or null while the clock is stopped. */
  deadline: number | null;
  /** Whether any real player has done something this turn. */
  active: boolean;
  idleTurns: number;
}

/** Reads what was saved about a match, whichever version of the game saved it. */
function readMeta(json: string): Meta {
  const saved = JSON.parse(json) as Omit<Meta, 'seats' | 'world' | 'bots' | 'wins'> & {
    world?: World;
    bots?: Difficulty;
    wins?: VictoryId[];
    seats: (Seat & { away?: boolean })[];
  };
  if (saved.version > META_VERSION) throw new NewerSave(saved.version);
  // Version 1 had no way to leave a running match, before version 3 there was only one kind of map,
  // before version 4 only one kind of bot, and before version 5 no choice of ways to win.
  return {
    ...saved,
    version: META_VERSION,
    world: saved.world ?? DEFAULT_WORLD,
    bots: saved.bots ?? DEFAULT_DIFFICULTY,
    wins: saved.wins ?? VICTORY_IDS,
    seats: saved.seats.map((s) => ({ ...s, away: s.away ?? false })),
  };
}

export type RoomError =
  | ActionError
  | 'not-found'
  | 'not-a-member'
  | 'not-the-host'
  | 'already-started'
  | 'not-started'
  | 'away'
  | 'match-full'
  | 'country-taken'
  | 'too-many';
export type RoomResult = { ok: true } | { ok: false; error: RoomError };

export interface Lobby {
  kind: 'lobby';
  id: string;
  speed: SpeedId;
  world: World;
  bots: Difficulty;
  wins: VictoryId[];
  host: boolean;
  you: number;
  seats: { name: string; civ: CivId | null }[];
}
export interface MatchUpdate {
  kind: 'match';
  id: string;
  deadline: number | null;
  /** Real players who have not confirmed yet. What they are planning is never shared. */
  waitingFor: number[];
  /** Players who left. A bot plays for them until they come back. */
  away: number[];
  view: View;
}
export type Update = Lobby | MatchUpdate;

/** Everything needed to put a match back, exactly as it was saved. Holds every player's secrets. */
export interface SavedMatch {
  id: string;
  turn: number;
  finished: boolean;
  meta: string;
  state: string | null;
}

export interface Summary {
  id: string;
  /** Which of `players` is you. */
  seat: number;
  status: 'lobby' | 'playing' | 'finished';
  speed: SpeedId;
  players: string[];
  turn: number;
  turnLimit: number;
  yourMove: boolean;
  /** You left this match, and can come back by joining it again. */
  away: boolean;
  deadline: number | null;
}

const no = (error: RoomError): RoomResult => ({ ok: false, error });
const OK: RoomResult = { ok: true };

export const cleanName = (name: unknown): string | null => {
  if (typeof name !== 'string') return null;
  const clean = name
    .normalize('NFC')
    .replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean ? [...clean].slice(0, 20).join('') : null;
};
export const isSpeed = (v: unknown): v is SpeedId => typeof v === 'string' && Object.hasOwn(SPEEDS, v);
export const isCiv = (v: unknown): v is CivId => typeof v === 'string' && Object.hasOwn(CIVS, v);

export class Room {
  private meta: Meta | null = null;
  private game: GameState | null = null;

  constructor(
    private readonly store: Store,
    private readonly rng: Rng,
    private readonly now: () => number,
    /** Null means nobody is ever hurried, which only practice matches use. */
    private readonly limitMs: number | null = TURN_LIMIT_MS,
  ) {
    this.reload();
  }

  /** Drops anything unsaved and starts again from the last complete save. */
  private reload(): void {
    const meta = this.store.read('meta');
    const state = this.store.read('state');
    this.meta = meta ? readMeta(meta) : null;
    this.game = state ? deserialize(state) : null;
    if (this.meta?.status === 'playing' && !this.game) throw new Error('This match has lost its state');
  }

  /** Runs a change and saves it. If anything goes wrong, neither memory nor storage keeps any part of it. */
  private change<T>(work: () => T): T {
    try {
      return this.store.atomically(() => {
        const result = work();
        // A refusal changed nothing, so there is nothing to save.
        if ((result as RoomResult | undefined)?.ok === false) return result;
        this.store.write('meta', JSON.stringify(this.meta));
        if (this.game) this.store.write('state', serialize(this.game));
        return result;
      });
    } catch (error) {
      this.reload();
      throw error;
    }
  }

  get exists(): boolean {
    return this.meta !== null;
  }
  /** The account in each taken seat. */
  members(): string[] {
    return this.meta?.seats.map((s) => s.uid) ?? [];
  }

  /** The account and state of each player's seat in a running match, or null before it starts. Bots are not in it. */
  people(): { uid: string; away: boolean }[] | null {
    return this.game && this.meta ? this.meta.seats.map(({ uid, away }) => ({ uid, away })) : null;
  }
  /** The news a player was given over the last turns. */
  newsOf(seat: number): readonly GameEvent[] {
    return this.game?.players[seat]?.events ?? [];
  }

  /** The match as last saved, for a backup. Null if there is no match here. */
  backup(): SavedMatch | null {
    const meta = this.store.read('meta');
    if (!this.meta || meta === null) return null;
    const { game } = this;
    return {
      id: this.meta.id,
      turn: game?.turn ?? 0,
      finished: !!game?.ending,
      meta,
      state: this.store.read('state'),
    };
  }

  /**
   * Puts back a match that was lost. Players get the full time for the turn again, because they could not
   * play while it was gone. Never replaces a match that is still here: that would undo results.
   */
  restore(saved: SavedMatch): void {
    if (this.meta) throw new Error('There is already a match here');
    this.change(() => {
      this.meta = readMeta(saved.meta);
      this.game = saved.state === null ? null : deserialize(saved.state);
      if (this.meta.deadline !== null && this.limitMs !== null)
        this.meta.deadline = this.now() + this.limitMs;
      if (this.game) this.store.addSnapshot(this.game.turn, serialize(this.game));
    });
  }

  private seatOf(uid: string): number {
    return this.meta?.seats.findIndex((s) => s.uid === uid) ?? -1;
  }

  create(
    id: string,
    host: Seat,
    speed: SpeedId,
    world: World = DEFAULT_WORLD,
    bots: Difficulty = DEFAULT_DIFFICULTY,
    wins: VictoryId[] = VICTORY_IDS,
  ): RoomResult {
    if (this.meta) return no('already-started');
    this.change(() => {
      this.meta = {
        version: META_VERSION,
        id,
        status: 'lobby',
        speed,
        world,
        bots,
        wins,
        seats: [{ ...host, away: false }],
        deadline: null,
        active: false,
        idleTurns: 0,
      };
    });
    return OK;
  }

  /**
   * Joining twice is harmless. Before the match starts it changes your name or country, and afterwards it
   * brings back a player who left.
   */
  join(player: Seat): RoomResult {
    const meta = this.meta;
    // A lobby everyone has left is gone for good.
    if (!meta || meta.seats.length === 0) return no('not-found');
    const seat = this.seatOf(player.uid);
    if (meta.status !== 'lobby') return seat >= 0 ? this.comeBack(seat) : no('already-started');
    if (seat < 0 && meta.seats.length >= SEATS) return no('match-full');
    if (player.civ && meta.seats.some((s, i) => i !== seat && s.civ === player.civ))
      return no('country-taken');
    this.change(() => {
      if (seat >= 0) meta.seats[seat] = { ...player, away: false };
      else meta.seats.push({ ...player, away: false });
    });
    return OK;
  }

  /**
   * Before the match starts, this gives up the seat, and the next player in line becomes the host. Afterwards
   * a bot finishes this turn and plays on, so that friends are not left waiting 12 hours every turn.
   */
  leave(uid: string): RoomResult {
    const meta = this.meta;
    if (!meta) return no('not-found');
    const seat = this.seatOf(uid);
    if (seat < 0) return no('not-a-member');
    if (meta.seats[seat]!.away) return OK;
    this.expire();
    this.change(() => {
      if (meta.status === 'lobby') {
        meta.seats.splice(seat, 1);
        return;
      }
      meta.seats[seat]!.away = true;
      this.coverAway();
    });
    return OK;
  }

  private comeBack(seat: number): RoomResult {
    const meta = this.meta!;
    if (!meta.seats[seat]!.away) return OK;
    this.expire();
    this.change(() => {
      meta.seats[seat]!.away = false;
      meta.active = true;
      meta.idleTurns = 0;
      if (meta.deadline === null && this.limitMs !== null && !this.game!.ending)
        meta.deadline = this.now() + this.limitMs;
      this.coverAway();
    });
    return OK;
  }

  /** Lets a bot play this turn for everyone who left. With nobody else here, the match waits instead. */
  private coverAway(): void {
    const { seats } = this.meta!;
    const game = this.game!;
    if (game.ending) return;
    if (!seats.some((s, i) => !s.away && game.players[i]!.alive)) {
      this.meta!.deadline = null;
      return;
    }
    seats.forEach((s, i) => {
      if (s.away) coverSeat(game, i, this.rng);
    });
  }

  start(uid: string): RoomResult {
    const meta = this.meta;
    if (!meta) return no('not-found');
    const seat = this.seatOf(uid);
    if (seat < 0) return no('not-a-member');
    if (seat !== 0) return no('not-the-host');
    if (meta.status !== 'lobby') return OK;
    this.change(() => {
      const seats = meta.seats.map((s) => ({
        kind: 'human' as const,
        name: s.name,
        ...(s.civ ? { civ: s.civ } : {}),
      }));
      this.game = createMatch(
        { speed: meta.speed, seats, world: meta.world, bots: meta.bots, wins: meta.wins },
        this.rng,
      );
      meta.status = 'playing';
      this.startClock();
      this.store.addSnapshot(this.game.turn, serialize(this.game));
    });
    return OK;
  }

  private startClock(): void {
    const meta = this.meta!;
    meta.active = false;
    const paused = meta.idleTurns >= IDLE_TURNS_BEFORE_PAUSE || !!this.game?.ending;
    meta.deadline = paused || this.limitMs === null ? null : this.now() + this.limitMs;
    this.coverAway();
  }

  /** How many actions each player had accepted this turn. Kept here because counting them means reading them all. */
  private sent = { turn: 0, counts: new Map<number, number>() };
  private sentBy(seat: number, turn: number): number {
    if (this.sent.turn !== turn) this.sent = { turn, counts: new Map() };
    const n = this.sent.counts.get(seat) ?? this.store.countActions(seat, turn);
    this.sent.counts.set(seat, n);
    return n;
  }

  /** One request from a player. `id` makes a repeated request harmless. */
  act(uid: string, request: { id: unknown; turn: unknown; action: unknown }): RoomResult {
    const meta = this.meta;
    if (!meta) return no('not-found');
    const seat = this.seatOf(uid);
    if (seat < 0) return no('not-a-member');
    if (!this.game) return no('not-started');
    // A bot has their seat. They have to come back first, which is what `join` does.
    if (meta.seats[seat]!.away) return no('away');
    const { id, turn } = request;
    if (typeof id !== 'string' || !/^[\w-]{8,64}$/.test(id) || typeof turn !== 'number')
      return no('bad-request');
    if (this.store.hasAction(seat, id)) return OK;
    this.expire();
    const action = parseAction(request.action);
    if (!action) return no('bad-request');
    const game = this.game;
    if (action.type !== 'confirm' && this.sentBy(seat, game.turn) >= ACTIONS_PER_TURN) return no('too-many');
    const result = this.change((): RoomResult => {
      const result = applyAction(game, seat, turn, action);
      if (!result.ok) return result;
      meta.active = true;
      meta.idleTurns = 0;
      if (meta.deadline === null && this.limitMs !== null) meta.deadline = this.now() + this.limitMs;
      this.store.addAction(seat, id, turn, this.now(), JSON.stringify(action));
      return OK;
    });
    const sent = this.sent.counts.get(seat);
    if (result.ok && sent !== undefined) this.sent.counts.set(seat, sent + 1);
    return result;
  }

  /** If time is up, a bot finishes the turn for everyone who has not confirmed. */
  private expire(): void {
    const { meta, game } = this;
    if (!meta || !game || game.ending || meta.deadline === null || this.now() < meta.deadline) return;
    this.change(() => {
      for (const p of game.players) if (p.kind === 'human') coverSeat(game, p.seat, this.rng);
      meta.deadline = null;
    });
  }

  /**
   * Moves the match as far as it can go without waiting for a player, saving after every step. Returns
   * true if there is more to do. Safe to call at any time: it works out what is left from the saved match.
   */
  advance(maxSteps = 10): boolean {
    this.expire();
    for (let n = 0; n < maxSteps; n++) {
      const { meta, game } = this;
      const step = game && nextStep(game);
      if (!meta || !game || !step) return false;
      this.change(() => {
        runStep(game, step, this.rng);
        if (step.do !== 'resolve') return;
        meta.idleTurns = meta.active ? 0 : meta.idleTurns + 1;
        this.startClock();
        this.store.addSnapshot(game.turn, serialize(game));
      });
    }
    return !!this.game && nextStep(this.game) !== null;
  }

  /** When the server should next wake up for this match, or null if only a player can move it on. */
  nextWake(): number | null {
    if (!this.game || this.game.ending) return null;
    return nextStep(this.game) ? this.now() : this.meta!.deadline;
  }

  /** Everything one player's app is allowed to know, or null if they are not in this match. */
  updateFor(uid: string): Update | null {
    const { meta, game } = this;
    const seat = this.seatOf(uid);
    if (!meta || seat < 0) return null;
    if (!game)
      return {
        kind: 'lobby',
        id: meta.id,
        speed: meta.speed,
        world: meta.world,
        bots: meta.bots,
        wins: [...meta.wins],
        host: seat === 0,
        you: seat,
        seats: meta.seats.map(({ name, civ }) => ({ name, civ })),
      };
    return {
      kind: 'match',
      id: meta.id,
      deadline: meta.deadline,
      waitingFor: game.players
        .filter((p) => p.kind === 'human' && p.alive && !p.confirmed)
        .map((p) => p.seat),
      away: meta.seats.flatMap((s, i) => (s.away ? [i] : [])),
      view: viewFor(game, seat),
    };
  }

  summaryFor(uid: string): Summary | null {
    const { meta, game } = this;
    const seat = this.seatOf(uid);
    if (!meta || seat < 0) return null;
    const me = game?.players[seat];
    return {
      id: meta.id,
      seat,
      status: game?.ending ? 'finished' : meta.status,
      speed: meta.speed,
      players: meta.seats.map((s) => s.name),
      turn: game?.turn ?? 0,
      turnLimit: SPEEDS[meta.speed].turns,
      yourMove: !!me && me.alive && !me.confirmed && !game?.ending && !meta.seats[seat]!.away,
      away: meta.seats[seat]!.away,
      deadline: meta.deadline,
    };
  }
}
