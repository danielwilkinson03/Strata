import type { MatchObject } from './match-object.ts';
import type { UserObject } from './user-object.ts';

export interface Env {
  MATCHES: DurableObjectNamespace<MatchObject>;
  USERS: DurableObjectNamespace<UserObject>;
  /** Turns on Google sign-in for this Firebase project. */
  FIREBASE_PROJECT_ID?: string;
  /** Local testing only: lets anyone sign in as any name. Ignored unless the server runs on this computer. */
  DEV_AUTH?: string;
}
