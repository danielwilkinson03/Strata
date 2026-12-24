/** Google sign-in and notifications in a browser. Only loaded there, because the apps use the phone's own. */
import { getApps, initializeApp } from 'firebase/app';
import {
  type Auth,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  getRedirectResult,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithRedirect,
} from 'firebase/auth';
import { getMessaging, onRegistered, register, unregister } from 'firebase/messaging';
import { HELPER } from './browser.ts';

const app = getApps()[0] ?? initializeApp(JSON.parse(import.meta.env.VITE_FIREBASE!));

let auth: Auth | undefined;
let ready: Promise<Auth> | undefined;
/** Finishes a sign-in that has just come back from Google. Fails if that went wrong. */
export function signedInAuth(): Promise<Auth> {
  // The sign-in helper is named only where it is needed. Named here, it would be fetched each time the game opens.
  auth ??= initializeAuth(app, { persistence: indexedDBLocalPersistence });
  const mine = auth;
  ready ??= getRedirectResult(mine, browserPopupRedirectResolver)
    .catch((error) => {
      // Changing your mind on Google's page is not a fault.
      if (!/cancel/i.test(String(error?.code))) throw error;
    })
    .then(() => mine.authStateReady())
    .then(() => mine);
  return ready;
}

/**
 * Leaves for Google's page, which comes back here. A window on top would be simpler, but an iPhone does not let
 * one talk to a page on the home screen.
 */
export async function leaveForGoogle(): Promise<never> {
  const mine = await signedInAuth().catch(() => auth!);
  await signInWithRedirect(mine, new GoogleAuthProvider(), browserPopupRedirectResolver);
  return new Promise(() => {});
}

export async function pushAddress(): Promise<string> {
  const messaging = getMessaging(app);
  let address = '';
  onRegistered(messaging, (id) => {
    address = id;
  });
  // It is normally there already. Asking again repairs a first visit that lost its connection.
  await navigator.serviceWorker.register(HELPER);
  await register(messaging, { serviceWorkerRegistration: await navigator.serviceWorker.ready });
  if (!address) throw new Error('Google did not answer');
  return address;
}
export async function dropPushAddress(): Promise<void> {
  await unregister(getMessaging(app));
}
