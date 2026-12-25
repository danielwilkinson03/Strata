import type {
  Action,
  CivId,
  Difficulty,
  MatchRules,
  RulerId,
  SpeedId,
  VictoryId,
  World,
} from '@strata/engine';
import type {
  ChatNews,
  ChatRequest,
  Hall,
  Holiday,
  NightChange,
  RoomError,
  Summary,
  Update,
} from '@strata/match';

export type ClientError =
  RoomError | 'too-fast' | 'sign-in-needed' | 'not-invited' | 'update-needed' | 'server-error' | 'offline';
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
    ruler: RulerId | null;
    world: World;
    bots: Difficulty;
    wins: VictoryId[];
    /** Whether nature strikes. */
    disasters: boolean;
    rules: MatchRules;
  }): Promise<Reply>;
  join(id: string, options: { name: string; civ: CivId | null; ruler: RulerId | null }): Promise<Reply>;
  start(id: string): Promise<Reply>;
  act(id: string, turn: number, action: Action): Promise<Reply>;
  /**
   * Proposes a match night, agrees to one, or turns it down or ends it. Only matches with friends have this.
   */
  night?(id: string, change: NightChange): Promise<Reply>;
  /** Sets the days on which a bot plays for this player in all their matches, or clears them. */
  holiday?(holiday: Holiday | null): Promise<Answer<{ holiday: Holiday | null }>>;
  /**
   * Calls back with every new state of the match until the returned function is called. `onRefused` hears
   * about problems that trying again will not fix.
   */
  watch(
    id: string,
    on: (update: Update) => void,
    onConnection: (online: boolean) => void,
    onRefused: (error: ClientError) => void,
    /** Hears what players write to each other, and when the server sent it. */
    onChat?: (news: ChatNews, at: number) => void,
  ): () => void;
  /** Missing where there is nobody to write to. */
  chat?(id: string, request: ChatRequest): Promise<Answer<{ at: number; chat: ChatNews }>>;
}

export interface Person {
  id: string;
  name: string;
  joined: number;
  removed: boolean;
  you: boolean;
}
export type Answer<T> = ({ ok: true } & T) | { ok: false; error: ClientError };

/** When this player wants to be notified. The server keeps it. */
export interface Alerts {
  /** Whether to send anything at all. */
  on: boolean;
  /** Hours into a turn, from 1 to 11, at which to remind the player. Empty means no reminders. */
  hours: number[];
  /** Whether to say that a friend wrote something. */
  chat: boolean;
  /** Whether the server is able to send notifications at all. */
  ready: boolean;
}
export interface AlertChange extends Partial<Omit<Alerts, 'ready'>> {
  phone?: string;
  forget?: string;
  test?: boolean;
}

/** What only the real server offers: leaving matches, the friends list, notifications, and the widget. */
export interface OnlineClient extends Client {
  overview(): Promise<
    Answer<{ me: { member: boolean; owner: boolean; holiday: Holiday | null }; matches: Summary[] }>
  >;
  night: NonNullable<Client['night']>;
  holiday: NonNullable<Client['holiday']>;
  leave(id: string): Promise<Answer<object>>;
  /** Changes something if asked to, and returns how things are now. */
  alerts(change?: AlertChange): Promise<Answer<{ alerts: Alerts }>>;
  /** What became of every match the friends finished. */
  fame(): Promise<Answer<{ hall: Hall }>>;
  /** Makes a key for this phone's home screen widget, or cancels the given one. */
  widget(forget?: string): Promise<Answer<{ key: string | null }>>;
  people(): Promise<Answer<{ people: Person[] }>>;
  setRemoved(person: string, removed: boolean): Promise<Answer<{ people: Person[] }>>;
}
