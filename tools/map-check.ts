/**
 * Puts a staged match into the built app at the Pixel 9 Pro's size, turns on every map view, and makes, changes,
 * shows and removes marks by tapping. Then it does the same with a late match in which the sea has risen.
 * Pictures go to shots/. Usage: npm run build && npm run map-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { disc, type GameState, neighbours, nextStep, runStep, serialize, type View } from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';
import { need, stageMatch } from './stage.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

/** Which map to begin with, to try the check on another one: `npm run map-check -- 50`. */
const SEED = Number(process.argv[2] ?? 33);

function stage(s: GameState): GameState {
  const [me, ally, enemy] = s.players as [
    GameState['players'][0],
    GameState['players'][0],
    GameState['players'][0],
  ];
  Object.assign(me, { kind: 'human', name: 'Ann' });
  Object.assign(ally, { kind: 'human', name: 'Ben' });
  me.techs = [...new Set([...me.techs, 'currency' as const, 'compass' as const])];
  for (const p of s.players) p.met = s.players.map((o) => o.seat).filter((o) => o !== p.seat);
  s.wars = { '0-2': s.turn - 2 };
  s.pacts = [{ kind: 'alliance', pair: [0, ally.seat], since: s.turn - 9 }];
  me.proposals = {};
  const home = need(
    Object.values(s.cities).find((c) => c.owner === 0 && c.capital),
    'a capital',
  );
  // One city still has to choose a partner.
  home.trade = home.route = null;
  // An enemy close to home, and a mark from the ally beside them.
  const free = disc(s.grid, home.at, 3).filter(
    (i) =>
      !neighbours(s.grid, home.at).includes(i) &&
      ['grassland', 'plains', 'desert'].includes(s.tiles[i]!.t) &&
      !Object.values(s.units).some((u) => u.at === i) &&
      !Object.values(s.cities).some((c) => c.at === i),
  );
  need(free.length >= 3, 'open land around the capital');
  const soldiers = Object.values(s.units).filter(
    (u) => u.owner === enemy.seat && u.type !== 'settler' && u.type !== 'worker',
  );
  need(soldiers.length > 0, 'an enemy with soldiers');
  soldiers.slice(0, 2).forEach((u, n) => {
    u.at = free[n * 2]!;
  });
  ally.pins = [{ at: free[1]!, kind: 'attack', note: 'Strike here together', to: [0] }];
  return s;
}

/** A late match, just after the sea took low land for the second time, and the flooded tile to look at. */
function drowned(s: GameState, rng: () => number): { sunk: GameState; wet: number } {
  Object.assign(s.climate!, { warmth: 2.1, sea: 1, rises: s.turn });
  const home = need(
    Object.values(s.cities).find((c) => c.owner === 0 && c.capital),
    'a capital',
  );
  for (const b of ['factory', 'data-centre', 'power-station', 'oil-power-station'] as const)
    if (!home.buildings.includes(b)) home.buildings.push(b);
  const { turn } = s;
  while (s.turn === turn && !s.ending) runStep(s, nextStep(s)!, rng);
  need(!s.ending && s.players[0]!.alive, 'a match that goes on');
  const wet = need(
    disc(s.grid, home.at, 3).find(
      (i) => s.tiles[i]!.fl && s.tiles[i]!.o === 0 && !Object.values(s.units).some((u) => u.at === i),
    ),
    'low land near the capital',
  );
  Object.assign(s.players[0]!, { kind: 'human', name: 'Ann', proposals: {} });
  return { sunk: s, wet };
}

const scene = stageMatch(SEED, () => 60, stage);
const { sunk, wet } = stageMatch(SEED, () => 110, drowned);
const capital = Object.values(scene.cities).find((c) => c.owner === 0 && c.capital)!;
const foe = disc(scene.grid, capital.at, 3).find((i) =>
  Object.values(scene.units).some((u) => u.owner === 2 && u.at === i),
)!;
const meta = {
  version: 1,
  id: 'practice',
  status: 'playing',
  speed: 'quick',
  seats: [
    { uid: 'me', name: 'Ann', civ: scene.players[0]!.civ },
    { uid: 'ben', name: 'Ben', civ: scene.players[1]!.civ },
  ],
  deadline: null,
  active: true,
  idleTurns: 0,
};
const saved = JSON.stringify({ meta: JSON.stringify(meta), state: serialize(scene) });

const server = await preview({ root: path('packages/app'), preview: { port: 4196 } });
const browser = await chromium.launch();
const problems: string[] = [];
try {
  const page = await browser.newPage({
    viewport: { width: 427, height: 952 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  });
  page.setDefaultTimeout(15_000);
  page.on('pageerror', (e: Error) => problems.push(e.message));
  page.on(
    'console',
    (m: { type(): string; text(): string }) => m.type() === 'error' && problems.push(m.text()),
  );
  const shot = async (name: string) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${path('shots')}/${name}.png` });
  };
  const button = (name: string | RegExp) => page.getByRole('button', { name }).first();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const view = (): Promise<View> => page.evaluate(() => (globalThis as any).strataTest.view());
  const mine = async () => (await view()).pins.filter((p) => p.by === 0);
  const until = async (what: string, test: () => Promise<boolean>) => {
    for (let i = 0; i < 50; i++) {
      if (await test()) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`Never happened: ${what}`);
  };
  const openMap = () => page.locator('.views').tap();

  const url = server.resolvedUrls!.local[0]!;
  await page.goto(url);
  await page.evaluate((all: string) => localStorage.setItem('strata.practice.practice', all), saved);
  const tips = JSON.stringify(TIPS.map((t) => t.id));
  await page.evaluate((all: string) => localStorage.setItem('strata.tips', all), tips);
  await page.goto(`${url}?test&seed=5`);
  await button(/^Continue practice/).tap();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  await page.waitForFunction(() => (globalThis as any).strataTest?.view().turn);
  await page.waitForTimeout(1500);
  for (const close of ['Close', 'Close news', 'Deselect'])
    while (await button(close).isVisible()) await button(close).tap();

  // The ally's mark is announced until the player has looked.
  await button('Map views and marks, 1 new').waitFor();
  await shot('70-map-plain');
  await openMap();
  await page.getByText('Strike here together').waitFor();
  await shot('71-map-panel');
  await page.locator('.sheet .row', { hasText: 'Strike here together' }).tap();
  await page.locator('.card', { hasText: 'Attack, from Ben' }).waitFor();
  await shot('72-ally-mark');
  await button('Map views and marks').waitFor();
  await button('Deselect').tap();
  // A mark where an enemy stands is shown with that enemy.
  await page.evaluate((at: number) => {
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    const { send } = (globalThis as any).strataTest;
    return send({ type: 'pin', at, pin: { kind: 'danger', note: 'Watch this one closely', to: [] } });
  }, foe);
  const spot = await page.evaluate(
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    (at: number) => (globalThis as any).strataTest.screenOf(at),
    foe,
  );
  await page.touchscreen.tap(spot.x, spot.y);
  await page.locator('.card', { hasText: 'Danger: Watch this one closely' }).waitFor();
  await shot('72-mark-on-unit');
  await button('Change your mark').tap();
  await button('Remove').tap();
  await page.locator('.sheet').waitFor({ state: 'detached' });
  await button('Deselect').tap();
  for (const [n, name] of ['Resources', 'City places', 'Danger', 'Trade'].entries()) {
    await openMap();
    await page.locator('.sheet .row', { hasText: name }).first().tap();
    await page.locator('.legend', { hasText: name }).waitFor();
    await shot(`${73 + n}-view-${name.toLowerCase().replace(' ', '-')}`);
  }
  await button('Turn off this map view').tap();
  await page.locator('.legend').waitFor({ state: 'detached' });

  // Make a mark, show it to the ally, find it again and take it away.
  await openMap();
  await button('Put a mark on the map').tap();
  await page.getByText('Tap the place on the map').waitFor();
  await shot('77-placing');
  await page.touchscreen.tap(140, 520);
  await button('City here').tap();
  await page
    .getByRole('textbox')
    .fill('Harbour here once WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW ships exist, maybe');
  await page.getByRole('switch', { name: 'Show to Ben' }).tap();
  await shot('78-new-mark');
  await button('Save mark').tap();
  await until('the mark is saved', async () =>
    (await mine()).some((p) => p.kind === 'city' && p.to?.[0] === 1),
  );
  await page.locator('.sheet').waitFor({ state: 'detached' });
  await shot('79-marks');
  await openMap();
  await page.locator('.sheet .row', { hasText: 'shown to Ben' }).tap();
  await button('Change your mark').tap();
  await button('Remove').tap();
  await until('the mark is gone', async () => !(await mine()).length);
  await page.locator('.sheet').waitFor({ state: 'detached' });
  await page.evaluate(() => localStorage.setItem('strata.settings', '{"text":"largest","contrast":true}'));
  await page.reload();
  await button(/^Continue practice/).tap();
  await page.locator('.views').waitFor();
  await page.waitForTimeout(1500);
  for (const close of ['Close', 'Close news', 'Deselect'])
    while (await button(close).isVisible()) await button(close).tap();
  await openMap();
  await shot('80-map-panel-largest');
  await page.locator('.sheet .row', { hasText: 'Danger' }).tap();
  await shot('81-danger-largest');
  await page.evaluate(() => localStorage.removeItem('strata.settings'));

  // The late match: what the sea took, whose carbon it was, and what is next.
  const late = { ...meta, seats: [{ uid: 'me', name: 'Ann', civ: sunk.players[0]!.civ }] };
  await page.evaluate(
    (all: string) => localStorage.setItem('strata.practice.practice', all),
    JSON.stringify({ meta: JSON.stringify(late), state: serialize(sunk) }),
  );
  await page.reload();
  await button(/^Continue practice/).tap();
  await page.locator('.views').waitFor();
  await page.waitForTimeout(1500);
  // A new era, an age and a moment from history can all wait on top of the news.
  const moment = page.locator('.moment').last();
  while (await moment.isVisible()) {
    await moment.getByRole('button', { name: 'Continue' }).tap();
    await page.waitForTimeout(400);
  }
  if (await button('Decide later').isVisible()) await button('Decide later').tap();
  await shot('82-sea-news');
  for (const close of ['Close', 'Close news', 'Deselect'])
    while (await button(close).isVisible()) await button(close).tap();
  await button(/^Country/).tap();
  await page.locator('.sheet .row', { hasText: 'Power and climate' }).tap();
  await page.getByText('Your carbon each turn').waitFor();
  await shot('83-power');
  await page.getByText('Who gives off the carbon').scrollIntoViewIfNeeded();
  await shot('84-climate');
  await button('Show low land on the map').tap();
  await page.locator('.legend', { hasText: 'Rising sea' }).waitFor();
  await shot('85-view-rising-sea');
  await button('Turn off this map view').tap();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  await page.evaluate((i: number) => (globalThis as any).strataTest.look(i), wet);
  await page.waitForTimeout(800);
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const at = await page.evaluate((i: number) => (globalThis as any).strataTest.screenOf(i), wet);
  await page.touchscreen.tap(at.x, at.y);
  await page.locator('.card', { hasText: 'Under water since the sea rose' }).waitFor();
  await shot('86-flooded-land');
} catch (error) {
  problems.push(String(error));
  await browser
    .contexts()[0]
    ?.pages()[0]
    ?.screenshot({ path: `${path('shots')}/stuck.png` })
    .catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(
  'Every map view worked, and marks could be made, shown, found and removed. Pictures are in shots/.',
);
process.exit(0);
