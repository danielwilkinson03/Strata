/**
 * Plays what happens after a defeat in the built app, at the Pixel 9 Pro's size, by tapping: the country falls,
 * the player chooses an independent town, leads it, and picks the country it stands by. Pictures go to shots/.
 * Usage: npm run build && npm run lead-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serialize, type viewFor } from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';
import { need, stageMatch } from './stage.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

/** Which map to begin with, to try the check on another one: `npm run lead-check -- 50`. */
const SEED = Number(process.argv[2] ?? 21);

const s = stageMatch(
  SEED,
  () => 85,
  (match) => {
    need(match.towns.length > 1, 'towns to take over');
    return match;
  },
);
const me = s.players[0]!;
Object.assign(me, { kind: 'human', name: 'Ann' });
// Another country has just taken all that Ann had.
const winner = s.players.find((p) => p.seat && p.alive)!;
for (const c of Object.values(s.cities))
  if (c.owner === 0) Object.assign(c, { owner: winner.seat, capital: undefined });
for (const t of s.tiles) if (t.o === 0) t.o = winner.seat;
for (const u of Object.values(s.units)) if (u.owner === 0) delete s.units[u.id];
for (const t of s.towns) if (!t.met.includes(0)) t.met.push(0);
for (const p of s.players) if (p !== me && !me.met.includes(p.seat)) me.met.push(p.seat);

const meta = {
  version: 1,
  id: 'practice',
  status: 'playing',
  speed: 'quick',
  seats: [{ uid: 'me', name: 'Ann', civ: me.civ }],
  deadline: null,
  active: true,
  idleTurns: 0,
};
const saved = JSON.stringify({ meta: JSON.stringify(meta), state: serialize(s) });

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
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (e: Error) => problems.push(e.message));
  const shot = async (name: string) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${path('shots')}/${name}.png` });
  };
  const button = (name: string | RegExp) => page.getByRole('button', { name }).first();
  const view = (): Promise<ReturnType<typeof viewFor>> =>
    // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
    page.evaluate(() => (globalThis as any).strataTest.view());
  const until = async (what: string, test: (v: ReturnType<typeof viewFor>) => boolean) => {
    for (let i = 0; i < 100; i++) {
      if (test(await view())) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`Never happened: ${what}`);
  };
  /** Rulers with something to say and new ages open on top of everything else. */
  const listen = async () => {
    await page.waitForTimeout(400);
    const top = page.locator('.moment, .audience').last();
    while (await top.isVisible()) {
      const go = top.getByRole('button', { name: 'Continue' });
      await ((await go.isVisible()) ? go : top.locator('button').last()).tap();
      await page.waitForTimeout(200);
    }
  };
  const endTurn = async (turn: number) => {
    await button(/^End turn/).tap();
    const anyway = button('End turn anyway');
    await page.waitForTimeout(300);
    if (await anyway.isVisible()) await anyway.tap();
    await until(`turn ${turn}`, (v) => v.turn === turn);
    await listen();
  };

  const url = server.resolvedUrls!.local[0]!;
  await page.goto(url);
  await page.evaluate((all: string) => localStorage.setItem('strata.practice.practice', all), saved);
  const tips = JSON.stringify(TIPS.map((t) => t.id).filter((id) => id !== 'town-friend'));
  await page.evaluate((all: string) => localStorage.setItem('strata.tips', all), tips);
  await page.goto(`${url}?test&seed=5`);
  await button(/^Continue practice/).tap();
  await page.waitForFunction(() => 'strataTest' in globalThis);
  // Ann still has one turn, on which there is nothing left to do.
  await endTurn(86);
  await until('the fall', (v) => !v.players[0]!.alive);
  await page.getByText('Your country has fallen').first().waitFor();
  await shot('60-fallen');
  await button('Look at the map').tap();
  await shot('60b-fallen-map');
  await button('Lead a town').tap();
  await button(/^Lead [A-Z]/).tap();
  await until('choosing a town', (v) => typeof v.you.plan.lead === 'number');
  await shot('61-chosen');
  await button('Look at the map').tap();
  await shot('61b-chosen-map');
  await button('Choose another town').tap();
  await page
    .locator('.sheet')
    .getByRole('button', { name: /^Take over/ })
    .tap();
  await until('leading the town', (v) => v.players[0]!.alive);
  await listen();
  await page
    .getByText(/^You lead/)
    .first()
    .waitFor();
  await shot('62-your-town');
  // The town may stand by its old ally already, so this picks another country.
  await page.locator('.sheet button.row[aria-pressed="false"]:not([disabled])').last().tap();
  await until('standing by a country', (v) => typeof v.you.plan.friend === 'number');
  await shot('63-stands-by');
  await page.getByRole('button', { name: 'Close', exact: true }).last().tap();
  await shot('64-map');
  await endTurn(88);
  const v = await view();
  const friend = v.players[0]!.friend;
  if (friend === undefined) throw new Error('The town stands by nobody');
  await page.locator('.dock').getByRole('button', { name: 'Rivals' }).tap();
  await button('Your town').waitFor();
  await shot('65-rivals');
  await page.getByRole('tab', { name: 'Winning' }).tap();
  await page.getByText('You lead a town').waitFor();
  await shot('66-winning');
  const { gold, income } = v.you;
  console.log(`Leads a town with ${gold} gold, ${JSON.stringify(income)} a turn. Pictures are in shots/.`);
} catch (error) {
  problems.push(String(error));
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
