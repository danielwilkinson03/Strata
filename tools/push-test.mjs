import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { _android } = createRequire(import.meta.url)('playwright');
const PKG = 'io.github.danielwilkinson03.strata';
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1e8 }).toString();
const pause = (ms) => new Promise((d) => setTimeout(d, ms));
mkdirSync('shots', { recursive: true });
const shot = (n) =>
  writeFileSync(`shots/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
const until = async (what, f, s = 60) => {
  for (let i = 0; i < s; i++) {
    const v = await f();
    if (v) return (console.log(`ok   ${what} (${i}s)`), v);
    await pause(1000);
  }
  shot('stuck');
  throw new Error(`Timed out: ${what}`);
};
const notes = () =>
  [
    ...adb('shell', 'dumpsys', 'notification', '--noredact').matchAll(/android\.title=String \(([^)]*)\)/g),
  ].map((m) => m[1]);
const tapText = async (re, s = 30) =>
  until(
    `tap ${re}`,
    () => {
      try {
        adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
      } catch {
        return false;
      }
      const xml = adb('shell', 'cat', '/sdcard/ui.xml');
      for (const n of xml.match(/<node [^>]*>/g) ?? []) {
        if (!re.test(/ text="([^"]*)"/.exec(n)?.[1] ?? '')) continue;
        const [, a, b, c, d] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(n);
        adb('shell', 'input', 'tap', String((+a + +c) >> 1), String((+b + +d) >> 1));
        return true;
      }
      return false;
    },
    s,
  );
const server = spawn(
  'npx',
  ['wrangler', 'dev', '--port', '8787', '--var', 'DEV_AUTH:1', '--var', 'OWNER_EMAIL:ann@dev.invalid'],
  { cwd: 'packages/server', stdio: ['ignore', 'pipe', 'pipe'], detached: true },
);
const log = (d) => {
  for (const l of d.toString().split('\n'))
    if (/fail|error|refus|not send|unreach/i.test(l) && !/PRIVATE|private_key/.test(l))
      console.log('server:', l.slice(0, 300));
};
server.stdout.on('data', log);
server.stderr.on('data', log);
const api = async (path, body) =>
  (
    await fetch(`http://localhost:8787/api${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer dev.ann' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  ).json();
const confirm = (id, turn) =>
  api(`/matches/${id}/act`, { id: `confirm-turn-${turn}`, turn, action: { type: 'confirm' } });
let code = 0;
try {
  await until('server up', () =>
    fetch('http://localhost:8787/api/health').then(
      (r) => r.ok,
      () => false,
    ),
  );
  adb('install', '-r', 'packages/app/android/app/build/outputs/apk/debug/app-debug.apk');
  adb('reverse', 'tcp:8787', 'tcp:8787');
  const [device] = await _android.devices();
  const open = () => adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
  open();
  let page = await (await device.webView({ pkg: PKG })).page();
  await page.goto('https://localhost/?as=ann');
  await page.getByRole('button', { name: /^Play with friends/ }).click();
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'New match' }).click();
  await page.getByPlaceholder('Player').fill('Ann');
  await page.getByRole('button', { name: /^Blitz/ }).click();
  await page.getByRole('button', { name: 'Create match' }).click();
  const id = await page.locator('.code').textContent();
  await api('/alerts', { quiet: null });
  await page.getByRole('button', { name: 'Turn on notifications' }).click();
  await tapText(/^Allow$/);
  await page
    .getByRole('button', { name: 'Turn on notifications' })
    .waitFor({ state: 'detached', timeout: 40000 });
  if (await page.locator('.offer .error').count()) throw new Error('Signing the phone up failed');
  console.log('ok   phone signed up');
  await pause(1000);
  await page.getByRole('button', { name: 'Start match' }).click();
  await page.getByText('Turn 1/').waitFor();
  await pause(6000);
  shot('1-in-app');
  console.log(
    'while playing, phone shows:',
    notes().filter((t) => /Turn/.test(t)),
  );
  adb('shell', 'input', 'keyevent', 'HOME');
  await pause(1500);
  await confirm(id, 1);
  await until('turn 2 notification arrives', () => notes().includes('Turn 2: your move'));
  await confirm(id, 2);
  await until(
    'turn 3 replaces it',
    () => notes().includes('Turn 3: your move') && !notes().includes('Turn 2: your move'),
  );
  adb('shell', 'cmd', 'statusbar', 'expand-notifications');
  await pause(2000);
  shot('2-shade');
  await tapText(/Turn 3: your move/);
  await page.getByText('Turn 3/').waitFor();
  await pause(1500);
  shot('3-opened');
  await until('opening the match clears it', () => !notes().some((t) => /your move/.test(t)), 15);
  await api('/alerts', { test: true });
  adb('shell', 'input', 'keyevent', 'HOME');
  await until('test notification', () => notes().includes('Notifications work'));
  // App closed by Android: still arrives, and tapping starts it on the match.
  await pause(1000);
  adb('shell', 'am', 'kill', PKG);
  await pause(2000);
  console.log('running after kill:', JSON.stringify(adb('shell', `pidof ${PKG} || true`).trim()));
  await confirm(id, 3);
  await until('arrives with the app closed', () => notes().includes('Turn 4: your move'));
  adb('shell', 'cmd', 'statusbar', 'expand-notifications');
  await pause(2000);
  shot('4-shade-closed');
  await tapText(/Turn 4: your move/);
  await pause(8000);
  shot('5-cold-start');
  page = await (await device.webView({ pkg: PKG })).page();
  console.log('cold start shows:', JSON.stringify((await page.locator('#root').innerText()).slice(0, 200)));
  // Signing out stops them.
  await page.goto('https://localhost/?as=ann');
  await page.getByRole('button', { name: /^Play with friends/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  adb('shell', 'cmd', 'notification', 'cancel_all');
  adb('shell', 'input', 'keyevent', 'HOME');
  await confirm(id, 4);
  await pause(15000);
  if (notes().includes('Turn 5: your move')) throw new Error('Still notified after signing out');
  console.log('ok   silent after signing out');
} catch (e) {
  console.error(e);
  try {
    shot('failed');
    console.log(
      adb('logcat', '-d', '-s', 'FirebaseMessaging', 'Capacitor/Console', 'AndroidRuntime')
        .split('\n')
        .slice(-40)
        .join('\n')
        .replace(/[\w-]{22}/g, '***'),
    );
  } catch {}
  code = 1;
}
try {
  process.kill(-server.pid);
} catch {}
process.exit(code);
