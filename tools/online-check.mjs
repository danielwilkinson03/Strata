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
  await ann.getByPlaceholder('Player').fill('Ann');
  await ann.getByRole('button', { name: /^Blitz/ }).tap();
  await ann.getByRole('button', { name: 'Create match' }).tap();
  const code = await ann.locator('.code').textContent();

  const ben = await phone('Ben');
  await ben.getByRole('button', { name: 'Join with a code' }).tap();
  await ben.getByLabel('Match code').fill(code);
  await ben.getByPlaceholder('Player').fill('Ben');
  await ben.getByRole('button', { name: 'Join', exact: true }).tap();
  await ann.getByText('Ben').waitFor();
  await ann.screenshot({ path: path('shots/11-lobby.png') });
  await ann.getByRole('button', { name: 'Start match' }).tap();
  await Promise.all([turnIs(ann, 1), turnIs(ben, 1)]);

  await endTurn(ann);
  await ann.getByText('Waiting for Ben').waitFor();
  await ann.waitForTimeout(500);
  await ann.screenshot({ path: path('shots/12-waiting.png') });
  // After ending the turn everything can still be read, and nothing can be changed.
  await ann.locator('.research').tap();
  const usable = await ann.locator('.sheet .row:not(:disabled)').count();
  if (usable) throw new Error(`${usable} research choices still work after ending the turn`);
  await ann.getByRole('button', { name: 'Close', exact: true }).tap();
  await endTurn(ben);
  await Promise.all([turnIs(ann, 2), turnIs(ben, 2)]);

  // Ann loses signal while Ben plays, taps "End turn" with no signal, and must still land on turn 3.
  await ann.context().setOffline(true);
  await endTurn(ben);
  await endTurn(ann);
  await ann.waitForTimeout(1500);
  await ann.context().setOffline(false);
  await Promise.all([turnIs(ann, 3), turnIs(ben, 3)]);

  await ann.reload();
  await ann.getByRole('button', { name: /Ann, Ben/ }).tap();
  await turnIs(ann, 3);
  console.log('Two phones created, joined and played an online match, including a lost connection.');
} catch (error) {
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
