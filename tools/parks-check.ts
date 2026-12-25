/**
 * Puts a staged match into the built app at the Pixel 9 Pro's size, opens a national park by tapping the map, and
 * lets an unhappy city leave for a stronger culture and another one join. Pictures go to shots/.
 * Usage: npm run build && npm run parks-check [seed]
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  disc,
  distance,
  driftNeeded,
  type GameState,
  neighbours,
  type Player,
  serialize,
  type View,
} from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';
import { empireOf } from '../packages/engine/src/cities.ts';
import { lureOf, tiesOf } from '../packages/engine/src/drift.ts';
import { cityReport } from '../packages/engine/src/turn/economy.ts';
import { syncVision } from '../packages/engine/src/vision.ts';
import { need as must, stageMatch } from './stage.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });
/** Which map to begin with, to try the check on another one: `npm run parks-check -- 50`. */
const SEED = Number(process.argv[2] ?? 33);

/** Ann has a city by the mountains, an unhappy one that looks to Ben, and a neighbour that would rather be hers. */
function stage(s: GameState): GameState {
  const [me, ben, cat] = s.players as [Player, Player, Player];
  Object.assign(me, { kind: 'human', name: 'Ann', gold: 900, proposals: {} });
  me.techs = [...new Set([...me.techs, 'photography' as const])];
  me.met = s.players.filter((p) => p !== me).map((p) => p.seat);
  for (const p of s.players) if (p !== me && !p.met.includes(0)) p.met.push(0);
  s.wars = {};
  const { grid, tiles } = s;
  const capital = must(
    Object.values(s.cities).find((c) => c.owner === 0 && c.capital),
    'a capital',
  );
  const land = (i: number) => ['grassland', 'plains', 'desert', 'tundra'].includes(tiles[i]!.t);
  const settle = (id: string, name: string, owner: number, size: number, near: number, gap: number) => {
    const taken = new Set(Object.values(s.cities).map((c) => c.at));
    const at = must(
      disc(grid, near, 24).find(
        (i) => land(i) && !tiles[i]!.n && !disc(grid, i, gap).some((k) => taken.has(k)),
      ),
      `room for ${name}`,
    );
    s.cities[id] = {
      ...structuredClone(capital),
      ...{ id, name, owner, at, size, making: null, queue: [], plots: {}, stock: {}, buildings: [] },
      ...{ wonders: [], people: [], specialists: {}, trade: null, route: null, followers: {}, drift: null },
    };
    delete s.cities[id].capital;
    for (const i of disc(grid, at, 2)) {
      if (disc(grid, i, 1).some((k) => taken.has(k))) continue;
      const { t, h, rv } = tiles[i]!;
      tiles[i] = { t, ...(h && { h }), ...(rv && { rv }), o: owner, c: id };
    }
    return s.cities[id];
  };
  const wild = settle('wild', 'Highgate', 0, 5, capital.at, 4);
  const peak = must(
    disc(grid, wild.at, 2).find((i) => tiles[i]!.c === 'wild' && distance(grid, i, wild.at) === 2),
    'land for a park',
  );
  tiles[peak]!.t = 'mountain';
  for (const i of neighbours(grid, peak))
    if (tiles[i]!.c === 'wild' && i !== wild.at) Object.assign(tiles[i]!, { t: 'grassland', f: 'forest' });
  // Theirs and mine, side by side: one leaves as this turn ends, the other joins.
  const need = driftNeeded(s.speed);
  const leaver = settle('leaver', 'Eastmere', 0, 20, wild.at, 4);
  settle('ben', 'Northwick', ben.seat, 25, leaver.at, 3);
  const joiner = settle('joiner', 'Westbrook', cat.seat, 28, wild.at, 4);
  settle('mine', 'Southfield', 0, 12, joiner.at, 3).wonders = [];
  me.society.total = 4000;
  ben.society.total = 8000;
  cat.society.total = 5;
  leaver.drift = { to: ben.seat, n: need - 1 };
  joiner.drift = { to: 0, n: need - 1 };
  for (const u of Object.values(s.units)) if (u.owner === 0) u.order = { do: 'fortify' };
  me.pins = [];
  // Everyone has seen the others' cities.
  const eyes = Object.values(s.cities).flatMap((c) =>
    [0, ben.seat, cat.seat].map((owner) => ({ id: `eye-${owner}-${c.id}`, owner, at: c.at })),
  );
  for (const e of eyes)
    s.units[e.id] = { ...e, type: 'scout', hp: 100, order: null, xp: 0, perks: [], pick: null };
  syncVision(s);
  for (const e of eyes) delete s.units[e.id];
  syncVision(s);
  for (const city of [leaver, joiner]) {
    must(tiesOf(s, city)?.to === city.drift!.to, `${city.name} drawn to the right country`);
    must(lureOf(tiesOf(s, city)), `a stronger culture near ${city.name}`);
    const { mood } = cityReport(s, city, empireOf(s, city.owner)).happiness;
    must(mood === 'unhappy' || mood === 'unrest', `unhappy people in ${city.name}`);
  }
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

const server = await preview({ root: path('packages/app'), preview: { port: 4199 } });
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
  const clear = async () => {
    for (const close of ['Continue', 'Close', 'Close news', 'Deselect'])
      while (await button(close).isVisible()) await button(close).tap();
  };
  await clear();

  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const select = (id: string) => page.evaluate((c: string) => (globalThis as any).strataTest.open(c), id);
  const plan = async () => (await view()).you.plan;
  const away = async () => {
    // A new era covers everything else.
    while (await button('Continue').isVisible()) await button('Continue').tap();
    while (await button('Close').isVisible()) await button('Close').tap();
  };

  await select('wild');
  await shot('110-city-by-the-mountains');
  await button('Open a national park').tap();
  await page.waitForTimeout(800);
  await shot('111-choose-a-park');
  await button(/^Open it for/).tap();
  await until('a park is planned', async () => !!(await plan()).parks.wild);
  await page.locator('.card .mood').tap();
  await page.getByRole('tab', { name: 'Overview' }).tap();
  await page.locator('.sheet').getByText('Opens when the turn ends').waitFor();
  await shot('112-park-planned');
  await away();
  await select('leaver');
  await page.locator('.card', { hasText: 'drawn to the culture' }).waitFor();
  await shot('113-city-looks-abroad');
  await page.locator('.card .mood').tap();
  await shot('114-why-it-is-unhappy');
  await away();
  await select('joiner');
  await page.locator('.card', { hasText: 'want to join you' }).waitFor();
  await shot('115-city-wants-to-join');
  const end = async () => {
    const { turn } = await view();
    await page.evaluate(() => {
      // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
      const { send } = (globalThis as any).strataTest;
      return send({ type: 'confirm' });
    });
    await until('the turn ends', async () => (await view()).turn > turn);
    await page.waitForTimeout(1500);
  };
  await end();
  while (await button('Continue').isVisible()) await button('Continue').tap();
  await shot('116-news');
  await button('more').tap();
  await shot('121-all-news');
  await away();
  const cityOf = async (id: string) => (await view()).cities.find((c) => c.id === id);
  if ((await cityOf('joiner'))?.owner !== 0) throw new Error('The unhappy neighbour never joined');
  const at = (await view()).tiles.findIndex((t) => t?.pk && t.f && t.c === 'wild');
  if (at < 0) throw new Error('The park never opened');
  await clear();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  await page.evaluate((t: number) => (globalThis as any).strataTest.look(t), at);
  await page.waitForTimeout(1200);
  await shot('117-park-on-the-map');
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const spot = await page.evaluate((t: number) => (globalThis as any).strataTest.screenOf(t), at);
  await page.touchscreen.tap(spot.x, spot.y);
  await page.locator('.card', { hasText: 'Nothing can be built here' }).waitFor();
  await shot('118-park-tile');
  for (let i = 0; i < 4 && (await cityOf('leaver'))?.owner === 0; i++) {
    await end();
    await clear();
  }
  if ((await cityOf('leaver'))?.owner === 0) throw new Error('The unhappy city never left');
  await page.evaluate(() => localStorage.setItem('strata.settings', '{"text":"largest","contrast":true}'));
  await page.reload();
  await button(/^Continue practice/).tap();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  await page.waitForFunction(() => (globalThis as any).strataTest?.view().turn);
  await page.waitForTimeout(1500);
  await shot('119-city-left-largest');
  await clear();
  await select('wild');
  await shot('120-city-largest');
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
console.log(
  'A national park opened, one city left for another country and one joined. Pictures are in shots/.',
);
process.exit(0);
