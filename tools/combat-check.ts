/**
 * Puts a staged late-game battle into the built app at the Pixel 9 Pro's size and plays it by tapping: an
 * attack from two sides with its preview, a fort, an air strike, a promotion, an upgrade and a nuclear launch. Then a
 * general gathers an army, marches it, attacks with it and learns a skill. Pictures go to shots/. Usage: npm run build && npm run combat-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  createMatch,
  disc,
  distance,
  type GameState,
  GENERAL_IDS,
  GENERALS,
  makeUnit,
  nextStep,
  runStep,
  seededRng,
  serialize,
  TECH_IDS,
  TRENCH_TURNS,
  terrainDef,
  type UnitTypeId,
  viewFor,
} from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

function stage() {
  const rng = seededRng(21);
  const s: GameState = createMatch({ speed: 'quick', seats: [] }, rng);
  while (s.turn < 100) runStep(s, nextStep(s)!, rng);
  Object.assign(s.players[0]!, {
    kind: 'human',
    name: 'Ann',
    gold: 5000,
    techs: [...TECH_IDS],
    research: null,
  });
  // At war with everyone, so that no neighbour at peace is too close to the nuclear launch.
  s.wars = Object.fromEntries([1, 2, 3, 4].map((seat) => [`0-${seat}`, s.turn]));
  const home = Object.values(s.cities).find((c) => c.owner === 0)!;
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
  const own = land.filter((i) => s.tiles[i]!.o === 0);
  const tank = place('modern-tank', 0, own[0]!, 12);
  const beside = land.find((i) => distance(s.grid, i, tank.at) === 1 && i !== own[1])!;
  const foe = place('infantry', 1, beside);
  const archer = place('archer', 0, own.find((i) => i !== beside && i !== tank.at)!);
  const far = land.filter((i) => distance(s.grid, i, home.at) === 3 && i !== archer.at)[0]!;
  const prey = place('artillery', 1, far);
  place('infantry', 1, land.filter((i) => distance(s.grid, i, home.at) === 4)[2]!);
  const bomber = place('stealth-bomber', 0, home.at);
  const bomb = place('atomic-bomb', 0, home.at);
  place('jet-fighter', 0, home.at);
  // A friend on another side of the enemy, a fort with a garrison, and a Worker about to build another.
  const free = own.filter((i) => !Object.values(s.units).some((u) => u.at === i));
  const round = land.filter((i) => distance(s.grid, i, foe.at) === 1 && distance(s.grid, i, tank.at) > 1);
  const friend = place('infantry', 0, round.find((i) => !Object.values(s.units).some((u) => u.at === i))!);
  const plain = free.filter((i) => i !== friend.at && !s.tiles[i]!.r && !s.tiles[i]!.q);
  const fort = place('rifleman', 0, plain[0]!);
  s.tiles[fort.at]!.i = 'fort';
  // A player's map shows what they last saw, which is only refreshed as a turn ends.
  Object.assign(s.players[0]!.known[fort.at]!, { i: 'fort' });
  const worker = place('worker', 0, plain[1]!);
  delete s.tiles[worker.at]!.i;
  Object.assign(s.players[0]!.known[worker.at]!, { i: undefined });
  Object.assign(foe, { dug: TRENCH_TURNS, order: { do: 'fortify' } });
  return { state: s, home: home.at, tank, foe, archer, prey, bomber, bomb, fort, worker };
}

/** A general with soldiers around, and an enemy a short march away. */
function muster() {
  const rng = seededRng(21);
  const s: GameState = createMatch({ speed: 'quick', seats: [] }, rng);
  while (s.turn < 60) runStep(s, nextStep(s)!, rng);
  Object.assign(s.players[0]!, { kind: 'human', name: 'Ann' });
  s.wars = { '0-1': s.turn };
  const home = Object.values(s.cities).find((c) => c.owner === 0)!;
  for (const u of Object.values(s.units)) {
    if (distance(s.grid, u.at, home.at) <= 9) delete s.units[u.id];
    else if (u.owner === 0) u.order = { do: 'fortify' };
  }
  const open = (i: number) => {
    const t = terrainDef(s.tiles[i]!.t);
    return !t.water && !t.impassable && !Object.values(s.cities).some((c) => c.at === i);
  };
  // Somewhere with room for everyone.
  const middle = disc(s.grid, home.at, 3)
    .filter((i) => i !== home.at && open(i) && s.tiles[i]!.o === 0)
    .sort((a, b) => disc(s.grid, b, 3).filter(open).length - disc(s.grid, a, 3).filter(open).length)[0]!;
  const land = disc(s.grid, middle, 2).filter((i) => i !== middle && open(i));
  const place = (type: UnitTypeId, owner: number, at: number, xp = 0) => {
    const u = makeUnit(rng, type, owner, at, xp);
    s.units[u.id] = u;
    return u;
  };
  const general = place('general', 0, middle, 12);
  general.who = GENERAL_IDS.find((id) => GENERALS[id].civ === s.players[0]!.civ)!;
  const soldiers = (['swordsman', 'spearman', 'horseman', 'archer'] as const).map((t, n) =>
    place(t, 0, n ? land[n]! : middle),
  );
  const ring = disc(s.grid, middle, 5).filter((i) => distance(s.grid, i, middle) >= 4 && open(i));
  const foe = place('swordsman', 1, ring[0]!);
  foe.order = { do: 'fortify' };
  const to = land.sort((a, b) => distance(s.grid, a, foe.at) - distance(s.grid, b, foe.at))[0]!;
  return { state: s, general, soldiers, foe, to };
}

const scene = stage();
if (!viewFor(scene.state, 0).units.some((u) => u.id === scene.prey.id))
  throw new Error('Scene is out of sight');
const meta = {
  version: 1,
  id: 'practice',
  status: 'playing',
  speed: 'quick',
  deadline: null,
  active: true,
  idleTurns: 0,
};
const army = muster();
const saveOf = (s: GameState) => {
  const seats = [{ uid: 'me', name: 'Ann', civ: s.players[0]!.civ }];
  return JSON.stringify({ meta: JSON.stringify({ ...meta, seats }), state: serialize(s) });
};
const saved = saveOf(scene.state);

const server = await preview({ root: path('packages/app'), preview: { port: 4198 } });
const browser = await chromium.launch();
const problems: string[] = [];
let attacked = false;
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
    const at = await page.evaluate((t: number) => (globalThis as any).strataTest.screenOf(t), tile);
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

  // The same phone, another match: a general and an army.
  await page.goto(url);
  await page.evaluate(
    (all: string) => localStorage.setItem('strata.practice.practice', all),
    saveOf(army.state),
  );
  await page.goto(`${url}?test&seed=5`);
  await button(/^Continue practice/).tap();
  await page.waitForFunction(() => 'strataTest' in globalThis);
  await page.waitForTimeout(700);
  if (await close.isVisible()) await close.tap();
  const name = GENERALS[army.general.who!].name;
  await select(army.general.at, name);
  await shot('40-general');
  await button('Promote').tap();
  await shot('41-general-skills');
  await button(/^Large Staff/).tap();
  await page.getByText('Learning Large Staff').waitFor();
  await button(/^Form an army of 4/).tap();
  await page.getByText(/^Army: 4 of 4/).waitFor();
  await shot('42-army');
  await tapTile(army.to);
  await expectOrder(army.general.id, 'move');
  const orders = await Promise.all(army.soldiers.map((u) => unit(u.id)));
  if (orders.some((u) => !u.order)) throw new Error('One tap did not move the whole army');
  await shot('43-march');
  // Nobody in the army asks for orders of their own.
  if (await button('Next unit').isVisible()) throw new Error('A soldier of the army still asks for orders');
  for (let n = 0; n < 6; n++) {
    await endTurn();
    await page.getByText(new RegExp(`^Turn ${61 + n}/`)).waitFor();
    if (await close.isVisible()) await close.tap();
    const [g, foe] = [await unit(army.general.id), await unit(army.foe.id)];
    if (!g || !foe) break;
    if (!n && !g.perks.includes('large-staff')) throw new Error('The general learned nothing');
    if (!(await page.locator('.card h3', { hasText: name }).isVisible())) await select(g.at, name);
    if (!n) await shot('44-arrived');
    await tapTile(foe.at);
    if (await page.locator('.preview', { hasText: /attacks? the/ }).isVisible()) {
      await shot('45-army-attack');
      await endTurn();
      await page.getByText(new RegExp(`^Turn ${62 + n}/`)).waitFor();
      await shot('46-army-fought');
      attacked = true;
      break;
    }
  }
  if (!attacked) throw new Error('The army never got to attack');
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
  'Attack, flanking, fort, promotion, upgrade, air strike, nuclear launch and a general with an army all worked. Pictures are in shots/.',
);
process.exit(0);
