/**
 * Opens the built app at the Pixel 9 Pro's screen size, plays the start of a practice match by tapping the
 * way a person would, and saves pictures to shots/. Fails if the app reports an error or a step is stuck.
 * Usage: npm run build && npm run shots
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = fileURLToPath(new URL('../shots/', import.meta.url));
mkdirSync(out, { recursive: true });

const server = await preview({
  root: fileURLToPath(new URL('../packages/app', import.meta.url)),
  preview: { port: 4199 },
});
const browser = await chromium.launch();
const problems = [];
try {
  // Pixel 9 Pro: 1280 x 2856 pixels at 3 pixels per point.
  const page = await browser.newPage({
    viewport: { width: 427, height: 952 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  });
  page.setDefaultTimeout(15_000);
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  const shot = async (name) => {
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}${name}.png` });
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const view = () => page.evaluate(() => window.strataTest.view());
  const tapTile = async (tile) => {
    const at = await page.evaluate((t) => window.strataTest.screenOf(t), tile);
    await page.touchscreen.tap(at.x, at.y);
  };
  const turnIs = (n) => page.getByText(`Turn ${n}/`).waitFor();
  const choose = async (opener, row) => {
    await opener.tap();
    await page.locator('.sheet .row', { hasText: row }).first().tap();
  };

  await page.goto(`${server.resolvedUrls.local[0]}?test&seed=12`);
  await shot('01-home');
  await button('New practice match You against four bots, saved on this phone').tap();
  await page.getByPlaceholder('Player').fill('Ann');
  await page.getByRole('button', { name: /^Quick/ }).tap();
  await page.getByRole('button', { name: /^Egypt/ }).tap();
  await shot('02-new-match');
  await button('Start').tap();
  await turnIs(1);
  await page.waitForFunction(() => window.strataTest?.view().turn === 1);
  await page.waitForTimeout(600);
  await shot('03-first-turn');

  await button('Choose research').tap();
  await shot('04-research');
  await page.locator('.sheet .row', { hasText: 'Mining' }).tap();
  await button('Found city').tap();
  await page.getByText('Founding a city when the turn ends').waitFor();
  await button('Next unit').tap();

  // Send the next unit somewhere it can reach, by tapping the map.
  const v = await view();
  const mover = v.units.find((u) => u.owner === 0 && !u.order);
  const taken = new Set(v.units.map((u) => u.at));
  const near = [1, -1, 2, -2, v.grid.width, -v.grid.width].map((d) => mover.at + d);
  for (const tile of near) {
    if (taken.has(tile) || !v.tiles[tile]) continue;
    await tapTile(tile);
    await page.waitForTimeout(200);
    if ((await view()).units.find((u) => u.id === mover.id).order) break;
  }
  if (!(await view()).units.find((u) => u.id === mover.id).order)
    throw new Error('Tapping the map did not move a unit');
  await shot('05-move-order');
  await button('End turn now').tap();
  await turnIs(2);
  await shot('06-city-founded');
  await choose(button('Choose production'), 'Warrior');
  await shot('07-city');

  // A match must still be there after the app is closed and reopened.
  const before = JSON.stringify(await view());
  await page.reload();
  await page.getByRole('button', { name: /^Continue practice/ }).tap();
  await turnIs(2);
  await page.waitForFunction(() => window.strataTest?.view().turn === 2);
  if (JSON.stringify(await view()) !== before) throw new Error('Reopening the app changed the match');

  // Play on, choosing whatever is offered first, to see a developed country.
  const slow = [];
  for (let turn = 2; turn < 90; turn++) {
    // A finished wonder opens its story.
    const story = page.getByRole('dialog', { name: 'You finished a world wonder' });
    if (await story.isVisible()) {
      await shot('11-wonder');
      await story.locator('header').getByRole('button', { name: 'Close' }).tap();
      await story.waitFor({ state: 'detached' });
    }
    if (await page.locator('.sheet').isVisible()) break;
    for (let i = 0; i < 6; i++) {
      const next = await page.locator('.next').textContent();
      if (next !== 'Choose research' && next !== 'Choose production') break;
      await page.locator('.next').tap();
      const city = (await view()).cities.filter((c) => c.own).length;
      const rows = page.locator('.sheet button.row');
      const settler = rows.filter({ hasText: 'Settler' });
      const wonder = page.locator('.sheet [data-kind=wonder]').first();
      const pick =
        next === 'Choose production' && city < 3 && turn > 15 && turn % 4 === 0 && (await settler.count())
          ? settler
          : next === 'Choose production' && turn > 30 && (await wonder.count())
            ? wonder
            : next === 'Choose production'
              ? rows.first()
              : rows.last();
      await pick.tap();
      await page.locator('.sheet').waitFor({ state: 'detached' });
    }
    // Send settlers to the nearest free land, and found a city there.
    await page.evaluate(async () => {
      const { view, send } = window.strataTest;
      const v = view();
      const { width } = v.grid;
      const gap = (a, b) => {
        const across = Math.abs((a % width) - (b % width));
        return Math.max(
          Math.min(across, width - across),
          Math.abs(Math.floor(a / width) - Math.floor(b / width)),
        );
      };
      const scout = v.units.find((x) => x.owner === v.seat && x.type === 'scout' && !x.order);
      const edge = v.tiles
        .map((t, i) => ({ t, i }))
        .filter(({ t, i }) => t && ['grassland', 'plains', 'desert'].includes(t.t) && i !== scout?.at)
        .filter(({ i }) => [1, -1, width, -width].some((d) => v.tiles[i + d] === null))
        .sort((a, b) => gap(a.i, scout?.at ?? 0) - gap(b.i, scout?.at ?? 0))[0];
      if (scout && edge) await send({ type: 'order', unit: scout.id, order: { do: 'move', to: edge.i } });
      for (const u of v.units.filter((x) => x.owner === v.seat && x.type === 'settler' && !x.order)) {
        const near = v.cities.some((c) => gap(c.at, u.at) < 5);
        if (!near && (await send({ type: 'order', unit: u.id, order: { do: 'found' } }))) continue;
        const free = v.tiles
          .map((t, i) => ({ t, i }))
          .filter(
            ({ t, i }) =>
              t &&
              ['grassland', 'plains'].includes(t.t) &&
              t.o === undefined &&
              v.cities.every((c) => gap(c.at, i) > 4),
          )
          .sort((a, b) => gap(a.i, u.at) - gap(b.i, u.at));
        for (const { i } of free.slice(0, 5))
          if (await send({ type: 'order', unit: u.id, order: { do: 'move', to: i } })) break;
      }
    });
    const end = page.getByRole('button', { name: /^End turn/ });
    const started = Date.now();
    await end.first().tap();
    await turnIs(turn + 1);
    slow.push(Date.now() - started);
    if (turn === 40) await shot('08-turn-40');
  }
  const last = page.getByRole('dialog', { name: 'You finished a world wonder' });
  if (await last.isVisible()) await last.locator('header').getByRole('button', { name: 'Close' }).tap();
  console.log(`Slowest turn: ${Math.max(...slow)} ms`);
  await shot('09-turn-90');
  // Run a city by hand: every tab, a purchase, a specialist and a trade route.
  const first = (await view()).cities.find((c) => c.own);
  const cityNow = async () => (await view()).cities.find((c) => c.id === first.id).own;
  const until = (what) =>
    page.waitForFunction(
      ([id, key]) => {
        const { own } = window.strataTest.view().cities.find((c) => c.id === id);
        return key === 'paid' ? own.paid > 0 : key === 'trade' ? own.trade : Object.keys(own.chosen).length;
      },
      [first.id, what],
    );
  await page.evaluate((id) => window.strataTest.open(id), first.id);
  await page.locator('.card').waitFor();
  await page.locator('.card .gold').tap();
  await page.locator('.sheet .row').first().tap();
  await page.locator('.sheet').waitFor({ state: 'detached' });
  await shot('12-city-card');
  const buy = page.getByRole('button', { name: /^Buy for/ });
  if ((await buy.count()) && (await buy.isEnabled())) {
    await buy.tap();
    await until('paid');
    await shot('13-bought');
  }
  await page.locator('.card .gold').tap();
  await shot('14-build');
  await page.getByRole('tab', { name: 'People' }).tap();
  const more = page.getByRole('button', { name: /^More/ }).first();
  if ((await more.count()) && (await more.isEnabled())) {
    await more.tap();
    await until('jobs');
  }
  await shot('15-people');
  await page.getByRole('tab', { name: 'Trade' }).tap();
  const partner = page.locator('.sheet button.row').first();
  if ((await cityNow()).trade === null && (await partner.count()) && (await partner.isEnabled())) {
    await partner.tap();
    await until('trade');
  }
  await shot('16-trade');
  await page.getByRole('tab', { name: 'Overview' }).tap();
  await shot('17-overview');
  await page.locator('.sheet header').getByRole('button', { name: 'Close' }).tap();
  await button('Rivals').tap();
  await shot('10-rivals');
} catch (error) {
  problems.push(String(error));
  await browser
    .contexts()[0]
    ?.pages()[0]
    ?.screenshot({ path: `${out}stuck.png` });
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('The app opened, played 90 turns and showed no errors. Pictures are in shots/.');
process.exit(0);
