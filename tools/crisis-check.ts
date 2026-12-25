/**
 * Plays a plague, and then peoples on the move, in the built app at the Pixel 9 Pro's size, by tapping: the
 * warning, the first turn, Healers, closing gates, offering a home, and how it ends. Pictures go to shots/.
 * Usage: npm run build && npm run crisis-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { CRISES, CRISIS_KINDS, type CrisisKind, crisisDates, serialize, type viewFor } from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';
import { need, stageMatch } from './stage.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

const SPEED = 'quick';
/** The crisis of the Renaissance, long after countries have cities to lose and gold to give. */
const ERA = 3;
/** The turn before it is announced. */
const s = stageMatch(
  23,
  (m) => crisisDates(ERA, m.turnLimit, SPEED).omen - 1,
  (m) => {
    need(
      Object.values(m.cities).filter((c) => c.owner === 0).length > 2 || null,
      'a player with three cities',
    );
    return m;
  },
);
const dates = crisisDates(ERA, s.turnLimit, SPEED);
const me = s.players[0]!;
Object.assign(me, { kind: 'human', name: 'Ann', gold: 600 });

/** The match, in which this kind of crisis is the only one left to come. */
const savedFor = (kind: CrisisKind): string => {
  s.crises = {
    now: null,
    past: [{ kind: kind === 'plague' ? 'peoples' : 'plague', era: 1, grades: s.players.map(() => 'fair') }],
  };
  const meta = {
    version: 1,
    id: 'practice',
    status: 'playing',
    speed: SPEED,
    seats: [{ uid: 'me', name: 'Ann', civ: me.civ }],
    deadline: null,
    active: true,
    idleTurns: 0,
  };
  return JSON.stringify({ meta: JSON.stringify(meta), state: serialize(s) });
};

const server = await preview({ root: path('packages/app'), preview: { port: 4199 } });
const browser = await chromium.launch();
const problems: string[] = [];
async function play(kind: CrisisKind) {
  const { name } = CRISES[kind][ERA];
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
    await shot(`7x-${kind}-stuck`);
    throw new Error(`Never happened: ${what}`);
  };
  /** Rulers with something to say and new ages open on top of everything else. */
  const listen = async (keep = false) => {
    await page.waitForTimeout(400);
    const top = page.locator('.moment, .audience').last();
    while (await top.isVisible()) {
      if (keep && (await top.getAttribute('aria-label')) === name) return;
      const go = top.getByRole('button', { name: 'Continue' });
      await ((await go.isVisible()) ? go : top.locator('button').last()).tap();
      await page.waitForTimeout(200);
    }
  };
  const closeAll = async () => {
    const close = page.locator('.sheet').getByRole('button', { name: 'Close', exact: true });
    while (await close.count()) {
      await close.last().tap();
      await page.waitForTimeout(200);
    }
  };
  const endTurn = async (turn: number, keep = false) => {
    await closeAll();
    await button(/^End turn/).tap();
    const anyway = button('End turn anyway');
    await page.waitForTimeout(300);
    if (await anyway.isVisible()) await anyway.tap();
    await until(`turn ${turn}`, (v) => v.turn === turn);
    await listen(keep);
  };

  const url = server.resolvedUrls!.local[0]!;
  await page.goto(url);
  await page.evaluate((all: string) => localStorage.setItem('strata.practice.practice', all), savedFor(kind));
  const tips = JSON.stringify(TIPS.map((t) => t.id).filter((id) => id !== 'plague' && id !== 'folk'));
  await page.evaluate((all: string) => localStorage.setItem('strata.tips', all), tips);
  await page.goto(`${url}?test&seed=5`);
  await button(/^Continue practice/).tap();
  await page.waitForFunction(() => 'strataTest' in globalThis);
  await listen();

  const announced = page.locator(`.moment[aria-label="${name}"]`);
  await endTurn(dates.omen, true);
  await shot(`70-${kind}-omen`);
  await announced.getByRole('button', { name: 'What can I do?' }).tap();
  await shot(`71-${kind}-prepare`);
  await closeAll();
  for (let t = dates.omen + 1; t < dates.starts; t++) await endTurn(t);
  await endTurn(dates.starts);
  await shot(`72-${kind}-begins`);
  if ((await view()).crises?.now?.kind !== kind) throw new Error(`No ${kind}`);
  let next = dates.starts + 1;
  const openCrisis = async () => {
    await closeAll();
    await page.locator('.dock').getByRole('button', { name: 'More' }).tap();
    await page.getByRole('button', { name: /^Crises/ }).tap();
  };
  if (kind === 'peoples') {
    // They set out from far away, so the first of them may come into sight later.
    while (next <= dates.ends && !(await view()).units.some((u) => u.folk)) await endTurn(next++);
    await openCrisis();
  }
  await page.locator('.sheet').getByRole('button', { name: 'Show', exact: true }).first().tap();
  await page.waitForTimeout(1500);
  await shot(`73-${kind}-card`);

  const clearMap = async () => {
    // An event from history may have opened by itself, on top of the map.
    await closeAll();
    for (const name of ['Deselect', 'Close news', 'Close']) {
      const b = page.getByRole('button', { name, exact: true }).last();
      if (await b.isVisible()) await b.tap();
    }
    await page.waitForTimeout(900);
  };
  if (kind === 'plague') {
    await button('Close the gates').tap();
    await until('closing the gates', (v) => v.cities.some((c) => c.own?.shut));
    await shot('74-plague-gates');
    const healers = (await view()).units.filter((u) => u.type === 'healers' && u.owner === 0);
    await clearMap();
    await shot('74b-plague-map');
    if (!healers.length) throw new Error('No Healers came');
    await page.locator('.dock').getByRole('button', { name: 'More' }).tap();
    await page.getByRole('button', { name: /^Crises/ }).tap();
    await page
      .getByRole('button', { name: /^Healers/ })
      .first()
      .tap();
    await page.waitForTimeout(1500);
    await shot('75-plague-healers');
  } else {
    while (!(await view()).units.some((u) => u.folk?.host)) await endTurn(next++);
    await openCrisis();
    await shot('73b-peoples-near');
    // The card of the unit chosen earlier has the same button, underneath.
    await page
      .locator('.sheet')
      .getByRole('button', { name: /^Offer a home in/ })
      .first()
      .tap();
    await until('offering a home', (v) => Object.keys(v.you.plan.welcome).length === 1);
    await shot('74-peoples-offered');
  }
  await endTurn((await view()).turn + 1);
  await clearMap();
  await shot(`76-${kind}-next`);
  for (let t = (await view()).turn + 1; t <= dates.ends; t++) await endTurn(t);
  await shot(`77-${kind}-last`);
  await endTurn(dates.ends + 1, true);
  await shot(`78-${kind}-over`);
  const over = (await view()).crises!.past.at(-1)!;
  const tally = (await view()).you.events.findLast((e) => e.type === 'crisis-over');
  console.log(`${name}: ${over.grade}, ${JSON.stringify(tally)}`);
  await listen();
  await page.locator('.dock').getByRole('button', { name: 'More' }).tap();
  await page.getByRole('button', { name: /^Crises/ }).tap();
  await shot(`79-${kind}-history`);
  await page.close();
}
try {
  await Promise.all(CRISIS_KINDS.map(play));
  console.log('Pictures are in shots/.');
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
