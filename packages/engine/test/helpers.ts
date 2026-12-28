import {
  type Action,
  applyAction,
  type City,
  type CivId,
  createMatch,
  deserialize,
  type GameState,
  nextStep,
  type Order,
  runStep,
  seededRng,
  serialize,
  type Tile,
  type Town,
  takesTurn,
  type Unit,
  type UnitTypeId,
} from '../src/index.ts';
import { syncVision } from '../src/vision.ts';

const human = (name: string) => ({ kind: 'human' as const, name });

export const newMatch = (humans = 1, seed = 1, speed: 'blitz' | 'standard' = 'standard'): GameState =>
  createMatch(
    { speed, seats: ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'].slice(0, humans).map(human) },
    seededRng(seed),
  );

/** Lets a country win by culture when this turn ends, wherever the match stands. */
export function aboutToWin(state: GameState, seat = 0): void {
  const p = state.players[seat]!;
  if (!p.techs.includes('internet')) p.techs.push('internet');
  for (const o of state.players) if (o !== p) p.society.renown[o.seat] = 1e6;
}

/** Building a world is slow, so every arena starts from a copy of the same one. */
let base: string | undefined;

/** Countries whose own strengths do not touch what most tests set up. */
const PLAIN: readonly CivId[] = ['brazil', 'france', 'japan', 'mali', 'england'];

/** An empty grassland world, so a test can set up exactly the clash it needs. */
export function arena(units: { type: UnitTypeId; owner: number; at: number; order?: Order; hp?: number }[]): {
  state: GameState;
  unit: Unit[];
} {
  base ??= serialize(newMatch(5));
  const state = deserialize(base);
  state.tiles = state.tiles.map((): Tile => ({ t: 'grassland' }));
  state.sites = [];
  state.places = [];
  state.finds = [];
  state.units = {};
  for (const p of state.players) {
    p.civ = PLAIN[p.seat]!;
    // Nor does anyone rule them. Tests about rulers set that up themselves.
    p.society.reigns = [];
    p.known = state.tiles.map(() => 0);
    p.met = [0, 1, 2, 3, 4].filter((s) => s !== p.seat);
    // Keeps everyone in the match without affecting the middle of the map.
    const id = `home${p.seat}`;
    state.units[id] = {
      id,
      type: 'settler',
      owner: p.seat,
      at: p.seat * 10,
      hp: 100,
      order: null,
      xp: 0,
      perks: [],
      pick: null,
    };
  }
  const unit = units.map((u, n) => {
    const made: Unit = {
      id: `u${n}`,
      type: u.type,
      owner: u.owner,
      at: u.at,
      hp: u.hp ?? 100,
      order: u.order ?? null,
      xp: 0,
      perks: [],
      pick: null,
    };
    state.units[made.id] = made;
    return made;
  });
  syncVision(state);
  return { state, unit };
}

export const war = (state: GameState, a: number, b: number): void => {
  state.wars[a < b ? `${a}-${b}` : `${b}-${a}`] = 1;
};

export const act = (state: GameState, seat: number, action: Action) =>
  applyAction(state, seat, state.turn, action);

export function runAll(state: GameState, rng = seededRng(5)): void {
  for (let step = nextStep(state); step; step = nextStep(state)) runStep(state, step, rng);
}

/** Confirms every human and lets the turn finish. */
export function endTurn(state: GameState, rng = seededRng(5)): void {
  const turn = state.turn;
  for (const p of state.players)
    if (p.kind === 'human' && takesTurn(p)) act(state, p.seat, { type: 'confirm' });
  for (let step = nextStep(state); step && state.turn === turn; step = nextStep(state))
    runStep(state, step, rng);
}

/** Plays turns with bots covering every seat. */
export function playTo(state: GameState, turn: number, seed = 9): void {
  const kinds = state.players.map((p) => p.kind);
  for (const p of state.players) p.kind = 'bot';
  const rng = seededRng(seed);
  while (state.turn < turn && !state.ending) runStep(state, nextStep(state)!, rng);
  state.players.forEach((p, i) => {
    p.kind = kinds[i]!;
  });
}

export const city = (id: string, owner: number, at: number): City => ({
  id,
  name: id,
  owner,
  at,
  size: 1,
  hp: 100,
  food: 0,
  culture: 0,
  claimed: 0,
  making: null,
  queue: [],
  plots: {},
  stock: {},
  buildings: [],
  wonders: [],
  people: [],
  specialists: {},
  trade: null,
  route: null,
  followers: {},
  small: null,
  drift: null,
});

/** A town that has met nobody and asks for nothing. */
export const town = (cityId: string, more: Partial<Town> = {}): Town => ({
  id: 'samarkand',
  owner: 101,
  city: cityId,
  met: [],
  standing: [0, 0, 0, 0, 0],
  ally: null,
  ask: null,
  asked: null,
  asksFrom: 9999,
  helped: [0, 0, 0, 0, 0],
  ...more,
});
