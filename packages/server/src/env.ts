import type { BackupObject } from './backup-object.ts';
import type { FameObject } from './fame-object.ts';
import type { MatchObject } from './match-object.ts';
import type { PeopleObject } from './people-object.ts';
import type { UserObject } from './user-object.ts';

export interface Env {
  MATCHES: DurableObjectNamespace<MatchObject>;
  USERS: DurableObjectNamespace<UserObject>;
  PEOPLE: DurableObjectNamespace<PeopleObject>;
  FAME: DurableObjectNamespace<FameObject>;
  BACKUPS: DurableObjectNamespace<BackupObject>;
  /** The Google account the server acts as. A secret. */
  FIREBASE_SERVICE_ACCOUNT?: string;
  /** Locks the backups. A secret, made by `tools/online/keys.mjs`. */
  BACKUP_KEY?: string;
  /** Turns on Google sign-in for this Firebase project. */
  FIREBASE_PROJECT_ID?: string;
  /** The Google account that runs the group. A secret, because this repository is public. */
  OWNER_EMAIL?: string;
  /** The version of the rules this server was built from. Apps with other rules are asked to update. */
  RULES_VERSION?: string;
  /** The newest version of the app, such as 1.2.0. Older apps then say that there is a new one. */
  VERSION?: string;
  /** Which release this is, so that the release can tell when it has fully taken over. */
  RELEASE?: string;
  /** Local testing only: lets anyone sign in as any name. Ignored unless the server runs on this computer. */
  DEV_AUTH?: string;
}

/** There is one keeper of backups for the whole game. */
export const backups = (env: Env) => env.BACKUPS.getByName('everything');
/** There is one hall of fame for the whole group. */
export const fame = (env: Env) => env.FAME.getByName('everyone');
export const missed = (error: unknown): void => console.error('The backups were not told of a change', error);
