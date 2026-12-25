/**
 * Puts a staged match into the built app at the Pixel 9 Pro's size, turns settlements into small towns and back
 * by tapping, and sends governors to cities. Pictures go to shots/. Usage: npm run build && npm run towns-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { disc, type GameState, ROLE_IDS, serialize, type View } from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';
import { syncVision } from '../packages/engine/src/vision.ts';
import { need, stageMatch } from './stage.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

/** Which map to begin with, to try the check on another one: `npm run towns-check -- 50`. */
const SEED = Number(process.argv[2] ?? 33);

/** A country in the middle ages, with a capital, a city and enough young settlements for every job. */
function stage(s: GameState): GameState {
  const me = s.players[0]!;
  Object.assign(me, { kind: 'human', name: 'Ann', gold: 900, governors: [], proposals: {} });
  const { grid, tiles } = s;
  const capital = need(
    Object.values(s.cities).find((c) => c.owner === 0 && c.capital),
    'a capital',
  );
  for (const c of Object.values(s.cities)) if (c.owner === 0) Object.assign(c, { small: null });
  const taken = () => new Set(Object.values(s.cities).map((c) => c.at));
  const land = (i: number) =>
    ['grassland', 'plains', 'desert', 'tundra'].includes(tiles[i]!.t) && !tiles[i]!.n;
  // Lands of its neighbours are given up, so that there is room to stage every kind of town.
  let n = 0;
  for (const at of disc(grid, capital.at, 24)) {
    if (n >= ROLE_IDS.length + 1) break;
    if (!land(at) || disc(grid, at, 3).some((i) => taken().has(i))) continue;
    const id = `stage${n}`;
    s.cities[id] = {
      ...structuredClone(capital),
      ...{ id, name: `Stage ${n + 1}`, at, size: 2 + (n % 3), making: null, queue: [], plots: {}, stock: {} },
      ...{ buildings: [], wonders: [], people: [], specialists: {}, trade: null, route: null, followers: {} },
    };
    delete s.cities[id].capital;
    if (n < ROLE_IDS.length) s.cities[id].small = { role: ROLE_IDS[n]!, from: 0 };
    for (const i of disc(grid, at, 1)) {
      Object.assign(tiles[i]!, { o: 0, c: id });
      delete tiles[i]!.q;
    }
    delete tiles[at]!.f;
    delete tiles[at]!.i;
    n += 1;
  }
  need(n > ROLE_IDS.length, 'room for more settlements');
  for (const u of Object.values(s.units)) if (u.owner === 0) u.order = { do: 'fortify' };
  me.pins = [];
  syncVision(s);
  return s;
}

const scene = stageMatch(SEED, () => 78, stage);
const meta = {
  version: 1,
  id: 'practice',
  status: 'playing',
  speed: 'quick',
  seats: [{ uid: 'me', name: 'Ann', civ: scene.players[0]!.civ }],
  deadline: null,
  active: true,
  idleTurns: 0,
};
const saved = JSON.stringify({ meta: JSON.stringify(meta), state: serialize(scene) });

const server = await preview({ root: path('packages/app'), preview: { port: 4197 } });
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
  const until = async (what: string, test: () => Promise<boolean>) => {
    for (let i = 0; i < 50; i++) {
      if (await test()) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`Never happened: ${what}`);
  };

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

  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const select = (id: string) => page.evaluate((c: string) => (globalThis as any).strataTest.open(c), id);
  const own = async (id: string) => (await view()).cities.find((c) => c.id === id)!.own!;
  const plan = async () => (await view()).you.plan;
  const away = async () => {
    while (await button('Close').isVisible()) await button('Close').tap();
  };

  await shot('85-towns-on-the-map');
  for (const [n, id] of ROLE_IDS.entries()) {
    await select(`stage${n}`);
    await page.locator('.card', { hasText: 'Change its job' }).waitFor();
    if (id === 'mining' || id === 'fort') await shot(`86-town-${id}`);
  }
  // A young settlement becomes a small town, changes its mind and settles for another job.
  const young = `stage${ROLE_IDS.length}`;
  await select(young);
  await button('Keep it a small town').tap();
  await shot('87-choose-a-job');
  await page.locator('[data-role=college]').tap();
  await until('a job is chosen', async () => (await plan()).roles[young]?.to === 'college');
  await page.locator('[data-role=farming]').tap();
  await until('another job is chosen', async () => (await plan()).roles[young]?.to === 'farming');
  await shot('88-job-chosen');
  await button('About small towns').tap();
  await shot('89-about-small-towns');
  await away();
  await button('Farming town next turn').waitFor();
  // Another one grows into a city, for gold.
  await select('stage2');
  await button(/^Make it a city/).tap();
  await until('it will be a city', async () => (await plan()).roles.stage2?.to === 'city');
  await shot('90-becomes-a-city');
  // Governors, from the list of cities and from a city.
  await page.locator('[data-hint=country]').tap();
  await shot('91-cities-and-governors');
  await page.locator('.sheet .row', { hasText: 'Governors' }).tap();
  await shot('92-governors');
  await page.locator('[data-governor=builder]').getByRole('button', { name: 'Appoint' }).tap();
  await page.locator('[data-governor=builder] .actions button').first().tap();
  await until('a governor is sent', async () => !!(await plan()).governors.builder);
  await shot('93-governor-sent');
  await page.locator('[data-governor=builder]').getByRole('button', { name: 'About' }).tap();
  await shot('94-about-a-governor');
  await away();
  await page.evaluate(() => {
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    const { view, send } = (globalThis as any).strataTest;
    return send({ type: 'confirm' }).then(() => view());
  });
  await until('the turn ends', async () => (await view()).turn > scene.turn);
  await page.waitForTimeout(1500);
  await away();
  if ((await own(young)).small?.role !== 'farming') throw new Error('The settlement did not become a town');
  if ((await own('stage2')).small) throw new Error('The small town did not become a city');
  const [governor] = (await view()).you.governors;
  if (governor?.id !== 'builder' || !governor.city) throw new Error('The governor never left');
  await select(governor.city);
  await page.locator('.card .mood').tap();
  await page.getByRole('tab', { name: 'Overview' }).tap();
  await page.locator('.sheet .row', { hasText: 'Builder' }).waitFor();
  await shot('95-city-with-governor');
  await away();
  await page.evaluate(() => localStorage.setItem('strata.settings', '{"text":"largest","contrast":true}'));
  await page.reload();
  await button(/^Continue practice/).tap();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  await page.waitForFunction(() => (globalThis as any).strataTest?.view().turn);
  await page.waitForTimeout(1500);
  for (const close of ['Close', 'Close news', 'Deselect'])
    while (await button(close).isVisible()) await button(close).tap();
  await select(young);
  await shot('96-town-largest');
  await button('Change its job').tap();
  await shot('97-jobs-largest');
  await away();
  await page.locator('[data-hint=country]').tap();
  await page.locator('.sheet .row', { hasText: 'Governors' }).tap();
  await shot('98-governors-largest');
} catch (error) {
  problems.push(String(error));
  await browser
    .contexts()[0]
    ?.pages()[0]
    ?.screenshot({ path: `${path('shots')}/stuck.png` });
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Settlements became small towns and cities, and a governor took a post. Pictures are in shots/.');
process.exit(0);
