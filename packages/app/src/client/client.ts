import type { Action, CivId, SpeedId, World } from '@strata/engine';
import type { RoomError, Summary, Update } from '@strata/match';

export type ClientError = RoomError | 'sign-in-needed' | 'server-error' | 'offline';
export type Reply = { ok: true; update: Update } | { ok: false; error: ClientError; update?: Update };

/**
 * How the app reaches a match. It only ever sends requests and shows what comes back, so the screens work
 * the same against the real server and in practice matches.
 */
export interface Client {
  list(): Promise<Summary[]>;
  create(options: { name: string; speed: SpeedId; civ: CivId | null; world: World }): Promise<Reply>;
  join(id: string, options: { name: string; civ: CivId | null }): Promise<Reply>;
  start(id: string): Promise<Reply>;
  act(id: string, turn: number, action: Action): Promise<Reply>;
  /** Calls back with every new state of the match until the returned function is called. */
  watch(id: string, on: (update: Update) => void, onConnection: (online: boolean) => void): () => void;
}
