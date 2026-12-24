import type { Happiness, Jobs } from './cities.ts';
import type { BuildingId } from './content/buildings.ts';
import type { CivId } from './content/civs.ts';
import type { SpeedId } from './content/speeds.ts';
import type { TechId } from './content/techs.ts';
import type { FeatureId, ImprovementId, ResourceId, TerrainId, Yields } from './content/terrain.ts';
import type { UnitTypeId } from './content/units.ts';
import type { WonderId } from './content/wonders.ts';
import type { Grid } from './hex.ts';

export const SEATS = 5;

/** Field names on tiles are short because a saved match holds thousands of them. */
export interface Tile {
  /** Terrain */
  t: TerrainId;
  /** Hills */
  h?: 1;
  /** Feature */
  f?: FeatureId;
  /** Resource */
  r?: ResourceId;
  /** Improvement */
  i?: ImprovementId;
  /** Owning seat */
  o?: number;
  /** City that works this tile */
  c?: string;
  /** Improvement being built, and the turns of work left */
  w?: { i: ImprovementId; left: number };
}

/** What a player last saw on a tile, beyond the terrain, which never changes. */
export interface TileMemory {
  f?: FeatureId;
  i?: ImprovementId;
  o?: number;
  city?: CityGlimpse;
}
/** What anyone who sees a city can tell about it. */
export interface CityGlimpse {
  id: string;
  name: string;
  owner: number;
  size: number;
  hp: number;
  maxHp: number;
  capital?: true;
  /** Landmarks anyone who sees the city can see. Left out when there are none. */
  wonders?: WonderId[];
}

export type Order =
  | { do: 'move'; to: number }
  | { do: 'shoot'; to: number }
  | { do: 'found' }
  | { do: 'improve'; what: ImprovementId }
  | { do: 'fortify' }
  | { do: 'wait' }
  | { do: 'disband' };

export interface Unit {
  id: string;
  type: UnitTypeId;
  owner: number;
  at: number;
  hp: number;
  order: Order | null;
}

export type Item = `unit:${UnitTypeId}` | `building:${BuildingId}` | `wonder:${WonderId}`;

export interface City {
  id: string;
  name: string;
  owner: number;
  at: number;
  size: number;
  hp: number;
  food: number;
  culture: number;
  claimed: number;
  making: Item | null;
  /** Production already put into each item. */
  stock: Partial<Record<Item, number>>;
  buildings: BuildingId[];
  wonders: WonderId[];
  /** Specialists the player asked for. `placeCitizens` works out how many there really are. */
  specialists: Jobs;
  /** City the player wants this one to trade with. */
  trade: string | null;
  /** City it is trading with. Follows `trade` when a turn ends, so nobody sees a plan early. */
  route: string | null;
  /** Gold already paid to finish the current item when this turn ends. */
  paid?: number;
  capital?: true;
}

export type GameEvent = { turn: number } & (
  | { type: 'founded'; city: string; at: number }
  | { type: 'built'; city: string; item: Item; at: number }
  | { type: 'learned'; tech: TechId }
  | { type: 'era'; era: number }
  | { type: 'met'; seat: number }
  | {
      type: 'fight';
      at: number;
      mine: UnitTypeId | null;
      theirs: UnitTypeId | null;
      seat: number;
      dealt: number;
      taken: number;
      won: boolean;
      lost: boolean;
    }
  | { type: 'took-city'; city: string; from: number; at: number }
  | { type: 'lost-city'; city: string; to: number; at: number }
  | { type: 'captured'; unit: UnitTypeId; at: number }
  | { type: 'lost-unit'; unit: UnitTypeId; at: number }
  | { type: 'found-failed'; at: number }
  | { type: 'war'; seat: number; byMe: boolean }
  | { type: 'peace'; seat: number }
  | { type: 'peace-offer'; seat: number }
  | { type: 'covered' }
  | { type: 'eliminated'; seat: number }
  | { type: 'broke'; unit: UnitTypeId }
  | { type: 'blocked'; unit: UnitTypeId; at: number }
  | { type: 'switched'; city: string; from: Item; to: Item | null; at: number }
  /** Everyone hears of a finished wonder. `seat` is null for a country not met yet. */
  | { type: 'wonder'; wonder: WonderId; seat: number | null; city?: string; at?: number }
  | { type: 'wonder-missed'; wonder: WonderId; city: string; gold: number; at: number }
  | { type: 'trade-ended'; city: string; to: string; at: number }
  | { type: 'finished' }
);

export interface Player {
  seat: number;
  kind: 'human' | 'bot';
  name: string;
  civ: CivId;
  alive: boolean;
  /** True once this seat's plan for the current turn is locked. */
  confirmed: boolean;
  gold: number;
  techs: TechId[];
  research: TechId | null;
  progress: Partial<Record<TechId, number>>;
  /** Science left over from the last discovery, waiting for the next choice. */
  spareScience: number;
  met: number[];
  /** One entry per tile: 0 means never seen. */
  known: (TileMemory | 0)[];
  /** Diplomacy chosen this turn. Hidden until the turn ends. */
  plan: { declare: number[]; peace: number[] };
  /** Peace offers other seats made to this player, by the turn they arrived. */
  offers: Record<number, number>;
  events: GameEvent[];
}

export interface Ending {
  reason: 'time' | 'conquest';
  winner: number;
  scores: number[];
}

/** Where a country's score comes from. */
export interface ScoreParts {
  technologies: number;
  cities: number;
  citizens: number;
  buildings: number;
  wonders: number;
  land: number;
}

export interface GameState {
  version: number;
  speed: SpeedId;
  turnLimit: number;
  turn: number;
  grid: Grid;
  tiles: Tile[];
  players: Player[];
  units: Record<string, Unit>;
  cities: Record<string, City>;
  /** Who finished each wonder first, and when. This never changes, even if the city falls. */
  wonders: Partial<Record<WonderId, { seat: number; turn: number }>>;
  /** Pairs of seats at war, lower seat first, and the turn it started. */
  wars: Record<string, number>;
  /** Every seat's score as each turn ended, oldest first. Secret until the match is over. */
  history: number[][];
  ending: Ending | null;
}

/** Everything a player can do. Each one only edits that player's own plan for the open turn. */
export type Action =
  | { type: 'research'; tech: TechId }
  | { type: 'produce'; city: string; item: Item | null }
  | { type: 'order'; unit: string; order: Order | null }
  | { type: 'buy'; city: string; on: boolean }
  | { type: 'specialists'; city: string; jobs: Jobs }
  | { type: 'trade'; city: string; to: string | null }
  | { type: 'declare-war'; seat: number; on: boolean }
  | { type: 'offer-peace'; seat: number; on: boolean }
  | { type: 'confirm' };

export type ActionError =
  | 'bad-request'
  | 'wrong-turn'
  | 'already-confirmed'
  | 'match-over'
  | 'eliminated'
  | 'not-yours'
  | 'not-allowed'
  | 'cannot-reach'
  | 'no-target'
  | 'too-poor'
  | 'no-routes'
  | 'at-peace';
export type ActionResult = { ok: true } | { ok: false; error: ActionError };

export interface ViewTile {
  t: TerrainId;
  h?: 1;
  f?: FeatureId;
  r?: ResourceId;
  i?: ImprovementId;
  o?: number;
  /** Own tiles only: the city that works it, and work in progress. */
  c?: string;
  w?: { i: ImprovementId; left: number };
  /** In sight right now. Otherwise this is how the player remembers it. */
  v?: 1;
}
export interface ViewUnit {
  id: string;
  type: UnitTypeId;
  owner: number;
  at: number;
  hp: number;
  /** Own units only. */
  order?: Order | null;
}
export interface ViewCity extends CityGlimpse {
  at: number;
  /** Own cities only. */
  own?: {
    food: number;
    foodNeeded: number;
    yields: Yields;
    surplus: number;
    /** Culture saved towards the next tile of land, and how much that takes. */
    culture: number;
    cultureNeeded: number;
    making: Item | null;
    stock: Partial<Record<Item, number>>;
    buildings: BuildingId[];
    options: { item: Item; cost: number }[];
    happiness: Happiness;
    /** Jobs the city has, those the player asked for, and those filled right now. */
    slots: Jobs;
    chosen: Jobs;
    specialists: Jobs;
    /** Citizens with neither land nor a job. */
    idle: number;
    trade: string | null;
    route: string | null;
    /** Foreign routes that end here. */
    incoming: number;
    /** Gold to finish the current item this turn, or null if it cannot be bought. */
    price: number | null;
    /** Gold already paid for it. */
    paid: number;
  };
}
export interface ViewPlayer {
  seat: number;
  kind: 'human' | 'bot';
  name: string;
  civ: CivId;
  alive: boolean;
  met: boolean;
  atWar: boolean;
  /** Has offered you peace and is waiting for an answer. */
  offersPeace: boolean;
  /** Only for players you have met, and yourself. */
  score?: number;
}
export interface View {
  seat: number;
  turn: number;
  turnLimit: number;
  year: number;
  speed: SpeedId;
  grid: Grid;
  tiles: (ViewTile | null)[];
  units: ViewUnit[];
  cities: ViewCity[];
  players: ViewPlayer[];
  you: {
    confirmed: boolean;
    gold: number;
    income: { gold: number; science: number; culture: number };
    techs: TechId[];
    era: number;
    score: ScoreParts;
    research: TechId | null;
    progress: Partial<Record<TechId, number>>;
    /** Cost of each technology you could study now. */
    choices: { tech: TechId; cost: number }[];
    plan: { declare: number[]; peace: number[] };
    /** Trade routes planned, and how many are allowed. */
    routes: { used: number; limit: number };
    events: GameEvent[];
  };
  /** Wonders that exist. `seat` is left out for a country not met yet. */
  wonders: { id: WonderId; turn: number; seat?: number }[];
  ending: Ending | null;
  /** Every seat's score turn by turn. Only sent once the match is over. */
  history?: number[][];
}
