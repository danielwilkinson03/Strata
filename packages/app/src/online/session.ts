import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';

/** Who is signed in on this phone. The server decides what that person may do. */
export interface Session {
  signedIn(): Promise<boolean>;
  /** Resolves to false if the player changed their mind. */
  signIn(): Promise<boolean>;
  signOut(): Promise<void>;
  /** A fresh proof of who is playing, for the server to check. */
  token(): Promise<string>;
  /** The player's first name, to save typing it. */
  suggestedName(): Promise<string>;
  /** The player has just come back from Google's page, so carry on where they left. */
  returned?: boolean;
}

const google: Session = {
  signedIn: async () => (await FirebaseAuthentication.getCurrentUser()).user !== null,
  async signIn() {
    try {
      return (await FirebaseAuthentication.signInWithGoogle()).user !== null;
    } catch (error) {
      if (/cancel/i.test(String((error as Error)?.message))) return false;
      throw error;
    }
  },
  signOut: () => FirebaseAuthentication.signOut(),
  token: async () => (await FirebaseAuthentication.getIdToken()).token,
  suggestedName: async () =>
    (await FirebaseAuthentication.getCurrentUser()).user?.displayName?.split(' ')[0] ?? '',
};

/** Only a server running on this computer accepts these, so this is no use against the real one. */
function tester(name: string): Session {
  const key = 'strata.tester';
  return {
    signedIn: async () => localStorage.getItem(key) === name,
    signIn: async () => {
      localStorage.setItem(key, name);
      return true;
    },
    signOut: async () => localStorage.removeItem(key),
    token: async () => `dev.${name}`,
    suggestedName: async () => '',
  };
}

/** In a browser, Google's page takes the place of the game and then comes back to it. */
function browser(): Session {
  const LEFT = 'strata.left-for-google';
  const returned = sessionStorage.getItem(LEFT) !== null;
  sessionStorage.removeItem(LEFT);
  const load = () => import('../web/firebase.ts');
  const user = async () => (await (await load()).signedInAuth()).currentUser;
  return {
    returned,
    signedIn: async () => (await user()) !== null,
    async signIn() {
      const { leaveForGoogle } = await load();
      sessionStorage.setItem(LEFT, '1');
      return leaveForGoogle();
    },
    signOut: async () => (await (await load()).signedInAuth()).signOut(),
    async token() {
      const token = await (await user())?.getIdToken();
      return token ?? '';
    },
    suggestedName: async () => (await user())?.displayName?.split(' ')[0] ?? '',
  };
}

/** Browsers can only sign in where the web version was built with Google's settings. */
export const openSession = (testName: string | null): Session | null =>
  testName
    ? tester(testName)
    : Capacitor.isNativePlatform()
      ? google
      : import.meta.env.VITE_FIREBASE
        ? browser()
        : null;
