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

/** Browsers have no Google sign-in yet: it comes with the iPhone version, piece 14 of docs/PLAN.md. */
export const openSession = (testName: string | null): Session | null =>
  testName ? tester(testName) : Capacitor.isNativePlatform() ? google : null;
