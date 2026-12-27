/** Plays the part of altered apps: thousands of made-up requests, late in a match, when there is most to find out. */
import { describe, expect, it } from 'vitest';
import {
  type Action,
  AIMS,
  applyAction,
  BELIEFS,
  BUILDINGS,
  COMPANIES,
  DILEMMA_IDS,
  DILEMMAS,
  DISTRICTS,
  deserialize,
  disc,
  FAIR_SHARES,
  FOCUSES,
  type GameState,
  GOVERNMENTS,
  GOVERNORS,
  IMPROVEMENTS,
  LAW_IDS,
  newFate,
  PERKS,
  POLICIES,
  parseAction,
  RESOURCES,
  type Rng,
  ROLES,
  randomInt,
  seededRng,
  serialize,
  TECHS,
  TREASURES,
  UNITS,
  viewFor,
  WONDERS,
} from '../src/index.ts';
import { act, newMatch, playTo } from './helpers.ts';

/** A request a player could send, aimed at real things in the match, including ones they cannot know about. */
function guess(s: GameState, seat: number, rng: Rng): Action | null {
  const pick = <T>(from: readonly T[]): T | undefined => from[randomInt(rng, from.length)];
  const key = (table: object) => pick(Object.keys(table));
  const maybe = <T>(value: T) => (randomInt(rng, 4) ? value : null);
  const cities = Object.values(s.cities);
  const units = Object.values(s.units).filter((u) => u.owner === seat);
  const p = s.players[seat]!;
  const city = pick(cities.filter((c) => c.owner === seat))?.id;
  const anyCity = pick(cities)?.id;
  const unit = pick(units);
  const near = pick(disc(s.grid, unit?.at ?? 0, 4));
  const rival = randomInt(rng, 5);
  const on = randomInt(rng, 4) > 0;
  const order = (o: object) => ({ type: 'order', unit: unit?.id, order: o });
  const terms = (treasures: unknown[]) => ({
    gold: randomInt(rng, 40),
    income: randomInt(rng, 3),
    resources: on ? [] : [key(RESOURCES)],
    treasures,
    cities: randomInt(rng, 6) ? [] : [anyCity],
    vows: randomInt(rng, 3)
      ? []
      : [
          pick([
            'no-war',
            'no-spies',
            `embargo:${randomInt(rng, 5)}`,
            `elect:${randomInt(rng, 5)}`,
            `${pick(['yes', 'no'])}:${pick(s.laws.agenda?.laws ?? LAW_IDS)}`,
          ]),
        ],
  });
  const dilemma = pick(DILEMMA_IDS)!;
  const item = pick([
    `unit:${key(UNITS)}`,
    `building:${key(BUILDINGS)}`,
    `district:${key(DISTRICTS)}`,
    `wonder:${key(WONDERS)}`,
  ]);
  return parseAction(
    pick([
      { type: 'research', tech: key(TECHS) },
      { type: 'produce', city, item: maybe(item) },
      { type: 'buy', city, on },
      { type: 'gates', city: pick([city, anyCity]), shut: on },
      { type: 'welcome', unit: pick(Object.values(s.units))?.id, on },
      {
        type: 'plot',
        city,
        district: key(DISTRICTS),
        at: maybe(pick(disc(s.grid, (city && s.cities[city]?.at) || 0, 4))),
      },
      { type: 'goal', tech: maybe(key(TECHS)) },
      { type: 'focus', focus: key(FOCUSES), on },
      { type: 'aim', aim: maybe(key(AIMS)) },
      {
        type: 'answer',
        dilemma: p.fate.open?.id ?? dilemma,
        answer: maybe(key(DILEMMAS[p.fate.open?.id ?? dilemma].answers)),
      },
      { type: 'give', share: pick(FAIR_SHARES) },
      { type: 'queue', city, items: [item, `unit:${key(UNITS)}`] },
      { type: 'automate', unit: unit?.id, on },
      { type: 'trade', city, to: maybe(anyCity) },
      { type: 'role', city: pick([city, anyCity]), to: maybe(pick([key(ROLES), 'city'])) },
      {
        type: 'park',
        city: pick([city, anyCity]),
        at: maybe(pick(disc(s.grid, (city && s.cities[city]?.at) || 0, 4))),
      },
      { type: 'appoint', governor: key(GOVERNORS), city: maybe(pick([city, anyCity])) },
      { type: 'specialists', city, jobs: { scientist: randomInt(rng, 3) } },
      order({ do: 'move', to: near }),
      order({ do: 'move', to: randomInt(rng, s.tiles.length) }),
      order({ do: 'road', to: near }),
      order({ do: pick(['shoot', 'nuke']), to: near }),
      order({ do: 'improve', what: key(IMPROVEMENTS) }),
      order({ do: 'upgrade', into: key(UNITS) }),
      order({ do: pick(['found', 'dig', 'pillage', 'patrol', 'disband']) }),
      { type: 'promote', unit: unit?.id, perk: key(PERKS) },
      { type: pick(['declare-war', 'offer-peace']), seat: pick([rival, ...s.towns.map((t) => t.owner)]), on },
      { type: 'gift', town: pick(s.towns)?.owner, gold: randomInt(rng, 80) },
      {
        type: 'propose',
        seat: rival,
        deal: {
          give: terms(on ? [] : [key(TREASURES)]),
          take: terms([]),
          pacts: randomInt(rng, 3) ? [] : ['peace'],
        },
      },
      { type: 'embargo', seat: rival, on },
      { type: 'statement', seat: rival, say: pick(['praise', 'condemn', null]) },
      { type: 'accept', seat: rival, on },
      { type: 'vote', seat: rival },
      { type: 'law-vote', law: pick(s.laws.agenda?.laws ?? LAW_IDS), yes: pick([true, false, null]) },
      { type: 'coalition', against: rival, on },
      {
        type: 'spy',
        spy: pick(p.spies)?.id,
        to: { city: anyCity, mission: pick(['watch', 'gold', 'plans', 'rumour', 'heist', 'rescue']) },
      },
      { type: 'government', government: key(GOVERNMENTS) },
      { type: 'learn-policy', policy: key(POLICIES) },
      { type: 'belief', belief: key(BELIEFS) },
      { type: 'pilgrims', city: maybe(anyCity) },
      { type: 'person', person: pick(p.society.guests)?.id, use: { do: 'settle', city } },
      { type: 'pay-raiders', camp: pick(s.camps)?.at, against: maybe(rival), on },
      { type: 'pay-raiders', camp: near, against: null, on },
      { type: 'hire', city: anyCity, unit: key(UNITS), on },
      {
        type: 'company',
        good: key(COMPANIES),
        want: maybe(pick([{ do: 'close' }, { do: 'found', city: anyCity }, { do: 'move', city }])),
      },
      { type: 'keep-hired', unit: unit?.id, on },
      { type: 'display', treasure: key(s.treasures), city: maybe(city) },
    ]),
  );
}

/** Changes everything the player has no way of knowing about. */
function shuffleHidden(s: GameState, seat: number, rng: Rng): void {
  const view = viewFor(s, seat);
  const shown = new Set(view.units.map((u) => u.id));
  const known = new Set(view.cities.map((c) => c.id));
  for (const u of Object.values(s.units)) {
    if (shown.has(u.id)) continue;
    if (randomInt(rng, 2)) delete s.units[u.id];
    else u.hp = 1 + randomInt(rng, 99);
  }
  for (const p of s.players)
    if (p.seat !== seat) Object.assign(p, { gold: randomInt(rng, 5000), progress: {}, fate: newFate() });
  for (const c of Object.values(s.cities))
    if (!known.has(c.id))
      Object.assign(c, {
        making: null,
        queue: [],
        plots: { campus: 5 },
        stock: {},
        followers: { 1: 55, 3: 20 },
        ill: { left: 3, alone: 2, lost: 1, help: [2], seat: c.owner },
        shut: true,
        closed: true,
      });
  s.tiles.forEach((t, i) => {
    // What allies and friendly towns dig up arrives through trade, so resources are not hidden from everyone.
    if (!view.tiles[i]?.v && t.o !== seat && !t.r) t.i = 'farm';
    if (!view.tiles[i]?.v) t.rd = 1;
    if (!view.tiles[i]?.v && t.o !== seat && !t.r) Object.assign(t, { q: 'campus', qw: 2 });
  });
  s.sites = s.sites?.filter((x) => view.tiles[x.at]?.v) ?? null;
}

describe('an altered app', () => {
  it.each([48, 82])('learns nothing on turn %i by watching or by trying things', (turn) => {
    const s = newMatch(5, 1, 'blitz');
    playTo(s, turn, 1);
    expect(s.turn).toBe(turn);
    const saved = serialize(s);
    const before = JSON.stringify(viewFor(s, 0));
    const rng = seededRng(turn);

    let accepted = 0;
    for (const seat of [1, 2, 3, 4])
      for (let n = 0; n < 500; n++) {
        const request = guess(s, seat, rng);
        if (!request) continue;
        const was = n % 25 ? null : serialize(s);
        // As a real player's app would send it, so that moves and new cities happen at once.
        if (applyAction(s, seat, s.turn, request, rng).ok) accepted++;
        else if (was) expect(serialize(s)).toBe(was);
        expect(s.players[seat]!.gold).toBeGreaterThanOrEqual(0);
      }
    expect(accepted).toBeGreaterThan(300);
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);

    // The same requests must get the same answers, whatever is going on out of sight.
    shuffleHidden(s, 0, rng);
    const changed = serialize(s);
    let [real, other] = [deserialize(saved), deserialize(changed)];
    let answered = 0;
    for (let n = 0; n < 900; n++) {
      if (n % 60 === 0) [real, other] = [deserialize(saved), deserialize(changed)];
      const request = guess(real, 0, rng);
      if (!request) continue;
      answered++;
      expect({ request, answer: act(other, 0, request) }).toEqual({ request, answer: act(real, 0, request) });
    }
    expect(answered).toBeGreaterThan(500);
  });
});
