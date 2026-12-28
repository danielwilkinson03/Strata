/**
 * Tries the Android home screen widget on a virtual phone that is already running, against a real copy of the server:
 * adding it, a new turn, time running out, tapping it and signing out. Pictures go to shots/.
 * GitHub runs it from .github/workflows/android-widget.yml, which also shows how to build the app for it.
 * Usage: npm run widget-check -- <the test build of the app>
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { _android } = createRequire(import.meta.url)('playwright');
const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const PKG = 'io.github.danielwilkinson03.strata';
const SERVER = 'http://localhost:8787';
const adb = (...args) =>
  execFileSync('adb', args, { maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
mkdirSync(path('shots'), { recursive: true });
const shot = (name) =>
  writeFileSync(
    path(`shots/widget-${name}.png`),
    execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }),
  );

async function until(what, look, seconds = 60) {
  const start = Date.now();
  while (Date.now() - start < seconds * 1000) {
    const found = await look();
    if (found) {
      console.log(`ok   ${what} (${Math.round((Date.now() - start) / 1000)} s)`);
      return found;
    }
    await pause(500);
  }
  throw new Error(`This did not happen: ${what}`);
}
/** Everything with words on the screen, and where it is. */
function screen() {
  let xml;
  try {
    xml = adb(
      'shell',
      'rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml > /dev/null && cat /sdcard/ui.xml',
    );
  } catch {
    // The screen was still moving.
    return [];
  }
  const nodes = [...xml.matchAll(/<node [^>]*>/g)].map(([node]) => {
    const [x1, y1, x2, y2] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node).slice(1).map(Number);
    return {
      text: / text="([^"]*)"/.exec(node)?.[1] ?? '',
      id: / resource-id="([^"]*)"/.exec(node)?.[1] ?? '',
      x: (x1 + x2) >> 1,
      y: (y1 + y2) >> 1,
    };
  });
  // A phone without a graphics chip can be so slow that Android asks whether to close an app. A person would wait.
  const stuck = nodes.find((n) => /isn.t responding$/.test(n.text));
  const wait = stuck && nodes.find((n) => n.text === 'Wait');
  if (!wait) return nodes;
  console.log(`slow ${stuck.text}, so waiting. ${whyStuck()}`);
  adb('shell', 'input', 'tap', String(wait.x), String(wait.y));
  return [];
}
/** What Android noted when an app last stopped answering. */
const whyStuck = () => adb('logcat', '-d', '-b', 'events', '-s', 'am_anr').trim().split('\n').at(-1);
/** The last one with these words, because a button comes after the title above it. */
const see = (what, text, seconds) => until(what, () => screen().findLast((n) => text.test(n.text)), seconds);
async function tap(what, text) {
  const { x, y } = await see(what, text);
  adb('shell', 'input', 'tap', String(x), String(y));
}
const home = () => adb('shell', 'input', 'keyevent', 'HOME');
/** What Google's service does when a notification arrives. The phone only accepts it from Google, or from its root. */
const push = () =>
  adb(
    'shell',
    'am',
    'broadcast',
    '-a',
    'com.google.android.c2dm.intent.RECEIVE',
    '-n',
    `${PKG}/.PushReceiver`,
  );

const server = spawn(
  process.execPath,
  [
    path('node_modules/wrangler/bin/wrangler.js'),
    'dev',
    '--port',
    '8787',
    '--var',
    'DEV_AUTH:1',
    '--var',
    'OWNER_EMAIL:ann@dev.invalid',
    '--persist-to',
    mkdtempSync(join(tmpdir(), 'strata-')),
  ],
  { cwd: path('packages/server'), stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } },
);
async function ask(who, where, body) {
  const response = await fetch(`${SERVER}/api${where}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer dev.${who}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`The server refused ${where}: ${data.error}`);
  return data;
}

let failed = false;
try {
  await until('the server is up', () =>
    fetch(`${SERVER}/api/health`).then(
      (r) => r.ok,
      () => false,
    ),
  );
  const { update } = await ask('ann', '/matches', { name: 'Ann', speed: 'blitz' });
  const { id } = update;
  await ask('ben', `/matches/${id}/join`, { name: 'Ben' });
  await ask('ann', `/matches/${id}/start`, {});
  const confirm = (who, turn) =>
    ask(who, `/matches/${id}/act`, { id: `confirm-${who}-${turn}`, turn, action: { type: 'confirm' } });

  // A phone that has just started drops its connection a few times.
  await until('the phone takes orders', () => {
    try {
      adb('root');
      return adb('shell', 'id').includes('uid=0');
    } catch {
      return false;
    }
  });
  // It is busy for a while after starting, and its screen cannot be read until it calms down.
  await until('the phone has calmed down', () => screen().some((n) => n.text), 240);
  adb('install', '-r', process.argv[2]);
  adb('reverse', 'tcp:8787', 'tcp:8787');

  adb('shell', 'am', 'start', '-n', `${PKG}/.WidgetGallery`);
  await see('the gallery of sizes', /^Turn 42/);
  shot('1-sizes');

  adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
  const [device] = await _android.devices();
  /** The app itself. Leaving a map that is still being drawn can take this phone more than half a minute. */
  const inside = async () => {
    const page = await (await device.webView({ pkg: PKG })).page();
    page.setDefaultTimeout(120_000);
    return page;
  };
  const page = await inside();
  await page.goto('https://localhost/?as=ann');
  await page.getByRole('button', { name: /^Play with friends/ }).click();
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await page.getByRole('button', { name: 'Add the widget' }).click();
  const add = /^add (to home screen|automatically)$/i;
  await see('the phone asks whether to add it', add);
  await pause(3000);
  shot('2-asked');
  await tap('saying yes', add);
  await page.getByRole('button', { name: 'Add the widget' }).waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Back' }).click();
  home();
  await see('the widget says it is your move', /^Your move$/);
  await see('and in which match', /^Turn 1 · Ben$/);
  const clock = () => screen().find((n) => n.id.endsWith('widget_clock'))?.text;
  const first = await until('the time left', clock);
  if (!/^(11:5\d|12:00):\d\d$/.test(first)) throw new Error(`The clock shows ${first}`);
  await until('the clock runs', () => clock() !== first);
  shot('3-your-move');

  await confirm('ann', 1);
  push();
  await see('it says who is still playing', /^Waiting for Ben$/);
  const shown = () => screen().filter((n) => n.id.endsWith('widget_status')).length;
  if (shown() !== 1) throw new Error('The old state is still there beside the new one');
  shot('4-waiting');

  adb('shell', 'am', 'kill', PKG);
  await confirm('ben', 1);
  push();
  await see('a new turn shows while the app is closed', /^Turn 2 · Ben$/);

  // A match night, so that a turn runs out within minutes. No notification arrives this time.
  const night = async (who, change) => ask(who, `/matches/${id}/night`, { id: `night-${who}`, change });
  const { update: asked } = await night('ann', { do: 'propose', minutes: 2 });
  await night('ben', { do: 'agree', night: asked.night.id });
  push();
  await until('the clock changes for a match night', () => /^0?[01]:\d\d$/.test(clock() ?? ''));
  // Android chooses when the widget may look, so turn 3 can be over by then as well.
  await see('when time runs out, it finds the next turn by itself', /^Turn ([3-9]|\d\d) · Ben$/, 420);

  shot('5-next-turn');

  adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
  const again = await inside();
  await again.goto('https://localhost/?as=ann');
  await again.getByRole('button', { name: /^Play with friends/ }).waitFor();
  home();
  await tap('tapping the match', /^Turn \d+ · Ben$/);
  await again.getByText(/^Turn \d+ of/).waitFor();
  console.log('ok   opens it in the app');
  shot('6-opened');

  await again.goto('https://localhost/?as=ann');
  await again.getByRole('button', { name: /^Play with friends/ }).click();
  await again.getByRole('button', { name: 'Sign out' }).click();
  await again.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  home();
  await see('signing out empties it', /^Open Strata and sign in/);
  shot('7-signed-out');
} catch (error) {
  failed = true;
  console.error(error);
  try {
    shot('failed');
    console.log(
      screen()
        .flatMap((n) => (n.text ? [n.text] : []))
        .join(' | '),
    );
    console.log(
      adb('logcat', '-d', '-s', 'Strata', 'AndroidRuntime', 'Capacitor/Console')
        .split('\n')
        .slice(-40)
        .join('\n'),
    );
  } catch {
    // The phone itself is gone.
  }
} finally {
  server.kill();
}
process.exit(failed ? 1 : 0);
