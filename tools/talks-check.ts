/**
 * Puts a staged late-game match into the built app at the Pixel 9 Pro's size and goes through everything
 * between countries by tapping: answering a deal, taking a city for peace, condemning a rival, an embargo,
 * offering one, ending a treaty, lending a town what it asks for, sending a spy, joining a coalition, voting on rules and for a leader in the
 * World Council, asking for a vote, paying raiders, hiring a soldier, founding a company and starting a space project. Pictures go to shots/. Usage: npm run build && npm run talks-check
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  councilTurns,
  dealTurns,
  distance,
  type GameState,
  neighbours,
  noTerms,
  RAIDERS,
  serialize,
  TECH_IDS,
  viewFor,
} from '@strata/engine';
import { preview } from 'vite';
import { TIPS } from '../packages/app/src/guide/tips.ts';
import { need, stageMatch, Unsuitable } from './stage.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path('shots'), { recursive: true });

/** Which map to begin with, to try the check on another one: `npm run talks-check -- 50`. */
const SEED = Number(process.argv[2] ?? 33);

function stage(s: GameState): GameState {
  const [me, ally, trader, rival] = s.players as [
    GameState['players'][0],
    GameState['players'][0],
    GameState['players'][0],
    GameState['players'][0],
  ];
  Object.assign(me, {
    kind: 'human',
    name: 'Ann',
    gold: 1500,
    techs: [...TECH_IDS],
    projects: ['satellite'],
  });
  s.wars = {};
  for (const p of s.players) {
    p.met = s.players.map((o) => o.seat).filter((o) => o !== p.seat);
    p.known = p.known.map((k, i) => k ?? me.known[i] ?? null);
    p.society.renown = s.players.map((o) => Math.round(o.society.total * 0.6));
  }
  // So that rival cities are on Ann's map.
  me.known = me.known.map((k, i) => k ?? s.players.map((p) => p.known[i]).find(Boolean) ?? null);
  s.pacts = [
    { kind: 'alliance', pair: [0, ally.seat], since: s.turn - 20 },
    { kind: 'borders', pair: [0, trader.seat], since: s.turn - 9 },
  ];
  s.flows = [
    { from: trader.seat, to: 0, gold: 6, since: s.turn - 3, until: s.turn + dealTurns(s.speed) - 3 },
  ];
  me.proposals = {
    [trader.seat]: {
      give: { ...noTerms(), gold: Math.min(80, Math.floor(trader.gold)), income: 4 },
      take: { ...noTerms(), gold: 25 },
      pacts: ['research'],
    },
  };
  trader.techs = [...TECH_IDS];
  me.spies = [0, 1].map((skill) => ({
    id: `spy${skill}`,
    skill,
    city: null,
    mission: null,
    due: null,
    next: null,
    report: null,
  }));
  // Ann has not hired anyone yet.
  for (const u of Object.values(s.units)) if (u.owner === 0) delete u.until;
  // Raiders by the sea near Ann, with a ship.
  const home = need(
    Object.values(s.cities).find((c) => c.owner === 0),
    'a city of your own',
  );
  // One company runs, and three more sources of another luxury wait for one.
  const land = s.tiles.flatMap((t, i) =>
    t.o === 0 && !['coast', 'ocean', 'mountain'].includes(t.t) ? [i] : [],
  );
  const farms = land
    .filter((i) => !Object.values(s.cities).some((c) => c.at === i) && !s.tiles[i]!.w && !s.tiles[i]!.q)
    .slice(0, 7);
  need(farms.length === 7, 'land for seven sources');
  for (const [k, i] of farms.entries())
    Object.assign(s.tiles[i]!, { r: k < 4 ? 'tea' : 'silk', i: 'plantation' });
  s.companies = [
    ...s.companies.filter((c) => c.by !== 0),
    { by: 0, good: 'tea', city: home.id, since: s.turn - 30, grown: 20 },
  ];
  const wet = (i: number) => s.tiles[i]!.t === 'coast' && !Object.values(s.units).some((u) => u.at === i);
  const shore = need(
    s.tiles
      .flatMap((t, i) =>
        t.o === undefined && !t.fl && t.t !== 'coast' && t.t !== 'ocean' && t.t !== 'mountain' ? [i] : [],
      )
      .filter((i) => neighbours(s.grid, i).some(wet) && !Object.values(s.units).some((u) => u.at === i))
      .sort((a, b) => distance(s.grid, a, home.at) - distance(s.grid, b, home.at))[0],
    'free land by the sea',
  );
  s.camps = [{ at: shore, ready: 0 }];
  // Nobody else is close enough to clear the camp in the turn in which Ann pays it.
  for (const u of Object.values(s.units))
    if (u.owner !== 0 && distance(s.grid, u.at, shore) <= 10) delete s.units[u.id];
  // Camps Ann heard of from others are gone now.
  for (const k of me.known) if (k) delete k.camp;
  const berth = neighbours(s.grid, shore).find(wet)!;
  for (const [id, type, at] of [
    ['guard', 'mechanized-infantry', shore],
    ['pirate', 'destroyer', berth],
  ] as const)
    s.units[id] = {
      id,
      type,
      owner: RAIDERS,
      at,
      hp: 100,
      order: null,
      xp: 0,
      perks: [],
      pick: null,
      camp: shore,
    };
  me.known[shore] = { ...s.tiles[shore]!, camp: 1 } as (typeof me.known)[number];
  // One more was caught, in a city Ann knows, and waits to be freed.
  const prison = need(
    Object.values(s.cities).find((c) => c.owner === rival.seat && me.known[c.at]),
    'a rival city you know',
  );
  me.spies.push({
    ...me.spies[0]!,
    id: 'caught',
    skill: 2,
    held: { city: prison.id, by: rival.seat, until: s.turn + 4 },
  });
  Object.assign(me.society, { beliefs: ['pilgrimage', 'almsgiving'], faith: 400 });
  prison.followers = { 0: 46 };
  for (const c of Object.values(s.cities)) if (c.owner === 0) c.followers = { 1: 22, [rival.seat]: 44 };

  s.council.leader = rival.seat;
  s.council.last = {
    turn: councilTurns(s.turnLimit)[0]!,
    needed: 9,
    votes: s.players.map((p) => ({ seat: p.seat, to: p.seat === 4 ? null : rival.seat, count: 2 })),
  };
  s.treasures['lewis-chessmen'] = { owner: 0, city: null };
  // A war to end with terms, and a past to look back on.
  const enemy = s.players[4]!;
  s.wars['0-4'] = s.turn - 12;
  s.deeds = [
    { by: enemy.seat, to: 0, what: 'surprise-war', turn: s.turn - 12 },
    { by: enemy.seat, to: trader.seat, what: 'broke-deal', turn: s.turn - 9 },
    { by: rival.seat, to: 0, what: 'spy-caught', turn: s.turn - 6 },
    { by: 0, to: ally.seat, what: 'kept-promise', turn: s.turn - 5 },
  ];
  s.statements = [{ by: ally.seat, on: enemy.seat, say: 'condemn', since: s.turn - 4, until: s.turn + 9 }];
  s.embargoes = [{ by: ally.seat, on: enemy.seat, since: s.turn - 4 }];
  s.vows = [{ by: trader.seat, to: 0, what: 'no-war', since: s.turn - 3, until: s.turn + 13 }];
  const theirs = Object.values(s.cities).filter(
    // Nobody gives up the city that guides its Mars expedition.
    (c) => c.owner === enemy.seat && !c.capital && c.id !== enemy.ship?.city,
  );
  const offered = need(theirs[0], 'a city to bargain with');
  for (const c of theirs) {
    const known = me.known[c.at];
    if (known) known.city = { id: c.id, name: c.name, owner: c.owner, size: c.size, hp: 100, maxHp: 100 };
  }
  // Two rules to vote on, one in force, and a call to join forces that one country has answered.
  s.laws = {
    agenda: { turn: s.turn, laws: ['free-trade', 'luxury-tax'] },
    active: [{ law: 'luxury-tax', since: s.turn - 20 }],
    last: null,
  };
  s.coalitions = [
    { against: rival.seat, why: 'nuke', since: s.turn - 2, until: s.turn, formed: false, members: [1, 2] },
  ];
  enemy.gold = 500;
  me.proposals[enemy.seat] = {
    give: { ...noTerms(), cities: [offered.id], vows: ['no-war'] },
    take: { ...noTerms(), gold: 40 },
    pacts: ['peace'],
  };
  // Independent towns that ask for something: a luxury to borrow, a soldier near by, and the end of a camp.
  const [lender, guarded, camped] = s.towns;
  if (!lender || !guarded || !camped) throw new Unsuitable('The scene needs three towns');
  const mine = s.tiles.findIndex((t, i) => t.o === 0 && !Object.values(s.cities).some((c) => c.at === i));
  Object.assign(s.tiles[mine]!, { r: 'silk', i: 'plantation' });
  const ask = { until: s.turn + 7, done: [], watch: [1, 0, 0, 0, 0] };
  lender.ask = { kind: 'goods', resource: 'silk', ...ask };
  guarded.ask = { kind: 'guard', ...ask };
  camped.ask = { kind: 'camp', at: s.cities[camped.city]!.at + 2, ...ask };
  s.camps.push({ at: camped.ask.at, ready: 0 });
  for (const t of [lender, guarded, camped]) {
    if (!t.met.includes(0)) t.met.push(0);
    delete s.wars[`0-${t.owner}`];
    t.standing[0] = Math.round(t.standing[0]!);
  }
  lender.ally = 0;
  return s;
}

const scene = stageMatch(SEED, (s) => councilTurns(s.turnLimit)[1]!, stage);
const before = viewFor(scene, 0);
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
// The same match with the vote on rules still ahead, to bargain for votes.
scene.laws.agenda!.turn += 3;
const ahead = JSON.stringify({ meta: JSON.stringify(meta), state: serialize(scene) });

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
  const shot = async (name: string) => {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${path('shots')}/${name}.png` });
  };
  const button = (name: string | RegExp) => page.getByRole('button', { name }).first();
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const view = () => page.evaluate(() => (globalThis as any).strataTest.view());
  const tab = (name: string | RegExp) => page.getByRole('tab', { name }).tap();
  /** Scrolls the open panel, as a share of its length. */
  const scroll = (share: number) =>
    // biome-ignore lint/suspicious/noExplicitAny: runs in the page
    list.evaluate((e: any, n: number) => e.scrollTo(0, e.scrollHeight * n), share);
  const list = page.locator('.sheet:not([data-covered]) .list');
  const close = () => page.getByRole('button', { name: 'Close', exact: true }).last().tap();
  /** Waits until the match itself holds what was tapped. */
  const until = async (what: string, test: (you: ReturnType<typeof viewFor>['you']) => boolean) => {
    for (let i = 0; i < 40; i++) {
      if (test((await view()).you)) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`Never happened: ${what}`);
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
  // Beginner tips would sit on top of the screens.
  const tips = JSON.stringify(TIPS.map((t) => t.id));
  await page.evaluate((all: string) => localStorage.setItem('strata.tips', all), tips);
  await page.goto(`${url}?test&seed=5`);
  await button(/^Continue practice/).tap();
  await page.waitForFunction(() => 'strataTest' in globalThis);
  await page.waitForTimeout(700);
  await button('Close news')
    .tap({ timeout: 1000 })
    .catch(() => {});

  const trader = before.players[2]!;
  // By its heading: a card also names the country's allies and enemies.
  const card = (name: string) =>
    page.locator('.sheet .rival').filter({ has: page.locator('header', { hasText: name }) });
  await page.locator('.dock').getByRole('button', { name: 'Rivals' }).tap();
  await page.getByText(`${trader.name} offers you a deal`).waitFor();
  await shot('50-rivals');
  await card(trader.name).getByRole('button', { name: 'See their deal' }).tap();
  await shot('51-their-deal');
  await button('Accept').tap();
  await until('accepting the deal', (you) => you.plan.accept[2] === 25);
  await button(/^End it, with/).tap();
  await until('ending the treaty', (you) => you.plan.leave.length === 1);
  await button('More: Gold').tap();
  await button('Lewis Chessmen').tap();
  await scroll(0.45);
  await shot('52-build-a-deal');
  await scroll(1);
  await button('More: Their gold each turn').tap();
  await shot('53-ask');
  await button('Offer this deal').tap();
  await until('offering a deal', (you) => you.plan.deals[2]?.give.treasures.length === 1);
  await scroll(1);
  await shot('54-offered');
  await page.getByRole('button', { name: 'Back', exact: true }).last().tap();

  const enemy = before.players[4]!;
  await card(enemy.name).locator('.trust').tap();
  await page.getByText('What people remember').waitFor();
  await shot('54b-reputation');
  await button('Condemn').tap();
  await until('condemning', (you) => you.plan.words[4] === 'condemn');
  await button('Stop all trade').tap();
  await until('planning an embargo', (you) => you.plan.embargo[4] === true);
  await scroll(1);
  await shot('54c-condemned');
  await page.getByRole('button', { name: 'Back', exact: true }).last().tap();
  await card(enemy.name).getByRole('button', { name: 'See their deal' }).tap();
  await shot('54d-peace-terms');
  await button('Accept').tap();
  await until('accepting peace terms', (you) => you.plan.accept[4] === 40);
  await scroll(0.7);
  await shot('54e-cities-and-promises');
  await page.getByRole('button', { name: 'Back', exact: true }).last().tap();
  await card(before.players[3]!.name).getByRole('button', { name: 'Declare war' }).tap();
  await page.getByText('You have a good reason').waitFor();
  await shot('54f-reason-for-war');
  await button('Cancel declaration').tap();
  await scroll(0);

  await tab(/^Others/);
  await shot('55-towns');
  await button('Lend silk').tap();
  await until('lending silk', (you) => you.plan.aid.length === 1);
  await scroll(0.4);
  await shot('55b-town-asks');
  await scroll(0);
  await scroll(1);
  await button(/^(Buy|Extend) peace for/)
    .last()
    .tap();
  await until('paying raiders', (you) => Object.keys(you.plan.camps).length === 1);
  await scroll(1);
  await shot('55c-raiders');
  await tab(/^Spies/);
  await button('Choose a mission').tap();
  await shot('56-spies');
  await button(/^Steal plans/).tap();
  await shot('57-where');
  await page.locator('.sheet .rival button.row').first().tap();
  await until('sending the spy', (you) => !!you.spies[0]!.next);
  await button('Choose a mission').tap();
  await scroll(1);
  await shot('57b-more-missions');
  await button(/^Free a captured spy/).tap();
  await page.locator('.sheet .rival button.row').first().tap();
  await until('planning a rescue', (you) => {
    const next = you.spies[1]!.next;
    return next !== null && next !== 'home' && next.mission === 'rescue';
  });
  await tab(/^Council 4/);
  await shot('58a-council');
  await button('Join them').tap();
  await until('joining the coalition', (you) => you.plan.join[3] === true);
  await button('Yes: Free trade').tap();
  await until('voting on a rule', (you) => you.plan.laws['free-trade'] === true);
  await button('No: End: Tax on luxuries').tap();
  await until('voting on ending a rule', (you) => you.plan.laws['luxury-tax'] === false);
  await shot('58b-voted');
  await page.locator('.sheet .rival button.row[aria-pressed]').first().tap();
  await until('voting', (you) => you.plan.vote === 0);
  await shot('58-vote');
  await scroll(0.6);
  await shot('58c-rules');
  await scroll(1);
  await shot('58d-votes');
  await tab(/^Winning/);
  await scroll(0.5);
  await shot('59-winning');
  await close();

  await page.locator('.dock').getByRole('button', { name: 'Culture' }).tap();
  await tab('Beliefs');
  await button(/^Send pilgrims/).tap();
  await scroll(1);
  await shot('59b-send-pilgrims');
  await page.locator('.sheet button.row').last().tap();
  await until('sending pilgrims', (you) => you.plan.pilgrims !== null);
  await shot('59c-pilgrims');
  await close();

  // A second company, and another city to run it from.
  await button('Country').tap();
  await tab('Companies');
  await shot('59d-companies');
  await button(/^Found for/)
    .first()
    .tap();
  await until('founding a company', (you) => you.plan.companies.silk?.do === 'found');
  const planned = (await view()).you.plan.companies.silk;
  const first = planned?.do === 'found' ? planned.city : '';
  await page.getByText(/^Opens in /).waitFor();
  const silk = page.locator('.sheet .rival').filter({ hasText: 'Silk Company' });
  await silk.getByRole('button', { name: 'Choose its city' }).tap();
  await shot('59e-company-city');
  await silk.locator('button.row[aria-pressed=false]').first().tap();
  await until('choosing its city', (you) => {
    const plan = you.plan.companies.silk;
    return plan?.do === 'found' && plan.city !== first;
  });
  await scroll(1);
  await shot('59f-company-planned');
  await button('How companies work').tap();
  await shot('59g-company-help');
  await close();
  if (await page.locator('.sheet').first().isVisible()) await close();

  const home = before.cities.find((c) => c.own && !c.own.small)!;
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  await page.evaluate((id: string) => (globalThis as any).strataTest.open(id), home.id);
  await page.locator('.card .gold').tap();
  await page.getByText('Space projects').waitFor();
  await tab('Overview');
  await shot('60b-beliefs-in-a-city');
  await tab('Build');
  await shot('60-space-projects');
  await button(/^Moon Landing/).tap();

  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  await page.evaluate((id: string) => (globalThis as any).strataTest.open(id), home.id);
  await shot('60b-city-card');
  await button('Hire soldiers').tap();
  await page.locator('.sheet button.row').first().tap();
  await until('hiring a soldier', (you) => you.plan.hire.length === 1);
  await shot('60c-hire');
  await close();

  await endTurn();
  await page.getByText(new RegExp(`^Turn ${before.turn + 1}/`)).waitFor();
  await page.waitForTimeout(500);
  // Rulers with something to say about how the turn ended step forward.
  await page.locator('.audience').waitFor();
  await shot('57z-ruler-speaks');
  while (await page.locator('.audience').isVisible()) {
    await button('Continue').tap();
    await page.waitForTimeout(100);
  }
  const after = await view();
  if (!after.players[2].pacts.some((p: { kind: string }) => p.kind === 'research'))
    throw new Error('The deal was not carried out');
  if (!after.towns.some((t: { loan?: object; grateful?: number }) => t.loan && t.grateful))
    throw new Error('The town did not get what it asked for');
  const won = before.players[4]!.proposal!.give.cities[0];
  if (!after.cities.find((c: { id: string; own?: object }) => c.id === won)?.own)
    throw new Error('The city did not change hands');
  if (after.players[4].atWar) throw new Error('The war did not end');
  if (!after.players[0].embargoes.includes(4)) throw new Error('The embargo never started');
  if (!after.you.spies[0].city) throw new Error('The spy never left');
  if (!after.camps.some((c: { truce?: number }) => c.truce)) throw new Error('The raiders were not paid');
  const soldier = after.units.find((u: { until?: number }) => u.until);
  if (!soldier) throw new Error('The hired soldier never came');
  if (!after.you.events.some((e: { type: string; arrived?: boolean }) => e.type === 'pilgrims' && e.arrived))
    throw new Error('The pilgrims never arrived');
  if (!after.you.companies.own.some((c: { good: string }) => c.good === 'silk'))
    throw new Error('The company never opened');
  await shot('61-news');
  // A wonder finished this turn opens its story first.
  if (await page.locator('.sheet').first().isVisible()) await close();
  // From the news to the camp on the map, and from its card to a bargain.
  await button(/^\d+ more$/).tap();
  await page
    .getByText(/^Raiders took \d+ gold and leave you alone/)
    .first()
    .tap();
  await page.waitForTimeout(900);
  await shot('61b-camp');
  const { at } = after.you.events.findLast((e: { type: string }) => e.type === 'raid-deal');
  // biome-ignore lint/suspicious/noExplicitAny: a hook the app adds for tests
  const spot = await page.evaluate((t: number) => (globalThis as any).strataTest.screenOf(t), at);
  await page.touchscreen.tap(spot.x, spot.y);
  await button('Bargain with raiders').waitFor();
  await shot('61c-camp-card');
  await button('Bargain with raiders').tap();
  await shot('61d-bargain');
  await close();
  await page.locator('.dock').getByRole('button', { name: 'Rivals' }).tap();
  await shot('62-after');
  await tab(/^Spies/);
  await shot('63-spy-at-work');
  await tab(/^Winning/);
  await shot('64-winning');
  await tab(/^Council/);
  if (after.laws.last?.results.length !== 2) throw new Error('The council never voted on the rules');
  if (!after.coalitions[0]?.formed || !after.players[3].atWar) throw new Error('No coalition went to war');
  await shot('64b-coalition');
  await scroll(0.5);
  await shot('64c-council-after');

  // Buying a vote.
  await page.evaluate((all: string) => localStorage.setItem('strata.practice.practice', all), ahead);
  await page.reload();
  await button(/^Continue practice/).tap();
  await button('Close news')
    .tap({ timeout: 1000 })
    .catch(() => {});
  await page.locator('.dock').getByRole('button', { name: 'Rivals' }).tap();
  await card(trader.name).getByRole('button', { name: 'See their deal' }).tap();
  const theirVotes = page.getByRole('group', { name: 'Their votes in the World Council' });
  await theirVotes.getByRole('button', { name: 'No to free trade' }).tap();
  await theirVotes.getByRole('button', { name: 'Yes to free trade' }).tap();
  await theirVotes.scrollIntoViewIfNeeded();
  await shot('64d-ask-for-a-vote');
  await button('Offer this deal').tap();
  await until(
    'asking for one side of a vote',
    (you) => you.plan.deals[2]?.take.vows.join() === 'yes:free-trade',
  );
  await page.getByRole('button', { name: 'Back', exact: true }).last().tap();
  await tab(/^Council/);
  await shot('64e-vote-ahead');
  // The same screens with the largest text.
  await page.evaluate(() =>
    // biome-ignore lint/suspicious/noExplicitAny: runs in the page
    (globalThis as any).localStorage.setItem('strata.settings', JSON.stringify({ text: 'largest' })),
  );
  await page.reload();
  await button(/^Continue practice/).tap();
  await button('Close news')
    .tap({ timeout: 2000 })
    .catch(() => {});
  await page.locator('.dock').getByRole('button', { name: 'Rivals' }).tap();
  await shot('65-rivals-largest');
  await button('Treaties and trade').tap();
  await scroll(0.3);
  await shot('66-deal-largest');
  await page.getByRole('button', { name: 'Back', exact: true }).last().tap();
  await tab(/^Winning/);
  await scroll(0.3);
  await shot('67-winning-largest');
  await tab(/^Council/);
  await shot('68-council-largest');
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
  'Deals, treaties, raiders, hired soldiers, spies, pilgrims, council votes, a coalition, companies and space projects all worked. Pictures are in shots/.',
);
process.exit(0);
