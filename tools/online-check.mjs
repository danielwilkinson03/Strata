/**
 * Plays an online match between two phones against a real copy of the server on this computer: invite, join,
 * both take a turn, lose the connection, and come back. Pictures go to shots/.
 * Usage: npm run online-check
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'strata-'));
const SERVER = 'http://localhost:8788';
process.env.VITE_SERVER_URL = SERVER;

const game = spawn(
  process.execPath,
  [
    path('node_modules/wrangler/bin/wrangler.js'),
    'dev',
    '--port',
    '8788',
    '--var',
    'DEV_AUTH:1',
    '--var',
    'OWNER_EMAIL:ann@dev.invalid',
    '--persist-to',
    data,
  ],
  { cwd: path('packages/server'), stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } },
);
let failed = null;
let browser;
let web;
try {
  for (let i = 0; ; i++) {
    if ((await fetch(`${SERVER}/api/health`).catch(() => null))?.ok) break;
    if (i > 60) throw new Error('The game server did not start');
    await new Promise((done) => setTimeout(done, 500));
  }
  web = await createServer({ root: path('packages/app'), server: { port: 4198 }, logLevel: 'error' });
  await web.listen();
  browser = await chromium.launch();
  const phone = async (name) => {
    const context = await browser.newContext({
      viewport: { width: 427, height: 952 },
      deviceScaleFactor: 3,
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page.on('pageerror', (e) => {
      failed ??= e;
    });
    await page.goto(`${web.resolvedUrls.local[0]}?test&as=${name.toLowerCase()}`);
    return page;
  };
  const goOnline = async (page) => {
    await page.getByRole('button', { name: /^Play with friends/ }).tap();
    await page.getByRole('button', { name: 'Sign in with Google' }).tap();
  };
  const closeMatch = async (page) => {
    await page.getByRole('button', { name: 'More', exact: true }).tap();
    await page.getByRole('button', { name: /^Close match/ }).tap();
  };
  const turnIs = (page, n) => page.getByText(`Turn ${n}/`).waitFor();
  const endTurn = async (page) => {
    await page
      .getByRole('button', { name: /^End turn/ })
      .first()
      .tap();
    // The game checks first while something still needs a decision.
    const anyway = page.getByRole('button', { name: 'End turn anyway' });
    if (await anyway.isVisible()) await anyway.tap();
  };

  const ann = await phone('Ann');
  await ann.getByRole('button', { name: /^Play with friends/ }).tap();
  await ann.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  await ann.screenshot({ path: path('shots/11-sign-in.png') });
  await ann.getByRole('button', { name: 'Sign in with Google' }).tap();
  await ann.getByRole('button', { name: 'New match' }).tap();
  await ann.getByPlaceholder('Player').fill('Ann');
  await ann.getByRole('button', { name: /^Blitz/ }).tap();
  await ann.getByRole('button', { name: 'Create match' }).tap();
  const code = await ann.locator('.code').textContent();

  const ben = await phone('Ben');
  await goOnline(ben);
  await ben.getByText('Ask a friend who already plays').waitFor();
  await ben.screenshot({ path: path('shots/12-stranger.png') });
  // Settings must not scold someone who has no match code yet.
  await ben.getByRole('button', { name: 'Back' }).tap();
  await ben.getByRole('button', { name: /^Settings/ }).tap();
  await ben.getByText('once you have joined a friend’s match').scrollIntoViewIfNeeded();
  await ben.screenshot({ path: path('shots/12-stranger-settings.png') });
  await ben.getByRole('button', { name: 'Close', exact: true }).tap();
  await ben.getByRole('button', { name: /^Play with friends/ }).tap();
  await ben.getByRole('button', { name: 'Join with a code' }).tap();
  await ben.getByLabel('Match code').fill(`Join my Strata match with this code: ${code}\n\nGet the game`);
  await ben.getByPlaceholder('Player').fill('Ben');
  await ben.getByRole('button', { name: 'Join', exact: true }).tap();
  await ann.getByText('Ben').waitFor();
  await ann.screenshot({ path: path('shots/13-lobby.png') });
  const turnOn = ann.getByRole('button', { name: 'Turn on notifications' });
  await turnOn.tap();
  await turnOn.waitFor({ state: 'detached' });
  await ann.getByRole('button', { name: 'Start match' }).tap();
  await Promise.all([turnIs(ann, 1), turnIs(ben, 1)]);

  await endTurn(ann);
  await ann.getByText('Waiting for Ben').waitFor();
  await ann.waitForTimeout(500);
  await ann.screenshot({ path: path('shots/14-waiting.png') });
  // After ending the turn everything can still be read, and nothing can be changed.
  await ann.locator('.research').tap();
  const usable = await ann.locator('.sheet .row:not(:disabled)').count();
  if (usable) throw new Error(`${usable} research choices still work after ending the turn`);
  await ann.getByRole('button', { name: 'Close', exact: true }).tap();
  await endTurn(ben);
  await Promise.all([turnIs(ann, 2), turnIs(ben, 2)]);

  // Ann and Ben write to each other.
  const openChat = (page) => page.getByRole('button', { name: /^Messages/ }).tap();
  const writeTo = async (page, text) => {
    await page.locator('.write textarea').fill(text);
    await page.getByRole('button', { name: 'Send', exact: true }).tap();
    await page.locator('.said[data-mine]', { hasText: text }).waitFor();
  };
  await openChat(ann);
  await writeTo(ann, 'Good luck, everyone!');
  await ann.getByRole('tab', { name: 'Ben' }).tap();
  await writeTo(ann, 'Shall we leave each other in peace until the Bronze Age? I would rather build.');
  await ben.getByRole('button', { name: 'Messages, 2 new' }).waitFor();
  await ben.waitForTimeout(400);
  await ben.screenshot({ path: path('shots/19-chat-waiting.png') });
  await openChat(ben);
  await ben.getByText('Good luck, everyone!').waitFor();
  await ben.getByRole('tab', { name: 'Ann (1)' }).tap();
  await ben.getByText('Shall we leave').tap();
  await ben.getByRole('button', { name: 'Thumbs up' }).tap();
  await writeTo(ben, 'Deal 🤝');
  await writeTo(ben, 'I am going to attack you');
  await ben.locator('.said[data-mine]').last().getByRole('button').tap();
  await ben.waitForTimeout(400);
  await ben.screenshot({ path: path('shots/19-chat.png') });
  await ben.getByRole('button', { name: 'Delete', exact: true }).tap();
  await ben.getByRole('button', { name: 'Delete for everyone' }).tap();
  await ann.getByText('Message deleted').waitFor();
  await ann.getByRole('img', { name: 'Thumbs up from Ben' }).waitFor();
  await ann.waitForTimeout(400);
  await ann.screenshot({ path: path('shots/19-chat-other-side.png') });
  // Muted, Ben is not heard, and learns nothing of it. Unmuted, what he wrote is there.
  await ann.getByRole('button', { name: 'Mute', exact: true }).tap();
  await writeTo(ben, 'Are you there?');
  await ann.waitForTimeout(500);
  if (await ann.getByText('Are you there?').count()) throw new Error('A muted player was heard');
  await ann.getByRole('button', { name: 'Unmute' }).tap();
  await ann.getByText('Are you there?').waitFor();
  await ann.getByRole('button', { name: 'Close', exact: true }).tap();
  await ben.getByRole('button', { name: 'Close', exact: true }).tap();
  // What was read stays read, on any phone. What was typed with no signal is sent once, when it is back.
  await ann.getByRole('button', { name: 'Messages', exact: true }).waitFor();
  await openChat(ann);
  await ann.locator('.write textarea').fill('Typed in a tunnel');
  await ann.context().setOffline(true);
  await ann.getByRole('button', { name: 'Send', exact: true }).tap();
  await ann.waitForTimeout(1000);
  await ann.context().setOffline(false);
  await ben.getByRole('button', { name: 'Messages, 1 new' }).waitFor();
  await ann.locator('.said[data-mine]', { hasText: 'Typed in a tunnel' }).waitFor();
  if ((await ann.getByText('Typed in a tunnel').count()) !== 1) throw new Error('A message was shown twice');
  await ann.getByRole('button', { name: 'Close', exact: true }).tap();
  // Writing is possible from the list of rivals too.
  await ben.getByRole('button', { name: 'Rivals', exact: true }).tap();
  await ben.getByRole('button', { name: 'Write to Ann' }).tap();
  await ben.getByRole('tab', { name: 'Ann', selected: true }).waitFor();
  await ben.getByRole('button', { name: 'Close', exact: true }).tap();

  // Ann loses signal while Ben plays, taps "End turn" with no signal, and must still land on turn 3.
  await ann.context().setOffline(true);
  await endTurn(ben);
  await endTurn(ann);
  await ann.waitForTimeout(1500);
  await ann.context().setOffline(false);
  await Promise.all([turnIs(ann, 3), turnIs(ben, 3)]);

  await ann.reload();
  await ann.getByRole('button', { name: /^Play with friends/ }).tap();
  await ann.getByRole('button', { name: /Ann, Ben/ }).waitFor();
  await ann.screenshot({ path: path('shots/15-matches.png') });
  await ann.getByRole('button', { name: /Ann, Ben/ }).tap();
  await turnIs(ann, 3);

  // Notifications: news about the match brings Ann straight to it, tapped on the phone or inside the app.
  const news = (detail) =>
    ann.evaluate((d) => window.dispatchEvent(new CustomEvent('strata-note', { detail: d })), {
      match: code,
      title: 'Turn 3: your move',
      ...detail,
    });
  await closeMatch(ann);
  await news({ tapped: true });
  await turnIs(ann, 3);
  await news({ tapped: false });
  await ann.waitForTimeout(300);
  if (await ann.locator('.news-bar').count()) throw new Error('A match announced itself while it was open');
  // One about messages opens them, also when the match is already on screen.
  await news({ tapped: true, chat: true });
  await ann.getByRole('dialog', { name: 'Messages' }).waitFor();
  await ann.getByRole('button', { name: 'Close', exact: true }).tap();
  await closeMatch(ann);
  await ann.getByRole('button', { name: 'Notifications', exact: true }).tap();
  await ann.getByRole('button', { name: 'Remind me after 3 hours' }).tap();
  await ann.getByRole('button', { name: 'Remind me after 4 hours' }).tap();
  await ann.getByText('After 1, 4, 6, 9 and 11 hours').waitFor();
  await news({ tapped: false });
  await ann.locator('.news-bar').waitFor();
  await ann.waitForTimeout(400);
  await ann.screenshot({ path: path('shots/18-notifications.png') });
  await ann.locator('.news-bar').tap();
  await turnIs(ann, 3);
  // The same choices are in Settings, during a match too, and were kept by the server.
  await ann.getByRole('button', { name: 'More', exact: true }).tap();
  await ann.getByRole('button', { name: /^Settings/ }).tap();
  await ann.getByText('After 1, 4, 6, 9 and 11 hours').scrollIntoViewIfNeeded();
  await ann.waitForTimeout(400);
  await ann.screenshot({ path: path('shots/18-notification-settings.png') });
  await ann.getByRole('switch', { name: /^Reminders/ }).tap();
  await ann.getByText('You only hear when a turn starts').waitFor();
  await ann.getByRole('button', { name: 'Close', exact: true }).tap();

  // Ben leaves, so Ann no longer waits for him. Then he comes back.
  await closeMatch(ben);
  await ben.getByRole('button', { name: 'Leave match' }).tap();
  await ben.getByRole('button', { name: 'Leave', exact: true }).tap();
  await ben.getByText('A bot is playing for you').waitFor();
  // Another phone of his that still has the match open says so, and offers the way back.
  const other = await phone('Ben');
  await goOnline(other);
  await other.getByRole('button', { name: /Ann, Ben/ }).tap();
  await turnIs(other, 3);
  await ben.reload();
  await ben.getByRole('button', { name: /^Play with friends/ }).tap();
  await ben.getByRole('button', { name: 'Leave match' }).tap();
  await ben.getByRole('button', { name: 'Leave', exact: true }).tap();
  await other.getByText('You left this match').waitFor();
  await other.waitForTimeout(400);
  await other.screenshot({ path: path('shots/17-come-back.png') });
  await endTurn(ann);
  await turnIs(ann, 4);
  await ben.getByRole('button', { name: /Ann, Ben/ }).tap();
  await turnIs(ben, 4);

  // Ann removes Ben from the friends list, which shuts him out while he is looking at the match.
  await closeMatch(ann);
  // Every answer after the first is slow. One that arrives late must not cancel what Ann is doing.
  let answers = 0;
  await ann.route('**/api/people?*', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    if (answers++) await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  await ann.getByRole('button', { name: 'Friends list' }).tap();
  await ann.getByText('Ben').first().waitFor();
  await ann.getByRole('button', { name: 'Remove', exact: true }).tap();
  await ann.waitForTimeout(1000);
  await ann.screenshot({ path: path('shots/16-friends.png') });
  await ann.getByRole('button', { name: 'Remove Ben' }).tap();
  await ann.getByRole('button', { name: 'Let back in' }).waitFor();
  await ben.getByText('You need a match code from a friend').waitFor();
  console.log(
    'Two phones created, joined and played an online match, including messages, a lost connection, leaving, coming back and being removed.',
  );
} catch (error) {
  const pages = browser?.contexts().flatMap((c) => c.pages()) ?? [];
  for (const [i, page] of pages.entries()) await page.screenshot({ path: path(`shots/stuck-${i}.png`) });
  failed ??= error;
} finally {
  await browser?.close();
  await web?.close();
  game.kill();
  await new Promise((done) => setTimeout(done, 500));
  rmSync(data, { recursive: true, force: true });
}
if (failed) console.error(failed);
process.exit(failed ? 1 : 0);
