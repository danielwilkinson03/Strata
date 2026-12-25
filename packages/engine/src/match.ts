import { applyAction } from './actions.ts';
import { newAge, newAges } from './ages.ts';
import { type BotPlan, planTurn } from './bots/index.ts';
import { DEFAULT_DIFFICULTY, type Difficulty } from './bots/skill.ts';
import { newClimate } from './climate.ts';
import { CIV_IDS, type CivId } from './content/civs.ts';
import { DEFAULT_WORLD, MAP_SIZES, type World } from './content/maps.ts';
import {
  DEFAULT_RULES,
  firstTurn,
  fitRules,
  LATE_STARTS,
  type LateStart,
  type MatchRules,
} from './content/matchrules.ts';
import { mightOf } from './content/power.ts';
import { foundersOf, RULERS, type RulerId } from './content/rulers.ts';
import { SPEEDS, type SpeedId } from './content/speeds.ts';
import { STARTING_TECHS, TECH_IDS, techDef } from './content/techs.ts';
import { terrainDef } from './content/terrain.ts';
import { type UnitTypeId, unitFor } from './content/units.ts';
import { VICTORY_IDS, type VictoryId } from './content/victories.ts';
import { noCrises } from './crises.ts';
import { newFate } from './dilemmas.ts';
import { noFairs } from './fairs.ts';
import { newFeats } from './feats.ts';
import { disc, neighbours } from './hex.ts';
import { noLaws } from './laws.ts';
import { generateMap } from './mapgen.ts';
import { type Rng, randomInt, shuffle } from './rng.ts';
import { quarterOf } from './rulers.ts';
import { makeUnit, scaled, slotOf, unitsAt } from './rules.ts';
import { SAVE_VERSION } from './save.ts';
import { beliefCost, newSociety, policyCost, type Society } from './society.ts';
import { newStory } from './story.ts';
import { shuffleTree } from './techtree.ts';
import { newPlan } from './turn/diplomacy.ts';
import { resolveTurn } from './turn/index.ts';
import { type GameState, SEATS, type Tile } from './types.ts';
import { viewFor } from './view.ts';
import { syncVision } from './vision.ts';
import { placeSites } from './world/digs.ts';
import { placeFinds } from './world/finds.ts';
import { homeTile, scatterCivs } from './world/homes.ts';
import { takesTurn } from './world/leads.ts';
import { layPlaces } from './world/places.ts';
import { pitchFirstCamps, plainSoldiers } from './world/raiders.ts';
import { placeTowns } from './world/towns.ts';
import { placeVolcanoes } from './world/volcanoes.ts';

export interface SeatSetup {
  kind: 'human' | 'bot';
  name: string;
  civ?: CivId;
  /** Who leads the country first: one of its two founders. */
  ruler?: RulerId | undefined;
}
export interface MatchSetup {
  speed: SpeedId;
  /** Real players, in seat order. Bots fill the rest. */
  seats: readonly SeatSetup[];
  world?: World;
  /** Ways to win early. All of them unless this says otherwise. */
  wins?: readonly VictoryId[];
  bots?: Difficulty;
  /** Floods, eruptions, droughts and storms. On unless this says otherwise. */
  disasters?: boolean;
  /** The usual ones unless this says otherwise. */
  rules?: MatchRules;
}

const START_UNITS: readonly UnitTypeId[] = ['settler', 'warrior', 'scout'];

export function createMatch(setup: MatchSetup, rng: Rng): GameState {
  if (setup.seats.length > SEATS) throw new Error(`A match has ${SEATS} seats`);
  const world = setup.world ?? DEFAULT_WORLD;
  const { grid } = MAP_SIZES[world.size];
  const rules = fitRules(setup.rules ?? DEFAULT_RULES, world);
  const turnLimit = SPEEDS[setup.speed].turns;
  const first = firstTurn(rules, turnLimit);
  const begin = LATE_STARTS[rules.era]!;
  const chosen = Array.from({ length: SEATS }, (_, seat) => setup.seats[seat]?.civ);
  // With true starting places the countries decide the map, and otherwise they have nothing to do with it.
  const settled = rules.homes ? scatterCivs(grid, chosen, rng) : null;
  const { tiles, starts } = generateMap(
    world,
    rng,
    SEATS,
    settled?.map((c) => homeTile(grid, c)),
  );
  const free = settled
    ? []
    : shuffle(
        rng,
        CIV_IDS.filter((c) => !chosen.includes(c)),
      );
  const civs = settled ?? chosen.map((c) => c ?? free.pop()!);
  const techs = [...new Set([...STARTING_TECHS, ...TECH_IDS.filter((t) => techDef(t).era < rules.era)])];
  const state: GameState = {
    version: SAVE_VERSION,
    speed: setup.speed,
    turnLimit,
    turn: first,
    world: { ...world },
    rules,
    tree: rules.shuffled ? shuffleTree(rng) : null,
    bots: setup.bots ?? DEFAULT_DIFFICULTY,
    grid: { ...grid },
    tiles,
    camps: [],
    towns: [],
    players: Array.from({ length: SEATS }, (_, seat) => {
      const s = setup.seats[seat] ?? { kind: 'bot' as const, name: '' };
      const civ = civs[seat]!;
      const founders = foundersOf(civ);
      const wanted = s.ruler && founders.includes(s.ruler) ? s.ruler : undefined;
      const ruler = wanted ?? (s.civ ? founders[0]! : founders[randomInt(rng, founders.length)]!);
      return {
        seat,
        kind: s.kind,
        name: s.name || RULERS[ruler].name,
        civ,
        alive: true,
        confirmed: false,
        gold: rules.era ? scaled(begin.gold, setup.speed) : begin.gold,
        techs: [...techs],
        research: null,
        goal: null,
        progress: {},
        spareScience: 0,
        met: [],
        known: tiles.map(() => 0 as const),
        plan: newPlan(),
        wonders: [],
        society: {
          ...newSociety(),
          ...savings(begin, setup.speed),
          reigns: [{ ruler, stage: quarterOf(first, turnLimit), from: first }],
          age: newAge(rules.era),
          power: rules.power ? mightOf(civ, rules.era) : null,
        },
        offers: {},
        proposals: {},
        spies: [],
        recruits: [],
        governors: [],
        projects: [],
        ship: null,
        feats: newFeats(),
        ages: newAges(rules.era, rules.era ? begin.settlers : 0),
        fate: newFate(),
        pins: [],
        leads: null,
        choosing: false,
        giving: 0,
        events: [],
      };
    }),
    units: {},
    cities: {},
    wonders: {},
    people: {},
    treasures: {},
    sites: [],
    places: null,
    finds: [],
    disasters: (setup.disasters ?? true) ? { coming: [], past: [] } : null,
    crises: rules.crises ? noCrises() : null,
    climate: newClimate(SEATS),
    wars: {},
    wins: [...(setup.wins ?? VICTORY_IDS)],
    pacts: [],
    flows: [],
    vows: [],
    deeds: [],
    embargoes: [],
    statements: [],
    council: { leader: null, last: null },
    laws: noLaws(),
    coalitions: [],
    companies: [],
    fairs: noFairs(),
    history: [],
    story: newStory(rules.era),
    ending: null,
  };
  starts.forEach((start, seat) => {
    const { civ } = state.players[seat]!;
    if (rules.era) {
      arrive(state, seat, start, rng);
      return;
    }
    const near = neighbours(grid, start).filter((i) => dryLand(tiles[i]!));
    START_UNITS.forEach((type, n) => {
      const u = makeUnit(rng, unitFor(civ, type), seat, n === 0 ? start : (near[n - 1] ?? start));
      state.units[u.id] = u;
    });
  });
  placeTowns(state, rng);
  placeSites(state, rng);
  placeFinds(state, starts, rng);
  state.places = layPlaces(state, rng);
  syncVision(state);
  pitchFirstCamps(state, rng);
  if (state.disasters) placeVolcanoes(state, starts, rng);
  return state;
}

const dryLand = (tile: Tile): boolean => {
  const { water, impassable } = terrainDef(tile.t);
  return !water && !impassable;
};

/** Culture and faith for the first policies and beliefs of a match that starts in a later era. */
function savings(begin: LateStart, speed: SpeedId): Pick<Society, 'culture' | 'total' | 'faith'> {
  const sum = (n: number, cost: (have: number, speed: SpeedId) => number) =>
    Array.from({ length: n }, (_, have) => cost(have, speed)).reduce((a, b) => a + b, 0);
  const culture = sum(begin.policies, policyCost);
  return { culture, total: culture, faith: sum(begin.beliefs, beliefCost) };
}

/** Everyone who comes along when a match starts in a later era, around the first Settler. */
function arrive(state: GameState, seat: number, start: number, rng: Rng): void {
  const { civ, techs } = state.players[seat]!;
  const { settlers, workers, soldiers } = LATE_STARTS[state.rules.era]!;
  // Nobody owns any resource yet.
  const guards = plainSoldiers(techs);
  const all: UnitTypeId[] = [
    ...Array.from({ length: settlers }, () => 'settler' as const),
    ...Array.from({ length: workers }, () => 'worker' as const),
    ...Array.from({ length: soldiers }, (_, n) => guards[n % guards.length]!),
    'scout',
  ];
  const spots = disc(state.grid, start, 4).filter((i) => dryLand(state.tiles[i]!));
  for (const type of all) {
    const u = makeUnit(rng, unitFor(civ, type), seat, start);
    u.at =
      spots.find((i) => unitsAt(state, i).every((o) => o.owner === seat && slotOf(o) !== slotOf(u))) ?? start;
    state.units[u.id] = u;
  }
}

export type Step = { do: 'bot'; seat: number } | { do: 'resolve' };

/**
 * What the server should do next, or null if it is waiting for players. This is worked out from the saved
 * match alone, so after a restart the server carries on from exactly where it stopped.
 */
export function nextStep(state: GameState): Step | null {
  if (state.ending) return null;
  const waiting = state.players.filter((p) => takesTurn(p) && !p.confirmed);
  if (waiting.some((p) => p.kind === 'human')) return null;
  return waiting[0] ? { do: 'bot', seat: waiting[0].seat } : { do: 'resolve' };
}

export function runStep(state: GameState, step: Step, rng: Rng): void {
  if (step.do === 'resolve') resolveTurn(state, rng);
  else coverSeat(state, step.seat, rng);
}

/**
 * Lets a bot finish a seat's turn and confirms it. Bots get the same view a player gets and send the same
 * actions. For a player who ran out of time, everything they already chose is kept.
 */
export function coverSeat(state: GameState, seat: number, rng: Rng): void {
  const p = state.players[seat]!;
  if (p.alive && !p.confirmed) {
    let plan: BotPlan = [];
    try {
      plan = planTurn(viewFor(state, seat), rng, p.kind === 'human' ? 'cover' : 'play');
    } catch (error) {
      // A confused bot skips its turn. It must never stop everyone else's match.
      console.error('Bot could not plan its turn', error);
    }
    for (const action of plan) applyAction(state, seat, state.turn, action);
    if (p.kind === 'human') p.events.push({ turn: state.turn, type: 'covered' });
  }
  p.confirmed = true;
}
