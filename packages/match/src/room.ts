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
  DEFAULT_WORLD,
  deserialize,
  type GameState,
  nextStep,
  parseAction,
  type Rng,
  runStep,
  SEATS,
  SPEEDS,
  type SpeedId,
  serialize,
  TURN_LIMIT_MS,
  type View,
  viewFor,
  type World,
} from '@strata/engine';
import type { Store } from './store.ts';

/** After this many turns in a row with no real player, the clock stops until someone comes back. */
export const IDLE_TURNS_BEFORE_PAUSE = 3;
const META_VERSION = 1;

interface Seat {
  uid: string;
  name: string;
  civ: CivId | null;
}
interface Meta {
  version: number;
  id: string;
  status: 'lobby' | 'playing';
  speed: SpeedId;
  /** Missing in lobbies saved before there was a choice of map. */
  world?: World;
  seats: Seat[];
  /** When the current turn runs out, in milliseconds, or null while the clock is stopped. */
  deadline: number | null;
  /** Whether any real player has done something this turn. */
  active: boolean;
  idleTurns: number;
}

export type RoomError =
  | ActionError
  | 'not-found'
  | 'not-a-member'
  | 'not-the-host'
  | 'already-started'
  | 'not-started'
  | 'match-full'
  | 'country-taken';
export type RoomResult = { ok: true } | { ok: false; error: RoomError };

export interface Lobby {
  kind: 'lobby';
  id: string;
  speed: SpeedId;
  world: World;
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
  view: View;
}
export type Update = Lobby | MatchUpdate;

export interface Summary {
  id: string;
  status: 'lobby' | 'playing' | 'finished';
  speed: SpeedId;
  players: string[];
  turn: number;
  turnLimit: number;
  yourMove: boolean;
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
    this.meta = meta ? (JSON.parse(meta) as Meta) : null;
    this.game = state ? deserialize(state) : null;
  }

  /** Runs a change and saves it. If anything goes wrong, neither memory nor storage keeps any part of it. */
  private change<T>(work: () => T): T {
    try {
      return this.store.atomically(() => {
        const result = work();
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
  private seatOf(uid: string): number {
    return this.meta?.seats.findIndex((s) => s.uid === uid) ?? -1;
  }

  create(id: string, host: Seat, speed: SpeedId, world: World = DEFAULT_WORLD): RoomResult {
    if (this.meta) return no('already-started');
    this.change(() => {
      this.meta = {
        version: META_VERSION,
        id,
        status: 'lobby',
        speed,
        world,
        seats: [host],
        deadline: null,
        active: false,
        idleTurns: 0,
      };
    });
    return OK;
  }

  /** Joining twice is harmless, and also changes your name or country before the match starts. */
  join(player: Seat): RoomResult {
    const meta = this.meta;
    if (!meta) return no('not-found');
    const seat = this.seatOf(player.uid);
    if (meta.status !== 'lobby') return seat >= 0 ? OK : no('already-started');
    if (seat < 0 && meta.seats.length >= SEATS) return no('match-full');
    if (player.civ && meta.seats.some((s, i) => i !== seat && s.civ === player.civ))
      return no('country-taken');
    this.change(() => {
      if (seat >= 0) meta.seats[seat] = player;
      else meta.seats.push(player);
    });
    return OK;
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
      this.game = createMatch({ speed: meta.speed, seats, world: meta.world ?? DEFAULT_WORLD }, this.rng);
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
  }

  /** One request from a player. `id` makes a repeated request harmless. */
  act(uid: string, request: { id: unknown; turn: unknown; action: unknown }): RoomResult {
    const meta = this.meta;
    if (!meta) return no('not-found');
    const seat = this.seatOf(uid);
    if (seat < 0) return no('not-a-member');
    if (!this.game) return no('not-started');
    const { id, turn } = request;
    if (typeof id !== 'string' || !/^[\w-]{8,64}$/.test(id) || typeof turn !== 'number')
      return no('bad-request');
    if (this.store.hasAction(seat, id)) return OK;
    this.expire();
    const action = parseAction(request.action);
    if (!action) return no('bad-request');
    const game = this.game;
    return this.change(() => {
      const result = applyAction(game, seat, turn, action);
      if (!result.ok) return result;
      meta.active = true;
      meta.idleTurns = 0;
      if (meta.deadline === null && this.limitMs !== null) meta.deadline = this.now() + this.limitMs;
      this.store.addAction(seat, id, turn, this.now(), JSON.stringify(action));
      return OK;
    });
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
        world: meta.world ?? DEFAULT_WORLD,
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
      status: game?.ending ? 'finished' : meta.status,
      speed: meta.speed,
      players: meta.seats.map((s) => s.name),
      turn: game?.turn ?? 0,
      turnLimit: SPEEDS[meta.speed].turns,
      yourMove: !!me && me.alive && !me.confirmed && !game?.ending,
      deadline: meta.deadline,
    };
  }
}
