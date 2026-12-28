/**
 * Opens the built app at the Pixel 9 Pro's screen size, plays the start of a practice match by tapping the
 * way a person would, and saves pictures to shots/. Fails if the app reports an error or a step is stuck.
 * Usage: npm run build && npm run shots
 * To try it on another map, `npm run shots -- 12` saves its pictures to shots/map-12/.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { canPlot, DISTRICT_IDS, disc, districtDef, hostOf, itemCost, plotOf } from '@strata/engine';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const other = process.argv[2];
const out = fileURLToPath(new URL(other ? `../shots/map-${Number(other)}/` : '../shots/', import.meta.url));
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
  // Notes what would make a real phone vibrate.
  await page.addInitScript(() => {
    window.felt = [];
    navigator.vibrate = (pattern) => window.felt.push(pattern.length) > 0;
  });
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
  const turnIs = (n) => page.getByText(`Turn ${n} of`).waitFor();
  const choose = async (opener, row) => {
    await opener.tap();
    await page.locator('.sheet .row', { hasText: row }).first().tap();
  };

  await page.goto(`${server.resolvedUrls.local[0]}?test&seed=${Number(other ?? 11)}`);
  await shot('01-home');
  await button('New practice match You against four bots, saved on this phone').tap();
  await page.getByPlaceholder('Player').fill('Ann');
  await page.getByRole('button', { name: /^Quick/ }).tap();
  await page.getByRole('button', { name: /^Egypt/ }).tap();
  await shot('02-new-match');
  await page.getByText('Who leads first?').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: /^Ramesses II/ }).tap();
  await shot('02d-rulers');
  await page.getByRole('button', { name: /^Hatshepsut/ }).tap();
  await page.getByText('Egypt: strengths').scrollIntoViewIfNeeded();
  await page.getByText('instead of the Granary').scrollIntoViewIfNeeded();
  await shot('02c-country');
  await page.getByRole('button', { name: /^Hard/ }).tap();
  await page.getByText('Computer opponents').scrollIntoViewIfNeeded();
  await shot('02a-opponents');
  // This player hardly defends itself, and has to last until the late game.
  await page.getByRole('button', { name: /^Easy/ }).tap();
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

  // Music must be coming out of the mixer, and it must be the music of the first era or the country's own.
  const heard = () => page.evaluate(() => window.strataSound());
  await page.waitForFunction(() => /first-fires|river-valley|egypt-1/.test(window.strataSound().track ?? ''));
  await page.waitForFunction(() => window.strataSound().playing && window.strataSound().level > 0.005);
  console.log(`Playing "${(await heard()).track}"`);

  await button('Choose research').tap();
  await shot('04-research');
  await page.locator('.sheet .row', { hasText: 'Mining' }).tap();
  // Nothing happens before the player confirms it, and then it happens at once.
  await button('Found city').first().tap();
  await page.getByText('Found a city here?').waitFor();
  await shot('04-confirm-city');
  await button('Cancel').tap();
  if ((await view()).cities.some((c) => c.own)) throw new Error('A city was founded without a confirmation');
  await button('Found city').first().tap();
  await button('Confirm').tap();
  await page.waitForFunction(() => window.strataTest.view().cities.some((c) => c.own));
  await page.locator('.next', { hasText: 'Choose production' }).waitFor();
  await shot('04-city-at-once');
  await choose(page.locator('.next', { hasText: 'Choose production' }), 'Warrior');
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
    if (!(await button('Confirm').isVisible())) continue;
    if ((await view()).units.find((u) => u.id === mover.id).at !== mover.at)
      throw new Error('A unit moved without a confirmation');
    await shot('05-confirm-move');
    await button('Confirm').tap();
    await page.waitForFunction(
      ([id, at]) => window.strataTest.view().units.find((u) => u.id === id).at !== at,
      [mover.id, mover.at],
    );
    break;
  }
  if ((await view()).units.find((u) => u.id === mover.id).at === mover.at)
    throw new Error('Tapping the map and confirming did not move a unit');
  await shot('05-moved-at-once');
  // One unit still has no orders, so the game checks first.
  await button('End turn now').tap();
  await page.getByText('1 unit has no orders').waitFor();
  await shot('05-end-check');
  await button('Keep playing').tap();
  await button('End turn now').tap();
  await button('End turn anyway').tap();
  await turnIs(2);
  await shot('06-second-turn');

  // A match must still be there after the app is closed and reopened.
  const before = JSON.stringify(await view());
  await page.reload();
  await page.getByRole('button', { name: /^Continue practice/ }).tap();
  await turnIs(2);
  await page.waitForFunction(() => window.strataTest?.view().turn === 2);
  if (JSON.stringify(await view()) !== before) throw new Error('Reopening the app changed the match');

  /** Closes the app, changes this phone's own save, and carries on with the match. */
  const reopen = async (change, ...given) => {
    await page.evaluate(change, ...given);
    await page.reload();
    await page.getByRole('button', { name: /^Continue practice/ }).tap();
  };
  // This player hardly defends itself, and which bot would conquer it changes with nearly every rule. A truce for
  // the whole match keeps every rival from declaring war on it, by the game's own rules. Bots still fight each other.
  // Some work already done lets it finish a wonder and a district in time on poor land too.
  const begun = ['stonehenge', 'hanging-gardens', 'parthenon', 'great-library']
    .map((id) => `wonder:${id}`)
    .concat(['campus', 'port', 'sanctuary', 'garrison'].map((id) => `district:${id}`))
    .map((item) => [item, Math.round(itemCost(item, 'quick') * 0.8)]);
  await reopen((stock) => {
    const save = JSON.parse(localStorage.getItem('strata.practice.practice'));
    const state = JSON.parse(save.state);
    for (const { seat } of state.players.slice(1))
      state.pacts.push({ kind: 'truce', pair: [0, seat], since: 1, until: state.turnLimit + 1 });
    Object.assign(Object.values(state.cities).find((c) => c.owner === 0).stock, Object.fromEntries(stock));
    localStorage.setItem(
      'strata.practice.practice',
      JSON.stringify({ ...save, state: JSON.stringify(state) }),
    );
  }, begun);
  await turnIs(2);
  await page.waitForFunction(() => window.strataTest?.view().turn === 2);

  // Play on, choosing whatever is offered first, to see a developed country.
  const slow = [];
  let eras = 0;
  let wonders = 0;
  let policies = 0;
  let goals = 0;
  let districts = 0;
  let compared = 0;
  /** Districts ask where they should stand, so other things are quicker to choose. */
  const PLAIN = '.sheet button.row:not([data-kind=district])';
  const buildHere = page.getByRole('button', { name: /^Build here/ });
  let rulers = 0;
  let rulersMet = 0;
  let focuses = 0;
  const ages = new Set();
  let events = 0;
  let fairs = 0;
  const close = () => button('Close').last().tap();
  /** Taps other places for a district, which must move it there. Returns what to check once work begins. */
  const comparePlaces = async () => {
    if (!compared) await shot('61-place-a-district');
    const v = await view();
    const [, name, town] = /^(.+) of (.+)$/.exec(await page.locator('.card h3').last().innerText());
    const id = DISTRICT_IDS.find((d) => districtDef(d).name === name);
    const city = v.cities.find((c) => c.own && c.name === town);
    const { techs } = v.you;
    const best = plotOf(v, { ...hostOf(city), plots: city.own.plots }, id, techs);
    let tapped = 0;
    for (const tile of disc(v.grid, city.at, 3)) {
      if (tapped === 8) break;
      if (tile === best || !canPlot(v, hostOf(city), id, tile, techs)) continue;
      const at = await page.evaluate((t) => window.strataTest.screenOf(t), tile);
      if (await page.evaluate(({ x, y }) => !document.elementFromPoint(x, y)?.matches('canvas'), at))
        continue;
      await tapTile(tile);
      tapped++;
    }
    if (tapped && !compared++) await shot('63-compare-places');
    return async () => {
      await page.waitForFunction(
        ([c, d]) => window.strataTest.view().cities.find((o) => o.id === c).own?.plots[d] !== undefined,
        [city.id, id],
      );
      const { own } = (await view()).cities.find((c) => c.id === city.id);
      if (tapped && own.plots[id] === best)
        throw new Error('Tapping another place for a district did nothing');
    };
  };
  // A new era, a new age, a ruler's words and a finished wonder each open a panel at the start of a turn.
  const story = page.getByRole('dialog', { name: 'You finished a world wonder' });
  // A moment from history opens by itself too.
  const later = button('Decide later');
  /** The first turn of a crisis shows what can be done about it. */
  const crisis = page.locator('.sheet').getByText('What it can bring');
  let crises = 0;
  let omens = 0;
  const celebrate = async () => {
    // Several can open at once, and the last one lies on top.
    const moment = page.locator('.moment, .audience').last();
    for (let i = 0; i < 9; i++) {
      if (!(await moment.isVisible())) {
        if (await story.isVisible()) {
          if (!wonders++) await shot('28-wonder');
          await story.getByRole('button', { name: 'Close' }).tap();
        } else if (await crisis.isVisible()) {
          if (!crises++) await shot('68-crisis');
          await close();
        } else if (await later.isVisible()) {
          if (!events++) await shot('60-event');
          await page.locator('.sheet button.answer:not(:disabled)').first().tap();
          await page.waitForFunction(() => window.strataTest.view().you.fate.open.answer);
          if (events === 1) await shot('61-event-answered');
          await button('Done').tap();
          await page.locator('.sheet').waitFor({ state: 'detached' });
        }
      } else if (((await moment.getAttribute('class')) ?? '').includes('audience')) {
        if (!rulersMet++) await shot('60-audience');
        await button('Continue').last().tap();
      } else if (await moment.getByRole('button', { name: 'What can I do?' }).isVisible()) {
        if (!omens++) await shot('67-crisis-coming');
        await moment.getByRole('button', { name: 'Continue' }).tap();
      } else {
        const age = await moment.getAttribute('data-kind');
        if (age) {
          if (!ages.has(age)) await shot(`57-${age}-age`);
          ages.add(age);
        } else if (!eras++) await shot('08-new-era');
        // An age can also be left with a choice still to make.
        await moment.locator('button').last().tap();
      }
      await page.waitForTimeout(60);
    }
  };
  for (let turn = 2; turn < 90; turn++) {
    await celebrate();
    if (await page.locator('.sheet').isVisible()) break;
    for (let i = 0; i < 6; i++) {
      const next = await page.locator('.next').textContent();
      if (next === 'Offer a home') {
        await page.locator('.next').tap();
        await page
          .getByRole('button', { name: /^Offer a home in/ })
          .first()
          .tap();
        await page.waitForFunction(() => Object.keys(window.strataTest.view().you.plan.welcome).length);
        await close();
        continue;
      }
      if (next === 'Choose a policy') {
        await page.locator('.next').tap();
        if (!policies++) await shot('36-policies');
        await page.locator('.sheet .pick button.row').last().tap();
        await page.waitForFunction(() => window.strataTest.view().you.society.goal);
        await close();
        continue;
      }
      if (next === 'Choose a focus') {
        await page.locator('.next').tap();
        if (!focuses++) await shot('54-age');
        await page.locator('.sheet button.row:enabled').first().tap();
        await page.waitForFunction(() => window.strataTest.view().you.ages.picks.length);
        if (focuses === 1) await shot('55-age-chosen');
        await close();
        continue;
      }
      if (next === 'Choose a goal') {
        await page.locator('.next').tap();
        if (!goals++) await shot('50-goals');
        await page.locator('.sheet button.row').first().tap();
        await page.waitForFunction(() => window.strataTest.view().you.feats.aim);
        if (goals === 1) await shot('51-goal-chosen');
        await close();
        continue;
      }
      if (next === 'Join the Games' || next === 'Join the fair') {
        await page.locator('.next').tap();
        await page.locator('.shares button', { hasText: '10%' }).tap();
        await page.waitForFunction(() => window.strataTest.view().fairs.now.share === 10);
        if (!fairs++) await shot('54-fair');
        await close();
        continue;
      }
      if (next === 'Choose a successor') {
        await page.locator('.next').tap();
        if (!rulers++) await shot('59-successors');
        await page.locator('.sheet button.ruler').first().tap();
        await page.waitForFunction(() => window.strataTest.view().you.society.heir);
        await close();
        continue;
      }
      if (next === 'Send a governor') {
        await page.locator('.next').tap();
        await page
          .getByRole('button', { name: /^(Appoint|Send to a city)$/ })
          .first()
          .tap();
        await page
          .locator('[data-governor]', { hasText: 'To which city?' })
          .locator('.actions button')
          .first()
          .tap();
        await page.waitForFunction(() => Object.keys(window.strataTest.view().you.plan.governors).length);
        await close();
        continue;
      }
      if (next !== 'Choose research' && next !== 'Choose production') break;
      await page.locator('.next').tap();
      const now = await view();
      const city = now.cities.filter((c) => c.own).length;
      // Settlers still looking for land are used before more are made.
      const waiting = now.units.some((u) => u.owner === now.seat && u.type === 'settler');
      const rows = page.locator(PLAIN);
      const quarter = page.locator('.sheet button.row[data-kind=district]');
      const settler = rows.filter({ hasText: 'Settler' });
      const jobs = rows.filter({ hasText: 'room for' }).first();
      // Enough soldiers that no rival can simply walk in.
      const soldiers = now.units.filter((u) => u.owner === now.seat && u.type !== 'settler').length;
      const soldier = rows.filter({ hasText: /strength \d/i }).last();
      // The one that takes the fewest turns, because rivals race for the same wonders.
      const offered = page.locator('.sheet [data-kind=wonder]');
      const waits = (await offered.allTextContents()).map((t) =>
        t.includes('ready') ? 0 : Number(/(\d+) turns?/.exec(t)?.[1] ?? 999),
      );
      const wonder = offered.nth(Math.max(0, waits.indexOf(Math.min(...waits))));
      // One Scout or Worker has to be left at the end, to show how a unit works alone.
      const worker = rows.filter({ hasText: 'Worker' }).first();
      const alone =
        turn > 50 && !now.units.some((u) => u.owner === now.seat && ['scout', 'worker'].includes(u.type));
      // Later on, the screen for citizens' jobs needs a building that has some.
      const idle = !now.cities.some((c) => c.own && Object.keys(c.own.slots).length);
      const quarters = now.tiles.filter((t) => t?.q && t.o === now.seat).length;
      const pick =
        next === 'Choose production' && alone && (await worker.count())
          ? worker
          : next === 'Choose production' &&
              turn > 20 &&
              (districts < 2 || !quarters) &&
              (await quarter.count())
            ? quarter.first()
            : next === 'Choose production' && turn > 30 && idle && (await jobs.count())
              ? jobs
              : next === 'Choose production' &&
                  !waiting &&
                  city < 3 &&
                  turn > 15 &&
                  turn % 4 === 0 &&
                  (await settler.count())
                ? settler
                : next === 'Choose production' &&
                    turn > 20 &&
                    (!wonders || turn % 2) &&
                    (await wonder.count())
                  ? wonder
                  : next === 'Choose production'
                    ? soldiers < city * (turn > 30 ? 6 : 3) && (await soldier.count())
                      ? soldier
                      : (await jobs.count())
                        ? jobs
                        : rows.first()
                    : rows.last();
      if (!districts && (await pick.getAttribute('data-kind')) === 'district')
        await shot('60-districts-to-build');
      await pick.tap();
      await page.locator('.sheet').waitFor({ state: 'detached' });
      if (await buildHere.isVisible()) {
        // This player needs its soldiers more than a third district.
        const moved = !compared && (await comparePlaces());
        districts++;
        await buildHere.tap();
        await buildHere.waitFor({ state: 'detached' });
        if (moved) await moved();
        await page.waitForTimeout(150);
      }
    }
    // Soldiers dig in. Settlers go to the nearest free land, and found a city there.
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
      const idle = v.units.filter((x) => x.owner === v.seat && !x.order);
      for (const u of idle.filter((x) => x.type !== 'settler' && x.type !== 'scout'))
        await send({ type: 'order', unit: u.id, order: { do: 'fortify' } });
      for (const u of idle.filter((x) => x.type === 'settler')) {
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
    const anyway = button('End turn anyway');
    if (await anyway.isVisible()) await anyway.tap();
    await turnIs(turn + 1);
    slow.push(Date.now() - started);
    if (turn === 40) await shot('08-turn-40');
  }
  console.log(`Slowest turn: ${Math.max(...slow)} ms`);
  await shot('09-turn-90');
  if (!eras) throw new Error('Reaching a new era was never celebrated');
  await celebrate();
  if (!rulersMet) throw new Error('No ruler ever stepped forward');
  if (!wonders) throw new Error('No world wonder was finished');
  if (!policies) throw new Error('No policy was ever offered');
  if (!focuses) throw new Error('No age ever had a focus to choose');
  if (!fairs) throw new Error('No fair or Games ever began');
  if (!goals) throw new Error('No goal was ever offered');
  if (!districts) throw new Error('No district was ever built');
  if (!compared) throw new Error('No district ever had a second place to choose');
  if (!(await view()).you.feats.starts.length) throw new Error('Nothing gave a head start');

  // Every screen that can be opened, each closed again before the next.

  // Run a city by hand: every tab, a purchase, a specialist and a trade route.
  const first = (await view()).cities.find((c) => c.own && Object.keys(c.own.slots).length);
  if (!first) throw new Error('No city has a building with jobs');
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
  await page.locator(PLAIN).first().tap();
  await page.locator('.sheet').waitFor({ state: 'detached' });
  await shot('29-city-card');
  const buy = page.getByRole('button', { name: /^Buy for/ });
  if ((await buy.count()) && (await buy.isEnabled())) {
    await buy.tap();
    await until('paid');
    await shot('30-bought');
  }
  await page.locator('.card .gold').tap();
  await shot('31-build');
  // Line up two things, change their order, and take one off again.
  const listed = async (n) =>
    page.waitForFunction(
      ([id, want]) => window.strataTest.view().cities.find((c) => c.id === id).own.queue.length === want,
      [first.id, n],
    );
  const plus = page.locator('.sheet').getByRole('button', { name: /^Add .* to the list$/ });
  for (const n of [1, 2, 3]) {
    await page.locator('.sheet').getByRole('button', { name: 'Add Worker to the list' }).tap();
    await listed(n);
  }
  await plus.and(page.locator(':enabled')).first().tap();
  await listed(4);
  const last = (await cityNow()).queue[3];
  await page
    .getByRole('button', { name: /^Move .* up$/ })
    .last()
    .tap();
  await page.waitForFunction(
    ([id, item]) => window.strataTest.view().cities.find((c) => c.id === id).own.queue[2] === item,
    [first.id, last],
  );
  await page
    .getByRole('button', { name: /^Take .* off the list$/ })
    .last()
    .tap();
  await listed(3);
  await page.locator('.queue').scrollIntoViewIfNeeded();
  await shot('45-list');
  await page.getByRole('tab', { name: 'People' }).tap();
  const more = page.locator('.sheet .stepper').getByRole('button', { name: /^More/ }).first();
  await more.tap();
  await until('jobs');
  await shot('32-people');
  await page.getByRole('tab', { name: 'Trade' }).tap();
  const partner = page.locator('.sheet button.row').first();
  if ((await cityNow()).trade === null && (await partner.count()) && (await partner.isEnabled())) {
    await partner.tap();
    await until('trade');
  }
  await shot('33-trade');
  await page.getByRole('tab', { name: 'Overview' }).tap();
  await shot('34-overview');
  await close();
  // Where one stands, its card tells what it does.
  if (await button('Close news').isVisible()) await button('Close news').tap();
  const seen = await view();
  const standing = (tile) => seen.units.filter((u) => u.at === tile);
  const [quarterAt] = seen.tiles
    .flatMap((t, i) => (t?.q && t.v && t.o === seen.seat ? [i] : []))
    // The one Scout or Worker is needed further on.
    .filter((i) => standing(i).every((u) => u.owner === seen.seat && !['scout', 'worker'].includes(u.type)))
    .sort((a, b) => standing(a).length - standing(b).length);
  if (quarterAt === undefined) throw new Error('No district of your own can be looked at');
  // A tap finds whoever stands there first, so soldiers who all stand on one are taken off this phone's own save.
  const crowd = standing(quarterAt).map((u) => u.id);
  if (crowd.length) {
    await reopen((ids) => {
      const save = JSON.parse(localStorage.getItem('strata.practice.practice'));
      const state = JSON.parse(save.state);
      for (const id of ids) delete state.units[id];
      localStorage.setItem(
        'strata.practice.practice',
        JSON.stringify({ ...save, state: JSON.stringify(state) }),
      );
    }, crowd);
    await page.waitForFunction(() => window.strataTest?.view());
    await page.waitForTimeout(600);
    await celebrate();
    if (await button('Close news').isVisible()) await button('Close news').tap();
  }
  while (await button('Deselect').isVisible()) await button('Deselect').tap();
  await page.evaluate((t) => window.strataTest.look(t), quarterAt);
  await page.waitForTimeout(800);
  await tapTile(quarterAt);
  await page.getByText(/ gains \+|In ruins/).waitFor();
  await page.waitForTimeout(400);
  await shot('64-district');
  await page
    .locator('.card')
    .getByRole('button', { name: /^About/ })
    .tap();
  await shot('65-district-entry');
  await close();
  await button('Rivals').tap();
  await shot('10-rivals');
  await page.getByRole('tab', { name: 'Others' }).tap();
  await shot('11-towns');
  await page.getByRole('tab', { name: 'Winning' }).tap();
  await shot('12-winning');
  await close();
  await button('More').tap();
  await page.locator('.sheet button.row', { hasText: 'Fairs and Games' }).tap();
  await shot('55-fairs-held');
  await close();
  await button('Country').tap();
  await shot('13-country');
  await page.getByRole('tab', { name: /^Units/ }).tap();
  await shot('14-units');
  await page.getByRole('tab', { name: /^Strengths/ }).tap();
  await shot('14a-strengths');
  await button('About Monument Builders').tap();
  await shot('14b-country-page');
  await button('Back').last().tap();
  await page.getByRole('tab', { name: /^Goals/ }).tap();
  await shot('52-goals-later');
  await page.getByRole('tab', { name: /^Age/ }).tap();
  await shot('56-age-later');
  await page.getByRole('tab', { name: /^Score/ }).tap();
  await shot('15-score');
  await close();
  await page.locator('.research').tap();
  await shot('53-research-later');
  await page.getByRole('tab', { name: 'Technology tree' }).tap();
  await shot('16-tree');
  await page.locator('[data-tech="flight"]').tap();
  await shot('17-technology');
  await button('Work towards this').tap();
  await page.waitForFunction(() => window.strataTest.view().you.goal === 'flight');
  await page.locator('.research', { hasText: 'towards Flight' }).waitFor();
  await page.locator('.research').tap();
  await shot('46-goal');
  await page.getByRole('tab', { name: 'Technology tree' }).tap();
  await shot('47-goal-tree');
  await close();
  // Let a Scout or a Worker get on with it.
  await button('Country').tap();
  await page.getByRole('tab', { name: /^Units/ }).tap();
  await page
    .locator('.sheet button', { hasText: /Scout|Worker/ })
    .first()
    .tap();
  const cancel = button('Cancel');
  if (await cancel.isVisible()) await cancel.tap();
  await shot('48-before-alone');
  await page.getByRole('button', { name: /^(Explore|Work) alone$/ }).tap();
  await button('Call back').waitFor();
  await shot('49-alone');
  await button('More').tap();
  await shot('18-more');
  await page.getByRole('button', { name: /^Encyclopedia/ }).tap();
  await shot('19-encyclopedia');
  await page.getByLabel('Search the encyclopedia').fill('iron');
  await shot('20-search');
  // The phone's back gesture steps back one screen at a time.
  await page.getByLabel('Search the encyclopedia').fill('Petra');
  await page.locator('.sheet button.row', { hasText: 'Petra' }).first().tap();
  await shot('35-wonder-entry');
  await page.keyboard.press('Escape');
  // A country's page plays its tune, and leaving the page brings back the music of the match.
  await page.getByLabel('Search the encyclopedia').fill('Japan');
  await page.locator('.sheet button.row', { hasText: 'Japan' }).first().tap();
  await button('Atomic').scrollIntoViewIfNeeded();
  await button('Medieval').tap();
  await button('Atomic').tap();
  await page.waitForFunction(() => window.strataSound().track === 'japan-4');
  await page.waitForFunction(() => window.strataSound().playing && window.strataSound().level > 0.005);
  await shot('35a-country-music');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.strataSound().track !== 'japan-4');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^What happened/ }).tap();
  await shot('21-news');
  await page.keyboard.press('Escape');
  if (!events) throw new Error('No event from history ever asked for a decision');
  await page.getByRole('button', { name: /^Events from history/ }).tap();
  await shot('62-events');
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
  await page
    .locator('.dock')
    .getByRole('button', { name: /^Culture/ })
    .tap();
  await shot('24-culture-largest');
  await close();
  await button('Country').tap();
  await shot('24-country-largest');
  await close();
  await page.getByText('Turn ').first().waitFor();

  // Coming back after a few missed turns, and then the end of the match, by editing this phone's own save.
  await reopen(() => {
    localStorage.setItem('strata.settings', '{}');
    localStorage.setItem('strata.visits', JSON.stringify([['practice', 80]]));
  });
  // A new era, a wonder or a ruler with something to say in those turns comes first, on top.
  const away = page.getByText('While you were away');
  const wonder = page.getByText('You finished a world wonder');
  await away.waitFor({ state: 'attached' });
  await page.waitForTimeout(600);
  const era = page.locator('.moment, .audience').last();
  // An age ends with its choice, and a ruler with an offer to talk.
  const skip = async (on) => {
    const go = on.getByRole('button', { name: 'Continue' });
    await ((await go.isVisible()) ? go : on.locator('button').last()).tap();
  };
  while (!(await away.isVisible()) && ((await wonder.isVisible()) || (await era.isVisible()))) {
    if (await era.isVisible()) await skip(era);
    else await button('Close').last().tap();
    await page.waitForTimeout(600);
  }
  await away.waitFor();
  await shot('25-away');
  await button('Close').last().tap();
  // A country further on, with great people to welcome and treasures to show.
  await reopen(() => {
    const save = JSON.parse(localStorage.getItem('strata.practice.practice'));
    const state = JSON.parse(save.state);
    const me = state.players[0];
    const home = Object.values(state.cities).find((c) => c.owner === 0 && c.capital);
    home.buildings.push('museum');
    me.techs = [...new Set([...me.techs, 'philosophy', 'currency', 'scientific-method'])];
    me.society.policies = ['corvee', 'scribes', 'coinage'];
    me.society.active = me.society.chosen = ['corvee'];
    me.society.faith = 60;
    me.society.points = { scientist: 9, engineer: 3, merchant: 0, artist: 12, commander: 4.5 };
    me.society.guests = [
      { id: 'hokusai', use: null },
      { id: 'archimedes', use: null },
    ];
    for (const id of ['hokusai', 'archimedes']) state.people[id] = { seat: 0, turn: 1 };
    for (const id of ['rosetta-stone', 'antikythera-mechanism', 'dead-sea-scrolls'])
      state.treasures[id] = { owner: 0, city: home.id };
    state.treasures['lewis-chessmen'] = { owner: 0, city: null };
    state.sites = state.sites.filter((x) => !state.treasures[x.treasure]);
    localStorage.setItem(
      'strata.practice.practice',
      JSON.stringify({ ...save, state: JSON.stringify(state) }),
    );
  });
  await page
    .locator('.dock')
    .getByRole('button', { name: /^Culture/ })
    .tap();
  await shot('37-rule');
  await page.locator('.sheet summary').tap();
  await shot('38-governments');
  await page.getByRole('tab', { name: 'Beliefs' }).tap();
  await page.locator('.sheet .pick button.row').first().tap();
  await shot('39-beliefs');
  await page.getByRole('tab', { name: /^People/ }).tap();
  await shot('40-people');
  await page
    .getByRole('button', { name: /^Settle in a city/ })
    .first()
    .tap();
  await page.locator('.sheet article .actions button').first().tap();
  await page.getByText(/^Settles in/).waitFor();
  await shot('41-settling');
  await page.getByRole('tab', { name: 'Treasures' }).tap();
  await page.locator('.sheet .pick button.row').first().tap();
  await shot('42-treasures');
  await page.getByRole('button', { name: 'About Lewis Chessmen' }).tap();
  await shot('43-treasure-entry');
  await page.keyboard.press('Escape');
  await close();
  while (await button('Close').first().isVisible()) await button('Close').first().tap();
  await shot('44-dig-site');
  // Tapping land with nothing on it explains it. The player's own land has to be in view for that.
  const own = (await view()).cities.find((c) => c.own);
  await page.evaluate((t) => window.strataTest.look(t), own.at);
  await page.waitForTimeout(800);
  while (await button('Deselect').isVisible()) await button('Deselect').tap();
  const now = await view();
  // The map may have been left at sea. The country's own land lies around its first city.
  await page.evaluate((t) => window.strataTest.look(t), now.cities.find((c) => c.own).at);
  await page.waitForTimeout(800);
  const busy = new Set([...now.units, ...now.cities].map((x) => x.at));
  for (let tile = 0; tile < now.tiles.length; tile++) {
    if (busy.has(tile) || now.tiles[tile]?.o !== now.seat) continue;
    const at = await page.evaluate((t) => window.strataTest.screenOf(t), tile);
    if (at.x < 20 || at.x > 400 || at.y < 330 || at.y > 700) continue;
    // News and buttons may lie on top of the map.
    if (await page.evaluate(({ x, y }) => !document.elementFromPoint(x, y)?.matches('canvas'), at)) continue;
    await tapTile(tile);
    await page.waitForTimeout(400);
    if (await page.getByText('Your land').isVisible()) break;
    // The flag or name of something nearby was in the way.
    while (await button('Deselect').isVisible()) await button('Deselect').tap();
    while (await button('Close').first().isVisible()) await button('Close').first().tap();
  }
  await page.getByText('Your land').waitFor();
  await shot('26-tile');
  // The film of a finished wonder, which needs a map that moves.
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('strata.practice.practice'));
    const state = JSON.parse(save.state);
    const me = state.players[0];
    const home = Object.values(state.cities).find((c) => c.owner === 0 && c.capital);
    home.wonders = [...new Set([...home.wonders, 'taj-mahal'])];
    me.known[home.at].city.wonders = home.wonders;
    state.wonders['taj-mahal'] = { seat: 0, turn: state.turn - 1 };
    me.events = [
      // The map would play back last turn's battles first, which can take a minute without a graphics chip.
      ...me.events.filter((e) => !['wonder-built', 'era', 'age'].includes(e.type) && e.turn < state.turn - 1),
      {
        turn: state.turn - 1,
        type: 'wonder-built',
        wonder: 'taj-mahal',
        seat: 0,
        city: home.name,
        at: home.at,
      },
    ];
    localStorage.setItem(
      'strata.practice.practice',
      JSON.stringify({ ...save, state: JSON.stringify(state) }),
    );
    localStorage.setItem('strata.visits', JSON.stringify([['practice', state.turn - 1]]));
  });
  const still = page.url();
  await page.goto(`${still}&film`);
  await page.getByRole('button', { name: /^Continue practice/ }).tap();
  // Without a graphics chip each picture of the film can take a second, and one tap waits for a dozen of them.
  page.setDefaultTimeout(150_000);
  const film = (step) => page.locator(`.film[data-step=${step}]`).waitFor();
  await film('film');
  await page.waitForTimeout(3000);
  await shot('50-wonder-rising');
  await button('Skip').tap();
  await film('built');
  await page.waitForTimeout(2500);
  await shot('51-wonder-built');
  if (!(await page.evaluate(() => window.felt.some((beats) => beats > 1))))
    throw new Error('A finished wonder was not felt');
  await button('Continue').tap();
  await page.locator('.film').waitFor({ state: 'detached' });
  await page.waitForTimeout(1000);
  await shot('52-after-film');
  page.setDefaultTimeout(15_000);
  await page.goto(still);
  await reopen(() => {
    const save = JSON.parse(localStorage.getItem('strata.practice.practice'));
    const state = JSON.parse(save.state);
    // Past the expected turns, and about to win by culture.
    state.turn = state.turnLimit + 20;
    if (!state.players[0].techs.includes('internet')) state.players[0].techs.push('internet');
    for (const p of state.players) if (p.seat) state.players[0].society.renown[p.seat] = 1e6;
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
  await page.getByRole('button', { name: /^Watch the story/ }).tap();
  await page.locator('.story-film .caption', { hasText: /\w/ }).waitFor();
  await page.waitForTimeout(1000);
  const reached = () => page.getByLabel('Place in the story').inputValue().then(Number);
  const start = await reached();
  await page.waitForTimeout(500);
  if ((await reached()) <= start) throw new Error('The story does not play');
  await button('Pause').tap();
  await shot('53-story');
  for (let n = 0; n < 6; n++) await button('Next moment').tap();
  await shot('54-story-moment');
  await button('Save as pictures').tap();
  await page.locator('.pictures img').waitFor();
  await shot('55-story-picture');
  await button('The whole story').tap();
  await page.locator('.pictures[data-many] img').nth(1).waitFor();
  await shot('56-story-pictures');
  const saved = page.waitForEvent('download');
  await button('Save').tap();
  if (!/^strata-.*\.jpg$/.test((await saved).suggestedFilename())) throw new Error('No picture was saved');
  await page.getByText('Saved to your downloads.').waitFor();
  await button('Close').last().tap();
  await button('Close').tap();
  await button('Look at the map').tap();
  await button('Final scores').tap();
  await button('Leave match').tap();
  await page.getByRole('heading', { name: 'Strata' }).waitFor();
} catch (error) {
  problems.push(String(error));
  await browser
    .contexts()[0]
    ?.pages()[0]
    ?.screenshot({ path: `${out}stuck.png` })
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
  'The app opened, played 90 turns, opened every screen and showed no errors. Pictures are in shots/.',
);
process.exit(0);
