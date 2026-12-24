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
  await page.getByRole('button', { name: /^Pangaea/ }).tap();
  await page.getByRole('button', { name: /^Small/ }).tap();
  await shot('02b-map');
  await button('Start').tap();
  await turnIs(1);
  await page.waitForFunction(() => window.strataTest?.view().turn === 1);
  await page.waitForTimeout(600);
  await shot('03-first-turn');
  // The first match explains itself, one tip at a time.
  const tip = (text) => page.locator('.tip', { hasText: text }).waitFor();
  await tip('You lead Egypt');
  await button('Got it').tap();
  await tip('Everything starts with a city');
  await shot('03-tip');

  // Music must be coming out of the mixer, and it must be the music of the first era.
  const heard = () => page.evaluate(() => window.strataSound());
  await page.waitForFunction(() => /first-fires|river-valley/.test(window.strataSound().track ?? ''));
  await page.waitForFunction(() => window.strataSound().playing && window.strataSound().level > 0.005);
  console.log(`Playing "${(await heard()).track}"`);

  await button('Choose research').tap();
  await shot('04-research');
  await page.locator('.sheet .row', { hasText: 'Mining' }).tap();
  await button('Found city').first().tap();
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
  // One unit still has no orders, so the game checks first.
  await button('End turn now').tap();
  await page.getByText('1 unit has no orders').waitFor();
  await shot('05-end-check');
  await button('Keep playing').tap();
  await button('End turn now').tap();
  await button('End turn anyway').tap();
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
  let eras = 0;
  for (let turn = 2; turn < 90; turn++) {
    if (await page.locator('.sheet').isVisible()) break;
    if (await page.locator('.moment').isVisible()) {
      if (!eras++) await shot('08-new-era');
      await button('Continue').tap();
    }
    for (let i = 0; i < 6; i++) {
      const next = await page.locator('.next').textContent();
      if (next !== 'Choose research' && next !== 'Choose production') break;
      await page.locator('.next').tap();
      const city = (await view()).cities.filter((c) => c.own).length;
      const rows = page.locator('.sheet .row');
      const settler = rows.filter({ hasText: 'Settler' });
      const pick =
        next === 'Choose production' && city < 4 && turn % 9 === 0 && (await settler.count())
          ? settler
          : rows.last();
      await pick.tap();
      await page.locator('.sheet').waitFor({ state: 'detached' });
    }
    const found = button('Found city');
    if (await found.isVisible()) await found.tap();
    const end = page.getByRole('button', { name: /^End turn/ });
    const started = Date.now();
    await end.first().tap();
    const anyway = button('End turn anyway');
    if (await anyway.isVisible()) await anyway.tap();
    await turnIs(turn + 1);
    slow.push(Date.now() - started);
    if (turn === 40) await shot('08-turn-40');
  }
  console.log(`Slowest turn: ${Math.max(...slow)} ms`);
  await shot('09-turn-90');
  if (!eras) throw new Error('Reaching a new era was never celebrated');
  if (await page.locator('.moment').isVisible()) await button('Continue').tap();

  // Every screen that can be opened, each closed again before the next.
  const close = () => button('Close').last().tap();
  await button('Rivals').tap();
  await shot('10-rivals');
  const towns = page.getByText('Independent towns');
  if (await towns.count()) {
    await towns.scrollIntoViewIfNeeded();
    await page.locator('.sheet .list').evaluate((e) => e.scrollTo(0, e.scrollHeight));
    await shot('11-towns');
  }
  await close();
  await button('Country').tap();
  await shot('13-country');
  await page.getByRole('tab', { name: /^Units/ }).tap();
  await shot('14-units');
  await page.getByRole('tab', { name: /^Score/ }).tap();
  await shot('15-score');
  await close();
  await page.locator('.research').tap();
  await page.getByRole('tab', { name: 'Technology tree' }).tap();
  await shot('16-tree');
  await page.locator('[data-tech="flight"]').tap();
  await shot('17-technology');
  await button('Back').last().tap();
  await close();
  await button('More').tap();
  await shot('18-more');
  await page.getByRole('button', { name: /^Encyclopedia/ }).tap();
  await shot('19-encyclopedia');
  await page.getByLabel('Search the encyclopedia').fill('iron');
  await shot('20-search');
  // The phone's back gesture steps back one screen at a time.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^What happened/ }).tap();
  await shot('21-news');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Settings/ }).tap();
  await button('Largest').tap();
  await page.getByRole('switch', { name: /^Stronger contrast/ }).tap();
  await shot('22-settings-largest');
  await close();
  await shot('23-game-largest');
  // Even with the biggest text, nothing at the top may cover anything else.
  const [bar, pill] = await Promise.all(['.top', '.research'].map((s) => page.locator(s).boundingBox()));
  if (bar.y + bar.height > pill.y) throw new Error('The research button covers the top bar');
  await button('Country').tap();
  await shot('24-country-largest');
  await close();
  await page.getByText('Turn ').first().waitFor();

  // Coming back after a few missed turns, and then the end of the match, by editing this phone's own save.
  const reopen = async (change) => {
    await page.evaluate(change);
    await page.reload();
    await page.getByRole('button', { name: /^Continue practice/ }).tap();
  };
  await reopen(() => {
    localStorage.setItem('strata.settings', '{}');
    localStorage.setItem('strata.visits', JSON.stringify([['practice', 80]]));
  });
  await page.getByText('While you were away').waitFor();
  await shot('25-away');
  await button('Close').last().tap();
  // Tapping land with nothing on it explains it.
  while (await button('Deselect').isVisible()) await button('Deselect').tap();
  const now = await view();
  const busy = new Set([...now.units, ...now.cities].map((x) => x.at));
  for (let tile = 0; tile < now.tiles.length; tile++) {
    if (busy.has(tile) || now.tiles[tile]?.o !== now.seat) continue;
    const at = await page.evaluate((t) => window.strataTest.screenOf(t), tile);
    if (at.x < 20 || at.x > 400 || at.y < 330 || at.y > 700) continue;
    await tapTile(tile);
    await page.getByText('Your land').waitFor();
    break;
  }
  await shot('26-tile');
  await reopen(() => {
    const save = JSON.parse(localStorage.getItem('strata.practice.practice'));
    const state = JSON.parse(save.state);
    state.turn = state.turnLimit;
    localStorage.setItem(
      'strata.practice.practice',
      JSON.stringify({ ...save, state: JSON.stringify(state) }),
    );
    localStorage.setItem('strata.visits', '[]');
  });
  await page
    .getByRole('button', { name: /^End turn/ })
    .first()
    .tap();
  if (await button('End turn anyway').isVisible()) await button('End turn anyway').tap();
  await page.getByText('Final scores').first().waitFor();
  await shot('27-ending');
  await button('Look at the map').tap();
  await button('Final scores').tap();
  await button('Leave match').tap();
  await page.getByRole('heading', { name: 'Strata' }).waitFor();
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
console.log(
  'The app opened, played 90 turns, opened every screen and showed no errors. Pictures are in shots/.',
);
process.exit(0);
