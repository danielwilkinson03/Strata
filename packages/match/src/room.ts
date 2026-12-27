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
  DEFAULT_RULES,
  DEFAULT_WORLD,
  type Difficulty,
  deserialize,
  fitRules,
  foundersOf,
  type GameEvent,
  type GameState,
  isRuler,
  type MatchRules,
  NewerSave,
  nextStep,
  parseAction,
  type Rng,
  type RulerId,
  runStep,
  SEATS,
  SPEEDS,
  type SpeedId,
  serialize,
  TURN_LIMIT_MS,
  takesTurn,
  VICTORY_IDS,
  type VictoryId,
  type View,
  viewFor,
  type World,
} from '@strata/engine';
import { type MatchResult, resultOf } from './fame.ts';
import {
  type Holiday,
  MISSED_BEFORE_END,
  NIGHT_OFFER_MS,
  type Night,
  type NightView,
  parseNightChange,
  sameHoliday,
} from './night.ts';
import type { Store } from './store.ts';

/** After this many turns in a row with no real player, the clock stops until someone comes back. */
export const IDLE_TURNS_BEFORE_PAUSE = 3;
/**
 * Far more than anyone needs in one turn. It keeps an altered or broken app from filling the server, which all
 * matches share. Ending the turn is always possible.
 */
export const ACTIONS_PER_TURN = 1000;
const META_VERSION = 11;

interface Seat {
  uid: string;
  name: string;
  civ: CivId | null;
  /** Who leads the country first. Left out, it is the first of its two founders. */
  ruler?: RulerId | null;
}
interface SavedSeat extends Seat {
  /** This player left a running match. A bot plays for them until they come back. */
  away: boolean;
  /** Days on which a bot plays for them. Dropped once they are over. */
  holiday: Holiday | null;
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
  /** Whether nature strikes in this match. */
  disasters: boolean;
  rules: MatchRules;
  seats: SavedSeat[];
  /** When the current turn runs out, in milliseconds, or null while the clock is stopped. */
  deadline: number | null;
  /** Whether any real player has done something this turn. */
  active: boolean;
  idleTurns: number;
  /** The match night that is going on or proposed. */
  night: Night | null;
  /**
   * How things stood when the match ended: when that was, if it is known, and which seats had been left. People
   * can still leave and come back afterwards, which must not change the result.
   */
  end: { at: number | null; left: number[] } | null;
}

/** Reads what was saved about a match, whichever version of the game saved it. */
function readMeta(json: string): Meta {
  const saved = JSON.parse(json) as Omit<
    Meta,
    'seats' | 'world' | 'bots' | 'wins' | 'disasters' | 'rules' | 'night' | 'end'
  > & {
    world?: World;
    bots?: Difficulty;
    wins?: VictoryId[];
    disasters?: boolean;
    rules?: MatchRules;
    night?: Night | null;
    end?: Meta['end'];
    seats: (Seat & { away?: boolean; holiday?: Holiday | null })[];
  };
  if (saved.version > META_VERSION) throw new NewerSave(saved.version);
  // Version 1 had no way to leave a running match, before version 3 there was only one kind of map,
  // before version 4 only one kind of bot, before version 5 no choice of ways to win, before version 6
  // neither match nights nor days away, before version 7 no natural disasters, before version 8 nothing
  // was noted about the end, which `noteEnd` makes up for, before version 9 no choice of ruler, and before
  // version 10 no rules to change. Version 11 added a choice about crises to them.
  return {
    ...saved,
    version: META_VERSION,
    world: saved.world ?? DEFAULT_WORLD,
    bots: saved.bots ?? DEFAULT_DIFFICULTY,
    wins: saved.wins ?? VICTORY_IDS,
    disasters: saved.disasters ?? false,
    rules: { ...DEFAULT_RULES, ...saved.rules },
    night: saved.night ?? null,
    end: saved.end ?? null,
    seats: saved.seats.map((s) => ({
      ...s,
      away: s.away ?? false,
      holiday: s.holiday ?? null,
      ruler: s.ruler ?? null,
    })),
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
  | 'too-many'
  | 'night-on'
  | 'night-gone';
export type RoomResult = { ok: true } | { ok: false; error: RoomError };

export interface Lobby {
  kind: 'lobby';
  id: string;
  speed: SpeedId;
  world: World;
  bots: Difficulty;
  wins: VictoryId[];
  disasters: boolean;
  rules: MatchRules;
  host: boolean;
  you: number;
  seats: { name: string; civ: CivId | null; ruler: RulerId | null }[];
  night: NightView | null;
}
export interface MatchUpdate {
  kind: 'match';
  id: string;
  deadline: number | null;
  /** Real players who have not confirmed yet. What they are planning is never shared. */
  waitingFor: number[];
  /** Real players taking part at the moment. */
  here: number[];
  /** Players who left or have days away. A bot plays for them until they come back. */
  away: number[];
  /** Until when, for those with days away. Plans for later days are not shared. */
  holidays: { seat: number; until: number }[];
  night: NightView | null;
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
  /** The names of the others who have not confirmed this turn. */
  waitingFor: string[];
  /** You left this match, and can come back by joining it again. */
  away: boolean;
  /** Until when a bot plays for you because you have days away, or null. */
  holidayUntil: number | null;
  deadline: number | null;
  /** Minutes for a turn while a match night is going on, or null. */
  night: number | null;
}

const no = (error: RoomError): RoomResult => ({ ok: false, error });
const OK: RoomResult = { ok: true };
const isRequestId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{8,64}$/.test(v);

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
/** Whether a country can begin a match under this ruler. */
export const canFound = (ruler: unknown, civ: CivId | null): ruler is RulerId =>
  isRuler(ruler) && civ !== null && foundersOf(civ).includes(ruler);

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
    this.noteEnd(null);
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

  /** What became of this match, for the hall of fame. Null until it is over. */
  result(): MatchResult | null {
    const { game, meta } = this;
    if (!game || !meta?.end) return null;
    const { left } = meta.end;
    return resultOf(
      meta.id,
      game,
      meta.seats.map(({ uid }, seat) => ({ uid, away: left.includes(seat) })),
    );
  }
  /** When this match ended, or null if it is not over or that was never written down. */
  get endedAt(): number | null {
    return this.meta?.end?.at ?? null;
  }
  /** Notes who was still playing when the match ended. Only the first time counts. */
  private noteEnd(at: number | null): void {
    const { game, meta } = this;
    if (!meta || !game?.ending || meta.end) return;
    meta.end = { at, left: meta.seats.flatMap((s, seat) => (s.away ? [seat] : [])) };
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
   * play while it was gone, and a match night is over. Days away may have changed since, so whoever restores the
   * match sets them again. Never replaces a match that is still here: that would undo results.
   */
  restore(saved: SavedMatch): void {
    if (this.meta) throw new Error('There is already a match here');
    this.change(() => {
      this.meta = readMeta(saved.meta);
      this.game = saved.state === null ? null : deserialize(saved.state);
      if (this.meta.deadline !== null && this.limitMs !== null)
        this.meta.deadline = this.now() + this.limitMs;
      this.meta.night = null;
      this.noteEnd(null);
      for (const s of this.meta.seats) s.holiday = null;
      // The match may have been waiting for someone whose days are no longer known.
      this.arrange();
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
    disasters = true,
    rules: MatchRules = DEFAULT_RULES,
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
        disasters,
        rules: fitRules(rules, world),
        seats: [{ ...host, away: false, holiday: null }],
        deadline: null,
        active: false,
        idleTurns: 0,
        night: null,
        end: null,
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
      if (seat >= 0) meta.seats[seat] = { ...meta.seats[seat]!, ruler: null, ...player };
      else meta.seats.push({ ...player, away: false, holiday: null });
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
    this.catchUp();
    this.change(() => {
      if (meta.status === 'lobby') {
        meta.seats.splice(seat, 1);
        if (meta.night) meta.night.agreed = meta.night.agreed.filter((a) => a !== uid);
        return;
      }
      meta.seats[seat]!.away = true;
      this.arrange();
    });
    return OK;
  }

  private comeBack(seat: number): RoomResult {
    const meta = this.meta!;
    if (!meta.seats[seat]!.away) return OK;
    this.catchUp();
    this.change(() => {
      meta.seats[seat]!.away = false;
      this.noteActive();
      this.arrange();
    });
    return OK;
  }

  /** Sets or clears a player's days away. A turn the bot has already finished stays finished. */
  setHoliday(uid: string, holiday: Holiday | null): RoomResult {
    const meta = this.meta;
    if (!meta) return no('not-found');
    const seat = this.seatOf(uid);
    if (seat < 0) return no('not-a-member');
    if (this.game?.ending) return OK;
    this.catchUp();
    const mine = meta.seats[seat]!;
    if (sameHoliday(mine.holiday, holiday)) return OK;
    const wasAbsent = this.isAbsent(seat);
    this.change(() => {
      mine.holiday = holiday;
      if (wasAbsent && this.present().includes(seat)) this.noteActive();
      this.arrange();
    });
    return OK;
  }

  /**
   * Proposes a match night, agrees to one, or turns it down or ends it, which anyone can do. It starts once every
   * real player who is here has agreed. When it ends, the turn being played keeps its time, so that nobody gains
   * time by it, and the next one has 12 hours again.
   */
  setNight(uid: string, request: { id: unknown; change: unknown }): RoomResult {
    const { meta } = this;
    if (!meta) return no('not-found');
    const seat = this.seatOf(uid);
    if (seat < 0) return no('not-a-member');
    const { id } = request;
    const change = parseNightChange(request.change);
    if (!change || !isRequestId(id)) return no('bad-request');
    if (this.limitMs === null) return no('not-allowed');
    if (this.store.hasAction(seat, id)) return OK;
    this.catchUp();
    const { game } = this;
    if (game?.ending) return no('match-over');
    if (game && !takesTurn(game.players[seat]!)) return no('eliminated');
    if (game && this.isAbsent(seat)) return no('away');
    const { night } = meta;
    if (change.do === 'propose') {
      if (night?.on) return no('night-on');
      // Alone against bots there is nobody to hurry.
      if (game && this.present().length < 2) return no('not-allowed');
    } else if (night?.id !== change.night) return no('night-gone');
    const turn = game?.turn ?? 0;
    const sent = this.sentBy(seat, turn);
    if (sent >= ACTIONS_PER_TURN) return no('too-many');
    this.change(() => {
      if (change.do === 'stop') meta.night = null;
      else if (night && (change.do !== 'propose' || change.minutes === night.minutes)) {
        if (!night.agreed.includes(uid)) night.agreed.push(uid);
      } else if (change.do === 'propose')
        // Another length is a new proposal, so nobody is ever held to one they did not see.
        meta.night = {
          id,
          minutes: change.minutes,
          agreed: [uid],
          on: false,
          until: this.now() + NIGHT_OFFER_MS,
          missed: {},
        };
      this.store.addAction(seat, id, turn, this.now(), JSON.stringify({ type: 'night', ...change }));
      this.noteActive();
      this.arrange();
    });
    this.sent.counts.set(seat, sent + 1);
    return OK;
  }

  private noteActive(): void {
    this.meta!.active = true;
    this.meta!.idleTurns = 0;
  }

  private onHoliday(seat: number): boolean {
    const { holiday } = this.meta!.seats[seat]!;
    return !!holiday && this.now() >= holiday.from && this.now() < holiday.to;
  }
  /** Whether a bot plays for this player at the moment. */
  private isAbsent(seat: number): boolean {
    return this.meta!.seats[seat]!.away || this.onHoliday(seat);
  }
  /** The real players taking part at the moment. Before the match starts, that is everyone in the lobby. */
  private present(): number[] {
    if (!this.game) return this.meta!.seats.map((_, i) => i);
    return this.meta!.seats.flatMap((_, i) =>
      this.isAbsent(i) || !takesTurn(this.game!.players[i]!) ? [] : [i],
    );
  }
  /**
   * Whether the match has someone to go on for: a player taking part, or one without a country who has chosen
   * a town and gets it as soon as this turn ends.
   */
  private anyone(): boolean {
    const { players } = this.game!;
    return (
      this.present().length > 0 ||
      this.meta!.seats.some((_, i) => !this.isAbsent(i) && players[i]!.plan.lead !== null)
    );
  }
  /** How long a turn lasts now. */
  private limit(): number | null {
    const { night } = this.meta!;
    return this.limitMs !== null && night?.on ? night.minutes * 60_000 : this.limitMs;
  }

  /** Starts a match night once everyone agreed, and ends one that somebody here has not agreed to. */
  private settleNight(): void {
    const meta = this.meta!;
    const { night } = meta;
    if (!night) return;
    const present = this.present();
    const agreed = present.every((i) => night.agreed.includes(meta.seats[i]!.uid));
    const lapsed = !night.on && this.now() >= night.until;
    if (present.length < 2 || lapsed || (night.on && !agreed)) meta.night = null;
    else if (!night.on && agreed) {
      night.on = true;
      // Never later than it was, so that starting one is no way to gain time.
      meta.deadline = Math.min(meta.deadline ?? Infinity, this.now() + night.minutes * 60_000);
    }
  }

  /**
   * Fits a running match to who is here: match nights, bots for everyone who is not, and the clock. With nobody
   * here at all, the match waits instead.
   */
  private arrange(): void {
    const meta = this.meta!;
    const { game } = this;
    if (!game || game.ending) return;
    this.settleNight();
    this.coverAway();
    if (
      meta.deadline === null &&
      this.anyone() &&
      meta.idleTurns < IDLE_TURNS_BEFORE_PAUSE &&
      this.limitMs !== null &&
      !nextStep(game)
    )
      meta.deadline = this.now() + this.limit()!;
  }

  private coverAway(): void {
    const game = this.game!;
    if (game.ending) return;
    if (!this.anyone()) {
      this.meta!.deadline = null;
      return;
    }
    this.meta!.seats.forEach((_, i) => {
      if (this.isAbsent(i)) coverSeat(game, i, this.rng);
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
        ...(s.civ ? { civ: s.civ, ruler: s.ruler ?? undefined } : {}),
      }));
      this.game = createMatch(
        {
          speed: meta.speed,
          seats,
          world: meta.world,
          bots: meta.bots,
          wins: meta.wins,
          disasters: meta.disasters,
          rules: meta.rules,
        },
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
    if (paused) meta.night = null;
    this.settleNight();
    const limit = this.limit();
    meta.deadline = paused || limit === null ? null : this.now() + limit;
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
    if (this.isAbsent(seat)) return no('away');
    const { id, turn } = request;
    if (!isRequestId(id) || typeof turn !== 'number') return no('bad-request');
    if (this.store.hasAction(seat, id)) return OK;
    this.catchUp();
    const action = parseAction(request.action);
    if (!action) return no('bad-request');
    const game = this.game;
    if (action.type !== 'confirm' && this.sentBy(seat, game.turn) >= ACTIONS_PER_TURN) return no('too-many');
    const result = this.change((): RoomResult => {
      const result = applyAction(game, seat, turn, action, this.rng);
      if (!result.ok) return result;
      this.noteActive();
      if (meta.night) delete meta.night.missed[uid];
      const limit = this.limit();
      if (meta.deadline === null && limit !== null) meta.deadline = this.now() + limit;
      // Someone back in the match may find nobody else here, and then bots play for the others.
      if (action.type === 'lead-town') this.arrange();
      this.store.addAction(seat, id, turn, this.now(), JSON.stringify(action));
      return OK;
    });
    const sent = this.sent.counts.get(seat);
    if (result.ok && sent !== undefined) this.sent.counts.set(seat, sent + 1);
    return result;
  }

  /** Applies everything that became due by itself since the last request. */
  private catchUp(): void {
    this.lapse();
    this.followHolidays();
    this.expire();
  }

  private lapse(): void {
    const { meta } = this;
    if (!meta?.night || meta.night.on || this.now() < meta.night.until) return;
    this.change(() => {
      meta.night = null;
    });
  }

  /** Lets a bot take over when someone's days away begin, and hands back when they end. */
  private followHolidays(): void {
    const { meta, game } = this;
    if (!meta || !game || game.ending) return;
    const over = meta.seats.some((s) => s.holiday && this.now() >= s.holiday.to);
    const begun = meta.seats.some((_, i) => {
      const p = game.players[i]!;
      return this.onHoliday(i) && takesTurn(p) && !p.confirmed;
    });
    // With nobody here the clock is stopped and nothing is covered, so there is nothing left to do.
    if (!over && !(begun && (this.present().length > 0 || meta.deadline !== null))) return;
    this.change(() => {
      meta.seats.forEach((s, i) => {
        if (!s.holiday || this.now() < s.holiday.to) return;
        s.holiday = null;
        // They planned to be back now, so a match that stopped for lack of players gets going again.
        if (this.present().includes(i)) meta.idleTurns = 0;
      });
      this.arrange();
    });
  }

  /** If time is up, a bot finishes the turn for everyone who has not confirmed. */
  private expire(): void {
    const { meta, game } = this;
    if (!meta || !game || game.ending || meta.deadline === null || this.now() < meta.deadline) return;
    this.change(() => {
      this.countMissed();
      for (const p of game.players) if (p.kind === 'human') coverSeat(game, p.seat, this.rng);
      meta.deadline = null;
    });
  }

  /** Someone who fell asleep or lost their phone cannot end a match night, so it ends by itself for them. */
  private countMissed(): void {
    const meta = this.meta!;
    const { night } = meta;
    if (!night?.on) return;
    for (const i of this.present()) {
      if (this.game!.players[i]!.confirmed) continue;
      const { uid } = meta.seats[i]!;
      night.missed[uid] = (night.missed[uid] ?? 0) + 1;
      if (night.missed[uid] >= MISSED_BEFORE_END) meta.night = null;
    }
  }

  /**
   * Moves the match as far as it can go without waiting for a player, saving after every step. Returns
   * true if there is more to do. Safe to call at any time: it works out what is left from the saved match.
   */
  advance(maxSteps = 10): boolean {
    this.catchUp();
    for (let n = 0; n < maxSteps; n++) {
      const { meta, game } = this;
      const step = game && nextStep(game);
      if (!meta || !game || !step) return false;
      this.change(() => {
        runStep(game, step, this.rng);
        if (step.do !== 'resolve') return;
        meta.idleTurns = meta.active ? 0 : meta.idleTurns + 1;
        this.startClock();
        this.noteEnd(this.now());
        this.store.addSnapshot(game.turn, serialize(game));
      });
    }
    return !!this.game && nextStep(this.game) !== null;
  }

  /** When the server should next wake up for this match, or null if only a player can move it on. */
  nextWake(): number | null {
    const { meta, game } = this;
    if (!meta || game?.ending) return null;
    if (game && nextStep(game)) return this.now();
    const moments: number[] = [];
    if (meta.night && !meta.night.on) moments.push(meta.night.until);
    if (game) {
      if (meta.deadline !== null) moments.push(meta.deadline);
      meta.seats.forEach(({ holiday }, i) => {
        if (holiday && takesTurn(game.players[i]!))
          moments.push(this.now() < holiday.from ? holiday.from : holiday.to);
      });
    }
    return moments.length ? Math.min(...moments) : null;
  }

  private nightView(): NightView | null {
    const { night, seats } = this.meta!;
    if (!night) return null;
    const agreed = this.present().filter((i) => night.agreed.includes(seats[i]!.uid));
    return {
      id: night.id,
      minutes: night.minutes,
      on: night.on,
      agreed,
      asked: this.present().filter((i) => !agreed.includes(i)),
      until: night.until,
    };
  }

  /** The seats of real players who still have to confirm this turn. */
  private unconfirmed(): number[] {
    const players = this.game?.players ?? [];
    return players.filter((p) => p.kind === 'human' && takesTurn(p) && !p.confirmed).map((p) => p.seat);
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
        disasters: meta.disasters,
        rules: { ...meta.rules },
        host: seat === 0,
        you: seat,
        seats: meta.seats.map(({ name, civ, ruler }) => ({ name, civ, ruler: ruler ?? null })),
        night: this.nightView(),
      };
    return {
      kind: 'match',
      id: meta.id,
      deadline: meta.deadline,
      waitingFor: this.unconfirmed(),
      here: this.present(),
      away: meta.seats.flatMap((_, i) => (this.isAbsent(i) ? [i] : [])),
      holidays: meta.seats.flatMap((s, i) => (this.onHoliday(i) ? [{ seat: i, until: s.holiday!.to }] : [])),
      night: this.nightView(),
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
      yourMove: !!me && takesTurn(me) && !me.confirmed && !game?.ending && !this.isAbsent(seat),
      waitingFor: game?.ending
        ? []
        : this.unconfirmed()
            .filter((i) => i !== seat)
            .map((i) => meta.seats[i]!.name),
      away: meta.seats[seat]!.away,
      holidayUntil: this.onHoliday(seat) ? meta.seats[seat]!.holiday!.to : null,
      deadline: meta.deadline,
      night: meta.night?.on ? meta.night.minutes : null,
    };
  }
}
