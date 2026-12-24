/**
 * Gets everything online play needs from Cloudflare and Firebase, creating what is missing: the server's web
 * address, and Google's settings file for the Android app. GitHub runs this before each release from main.
 * It is safe to run again. The log is public, so it never prints account names, addresses or keys.
 *
 * Reads CLOUDFLARE_API_TOKEN and FIREBASE_SERVICE_ACCOUNT, and checks that the other secrets are set. Writes
 * `server`, `project` and `google` (the settings file in hex, because
 * GitHub withholds base64 text that looks like part of a secret) to GITHUB_OUTPUT. If something still needs doing by hand, it says so, writes
 * nothing, and the release goes ahead without online play.
 */
import { createSign, randomBytes } from 'node:crypto';
import { appendFileSync } from 'node:fs';

const PACKAGE = 'io.github.danielwilkinson03.strata';
/** Fingerprint of the shared test signing key. It can be read from the app itself, so it is not a secret. */
const SHA1 = '78f553ebd146a66168194a85f0d3ce5e0b79970d';

const { CLOUDFLARE_API_TOKEN, FIREBASE_SERVICE_ACCOUNT, OTHERS_SET, GITHUB_OUTPUT } = process.env;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Something only Daniel can do. */
class Needed extends Error {}

async function cloudflare(path, body) {
  const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method: body ? 'PUT' : 'GET',
    headers: { Authorization: `Bearer ${CLOUDFLARE_API_TOKEN.trim()}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return response.json();
}

async function serverAddress() {
  const accounts = await cloudflare('/accounts');
  if (!accounts.success || accounts.result.length !== 1)
    throw new Error(`Cloudflare did not list one account (${accounts.errors?.map((e) => e.code)})`);
  const account = accounts.result[0].id;
  let found = await cloudflare(`/accounts/${account}/workers/subdomain`);
  if (!found.result?.subdomain) {
    // Code 10007 means the account has no address yet. Anything else must not lead to choosing a new one.
    if (!found.errors?.some((e) => e.code === 10007)) throw new Error('Cloudflare did not give the address');
    const subdomain = `strata-${randomBytes(4).toString('hex')}`;
    found = await cloudflare(`/accounts/${account}/workers/subdomain`, { subdomain });
    if (!found.success)
      throw new Error(`Cloudflare refused the address (${found.errors?.map((e) => e.code)})`);
  }
  return { server: `https://strata.${found.result.subdomain}.workers.dev` };
}

async function googleToken(key) {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const aud = 'https://oauth2.googleapis.com/token';
  const scope = 'https://www.googleapis.com/auth/cloud-platform';
  const claim = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: key.client_email, scope, aud, iat: now, exp: now + 600 })}`;
  const assertion = `${claim}.${createSign('RSA-SHA256').update(claim).sign(key.private_key, 'base64url')}`;
  const grant_type = 'urn:ietf:params:oauth:grant-type:jwt-bearer';
  const response = await fetch(aud, {
    method: 'POST',
    body: new URLSearchParams({ grant_type, assertion }),
  });
  if (!response.ok) throw new Error(`Google refused the service account key (${response.status})`);
  return (await response.json()).access_token;
}

async function googleSettings() {
  let key;
  try {
    key = JSON.parse(FIREBASE_SERVICE_ACCOUNT);
  } catch {
    throw new Needed('The FIREBASE_SERVICE_ACCOUNT secret is not a complete key file. Paste the whole file.');
  }
  const token = await googleToken(key);
  const firebase = async (path, body) => {
    const response = await fetch(`https://firebase.googleapis.com/v1beta1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(`Firebase answered ${response.status} ${data.error?.status}`);
    return data;
  };
  const project = `projects/${key.project_id}`;
  const app = async () =>
    (await firebase(`${project}/androidApps?pageSize=100`)).apps?.find((a) => a.packageName === PACKAGE);
  let android = await app();
  if (!android) {
    await firebase(`${project}/androidApps`, { packageName: PACKAGE, displayName: 'Strata' });
    for (let i = 0; i < 20 && !android; i++) {
      await pause(2000);
      android = await app();
    }
    if (!android) throw new Error('Firebase did not finish adding the Android app');
    console.log('Added the Android app to Firebase.');
  }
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
  return { project: key.project_id, google: Buffer.from(JSON.stringify(settings)).toString('hex') };
}

try {
  if (!CLOUDFLARE_API_TOKEN || !FIREBASE_SERVICE_ACCOUNT)
    throw new Needed('Add the CLOUDFLARE_API_TOKEN and FIREBASE_SERVICE_ACCOUNT secrets.');
  // Both are always tried, so that one run reports everything that is missing.
  const results = await Promise.allSettled([serverAddress(), googleSettings()]);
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
