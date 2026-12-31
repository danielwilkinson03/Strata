/** Reads and taps the screen of a virtual Android phone. For tools/widget-check.mjs and tools/update-check.mjs. */
import { execFileSync } from 'node:child_process';

const run = (args) =>
  execFileSync('adb', args, { maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'], timeout: 180_000 });
/** The connection to a virtual phone can drop for a moment. Then the order never arrived, so it is given again. */
export function adb(...args) {
  for (let tries = 0; ; tries++) {
    try {
      return run(args).toString();
    } catch (error) {
      if (tries >= 3 || !/device offline|no devices|device .*not found/.test(`${error.stderr}`)) throw error;
      console.log('     The connection to the phone dropped, so connecting again');
      for (const again of [['reconnect', 'offline'], ['wait-for-device']]) {
        try {
          run(again);
        } catch {
          // The next try tells.
        }
      }
    }
  }
}
export const pause = (ms) => new Promise((done) => setTimeout(done, ms));

export async function until(what, look, seconds = 60) {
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
export function screen() {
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
      about: / content-desc="([^"]*)"/.exec(node)?.[1] ?? '',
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
export const see = (what, text, seconds) =>
  until(what, () => screen().findLast((n) => text.test(n.text)), seconds);
export async function tap(what, text) {
  const { x, y } = await see(what, text);
  adb('shell', 'input', 'tap', String(x), String(y));
}
