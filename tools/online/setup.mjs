/**
 * Gets everything online play needs from Cloudflare and Firebase, creating what is missing: the server's web
 * address, and Google's settings for the Android, iPhone and web versions. GitHub runs this before each release
 * from main.
 * It is safe to run again. The log is public, so it never prints account names, addresses or keys.
 *
 * Reads CLOUDFLARE_API_TOKEN and FIREBASE_SERVICE_ACCOUNT, and checks that the other secrets are set. Writes
 * `server`, `project`, and the settings `google` (Android), `iphone` and `web`, and `site` (the
 * web version's address, if it may be published) to GITHUB_OUTPUT. The settings are
 * in hex, because GitHub withholds base64 text that looks like part of a secret. If something still needs doing by
 * hand, it says so, writes nothing, and the release goes ahead without online play.
 */
import { appendFileSync } from 'node:fs';
import { serverAddress } from './cloudflare.mjs';
import { googleToken } from './google.mjs';

const PACKAGE = 'io.github.danielwilkinson03.strata';
/** Fingerprint of the shared test signing key. It can be read from the app itself, so it is not a secret. */
const SHA1 = '78f553ebd146a66168194a85f0d3ce5e0b79970d';

/**
 * Whether main also puts the web version on the internet, where anyone with the address can open it. Daniel said yes
 * on 2026-12-24. If it is false, nothing new is published and no invitation mentions it, but what is already online
 * stays there until it is switched off in Firebase, under Hosting.
 */
const PUBLISH_WEB = true;

const { CLOUDFLARE_API_TOKEN, FIREBASE_SERVICE_ACCOUNT, OTHERS_SET, GITHUB_OUTPUT } = process.env;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Something only Daniel can do. */
class Needed extends Error {}

async function googleSettings() {
  let key;
  try {
    key = JSON.parse(FIREBASE_SERVICE_ACCOUNT);
  } catch {
    throw new Needed('The FIREBASE_SERVICE_ACCOUNT secret is not a complete key file. Paste the whole file.');
  }
  const token = await googleToken(key);
  const firebase = async (path, body, tries = body ? 1 : 4) => {
    const response = await fetch(`https://firebase.googleapis.com/v1beta1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }).catch((error) => {
      if (tries <= 1) throw error;
    });
    // Reading is safe to repeat when Google is briefly out of order. Adding something is not.
    if ((!response || response.status >= 500 || response.status === 429) && tries > 1) {
      await pause(3000);
      return firebase(path, body, tries - 1);
    }
    const data = await response.json();
    if (!response.ok) throw new Error(`Firebase answered ${response.status} ${data.error?.status}`);
    return data;
  };
  const project = `projects/${key.project_id}`;
  const list = async (kind) => (await firebase(`${project}/${kind}?pageSize=100`)).apps ?? [];
  /** Finds the app in Firebase, and adds it the first time. */
  const app = async (kind, mine, details) => {
    let found = (await list(kind)).find(mine);
    if (found) return found;
    await firebase(`${project}/${kind}`, { ...details, displayName: 'Strata' });
    for (let i = 0; i < 20 && !found; i++) {
      await pause(2000);
      found = (await list(kind)).find(mine);
    }
    if (!found) throw new Error(`Firebase did not finish adding ${kind}`);
    console.log(`Added ${kind} to Firebase.`);
    return found;
  };
  const android = await app('androidApps', (a) => a.packageName === PACKAGE, { packageName: PACKAGE });
  const prints = (await firebase(`${android.name}/sha`)).certificates ?? [];
  if (!prints.some((c) => c.shaHash.toLowerCase() === SHA1)) {
    try {
      await firebase(`${android.name}/sha`, { shaHash: SHA1, certType: 'SHA_1' });
      console.log('Added the app fingerprint to Firebase.');
    } catch (error) {
      throw new Needed(`Add the app fingerprint in Firebase by hand (${error.message}).`);
    }
  }
  const { configFileContents } = await firebase(`${android.name}/config`);
  const settings = JSON.parse(Buffer.from(configFileContents, 'base64').toString());
  const client = settings.client.find((c) => c.client_info.android_client_info.package_name === PACKAGE);
  // Google only lists a web client (type 3) once Google sign-in is switched on.
  if (!client?.oauth_client?.some((c) => c.client_type === 3))
    throw new Needed('Switch on Google sign-in in Firebase, under Authentication.');
  // Asks Google to check a notification without sending it.
  const push = await fetch(`https://fcm.googleapis.com/v1/projects/${key.project_id}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      validate_only: true,
      message: { topic: 'check', notification: { title: 'Check' } },
    }),
  });
  if (!push.ok)
    console.log(
      `::warning title=Notifications will not be sent::Google answered ${push.status} to a trial one`,
    );
  const hex = (text) => Buffer.from(text).toString('hex');
  const others = {};
  /** Trouble with one that nobody plays on yet must not hold back the Android app. */
  const attempt = async (what, inUse, work) => {
    try {
      Object.assign(others, await work());
    } catch (error) {
      // Updating the server without it would lock its players out, so then nothing is released.
      if (inUse) throw new Error(`${what} cannot be released: ${error.message}`);
      console.log(`::warning title=${what} has no online play::${error.message}`);
    }
  };
  await attempt('The iPhone app', false, async () => {
    const iphone = await app('iosApps', (a) => a.bundleId === PACKAGE, { bundleId: PACKAGE });
    const plist = Buffer.from((await firebase(`${iphone.name}/config`)).configFileContents, 'base64');
    if (!plist.includes('REVERSED_CLIENT_ID')) throw new Error('Firebase has no sign-in client for it');
    return { iphone: plist.toString('hex') };
  });
  await attempt('The web version', PUBLISH_WEB, async () => {
    const web = await app('webApps', (a) => a.displayName === 'Strata', {});
    const { apiKey, appId, authDomain, messagingSenderId, projectId } = await firebase(`${web.name}/config`);
    const settings = { apiKey, appId, authDomain, messagingSenderId, projectId };
    return {
      web: hex(JSON.stringify(settings)),
      ...(PUBLISH_WEB ? { site: `https://${authDomain}` } : {}),
    };
  });
  return { project: key.project_id, google: hex(JSON.stringify(settings)), ...others };
}

try {
  if (!CLOUDFLARE_API_TOKEN || !FIREBASE_SERVICE_ACCOUNT)
    throw new Needed('Add the CLOUDFLARE_API_TOKEN and FIREBASE_SERVICE_ACCOUNT secrets.');
  // Both are always tried, so that one run reports everything that is missing.
  const results = await Promise.allSettled([
    serverAddress().then((server) => ({ server })),
    googleSettings(),
  ]);
  for (const r of results) if (r.status === 'rejected') throw r.reason;
  // The owner has to be known before anyone can play, and Google only signs in apps built with the shared key.
  if (OTHERS_SET !== 'true') throw new Needed('Add the OWNER_EMAIL and TEST_SIGNING_KEY secrets.');
  const found = Object.assign({}, ...results.map((r) => r.value));
  if (GITHUB_OUTPUT)
    for (const [name, value] of Object.entries(found)) appendFileSync(GITHUB_OUTPUT, `${name}=${value}\n`);
  console.log('Online play is ready to release.');
} catch (error) {
  if (!(error instanceof Needed)) throw error;
  console.log(`::warning title=Online play is not switched on yet::${error.message}`);
}
