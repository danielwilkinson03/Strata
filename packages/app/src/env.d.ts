/** Set when the app is built. All are empty in a build without online play. */
interface ImportMetaEnv {
  readonly VITE_SERVER_URL?: string;
  readonly VITE_RULES_VERSION?: string;
  /** This version of the game, from package.json. Always there. */
  readonly VITE_VERSION: string;
  /** Google's settings for the web version, as JSON. */
  readonly VITE_FIREBASE?: string;
  /** Where the web version is, to put in invitations. */
  readonly VITE_WEB_URL?: string;
}
