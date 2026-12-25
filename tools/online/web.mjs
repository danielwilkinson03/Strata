/**
 * Puts the web version online: the same app, for friends with iPhones to keep on their home screen. GitHub runs it
 * from .github/workflows/build.yml, after `npm run build`.
 *
 * It goes to Firebase Hosting and not to Cloudflare, because Google sign-in on an iPhone only works when the game
 * and Google's sign-in helper share one address, and Firebase puts that helper at every project's own address.
 *
 * Needs FIREBASE_SERVICE_ACCOUNT, SERVER (the game server's address) and SETTINGS (from setup.mjs).
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { googleToken } from './google.mjs';

const DIST = fileURLToPath(new URL('../../packages/app/dist/', import.meta.url));

/** What browsers are told about the files. tools/web-check.mjs plays the game under the same rules. */
export function headersFor(server) {
  // The page may only run its own code and Google's sign-in helper, and only talk to the game server and Google.
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval' https://apis.google.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    `connect-src 'self' data: blob: ${server} ${server.replace(/^http/, 'ws')} https://*.googleapis.com`,
    "worker-src 'self' blob:",
    "frame-ancestors 'self'",
    "base-uri 'none'",
    "object-src 'none'",
  ].join('; ');
  const page = {
    'Cache-Control': 'no-cache',
    'Content-Security-Policy': policy,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    // This is for one group of friends, so search engines should leave it out.
    'X-Robots-Tag': 'noindex',
  };
  return [
    { glob: '/', headers: page },
    { glob: '/index.html', headers: page },
    { glob: '/@(sw.js|files.json|app.webmanifest)', headers: { 'Cache-Control': 'no-cache' } },
    { glob: '/assets/**', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
    // Music is large and hardly ever changes, so a phone on mobile data should not fetch it again each day.
    { glob: '/audio/**', headers: { 'Cache-Control': 'public, max-age=2592000' } },
  ];
}

async function publish() {
  const { FIREBASE_SERVICE_ACCOUNT, SERVER, SETTINGS } = process.env;
  if (!FIREBASE_SERVICE_ACCOUNT || !SERVER || !SETTINGS)
    throw new Error('Something the web version needs is missing');
  const { authDomain } = JSON.parse(Buffer.from(SETTINGS, 'hex').toString());
  const key = JSON.parse(FIREBASE_SERVICE_ACCOUNT);
  const token = await googleToken(key);
  const ask = async (method, path, body) => {
    const url = path.startsWith('https:') ? path : `https://firebasehosting.googleapis.com/v1beta1/${path}`;
    const raw = Buffer.isBuffer(body);
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': raw ? 'application/octet-stream' : 'application/json',
      },
      ...(body ? { body: raw ? body : JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    if (!response.ok) {
      const { status } = JSON.parse(text.startsWith('{') ? text : '{}').error ?? {};
      throw new Error(`Firebase Hosting answered ${response.status} ${status ?? ''} to ${method}`);
    }
    return raw ? null : JSON.parse(text);
  };

  const id = key.project_id;
  const { sites = [] } = await ask('GET', `projects/${id}/sites`);
  if (!sites.some((s) => s.name.endsWith(`/sites/${id}`)))
    await ask('POST', `projects/${id}/sites?siteId=${id}`, {});

  const contents = new Map();
  const files = {};
  for (const entry of readdirSync(DIST, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = `${entry.parentPath}/${entry.name}`.replaceAll('//', '/');
    const packed = gzipSync(readFileSync(path), { level: 9 });
    const hash = createHash('sha256').update(packed).digest('hex');
    contents.set(hash, packed);
    files[`/${path.slice(DIST.length)}`] = hash;
  }
  const { name } = await ask('POST', `sites/${id}/versions`, { config: { headers: headersFor(SERVER) } });
  // Firebase takes at most 1000 files at a time.
  const all = Object.entries(files);
  const missing = new Set();
  let uploadUrl;
  for (let i = 0; i < all.length; i += 1000) {
    const answer = await ask('POST', `${name}:populateFiles`, {
      files: Object.fromEntries(all.slice(i, i + 1000)),
    });
    uploadUrl = answer.uploadUrl;
    for (const hash of answer.uploadRequiredHashes ?? []) missing.add(hash);
  }
  for (const hash of missing) await ask('POST', `${uploadUrl}/${hash}`, contents.get(hash));
  await ask('PATCH', `${name}?update_mask=status`, { status: 'FINALIZED' });
  await ask('POST', `sites/${id}/releases?versionName=${name}`);
  console.log(`Published ${all.length} files, of which ${missing.size} were new.`);

  const page = readFileSync(`${DIST}index.html`, 'utf8');
  for (let tries = 0; ; tries++) {
    const live = await fetch(`https://${authDomain}/`, { cache: 'no-store' }).catch(() => null);
    if (live?.ok && (await live.text()) === page) break;
    if (tries >= 30) throw new Error('The new web version is not answering');
    await new Promise((done) => setTimeout(done, 4000));
  }
  console.log('The web version is live.');
}

if (import.meta.main) await publish();
