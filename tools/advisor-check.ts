/**
 * Asks the advisor in the built app at the Pixel 9 Pro's size: on the first turn, and in a staged country with
 * enemies at the gate. It follows the advice by tapping, and opens a district that a soldier stands on. Pictures
 * go to shots/. Usage: npm run build && npm run advisor-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  createMatch,
  disc,
  distance,
  type GameState,
  makeUnit,
  seededRng,
  serialize,
  terrainDef,
  type View,
} from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';
import { syncVision } from '../packages/engine/src/vision.ts';
import { need, stageMatch } from './stage.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

/** Which map to begin with, to try the check on another one: `npm run advisor-check -- 50`. */
const SEED = Number(process.argv[2] ?? 33);

/** A country at war that is running out of gold, with idle cities and an enemy beside its capital. */
function stage(s: GameState, rng: () => number): GameState {
  const me = s.players[0]!;
  Object.assign(me, { kind: 'human', name: 'Ann', gold: 60, research: null, goal: null, proposals: {} });
  const { grid, tiles } = s;
  const mine = Object.values(s.cities).filter((c) => c.owner === 0);
  need(mine.length > 2, 'three cities');
  const capital = need(
    mine.find((c) => c.capital),
    'a capital',
  );
  for (const c of mine) Object.assign(c, { small: null, making: null, queue: [] });
  for (const u of Object.values(s.units))
    if (u.owner === 0) u.order = { do: 'fortify' };
    else if (distance(grid, u.at, capital.at) <= 6) delete s.units[u.id];
  const free = (i: number) => {
    const { water, impassable } = terrainDef(tiles[i]!.t);
    return !water && !impassable && !Object.values(s.units).some((u) => u.at === i);
  };
  const add = (type: 'swordsman' | 'worker' | 'warrior', owner: number, at: number) => {
    const u = makeUnit(rng, type, owner, at);
    s.units[u.id] = u;
  };
  const near = disc(grid, capital.at, 3).filter((i) => distance(grid, i, capital.at) > 1 && free(i));
  need(near.length > 5, 'open land around the capital');
  s.wars['0-1'] = 1;
  if (!me.met.includes(1)) me.met.push(1);
  for (const at of near.slice(0, 3)) add('swordsman', 1, at);
  add('worker', 0, near.at(-1)!);
  const plot = need(
    disc(grid, capital.at, 1).find((i) => i !== capital.at && free(i)),
    'land beside the capital',
  );
  Object.assign(tiles[plot]!, { o: 0, c: capital.id, q: 'campus' });
  for (const key of ['f', 'i', 'qw', 'w', 'r', 'n', 'pk'] as const) delete tiles[plot]![key];
  add('warrior', 0, plot);
  syncVision(s);
  return s;
}

const save = (s: GameState, speed: string) => {
  const meta = {
    version: 1,
    id: 'practice',
    status: 'playing',
    speed,
    seats: [{ uid: 'me', name: 'Ann', civ: s.players[0]!.civ }],
    deadline: null,
    active: true,
    idleTurns: 0,
  };
  return JSON.stringify({ meta: JSON.stringify(meta), state: serialize(s) });
};

const server = await preview({ root: path('packages/app'), preview: { port: 4195 } });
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
  const play = async (saved: string) => {
    await page.goto(url);
    await page.evaluate((all: string) => localStorage.setItem('strata.practice.practice', all), saved);
    const tips = JSON.stringify(TIPS.map((t) => t.id));
    await page.evaluate((all: string) => localStorage.setItem('strata.tips', all), tips);
    await page.goto(`${url}?test`);
    await button(/^Continue practice/).tap();
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    await page.waitForFunction(() => (globalThis as any).strataTest?.view());
    await page.waitForTimeout(800);
    // News of the turns before may cover the map.
    for (let i = 0; i < 6 && (await page.locator('.sheet, .moment, .audience').count()); i++) {
      const go = page.getByRole('button', { name: /^(Close|Continue|Decide later)$/ }).last();
      await go.tap();
      await page.waitForTimeout(150);
    }
  };
  const ask = async () => {
    await button('Ask the advisor').tap();
    await page.getByRole('dialog', { name: 'Your advisor' }).waitFor();
  };

  // The very first turn: where to found a city, and what to study.
  const first = createMatch({ speed: 'quick', seats: [{ kind: 'human', name: 'Ann' }] }, seededRng(SEED));
  await play(save(first, 'quick'));
  await ask();
  await shot('90-advisor-first-turn');
  await page.locator('.sheet .pick button.row').first().tap();
  await until('research follows the advice', async () => !!(await view()).you.research);
  await page.locator('.sheet .actions button.gold').tap();
  // The advice may be to found a city here or to walk to better land. Both happen once confirmed.
  const start = first.units;
  await button('Confirm').tap();
  await until('the Settler does as advised', async () => {
    const v = await view();
    const settler = v.units.find((u) => u.owner === 0 && u.type === 'settler');
    return settler ? settler.at !== start[settler.id]!.at : v.cities.some((c) => !!c.own);
  });

  // A country in trouble.
  await play(
    save(
      stageMatch(SEED, () => 70, stage),
      'quick',
    ),
  );
  await shot('91-advisor-button');
  await ask();
  await page
    .getByText(/enemy soldiers? near/)
    .first()
    .waitFor();
  await shot('92-advisor-dangers');
  const build = page.getByRole('heading', { name: 'Build', exact: true });
  await build.evaluate((e: { scrollIntoView(): void }) => e.scrollIntoView());
  await shot('93-advisor-build');
  const pick = page.locator('.sheet .pick button.row:not([data-kind=district]):enabled').first();
  await pick.tap();
  await until('a city makes what was advised', async () => (await view()).cities.some((c) => c.own?.making));
  if ((await pick.getAttribute('aria-pressed')) !== 'true')
    throw new Error('The advice taken is not marked as chosen');
  await page.getByRole('heading', { name: 'Study', exact: true }).scrollIntoViewIfNeeded();
  await page.locator('.sheet .list').evaluate((e: { scrollTop: number; scrollHeight: number }) => {
    e.scrollTop = e.scrollHeight;
  });
  await shot('94-advisor-study');
  await page.locator('.sheet .list').evaluate((e: { scrollTop: number }) => {
    e.scrollTop = 0;
  });
  await page.locator('.sheet .row.withicon').first().tap();
  await page.locator('.sheet').waitFor({ state: 'detached' });
  await shot('95-advisor-shows-the-enemy');

  // Advice for one city, from its own screen.
  const idle = (await view()).cities.find((c) => c.own && !c.own.making)!;
  await page.evaluate(
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    (id: string) => (globalThis as any).strataTest.open(id),
    idle.id,
  );
  await page
    .locator('.card')
    .getByRole('button', { name: /^(Choose production|Change|Choose)/ })
    .first()
    .tap();
  await page.locator('.sheet').getByRole('button', { name: 'Ask the advisor' }).tap();
  await page.getByText(`What ${idle.name} could make:`).waitFor();
  await shot('96-advisor-one-city');
  await button('Back').tap();
  await page.locator('.sheet').last().getByRole('button', { name: 'Close' }).tap();

  // A soldier stands on the campus. The first tap finds the soldier, and the next one the district.
  const v = await view();
  const at = need(
    v.units.find((u) => v.tiles[u.at]?.q === 'campus' && v.tiles[u.at]?.v),
    'someone on a campus',
  ).at;
  await button('Deselect').tap();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  await page.evaluate((t: number) => (globalThis as any).strataTest.look(t), at);
  await page.waitForTimeout(600);
  const tap = async () => {
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    const spot = await page.evaluate((t: number) => (globalThis as any).strataTest.screenOf(t), at);
    await page.touchscreen.tap(spot.x, spot.y);
    await page.waitForTimeout(400);
  };
  await tap();
  await page.locator('.card h3', { hasText: 'Warrior' }).waitFor();
  await tap();
  await page.locator('.card h3', { hasText: 'Campus' }).waitFor();
  await shot('97-district-under-a-soldier');
  await tap();
  await page.locator('.card h3', { hasText: 'Warrior' }).waitFor();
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
console.log('The advisor gave its reasons, and its advice could be followed. Pictures are in shots/.');
process.exit(0);
