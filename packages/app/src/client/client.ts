import type { Action, CivId, Difficulty, SpeedId, World } from '@strata/engine';
import type { RoomError, Summary, Update } from '@strata/match';

export type ClientError =
  RoomError | 'sign-in-needed' | 'not-invited' | 'update-needed' | 'server-error' | 'offline';
export type Reply = { ok: true; update: Update } | { ok: false; error: ClientError; update?: Update };

/**
 * How the app reaches a match. It only ever sends requests and shows what comes back, so the screens work
 * the same against the real server and in practice matches.
 */
export interface Client {
  list(): Promise<Summary[]>;
  create(options: {
    name: string;
    speed: SpeedId;
    civ: CivId | null;
    world: World;
    bots: Difficulty;
  }): Promise<Reply>;
  join(id: string, options: { name: string; civ: CivId | null }): Promise<Reply>;
  start(id: string): Promise<Reply>;
  act(id: string, turn: number, action: Action): Promise<Reply>;
  /**
   * Calls back with every new state of the match until the returned function is called. `onRefused` hears
   * about problems that trying again will not fix.
   */
  watch(
    id: string,
    on: (update: Update) => void,
    onConnection: (online: boolean) => void,
    onRefused: (error: ClientError) => void,
  ): () => void;
}

export interface Person {
  id: string;
  name: string;
  joined: number;
  removed: boolean;
  you: boolean;
}
export type Answer<T> = ({ ok: true } & T) | { ok: false; error: ClientError };

/** What only the real server offers: leaving matches, and the friends list. */
export interface OnlineClient extends Client {
  overview(): Promise<Answer<{ me: { member: boolean; owner: boolean }; matches: Summary[] }>>;
  leave(id: string): Promise<Answer<object>>;
  people(): Promise<Answer<{ people: Person[] }>>;
  setRemoved(person: string, removed: boolean): Promise<Answer<{ people: Person[] }>>;
}
