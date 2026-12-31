/**
 * Plays the web version the way a friend with an iPhone would: from the built files, under the same browser rules as
 * the real site. Checks a practice match, opening it without a connection, the way to Google's sign-in page, and a
 * notification. Pictures go to shots/. Nothing leaves this computer.
 * Usage: npm run web-check, or with "webkit" after it for the browser iPhones use, or
 * "old" for Chromium 113, which is inside Android 14 phones whose browser was never updated.
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headersFor } from './online/web.mjs';

const playwright = createRequire(import.meta.url)('playwright');
const kind = process.argv[2] ?? 'chromium';
const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });
const dist = mkdtempSync(join(tmpdir(), 'strata-web-'));
const SERVER = 'https://game.invalid';
const SIGN_IN = 'strata-check.firebaseapp.com';
const PORT = 4197;
const MATCH = 'abcdefghijkl';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
};
const rules = headersFor(SERVER);
const fits = (glob, url) =>
  glob === url ||
  (glob.endsWith('/**') && url.startsWith(glob.slice(0, -2))) ||
  (glob.startsWith('/@(') && glob.slice(3, -1).split('|').includes(url.slice(1)));
const site = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost').pathname;
  const file = join(dist, url === '/' ? 'index.html' : url);
  // As if a newer version were out.
  if (url === '/version.json') return response.end('{"version":"99.0.0"}');
  if (!existsSync(file)) return response.writeHead(404).end();
  for (const { glob, headers } of rules)
    if (fits(glob, url)) for (const [name, value] of Object.entries(headers)) response.setHeader(name, value);
  response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(readFileSync(file));
});

/** Google keeps every Chromium ever built. 1121454 is version 113 for Linux. */
function oldBrowser() {
  if (kind !== 'old') return {};
  const folder = join(tmpdir(), 'chromium-113');
  const executablePath = join(folder, 'chrome-linux/chrome');
  if (!existsSync(executablePath)) {
    mkdirSync(folder, { recursive: true });
    const from =
      'https://storage.googleapis.com/chromium-browser-snapshots/Linux_x64/1121454/chrome-linux.zip';
    execFileSync('curl', ['-sSfLo', join(folder, 'chrome.zip'), from]);
    execFileSync('unzip', ['-qo', join(folder, 'chrome.zip'), '-d', folder]);
  }
  return { executablePath, args: ['--headless=new', '--no-sandbox'] };
}

const problems = [];
let browser;
let page;
const step = (what) => console.log(`${kind}: ${what}`);
try {
  execFileSync(process.execPath, [path('node_modules/vite/bin/vite.js'), 'build', '--outDir', dist], {
    cwd: path('packages/app'),
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      VITE_SERVER_URL: SERVER,
      VITE_FIREBASE: JSON.stringify({
        apiKey: 'check',
        appId: '1:1:web:1',
        authDomain: SIGN_IN,
        messagingSenderId: '1',
        projectId: 'strata-check',
      }),
    },
  });
  await new Promise((done) => site.listen(PORT, done));
  // The lighter Chromium that Playwright normally starts cannot show notifications.
  browser = await playwright[kind === 'webkit' ? kind : 'chromium'].launch(
    { chromium: { channel: 'chromium' }, webkit: {}, old: oldBrowser() }[kind],
  );
  const phone = {
    ...playwright.devices['iPhone 15 Pro'],
    ...(kind === 'chromium' ? { permissions: ['notifications'] } : {}),
  };
  const context = await browser.newContext(phone);
  page = await context.newPage();
  let online = true;
  // The iPhone's browser reports every picture it was still unpacking when the page closed as refused.
  let leaving = false;
  const loading = new Set();
  let lastLoad = 0;
  const go = async (address) => {
    leaving = true;
    loading.clear();
    await page.goto(address, { waitUntil: 'commit' });
    leaving = false;
    await page.waitForLoadState();
  };
  /** Waits until nothing has loaded for a moment. Music does not count: its request stays open while it plays. */
  const loaded = async () => {
    for (let i = 0; loading.size || Date.now() - lastLoad < 500; i++) {
      if (i > 300) throw new Error(`Still loading ${[...loading].map((r) => r.url()).join(', ')}`);
      await page.waitForTimeout(100);
    }
  };
  const watch = () => {
    page.on('request', (r) => {
      if (r.resourceType() !== 'media' && r.url().startsWith('http')) loading.add(r);
      lastLoad = Date.now();
    });
    for (const end of ['requestfinished', 'requestfailed'])
      page.on(end, (r) => {
        loading.delete(r);
        lastLoad = Date.now();
      });
    page.setDefaultTimeout(30_000);
    page.on('pageerror', (e) => leaving || problems.push(e.message));
    // Anything the browser rules above forbid is always a fault. Other trouble is, except where it is on purpose.
    page.on('console', (m) => {
      if (m.type() === 'error' && ((online && !leaving) || /Content Security Policy/.test(m.text())))
        problems.push(`${m.text()} (${m.location().url})`);
    });
  };
  watch();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const HOME = `http://localhost:${PORT}/`;

  await go(`${HOME}?test`);
  await page.getByText('Put Strata on your home screen').waitFor();
  await page.getByText('Strata 99.0.0 is out').waitFor();
  await page.screenshot({ path: path(`shots/web-${kind}-1-home.png`), fullPage: true });
  step('the main menu says that there is a newer version');
  await page.getByRole('button', { name: /^New practice match/ }).tap();
  await page.getByRole('button', { name: /^Small/ }).tap();
  await button('Start').tap();
  await page.getByText('Turn 1 of').waitFor();
  await button('Got it').tap();
  await button('End turn now').tap();
  await button('End turn anyway').tap();
  await page.getByText('Turn 2 of').waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path(`shots/web-${kind}-2-match.png`) });
  step('a practice match works');

  // Open it once more, so that every file has passed through the helper. Then again with no connection at all.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await go(`${HOME}?test`);
  await page.getByRole('button', { name: /^Continue practice/ }).tap();
  await page.getByText('Turn 2 of').waitFor();
  // Long enough for the music to begin, so that this goes the same way on a fast and a slow computer.
  await page.waitForTimeout(1500);
  await loaded();
  // Closing the site is a more honest test than the browser's own offline switch, which not every browser applies
  // to the helper.
  online = false;
  site.closeAllConnections();
  await new Promise((done) => site.close(done));
  await go(`${HOME}?test`);
  await page.getByRole('button', { name: /^Continue practice/ }).tap();
  await page.getByText('Turn 2 of').waitFor();
  step('it opens without a connection, and the match is still there');
  await new Promise((done) => site.listen(PORT, done));

  // The way to Google and back. Google itself is not part of this.
  // It gets a phone without the helper, which in some browsers hides requests from the stand-ins below.
  online = false;
  const visitor = await browser.newContext({ ...phone, serviceWorkers: 'block' });
  const first = page;
  page = await visitor.newPage();
  watch();
  await visitor.route('https://identitytoolkit.googleapis.com/**', (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' },
      json: { authorizedDomains: ['localhost'] },
    }),
  );
  let asked;
  await visitor.route(`https://${SIGN_IN}/**`, (route) => {
    asked = new URL(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: '<h1>Google</h1>' });
  });
  await visitor.route('https://apis.google.com/**', (route) => route.abort());
  await go(HOME);
  await page.getByRole('button', { name: /^Play with friends/ }).tap();
  await button('Sign in with Google').tap();
  await Promise.race([
    page.getByRole('heading', { name: 'Google' }).waitFor(),
    page
      .locator('.error')
      .textContent()
      .then((text) => Promise.reject(new Error(text))),
  ]);
  if (asked.pathname !== '/__/auth/handler' || asked.searchParams.get('providerId') !== 'google.com')
    throw new Error('Signing in did not lead to Google');
  step('"Sign in with Google" leads to Google');
  await go(HOME);
  await page.getByRole('heading', { name: 'Play with friends' }).waitFor();
  step('coming back from Google opens "Play with friends"');
  await visitor.close();
  page = first;

  if (kind === 'chromium') {
    // Exactly what Google hands to a browser.
    await go(HOME);
    const devtools = await context.newCDPSession(page);
    const registered = new Promise((done) =>
      devtools.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
        if (registrations[0]) done(registrations[0].registrationId);
      }),
    );
    await devtools.send('ServiceWorker.enable');
    const registrationId = await registered;
    const deliver = (data) =>
      devtools.send('ServiceWorker.deliverPushMessage', { origin: HOME.slice(0, -1), registrationId, data });
    const shown = () =>
      page.evaluate(async () =>
        (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.tag]),
      );
    const settle = async (count) => {
      for (let i = 0; (await shown()).length !== count; i++) {
        if (i > 50)
          throw new Error(`Expected ${count} notifications, found ${JSON.stringify(await shown())}`);
        await page.waitForTimeout(100);
      }
    };
    const note = (title) =>
      JSON.stringify({ notification: { title, body: 'You have 12 hours to play.' }, data: { match: MATCH } });
    await deliver(note('Turn 3: your move'));
    await settle(1);
    await page.locator('.news-bar', { hasText: 'Turn 3' }).waitFor();
    await deliver(note('Turn 3: 1 hour left'));
    await page.locator('.news-bar', { hasText: '1 hour left' }).waitFor();
    await settle(1);
    step('a notification arrives, and a reminder replaces it');
    // Something unreadable must still show, or an iPhone withdraws the permission.
    await deliver('nonsense');
    await settle(2);
    const helper = context.serviceWorkers()[0];
    const moved = page.waitForRequest((r) => r.url().includes(`/api/matches/${MATCH}`), { timeout: 5000 });
    await helper.evaluate(async (match) => {
      const [notification] = await self.registration.getNotifications({ tag: match });
      self.dispatchEvent(new NotificationEvent('notificationclick', { notification }));
    }, MATCH);
    await settle(1);
    await moved.catch(() => page.locator('.game, main').first().waitFor());
    step('tapping it closes it and opens its match');
  }
  // A new release while the player is away, seen once, must also open without a connection.
  const script = readdirSync(join(dist, 'assets')).find((f) => /^index-.*\.js$/.test(f));
  for (const f of readdirSync(dist, { recursive: true })) {
    if (!/\.(html|js|json)$/.test(f)) continue;
    const text = readFileSync(join(dist, f), 'utf8');
    if (text.includes(script)) writeFileSync(join(dist, f), text.replaceAll(script, 'index-next.js'));
  }
  renameSync(join(dist, 'assets', script), join(dist, 'assets', 'index-next.js'));
  await go(HOME);
  const kept = () =>
    page.evaluate(async () =>
      (await (await caches.open('strata-files')).keys()).map((r) => new URL(r.url).pathname),
    );
  for (let i = 0; ; i++) {
    const names = await kept();
    if (names.includes('/assets/index-next.js') && !names.includes(`/assets/${script}`)) break;
    if (i > 50) throw new Error('The new release did not replace the old one');
    await page.waitForTimeout(100);
  }
  site.closeAllConnections();
  await new Promise((done) => site.close(done));
  await go(HOME);
  await page.getByRole('button', { name: /^Continue practice/ }).waitFor();
  step('a new release replaces the old one, and also opens without a connection');
} catch (error) {
  problems.push(String(error));
  await page?.screenshot({ path: path(`shots/web-${kind}-stuck.png`) }).catch(() => {});
} finally {
  await browser?.close();
  site.close();
  rmSync(dist, { recursive: true, force: true });
}
if (problems.length) console.error(problems.join('\n'));
process.exit(problems.length ? 1 : 0);
