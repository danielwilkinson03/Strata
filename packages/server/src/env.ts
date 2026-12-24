import type { MatchObject } from './match-object.ts';
import type { PeopleObject } from './people-object.ts';
import type { UserObject } from './user-object.ts';

export interface Env {
  MATCHES: DurableObjectNamespace<MatchObject>;
  USERS: DurableObjectNamespace<UserObject>;
  PEOPLE: DurableObjectNamespace<PeopleObject>;
  /** Turns on Google sign-in for this Firebase project. */
  FIREBASE_PROJECT_ID?: string;
  /** The Google account that runs the group. A secret, because this repository is public. */
  OWNER_EMAIL?: string;
  /** The version of the rules this server was built from. Apps with other rules are asked to update. */
  RULES_VERSION?: string;
  /** The game's own Google account, as JSON. A secret. Without it, no notifications are sent. */
  FIREBASE_SERVICE_ACCOUNT?: string;
  /** Local testing only: lets anyone sign in as any name. Ignored unless the server runs on this computer. */
  DEV_AUTH?: string;
}
