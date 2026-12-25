/**
 * Puts a staged late-game battle into the built app at the Pixel 9 Pro's size and plays it by tapping: an
 * attack from two sides with its preview, a fort, an air strike, a promotion, an upgrade and a nuclear launch. Pictures go to
 * shots/. Usage: npm run build && npm run combat-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  disc,
  distance,
  type GameState,
  makeUnit,
  type Rng,
  serialize,
  TECH_IDS,
  TRENCH_TURNS,
  terrainDef,
  type UnitTypeId,
  viewFor,
} from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';
import { need, stageMatch } from './stage.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

/** Which map to begin with, to try the check on another one: `npm run combat-check -- 50`. */
const SEED = Number(process.argv[2] ?? 21);

function stage(s: GameState, rng: Rng) {
  Object.assign(s.players[0]!, {
    kind: 'human',
    name: 'Ann',
    gold: 5000,
    techs: [...TECH_IDS],
    research: null,
  });
  // At war with everyone, so that no neighbour at peace is too close to the nuclear launch.
  s.wars = Object.fromEntries([1, 2, 3, 4].map((seat) => [`0-${seat}`, s.turn]));
  const home = need(
    Object.values(s.cities).find((c) => c.owner === 0),
    'a city of your own',
  );
  for (const u of Object.values(s.units)) {
    if (distance(s.grid, u.at, home.at) <= 6) delete s.units[u.id];
    else if (u.owner === 0) u.order = { do: 'fortify' };
  }
  const land = disc(s.grid, home.at, 4).filter((i) => {
    const t = terrainDef(s.tiles[i]!.t);
    return i !== home.at && !t.water && !t.impassable && !Object.values(s.cities).some((c) => c.at === i);
  });
  const place = (type: UnitTypeId, owner: number, at: number, xp = 0) => {
    const u = makeUnit(rng, type, owner, at, xp);
    s.units[u.id] = u;
    return u;
  };
  // A district adds lines to a unit's card, which would then cover the land around it.
  const own = land.filter((i) => s.tiles[i]!.o === 0 && !s.tiles[i]!.q);
  const taken = (i: number) => Object.values(s.units).some((u) => u.at === i);
  const open = (from: number[], what: string) =>
    need(
      from.find((i) => !taken(i)),
      what,
    );
  const tank = place('modern-tank', 0, open(own, 'land of your own'), 12);
  const beside = open(
    land.filter((i) => distance(s.grid, i, tank.at) === 1 && i !== own[1]),
    'land beside the tank',
  );
  const foe = place('infantry', 1, beside);
  const archer = place('archer', 0, open(own, 'land for an Archer'));
  const far = open(
    land.filter((i) => distance(s.grid, i, home.at) === 3),
    'land to shell',
  );
  const prey = place('artillery', 1, far);
  place(
    'infantry',
    1,
    open(land.filter((i) => distance(s.grid, i, home.at) === 4).slice(2), 'land further away'),
  );
  const bomber = place('stealth-bomber', 0, home.at);
  const bomb = place('atomic-bomb', 0, home.at);
  place('jet-fighter', 0, home.at);
  // A friend on another side of the enemy, a fort with a garrison, and a Worker about to build another.
  const free = own.filter((i) => !taken(i));
  const round = land.filter((i) => distance(s.grid, i, foe.at) === 1 && distance(s.grid, i, tank.at) > 1);
  const friend = place('infantry', 0, open(round, 'another side to attack from'));
  const plain = free.filter((i) => i !== friend.at && !s.tiles[i]!.r);
  const fort = place('rifleman', 0, need(plain[0], 'land for a fort'));
  s.tiles[fort.at]!.i = 'fort';
  // A player's map shows what they last saw, which is only refreshed as a turn ends.
  Object.assign(s.players[0]!.known[fort.at]!, { i: 'fort' });
  const worker = place('worker', 0, need(plain[1], 'land for a second fort'));
  delete s.tiles[worker.at]!.i;
  Object.assign(s.players[0]!.known[worker.at]!, { i: undefined });
  Object.assign(foe, { dug: TRENCH_TURNS, order: { do: 'fortify' } });
  need(
    viewFor(s, 0).units.some((u) => u.id === prey.id),
    'its enemies in sight',
  );
  return { state: s, home: home.at, tank, foe, archer, prey, bomber, bomb, fort, worker };
}

const scene = stageMatch(SEED, () => 100, stage);
const meta = {
  version: 1,
  id: 'practice',
  status: 'playing',
  speed: 'quick',
  seats: [{ uid: 'me', name: 'Ann', civ: scene.state.players[0]!.civ }],
  deadline: null,
  active: true,
  idleTurns: 0,
};
const saved = JSON.stringify({ meta: JSON.stringify(meta), state: serialize(scene.state) });

const server = await preview({ root: path('packages/app'), preview: { port: 4198 } });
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
  const shot = async (name: string) => {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${path('shots')}/${name}.png` });
  };
  const tapTile = async (tile: number) => {
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    const spot = () => page.evaluate((t: number) => (globalThis as any).strataTest.screenOf(t), tile);
    let at = await spot();
    // Where a card or button lies on top, the map is moved first, as a player would drag it.
    const clear = await page.evaluate(
      ({ x, y }: { x: number; y: number }) =>
        // biome-ignore lint/suspicious/noExplicitAny: runs in the page
        !!(globalThis as any).document.elementFromPoint(x, y)?.matches('canvas'),
      at,
    );
    if (!clear) {
      // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
      await page.evaluate((t: number) => (globalThis as any).strataTest.look(t), tile);
      await page.waitForTimeout(800);
      at = await spot();
    }
    await page.touchscreen.tap(at.x, at.y);
    await page.waitForTimeout(250);
  };
  const button = (name: string | RegExp) => page.getByRole('button', { name }).first();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const view = () => page.evaluate(() => (globalThis as any).strataTest.view());
  // biome-ignore lint/suspicious/noExplicitAny: read from the page
  const unit = async (id: string) => (await view()).units.find((u: any) => u.id === id);
  /** Taps a tile until the unit's card is open, since taps step through everything standing there. */
  const select = async (at: number, title: string) => {
    for (let i = 0; i < 6; i++) {
      await tapTile(at);
      if (await page.locator('.card h3', { hasText: title }).isVisible()) return;
    }
    throw new Error(`Could not select ${title}`);
  };
  const expectOrder = async (id: string, what: string) => {
    const u = await unit(id);
    if (u?.order?.do !== what) throw new Error(`Expected ${what}, got ${JSON.stringify(u?.order)}`);
  };

  const endTurn = async () => {
    await button(/^End turn/).tap();
    const anyway = button('End turn anyway');
    await page.waitForTimeout(300);
    if (await anyway.isVisible()) await anyway.tap();
  };

  const url = server.resolvedUrls!.local[0]!;
  await page.goto(url);
  await page.evaluate((all: string) => localStorage.setItem('strata.practice.practice', all), saved);
  // Beginner tips would sit on top of the battle.
  const tips = JSON.stringify(TIPS.map((t) => t.id));
  await page.evaluate((all: string) => localStorage.setItem('strata.tips', all), tips);
  await page.goto(`${url}?test&seed=5`);
  await button(/^Continue practice/).tap();
  await page.waitForFunction(() => 'strataTest' in globalThis);
  await page.waitForTimeout(700);
  const close = page.getByRole('button', { name: 'Close news' });
  if (await close.isVisible()) await close.tap();

  await select(scene.tank.at, 'Modern Tank');
  await tapTile(scene.foe.at);
  await expectOrder(scene.tank.id, 'move');
  await page.locator('.preview').waitFor();
  // It shows that a friend helps, and what the enemy stands in.
  await page.locator('.preview', { hasText: 'Flanking' }).waitFor();
  await page.locator('.preview', { hasText: 'trenches' }).waitFor();
  await shot('20-attack-preview');
  await button('Promote').tap();
  await shot('21-promotions');
  await button(/^Assault/).tap();
  await page.getByText('Learning Assault').waitFor();

  await select(scene.fort.at, 'Rifle');
  await page.getByText(/^In a fort/).waitFor();
  await shot('28-fort');
  await select(scene.worker.at, 'Worker');
  await button('Build fort').tap();
  await expectOrder(scene.worker.id, 'improve');
  await shot('29-build-fort');

  await select(scene.archer.at, 'Archer');
  await shot('22-upgrade');
  await button(/^Upgrade to/).tap();
  await expectOrder(scene.archer.id, 'upgrade');

  await select(scene.home, 'Stealth Bomber');
  await tapTile(scene.prey.at);
  await expectOrder(scene.bomber.id, 'shoot');
  await shot('23-air-strike');

  await endTurn();
  await page.getByText(/^Turn 101\//).waitFor();
  await shot('24-results');
  const tank = await unit(scene.tank.id);
  if (tank && !tank.perks.includes('assault')) throw new Error('The promotion was lost');
  const archer = await unit(scene.archer.id);
  if (archer && archer.type === 'archer') throw new Error('The upgrade did not happen');

  if (await close.isVisible()) await close.tap();
  const foes = (await view()).units.filter((u: { owner: number; at: number }) => {
    const d = distance(scene.state.grid, u.at, scene.home);
    return u.owner === 1 && d > 1 && d <= 6;
  });
  await select(scene.home, 'Atomic Bomb');
  await shot('25-atomic-bomb');
  // Some may be under a panel, or too close to a country at peace.
  for (const foe of foes) {
    if ((await unit(scene.bomb.id)).order) break;
    if (!(await page.locator('.card h3', { hasText: 'Atomic Bomb' }).isVisible()))
      await select(scene.home, 'Atomic Bomb');
    await tapTile(foe.at);
  }
  await expectOrder(scene.bomb.id, 'nuke');
  await shot('26-launch');
  await endTurn();
  await page.getByText(/^Turn 102\//).waitFor();
  if (await unit(scene.bomb.id)) throw new Error('The bomb is still there');
  await shot('27-fallout');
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
  'Attack, flanking, fort, promotion, upgrade, air strike and nuclear launch all worked. Pictures are in shots/.',
);
process.exit(0);
