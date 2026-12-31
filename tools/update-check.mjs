/**
 * Proves that a new version of the Android app installs over the one friends have, and that nothing on the phone is
 * lost: on a virtual phone that is already running, it installs the old app, changes a setting, plays a practice
 * match, installs the new app over it and plays on. Both must be the finished, signed apps, exactly as downloaded.
 * So it can only look at the screen and tap, like a person. Pictures go to shots/.
 * GitHub runs it from .github/workflows/build.yml before any version is released.
 * Usage: npm run update-check -- <the old app> <the new app>
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { adb, pause, screen, until } from './phone.mjs';

const [before, after] = process.argv.slice(2);
const PKG = 'io.github.danielwilkinson03.strata';
/** Stands in for what Google's sign-in keeps on the phone, because no real account can sign in here. */
const KEPT = `/data/data/${PKG}/shared_prefs/update-check.xml`;
const shots = fileURLToPath(new URL('../shots/', import.meta.url));
mkdirSync(shots, { recursive: true });
const shot = (name) =>
  writeFileSync(
    `${shots}update-${name}.png`,
    execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }),
  );
const words = (n) => n.text || n.about;
const find = (text) => screen().findLast((n) => text.test(words(n)));
/** A quarter of what the phone has, because it draws the 3D map without a graphics chip. */
const [width, height] = [360, 780];
const see = (what, text, seconds = 180) => until(what, () => find(text), seconds);
const touch = ({ x, y }) => adb('shell', 'input', 'tap', String(x), String(y));
const tap = async (what, text) => touch(await see(what, text));
/**
 * Scrolls down, and then up again, until it is on screen, clear of the edges and lying still: a tap while it glides
 * only stops it.
 */
const scrollTo = (what, text) => {
  let last = null;
  let looks = 0;
  let swipes = 0;
  return until(
    what,
    () => {
      const now = screen();
      const found = now.findLast((n) => text.test(words(n)));
      if (found && found.y > height * 0.1 && found.y < height * 0.96) {
        if (last === found.y) return found;
        last = found.y;
        return null;
      }
      last = null;
      // The page may still be sliding in.
      if (looks++ < 2) return null;
      // A finger that comes down on a slider moves it, so start clear of those.
      const sliders = now.filter((n) => /\D \d+%$/.test(words(n)));
      const clear = (y) => sliders.every((n) => Math.abs(n.y - y) > height * 0.03);
      const start = (most) => [...Array(15).keys()].map((n) => height * (most - n / 100)).find(clear);
      const [low, high] = [start(0.75), start(0.42)];
      const up = Math.floor(swipes++ / 25) % 2 === 1;
      const [x, from, to] = [width / 2, up ? high : low, up ? low : high].map((n) => String(Math.round(n)));
      // Slowly, or it would glide on past what is looked for.
      adb('shell', 'input', 'swipe', x, from, x, to, '1000');
      return null;
    },
    300,
  );
};
const open = () => adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`);
const about = () => {
  const text = adb('shell', 'dumpsys', 'package', PKG);
  const value = (name) => new RegExp(`${name}=(.*?)(?: minSdk.*)?$`, 'm').exec(text)?.[1].trim();
  return {
    code: Number(value('versionCode')),
    name: value('versionName'),
    installed: value('firstInstallTime'),
  };
};
/** The slider for the music, which also says how loud it is. */
const MUSIC = /Music \d+%$/;
/**
 * Ends turns until this one has begun, or a later one, because a slow phone can be ahead of what was last read. Says
 * which it is. Tips, rulers and events can step in front, or a tap can land on the map. Whatever it is, one tap moves on.
 */
const endTurn = (turn) => {
  let last = '';
  let tapped = { place: '', at: 0 };
  return until(
    `turn ${turn} has begun`,
    () => {
      const now = screen();
      const has = (text) => now.findLast((n) => text.test(words(n)));
      const next = has(/^(Got it|Continue|End turn anyway|Cancel)$/);
      const at = Number(/Turn (\d+)( |$)/.exec(words(has(/Turn \d+( |$)/) ?? { text: ' ' }))?.[1]);
      if (!next && at >= turn) return at;
      const button = next ?? has(/^End turn/);
      // Buttons move while cards open and close, so only tap one that is where it was a moment ago. The screen can lag
      // behind for seconds, and a second tap would close what the first one opens, so give each tap time.
      const place = button ? `${words(button)} ${button.x} ${button.y}` : '';
      if (place && place === last && (place !== tapped.place || Date.now() - tapped.at > 25_000)) {
        console.log(`     Tapping "${words(button)}"`);
        touch(button);
        tapped = { place, at: Date.now() };
      }
      last = place;
      return false;
    },
    600,
  );
};

let failed = false;
try {
  await until('the phone takes orders', () => {
    try {
      adb('root');
      return adb('shell', 'id').includes('uid=0');
    } catch {
      return false;
    }
  });
  await until('the phone has calmed down', () => screen().length > 0, 240);

  // The virtual phones made for tests have drawing switched off, and then the map stands still.
  adb('shell', 'setprop', 'debug.hwui.drawing_enabled', '1');
  adb('shell', 'wm', 'size', `${width}x${height}`);
  adb('shell', 'wm', 'density', '140');

  adb('install', before);
  const old = about();
  console.log(`     The old app is ${old.name} (${old.code})`);
  open();
  await tap('the main menu of the old app', /^Settings$/);
  // Without a graphics chip the phone needs everything that spares it. It can only read a screen that holds still.
  await scrollTo('less movement', /^Less movement/).then(touch);
  await scrollTo('lighter graphics', /^Lighter graphics/).then(touch);
  const slider = await scrollTo('a setting', MUSIC);
  const usual = words(slider);
  touch({ x: Math.round(width * 0.25), y: slider.y });
  const chosen = words(
    await until('the setting has changed', () => {
      const now = find(MUSIC);
      return now && words(now) !== usual && now;
    }),
  );
  console.log(`     It was "${usual}" and is now "${chosen}"`);
  // The screen reader used here does not see the card that asks, nor would tips add anything.
  await scrollTo('no question before ending a turn', /^Check before ending early/).then(touch);
  await scrollTo('no tips', /^Tips/).then(touch);
  shot('0-old-settings');
  await tap('closing the settings', /^Close$/);
  await tap('a new practice match', /^New practice match/);
  await scrollTo('the start button', /^Start$/).then(touch);
  await endTurn(2);
  // A tap that is still on its way may end one more.
  await pause(15_000);
  const turn = await endTurn(2);
  console.log(`     It is on turn ${turn}`);
  shot('1-old');
  adb('shell', 'am', 'force-stop', PKG);
  const owner = adb('shell', 'stat', '-c', '%u:%g', `/data/data/${PKG}`).trim();
  adb(
    'shell',
    `mkdir -p ${KEPT.replace(/\/[^/]*$/, '')} && echo kept > ${KEPT} && chown -R ${owner} ${KEPT.replace(/\/[^/]*$/, '')}`,
  );

  // Exactly what tapping the downloaded file does. Android refuses it if the key differs or the number is not higher.
  adb('install', '-r', after);
  const now = about();
  console.log(`     The new app is ${now.name} (${now.code})`);
  if (now.code <= old.code) throw new Error('The new app does not have a higher number');
  if (now.installed !== old.installed) throw new Error('Android took it for another app');
  if (adb('shell', 'cat', KEPT).trim() !== 'kept') throw new Error('What the app kept on the phone is gone');
  console.log('ok   it installs over the old one, and the phone kept its files');

  open();
  await see(
    'the practice match is still there, on the same turn',
    new RegExp(`^Continue practice.*turn ${turn}\\b`, 'i'),
  );
  shot('2-new-menu');
  await tap('the settings of the new app', /^Settings$/);
  const found = words(await scrollTo('the same setting', MUSIC));
  if (found !== chosen) throw new Error(`The setting was "${chosen}" and is now "${found}"`);
  await scrollTo('which version it is', new RegExp(`^Strata ${now.name.replaceAll('.', '\\.')}$`));
  shot('3-new-settings');
  await tap('closing the settings', /^Close$/);
  await tap('opening the match', /^Continue practice/);
  await endTurn(turn + 1);
  await pause(2000);
  shot('4-new-match');
} catch (error) {
  failed = true;
  console.error(error);
  try {
    shot('failed');
    console.log(
      screen()
        .flatMap((n) => (words(n) ? [`${words(n)} @${n.x},${n.y}`] : []))
        .join(' | '),
    );
    // Why Android closed an app, and what the app itself last said.
    console.log(adb('logcat', '-d', '-b', 'crash').split('\n').slice(-60).join('\n'));
    console.log(
      adb('logcat', '-d', '-b', 'events', '-s', 'am_crash', 'am_proc_died', 'am_kill', 'am_low_memory'),
    );
    console.log(adb('logcat', '-d', '-s', 'Capacitor/Console', 'chromium').split('\n').slice(-40).join('\n'));
  } catch {
    // The phone itself is gone.
  }
}
process.exit(failed ? 1 : 0);
