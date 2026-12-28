/**
 * Chooses every match rule on the form for a new match in the built app, at the Pixel 9 Pro's size, and plays on:
 * a later start on the real Earth with realistic power and a shuffled technology tree. Pictures go to shots/.
 * Usage: npm run build && npm run rules-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { firstTurn, needsOf, SPEEDS, TECH_IDS, techDef, type View } from '@strata/engine';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

const server = await preview({ root: path('packages/app'), preview: { port: 4194 } });
const browser = await chromium.launch();
const problems: string[] = [];
const expect = (what: string, fine: boolean) => {
  if (!fine) throw new Error(`Not so: ${what}`);
};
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
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${path('shots')}/${name}.png` });
  };
  const button = (name: string | RegExp) => page.getByRole('button', { name }).first();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const view = (): Promise<View> => page.evaluate(() => (globalThis as any).strataTest.view());
  const close = () => page.getByRole('button', { name: 'Close', exact: true }).last().tap();
  const top = async (text: string) => {
    // biome-ignore lint/suspicious/noExplicitAny: runs in the page
    await page.getByText(text, { exact: true }).evaluate((e: any) => e.scrollIntoView({ block: 'start' }));
  };

  await page.goto(`${server.resolvedUrls!.local[0]}?test&seed=5`);
  await button(/^New practice match/).tap();
  await page.getByPlaceholder('Player').fill('Ann');
  await button(/^Blitz/).tap();
  expect('realistic power is only there for Earth', !(await button('Realistic power').isVisible()));
  await top('Start in');
  await shot('90-rules');
  await button(/^Earth/).tap();
  await button(/^Renaissance Era/).tap();
  await button('Nuclear weapons').tap();
  await button('Crises').tap();
  await button('More raiders').tap();
  await button('Shuffled technology tree').tap();
  await button('True starting places').tap();
  expect('no warning yet', !(await page.getByText('This isn’t fair').isVisible()));
  await button('Realistic power').tap();
  await page.getByText('This isn’t fair').waitFor();
  await top('Start in');
  await shot('91-rules-chosen');
  await top('Your country');
  await shot('92-power-of-countries');
  await button(/^England/).tap();
  await button(/^Start$/).tap();
  await page.waitForFunction(() => 'strataTest' in globalThis);
  await page.waitForTimeout(1200);

  const begun = await view();
  expect('it starts on a later turn', begun.turn === firstTurn({ era: 3 }, SPEEDS.blitz.turns));
  expect(
    'all rules arrived',
    begun.rules.power && begun.rules.homes && !begun.rules.nukes && !begun.rules.crises,
  );
  expect(
    'the tree is another one',
    TECH_IDS.some((t) => String(needsOf(t, begun.tree)) !== String(techDef(t).needs)),
  );
  await shot('93-late-start');
  // Beginner tips would sit on top of the screens.
  for (let i = 0; i < 12 && (await button('Got it').isVisible()); i++) await button('Got it').tap();

  const send = (action: object) =>
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    page.evaluate((a: object) => (globalThis as any).strataTest.send(a), action);
  const { width } = begun.grid;
  const gap = (a: number, b: number) => {
    const across = Math.abs((a % width) - (b % width));
    return Math.max(
      Math.min(across, width - across),
      Math.abs(Math.floor(a / width) - Math.floor(b / width)),
    );
  };
  const endTurn = async () => {
    const { turn } = await view();
    await button(/^End turn/).tap();
    const anyway = button('End turn anyway');
    await page.waitForTimeout(200);
    if (await anyway.isVisible()) await anyway.tap();
    await page.getByText(`Turn ${turn + 1} of`).waitFor();
    await page.waitForTimeout(300);
    // A new era or age, a ruler's words and a moment from history come first.
    const first = page.locator('.moment, .audience').last();
    const later = button('Decide later');
    for (let quiet = 0; quiet < 3; quiet++) {
      const go = first.getByRole('button', { name: 'Continue' });
      if (await go.isVisible()) await go.tap();
      else if (await first.isVisible()) await first.locator('button').last().tap();
      else if (await later.isVisible()) await later.tap();
      else continue;
      quiet = -1;
      await page.waitForTimeout(200);
    }
    if (await page.locator('.sheet').isVisible()) await close();
  };
  let told = '';
  for (let n = 0; n < 14 && !told; n++) {
    const v = await view();
    for (const u of v.units.filter((x) => x.owner === v.seat && x.type === 'settler' && !x.order)) {
      const cities = (await view()).cities;
      if (cities.every((c) => gap(c.at, u.at) > 3))
        await send({ type: 'order', unit: u.id, order: { do: 'found' } });
    }
    const { choices, research } = v.you;
    if (!research && choices[0]) await send({ type: 'research', tech: choices[0].tech });
    for (const c of v.cities)
      if (c.own && !c.own.making) await send({ type: 'produce', city: c.id, item: 'unit:worker' });
    await endTurn();
    const mine = page.getByText('your country is now a superpower');
    if (await mine.first().isVisible()) {
      told = (await mine.first().textContent()) ?? '';
      await shot('94-superpower');
    }
  }
  expect('the news says that Britain became a superpower', told !== '');
  const now = await view();
  expect('its power went up', now.players[0]!.power?.level === 4);
  if (await button('Close news').isVisible()) await button('Close news').tap();

  await button('Choose research')
    .tap({ timeout: 500 })
    .catch(() => page.locator('[data-hint=research]').tap());
  await page.getByRole('tab', { name: 'Technology tree' }).tap();
  await shot('95-shuffled-tree');
  await close();
  await page.locator('.dock').getByRole('button', { name: 'Rivals' }).tap();
  await page.getByText('Superpower in this era').first().waitFor();
  await shot('96-rivals-power');
  await close();
  await page.locator('.dock').getByRole('button', { name: 'Country' }).tap();
  await page.getByRole('tab', { name: /^Score/ }).tap();
  await page.getByText('Rules of this match').waitFor();
  await shot('97-match-rules');
  await page.getByRole('tab', { name: /^Strengths/ }).tap();
  await page.getByText('Power in this era').scrollIntoViewIfNeeded();
  await shot('98-power');
  await page.locator('.sheet .row', { hasText: 'Superpower' }).tap();
  await page.getByText('There are five levels').waitFor();
  await shot('99-power-page');
  if (problems.length) throw new Error(problems.join('\n'));
  console.log('Every rule can be chosen, and the match plays on');
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
