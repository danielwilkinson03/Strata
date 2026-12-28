import type { Ages, Glory } from './ages.ts';
import type { Difficulty } from './bots/skill.ts';
import type { Happiness, Jobs } from './cities.ts';
import type { Carbon, Climate, Grids, ViewClimate } from './climate.ts';
import type { Coalition } from './coalitions.ts';
import type { Company, CompanyPlan, CompanyReport } from './companies.ts';
import type { AgeKind, FocusId, GloryId } from './content/ages.ts';
import type { AimId } from './content/aims.ts';
import type { BeliefId } from './content/beliefs.ts';
import type { BuildingId } from './content/buildings.ts';
import type { CallId } from './content/calls.ts';
import type { CivId } from './content/civs.ts';
import type { SeaLevel } from './content/climate.ts';
import type { GoodId } from './content/companies.ts';
import type { CrisisEra, CrisisGrade, CrisisKind } from './content/crises.ts';
import type { DeedId } from './content/deeds.ts';
import type { DilemmaId } from './content/dilemmas.ts';
import type { DisasterKind, VolcanoId } from './content/disasters.ts';
import type { DistrictId } from './content/districts.ts';
import type { FairId, FairMedal, FairShare } from './content/fairs.ts';
import type { GeneralId } from './content/generals.ts';
import type { GovernmentId } from './content/governments.ts';
import type { GovernorId } from './content/governors.ts';
import type { LawId } from './content/laws.ts';
import type { World } from './content/maps.ts';
import type { MatchRules } from './content/matchrules.ts';
import type { MissionId } from './content/missions.ts';
import type { NamedKind, PlaceKind } from './content/names.ts';
import type { NaturalWonderId } from './content/natural.ts';
import type { PactId } from './content/pacts.ts';
import type { PersonId, PersonKind } from './content/people.ts';
import type { PerkId } from './content/perks.ts';
import type { PolicyId } from './content/policies.ts';
import type { Might, PowerLevel } from './content/power.ts';
import type { RoadGrade, RoadId } from './content/roads.ts';
import type { RoleId } from './content/roles.ts';
import type { RulerId } from './content/rulers.ts';
import type { SpeedId } from './content/speeds.ts';
import type { TechId } from './content/techs.ts';
import type { FeatureId, ImprovementId, ResourceId, TerrainId, Yields } from './content/terrain.ts';
import type { TownId } from './content/towns.ts';
import type { TreasureId } from './content/treasures.ts';
import type { UnitTypeId } from './content/units.ts';
import type { ProjectId, VictoryId } from './content/victories.ts';
import type { VowKey } from './content/vows.ts';
import type { WonderId } from './content/wonders.ts';
import type { Crises, Tally, ViewCrises, ViewFolk } from './crises.ts';
import type { Answered, Fate, Occasion, ViewFate } from './dilemmas.ts';
import type { Bond, Deal, Flow, Pact, Spy, SpyReport } from './diplomacy.ts';
import type { Drift, ViewDrift } from './drift.ts';
import type { Fairs } from './fairs.ts';
import type { Feats } from './feats.ts';
import type { Governor } from './governors.ts';
import type { Grid } from './hex.ts';
import type { Laws } from './laws.ts';
import type { Award } from './medals.ts';
import type { Pin } from './pins.ts';
import type { Goods, Obstacle, Small } from './roles.ts';
import type { Reign } from './rulers.ts';
import type { PersonUse, Society } from './society.ts';
import type { Deed, Embargo, Reason, Say, Statement, Vow } from './standing.ts';
import type { Story, ViewStory } from './story.ts';
import type { Tree } from './techtree.ts';
import type { Council } from './victory.ts';
import type { Ask, AskKind, Wish } from './world/asks.ts';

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
  /** Rivers along its sides: bit d is set for a river on the side facing direction d (see hex.ts). */
  rv?: number;
  /** Natural wonder */
  n?: NaturalWonderId;
  /** Improvement */
  i?: ImprovementId;
  /** Owner: a seat, or an independent town (see world/owners.ts) */
  o?: number;
  /** City that works this tile */
  c?: string;
  w?: Work;
  /** Road (1) or railway (2) */
  rd?: RoadGrade;
  /** Fallout from a nuclear weapon, and the turns until it fades */
  x?: number;
  /** A mountain that can erupt */
  vo?: VolcanoId;
  /** Drought, and the turns until it ends */
  dr?: number;
  /** Richer soil, left behind by floods and ash: extra food */
  rs?: number;
  /** City district (a quarter of the city) */
  q?: DistrictId;
  /** The district is in ruins, and the turns until it works again */
  qw?: number;
  /** Part of the national park of the city that works this tile. Protected for good. */
  pk?: 1;
  /** Low land under water since the sea rose */
  fl?: 1;
}

/** An improvement or road being built, and the turns of work left. */
export interface Work {
  i: ImprovementId | RoadId;
  left: number;
  /** An unfinished improvement that a road is being laid through. Work on it can go on afterwards. */
  after?: Work;
}

/** What a player last saw on a tile, beyond the terrain, which never changes. */
export interface TileMemory {
  f?: FeatureId;
  i?: ImprovementId;
  o?: number;
  x?: number;
  dr?: number;
  rs?: number;
  rd?: RoadGrade;
  q?: DistrictId;
  /** The district lay in ruins */
  qw?: 1;
  /** National park */
  pk?: 1;
  fl?: 1;
  city?: CityGlimpse;
  /** A raider camp stood here */
  camp?: 1;
  /** Something is buried here, and it takes this country so many more turns to dig up. */
  s?: number;
  /** An abandoned settlement stood here */
  e?: 1;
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
  /** A plague is in the city. */
  sick?: true;
  /** Its gates are closed against one. */
  closed?: true;
  /** The job of a small town. Left out for a full city. */
  small?: RoleId;
}

export type Order =
  /** `march` is set for soldiers who move as one army, at the speed of the slowest. */
  | { do: 'move'; to: number; march?: true }
  /** Shoot from a distance. For aircraft, fly out, strike and return. */
  | { do: 'shoot'; to: number }
  /** Launch a nuclear weapon. */
  | { do: 'nuke'; to: number }
  | { do: 'found' }
  | { do: 'improve'; what: ImprovementId }
  /** Workers only: build a road, or the best thing after it, all the way to a tile. */
  | { do: 'road'; to: number /** Set by the game once part of the way could not be paved. */; gap?: true }
  /** Workers only: uncover what is buried here. */
  | { do: 'dig' }
  /** Dig in. Aircraft and missiles simply stand by. */
  | { do: 'fortify' }
  /** Fighters only: meet enemy aircraft that strike nearby. */
  | { do: 'patrol' }
  | { do: 'pillage' }
  /** Into exactly this unit, as it was offered. */
  | { do: 'upgrade'; into: UnitTypeId }
  | { do: 'wait' }
  | { do: 'disband' };

export interface Unit {
  id: string;
  type: UnitTypeId;
  owner: number;
  at: number;
  hp: number;
  order: Order | null;
  xp: number;
  perks: PerkId[];
  /** The promotion chosen for this unit. It takes effect as the turn ends. */
  pick: PerkId | null;
  /** Works alone until its player gives it an order or calls it back. */
  auto?: true;
  /** Turns it has spent digging in where it stands, up to `TRENCH_TURNS`. */
  dug?: number;
  /** A hired soldier, and the turn after which it leaves. */
  until?: number;
  /** Raiders only: the camp they belong to, by its tile. */
  camp?: number;
  /** Peoples on the move only. */
  folk?: Folk;
  /** Generals only: who this is. */
  who?: GeneralId;
  /** The general whose army this soldier belongs to, by unit id. */
  army?: string;
  /** Set once it has moved during the open turn. Only its owner knows until the turn ends. */
  went?: Went;
}

/** A move made while the turn is still open. Everyone else goes on seeing the unit where it was: see `veil.ts`. */
export interface Went {
  from: number;
  /** Movement used so far this turn, in parts of a move. */
  spent: number;
  /** The trenches it left behind. */
  dug?: number;
  /** An aircraft that only stayed aboard its carrier. It can still fly this turn. */
  carried?: true;
}

/** A city founded while the turn is still open, and what everyone else goes on seeing until it ends. */
export interface Born {
  /** The Settlers who founded it, and their place in the list of all units. */
  by: Unit;
  index: number;
  /** The land as it was before. */
  land: [at: number, tile: Tile][];
}

/** A people looking for a home. It belongs to nobody, so its unit is kept with the raiders. */
export interface Folk {
  /** The city it is heading for, and the country it was drawn to. */
  to: string;
  seat: number;
  /** Turns without help since it got as near as it could, and turns beside a soldier. */
  waited: number;
  guided: number;
  /** It got as near as it could. */
  stuck?: boolean;
}

export type Item =
  | `unit:${UnitTypeId}`
  | `building:${BuildingId}`
  | `district:${DistrictId}`
  | `wonder:${WonderId}`
  | `project:${ProjectId}`;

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
  /** What to make after that, in order. */
  queue: Item[];
  /** Where its owner wants districts that are still to be built. Rivals never see it. */
  plots: Partial<Record<DistrictId, number>>;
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
  /** Great people who settled here. They stay, whoever rules the city. */
  people: PersonId[];
  /** People in a hundred who follow the beliefs of each other country, by seat. They stay so, whoever rules. */
  followers: Partial<Record<number, number>>;
  /** Gold already paid to finish the current item when this turn ends. */
  paid?: number;
  /** A plague. It stays until the crisis is over, because nobody catches it twice. */
  ill?: {
    /** Turns until it is over, or 0. */
    left: number;
    /** Turns without healers, and the citizens it cost. */
    alone: number;
    lost: number;
    /** Seats whose healers came, and the one the city belonged to when it fell ill. */
    help: number[];
    seat: number;
  };
  /** Its owner wants the gates closed. `closed` follows as a turn ends, so nobody sees a plan early. */
  shut?: true;
  closed?: true;
  /** Set for a small town, which does one job and makes nothing itself. Null for a full city. */
  small: Small | null;
  /** Set while its people want to leave for another country. */
  drift: Drift | null;
  capital?: true;
  born?: Born;
}

/** A raider camp. It sends out raiders until someone clears it. */
export interface Camp {
  at: number;
  /** Raiders are due when this reaches the camp's pace. */
  ready: number;
  /** Seats it was paid to leave alone, and the last turn that holds. Known only to each of them. */
  truces?: Record<number, number>;
  /** What it was paid to do, by whom, and the last turn of it. Known only to who paid. */
  job?: { by: number; against: number; until: number };
}

/** A buried artifact. */
export interface Site {
  at: number;
  treasure: TreasureId;
}

/** An abandoned settlement, and what it holds for whoever gets there first. Nobody is told in advance. */
export interface Find {
  at: number;
  gives: 'science' | 'gold' | 'map';
}

/** A disaster on its way. */
export interface Coming {
  kind: DisasterKind;
  /** Where it begins: the volcano, or the eye of the storm. */
  at: number;
  tiles: number[];
  /** The turn whose end it strikes on. */
  strikes: number;
}

/** A river, mountain range, desert or natural wonder with a name of its own. */
export interface NamedPlace {
  /** Chosen at random, so that it says nothing about how many others there are. */
  id: string;
  kind: PlaceKind;
  tiles: number[];
  /** Empty until someone finds it, unless the place is real. */
  name: string;
  /** A real place, which keeps its own name whoever finds it. */
  real?: true;
  /** The turn it was first found on, null while nobody has, or 0 if that was before anyone kept count. */
  found: number | null;
  /** The seat that found it first, if that is known. */
  by: number | null;
  /** Its finder has chosen the name for good. */
  chosen?: true;
}

/** What an independent town makes of each country. Its city, land and garrison are kept like any other. */
export interface Town {
  id: TownId;
  /** Its owner number, used for its city, land and units. */
  owner: number;
  city: string;
  /** Seats that have found it. */
  met: number[];
  /** Goodwill towards each seat. */
  standing: number[];
  /** The seat it is allied to. */
  ally: number | null;
  /** What it asks of every country it knows. */
  ask: Ask | null;
  /** The kind of its last request, so that it asks for something else next, and when that may be. */
  asked: AskKind | null;
  asksFrom: number;
  /** The turn each seat last did what it asked, or 0. */
  helped: number[];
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
      /** The attacker had friends on other sides of its target. */
      flank?: true;
    }
  | { type: 'took-city'; city: string; from: number; at: number }
  | { type: 'lost-city'; city: string; to: number; at: number }
  | { type: 'captured'; unit: UnitTypeId; at: number }
  | { type: 'lost-unit'; unit: UnitTypeId; at: number }
  | { type: 'found-failed'; at: number }
  /** `town` is set when the war came along with a town that one of the two has just taken over. */
  | { type: 'war'; seat: number; byMe: boolean; town?: TownId }
  | { type: 'peace'; seat: number }
  | { type: 'peace-offer'; seat: number }
  | { type: 'covered' }
  | { type: 'eliminated'; seat: number }
  | { type: 'broke'; unit: UnitTypeId }
  | { type: 'blocked'; unit: UnitTypeId; at: number }
  /** A unit exploring alone has nowhere left to go, and asks for orders again. */
  | { type: 'explored'; unit: UnitTypeId; at: number }
  | { type: 'switched'; city: string; from: Item; to: Item | null; at: number }
  | { type: 'level'; unit: UnitTypeId; at: number; who?: GeneralId }
  /** A general was caught without guards and got away to a city, wounded. `who` is one's own, or `seat` another's. */
  | { type: 'routed'; who?: GeneralId; at: number; city: string }
  | { type: 'drove-off'; who?: GeneralId; at: number; seat: number }
  | { type: 'upgraded'; from: UnitTypeId; to: UnitTypeId; at: number }
  | { type: 'upgrade-failed'; unit: UnitTypeId; at: number }
  /** `seat` is left out for a fort on land nobody owns. */
  | { type: 'wrecked'; what: ImprovementId | RoadId | DistrictId; at: number; seat?: number; gold: number }
  | { type: 'lost-land'; what: ImprovementId | RoadId | DistrictId; at: number; seat: number }
  | { type: 'no-supply'; city: string; item: Item; at: number }
  /** A nuclear strike. Only those it touched, and whoever launched it, are told where. */
  | { type: 'nuke'; by: number; at?: number; stopped: boolean }
  | { type: 'nuke-loss'; at: number; units: number; hurt?: number; land?: number; city?: string }
  /** Everyone hears of a finished wonder. `seat` is null for a country not met yet. */
  | { type: 'wonder-built'; wonder: WonderId; seat: number | null; city?: string; at?: number }
  | { type: 'wonder-missed'; wonder: WonderId; city: string; gold: number; at: number }
  /** `full` when the country may keep fewer routes than before. */
  | { type: 'trade-ended'; city: string; to: string; at: number; full?: true }
  /**
   * A road is complete, or as much of it as could be built if there is a `gap`. `from` is left out when a
   * Worker built it, and `to` when it ends outside a city.
   */
  | { type: 'road'; what: RoadId; from?: string; to?: string; gap?: true; at: number }
  | { type: 'finished' }
  /** `first` is set for the country that found it before anyone else. */
  | { type: 'wonder'; wonder: NaturalWonderId; science: number; at: number; first?: true }
  /** This country was the first to find a place with a name. */
  | { type: 'place'; place: string; kind: NamedKind; name: string; real?: true; at: number }
  /** An abandoned settlement was searched: science or gold gained, or tiles put on the map. */
  | { type: 'find'; gives: Find['gives']; amount: number; at: number }
  /** `by` is the country that had paid these raiders to bother this one. */
  | { type: 'camp-cleared'; gold: number; at: number; by?: number }
  /** Raiders took payment: to leave this country alone, or to bother `seat`. */
  | { type: 'raid-deal'; at: number; gold: number; until: number; seat?: number }
  /** They did not, and no gold was spent. `gone` means that nobody is there any more. */
  | { type: 'raid-refused'; at: number; gone: boolean }
  | { type: 'raid-over'; at: number; seat?: number; why: 'time' | 'early' | 'gone' }
  /** Pirates robbed the trade between two ports. */
  | { type: 'plundered'; city: string; to: string; gold: number; at: number }
  | { type: 'hired'; unit: UnitTypeId; city: string; until: number; at: number }
  /** There was no room for them or the city was lost, so the gold came back. */
  | { type: 'hire-failed'; unit: UnitTypeId; city: string; gold: number }
  /** There was too little gold left when the turn ended, so nothing was paid. */
  | {
      type: 'unpaid';
      what: 'hire' | 'stay' | 'raiders' | 'city' | 'park' | 'company';
      unit?: UnitTypeId;
      city?: string;
      gold: number;
    }
  /** A city chose to join another country. Told to both sides. */
  | { type: 'joined-city'; city: string; from: number; to: number; at: number }
  /**
   * A city of `owner` wants to leave for `to`, or has changed its mind. Told to both. Only its owner hears in
   * how many turns it could go.
   */
  | { type: 'drift'; city: string; at: number; owner: number; to: number; on: boolean; turns?: number }
  /** A national park was opened. */
  | { type: 'park'; city: string; tiles: number; at: number }
  /** The land had changed too much for one. No gold was spent. */
  | { type: 'park-failed'; city: string; at: number }
  /** A settlement took up a job as a small town, or became a full city. `free` if that was not its owner's choice. */
  | { type: 'role'; city: string; role: RoleId | null; free?: true; at: number }
  /** A governor has no city any more. */
  | { type: 'governor'; governor: GovernorId; news: 'home' }
  | { type: 'governor'; governor: GovernorId; news: 'rank'; rank: number; city: string; at: number }
  | { type: 'hire-over'; unit: UnitTypeId; at: number }
  /** Everyone who has met a country hears of its companies. Only its own people are told the city. */
  | { type: 'company'; good: GoodId; seat: number; city?: string; at?: number }
  /** The city or the sources for it were lost first, so the gold came back. */
  | { type: 'company-failed'; good: GoodId; gold: number }
  | { type: 'company-grew'; good: GoodId; size: number; at: number }
  /** Too few sources are left for it to do business. */
  | { type: 'company-idle'; good: GoodId; at: number }
  /** Its city was lost, so it is now run from another. */
  | { type: 'company-fled'; good: GoodId; city: string; shrank: boolean; at: number }
  | { type: 'monopoly'; good: GoodId; seat: number; on: boolean }
  | { type: 'sacked'; city: string; gold: number; at: number }
  | { type: 'pillaged'; what: ImprovementId | DistrictId; at: number; sea?: true }
  | { type: 'town-met'; town: TownId; at: number }
  | { type: 'town-fell'; town: TownId }
  | { type: 'town-ally'; town: TownId; on: boolean; at: number }
  /** A player whose country had fallen leads this town now. `at` is left out for whoever does not know it. */
  | { type: 'town-lead'; seat: number; town: TownId; at?: number }
  /** The town chosen fell, or someone else got there first. */
  | { type: 'lead-failed' }
  /** The town led by `seat` stands by this country now, or no longer does. */
  | { type: 'town-friend'; seat: number; town: TownId; on: boolean }
  | { type: 'town-asks'; town: TownId; wish: Wish; at: number }
  | { type: 'town-thanks'; town: TownId; amount: number; at: number }
  /** The luxury meant for a town went elsewhere, or was lost. */
  | { type: 'aid-failed'; town: TownId; resource: ResourceId; at: number }
  | { type: 'policy'; policy: PolicyId }
  | { type: 'belief'; belief: BeliefId }
  /** A city took up the beliefs of `by`, or gave them up. Told to both. `by` is null for a country not met. */
  | { type: 'sharing'; by: number | null; city: string; at: number; on: boolean }
  /** Pilgrims reached a city, or never set out because the way had closed. */
  | { type: 'pilgrims'; city: string; at?: number; arrived: boolean }
  | { type: 'government'; government: GovernmentId }
  | { type: 'person'; person: PersonId }
  | { type: 'person-used'; person: PersonId; settled: boolean; city?: string; at?: number }
  /** `traded` is set if it came from another country in a deal. */
  | { type: 'treasure'; treasure: TreasureId; traded?: true; city?: string; at?: number }
  /** Deals. `seat` is always the other country. */
  | { type: 'deal-offer'; seat: number }
  | { type: 'deal'; seat: number }
  | { type: 'deal-refused'; seat: number }
  /** Agreed, but one side could no longer keep its part, or went to war instead. Nothing changed hands. */
  | { type: 'deal-failed'; seat: number }
  /** Someone could not pay or deliver what a running deal asks each turn. */
  | { type: 'deal-broken'; seat: number; byMe: boolean }
  | { type: 'pact'; pact: PactId; seat: number }
  | { type: 'pact-ending'; pact: Bond; seat: number; byMe: boolean; until: number }
  | { type: 'pact-ended'; pact: Bond; seat: number }
  /** `ally` was attacked by `seat`, so this country is at war with them too. */
  | { type: 'ally-war'; ally: number; seat: number }
  /** A city changed hands in a peace deal. Told to both sides. */
  | { type: 'ceded'; city: string; from: number; to: number; at: number }
  /** `by` declared war on `on`. Told to everyone else who has met both. */
  | { type: 'attacked'; by: number; on: number; how: DeedId }
  /** A promise ran its course or was broken. */
  | { type: 'promise'; by: number; to: number; what: VowKey; kept: boolean }
  | { type: 'embargo'; by: number; on: number; start: boolean }
  | { type: 'statement'; by: number; on: number; say: Say }
  | { type: 'spy-new' }
  | { type: 'spy-home'; city: string }
  /** A spy held in this city came home without help: the city fell, or its country became an ally. */
  | { type: 'spy-free'; city: string }
  /** Someone spread word that `seat` cheats its partners. Told to all who have met it, except itself. */
  | { type: 'rumour'; seat: number }
  | {
      type: 'spy-done';
      mission: MissionId;
      city: string;
      at: number;
      tech?: TechId;
      amount?: number;
      item?: Item;
      treasure?: TreasureId;
    }
  | { type: 'spy-failed'; mission: MissionId; city: string; at: number; caught: boolean }
  /** A foreign spy was at work here. `seat` is left out unless the spy was caught. */
  | {
      type: 'spied';
      mission: MissionId;
      city: string;
      at: number;
      worked: boolean;
      seat?: number;
      tech?: TechId;
      amount?: number;
      item?: Item;
      treasure?: TreasureId;
    }
  /** Everyone hears of space projects. `seat` is null for a country not met yet. */
  | { type: 'project'; project: ProjectId; seat: number | null; lands?: number; city?: string; at?: number }
  | { type: 'ship-lost'; seat: number | null }
  /** `by` became the favourite in `of`, or stopped being it. Told to both. */
  | { type: 'favourite'; by: number; of: number; on: boolean }
  | { type: 'council'; leader: number | null; again: boolean }
  /** Nature gives a warning. Told to those who can see the place, naming a tile they can see. */
  | { type: 'disaster-coming'; kind: DisasterKind; at: number; strikes: number }
  /** It has struck. `tiles` are those this country could see, and the rest counts only its own losses. */
  | {
      type: 'disaster';
      kind: DisasterKind;
      at: number;
      tiles: number[];
      /** Units hurt, improvements wrecked or fields dried out, and tiles with richer soil. */
      hurt: number;
      land: number;
      soil: number;
      cities: string[];
    }
  /** A crisis is near, has begun, or is over. Everyone hears of it at the same time. */
  | { type: 'crisis-omen'; kind: CrisisKind; era: CrisisEra; starts: number }
  | { type: 'crisis'; kind: CrisisKind; era: CrisisEra; healers?: number }
  | ({ type: 'crisis-over'; kind: CrisisKind; era: CrisisEra; grade: CrisisGrade | null } & Tally)
  | { type: 'sick'; city: string; at: number; by: 'start' | 'trade' | 'near' }
  /** `help`: countries whose healers came. */
  | { type: 'recovered'; city: string; at: number; lost: number; help: number[] }
  /** This country's healers helped a city of `seat`. */
  | { type: 'healed'; city: string; at: number; seat: number }
  /** A people on the move found a home, or was seen safely on by this country's soldiers. */
  | { type: 'folk-home'; city: string; at: number; size: number; gold: number }
  | { type: 'folk-guided'; at: number }
  /** They had gone, or there was too little gold. Nothing was paid. */
  | { type: 'folk-missed'; poor: boolean }
  | { type: 'folk-stripped'; what: ImprovementId; at: number }
  | { type: 'folk-risen'; at: number }
  /** The sea will rise when this turn ends. Everyone hears of it, and of what follows. */
  | { type: 'sea-warning'; on: number }
  | { type: 'sea'; level: SeaLevel; up: boolean }
  /** Land of this country's own that the sea took, or gave back. */
  | { type: 'flooded'; tiles: number[]; dry: boolean; at: number }
  /** Feats that gave a head start on technologies. */
  | { type: 'head-start'; techs: TechId[] }
  /** The next rulers take over as turn `on` ends. */
  | { type: 'heirs'; on: number }
  /** `ruler` now leads the country of `seat`. */
  | { type: 'ruler'; seat: number; ruler: RulerId; was?: RulerId }
  /** With realistic power: a country rose or fell as a new era of the calendar began. */
  | { type: 'power'; seat: number; from: PowerLevel; to: PowerLevel }
  | { type: 'aim-offer' }
  /** History asks this country for a decision. */
  | ({ type: 'dilemma'; dilemma: DilemmaId } & Occasion)
  /** An answer took effect. `alone` is set if nobody chose in time. */
  | ({ type: 'dilemma-settled'; dilemma: DilemmaId; answer: string; era: number; alone?: true } & Occasion)
  /** What came of an earlier answer. `twice` is set if a feat doubled it. */
  | ({ type: 'dilemma-back'; dilemma: DilemmaId; answer: string; era: number; twice?: true } & Occasion)
  | { type: 'aim-reached'; aim: AimId; stage: number }
  | { type: 'aim-missed'; aim: AimId }
  /** Great deeds, and the fame they brought. */
  | { type: 'glory'; glories: Omit<Glory, 'turn'>[] }
  /** A new age began. Rivals who have met the country hear of it too, unless it is a steady one. */
  | { type: 'age'; seat: number; kind: AgeKind; era: number }
  /** An event begins that everyone can give work to, until the end of a turn. */
  | { type: 'fair-open'; fair: FairId; until: number }
  /** `winner` took gold: null for a country not met yet, and left out if nobody did enough. */
  | { type: 'fair-over'; fair: FairId; medal: FairMedal | null; winner?: number | null }
  /** What the World Council votes on next, and on which turn. */
  | { type: 'agenda'; laws: LawId[]; on: number }
  /** `repeal` is set if the vote was on ending a law. */
  | { type: 'law'; law: LawId; repeal: boolean; passed: boolean }
  /** `against` did something that lets others join forces. Told to everyone who has met all it is about. */
  | { type: 'call'; against: number; why: CallId; until: number; victim?: number; city?: string }
  /** `seat` will be part of a coalition, or has changed its mind. */
  | { type: 'joined'; seat: number; against: number; on: boolean }
  /** `mine` is set for its members. `lapsed`: too few joined, or the reason is gone. */
  | {
      type: 'coalition';
      against: number;
      end: 'formed' | 'lapsed' | 'won' | 'failed';
      mine: boolean;
      gold?: number;
    }
);

/** Diplomacy chosen for this turn. Seats and towns are both named by their owner number. Hidden until it ends. */
export interface Plan {
  declare: number[];
  peace: number[];
  /** Gold for towns, by the town's owner number. */
  gifts: Record<number, number>;
  /** Towns to lend what they ask for, by owner number. */
  aid: number[];
  /** Deals to offer, by seat. */
  deals: Record<number, Deal>;
  /** Offers accepted, by the seat that made them, and the gold each one takes. */
  accept: Record<number, number>;
  /** Treaties to end. */
  leave: { seat: number; pact: Bond }[];
  /** Public statements to make, by the seat they are about. */
  words: Record<number, Say>;
  /** Embargoes to start or lift, by seat. */
  embargo: Record<number, boolean>;
  /** Coalitions to join or leave, by the seat they are against. */
  join: Record<number, boolean>;
  /** Votes for or against what the World Council decides this turn. */
  laws: Partial<Record<LawId, boolean>>;
  /** Gold set aside: offers made last turn that may be taken up, and what running deals cost this turn. */
  pledged: number;
  /** Who should lead the World Council, on a turn when it votes. */
  vote: number | null;
  /** New names for places this country found first, by place. */
  names: Record<string, string>;
  /** Raider camps to pay, by tile: to bother a rival, or with `against` null to leave this country alone. */
  camps: Record<number, { gold: number; against: number | null }>;
  /** Soldiers to hire, and the city each reports to. */
  hire: { city: string; unit: UnitTypeId; gold: number }[];
  /** Hired soldiers to keep for longer, and what each costs. */
  stay: Record<string, number>;
  /** Peoples on the move to take in, by unit, and what each costs. */
  welcome: Record<string, number>;
  /** The city that pilgrims set out for. */
  pilgrims: string | null;
  /** Companies to found, move or close, by the luxury each trades in. */
  companies: Partial<Record<GoodId, CompanyPlan>>;
  /** Settlements that become small towns, change their job or become full cities, and what each costs. */
  roles: Record<string, { to: RoleId | 'city'; gold: number }>;
  /** Governors to send, and the city each goes to. */
  governors: Partial<Record<GovernorId, string>>;
  /** Land to protect as a national park, by city: the tile it grows from, and what it costs. */
  parks: Record<string, { at: number; gold: number }>;
  /** Without a country: the town to take over, or any at all for someone who knows none. */
  lead: number | 'any' | null;
  /** Leading a town: the country it should stand by from now on. Left out to change nothing. */
  friend?: number | null;
}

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
  /** A technology to work towards. Whatever it needs is studied first, one after another. */
  goal: TechId | null;
  progress: Partial<Record<TechId, number>>;
  /** Science left over from the last discovery, waiting for the next choice. */
  spareScience: number;
  met: number[];
  /** One entry per tile: 0 means never seen. */
  known: (TileMemory | 0)[];
  /** Diplomacy chosen this turn. Hidden until the turn ends. */
  plan: Plan;
  /** Natural wonders this player has found. */
  wonders: NaturalWonderId[];
  society: Society;
  /** Peace offers other seats made to this player, by the turn they arrived. */
  offers: Record<number, number>;
  /** Deals other seats offered last turn. They stand until this turn ends. */
  proposals: Record<number, Deal>;
  spies: Spy[];
  governors: Governor[];
  /** Turns on which someone replaces a spy who was caught. */
  recruits: number[];
  /** Space projects finished, in order. */
  projects: ProjectId[];
  /** The Mars expedition on its way: the city that guides it, and the turn whose end it lands on. */
  ship: { city: string; lands: number } | null;
  feats: Feats;
  ages: Ages;
  /** Moments from history that asked it for a decision. */
  fate: Fate;
  /** Marks on the map. Nothing in the rules reads them. */
  pins: Pin[];
  /** The town this player took over once their country had fallen, and the country it stands by. */
  leads: { town: TownId; city: string; friend: number | null } | null;
  /** Their country has just fallen, and the match waits while they choose a town. */
  choosing: boolean;
  /** The part of its production it gives to the event that is open, in percent. Secret like any other plan. */
  giving: FairShare;
  events: GameEvent[];
}

export interface Ending {
  /** `time` is a win on points, for when only bots are left. Matches used to end that way after a last turn. */
  reason: 'time' | 'conquest' | VictoryId;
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
  /** Policies, beliefs, great people and treasures. */
  culture: number;
  land: number;
  /** Personal goals reached. */
  goals: number;
  /** Medals from World's Fairs and Olympic Games. */
  medals: number;
}

export interface GameState {
  version: number;
  speed: SpeedId;
  /**
   * How many turns the match is expected to last. The calendar goes by it: eras, rulers, councils and fairs.
   * It is not a limit, and play goes on past it until someone wins. The name is from when it was one, and
   * stays because saved matches and older copies of the app use it.
   */
  turnLimit: number;
  turn: number;
  world: World;
  /** Rules chosen with the match. */
  rules: MatchRules;
  /** What technologies need, if that was shuffled for this match. */
  tree: Tree;
  /** How well bots play. Everyone in the match knows. */
  bots: Difficulty;
  grid: Grid;
  tiles: Tile[];
  camps: Camp[];
  towns: Town[];
  players: Player[];
  units: Record<string, Unit>;
  cities: Record<string, City>;
  /** Who finished each wonder first, and when. This never changes, even if the city falls. */
  wonders: Partial<Record<WonderId, { seat: number; turn: number }>>;
  /** Which country each great person joined, and when. */
  people: Partial<Record<PersonId, { seat: number; turn: number }>>;
  /** Treasures found or made so far, and the city that shows each, or null while it is in storage. */
  treasures: Partial<Record<TreasureId, { owner: number; city: string | null }>>;
  /** Null in a match begun before artifacts existed, until its next turn ends. */
  sites: Site[] | null;
  /** Null in a match begun before places had names, until its next turn ends. */
  places: NamedPlace[] | null;
  /** Abandoned settlements nobody has searched yet. A match begun without them stays without. */
  finds: Find[];
  /** Disasters on their way, and where the last ones were. Null in a match without them. */
  disasters: { coming: Coming[]; past: { at: number; turn: number }[] } | null;
  /** Plagues and peoples on the move. Null in a match without them. */
  crises: Crises | null;
  /** Power, carbon and the sea. Null in a match begun before they existed, which stays without them. */
  climate: Climate | null;
  /** Pairs of owners at war, lower seat first, and the turn it started. */
  wars: Record<string, number>;
  /** Ways to win early, chosen with the match. */
  wins: VictoryId[];
  /** Treaties in force between countries. */
  pacts: Pact[];
  /** Goods and gold that go from one country to another each turn. */
  flows: Flow[];
  /** Promises in force. */
  vows: Vow[];
  /** What countries remember of each other, oldest first. */
  deeds: Deed[];
  embargoes: Embargo[];
  statements: Statement[];
  council: Council;
  laws: Laws;
  /** Calls to join forces and the coalitions that came of them. */
  coalitions: Coalition[];
  companies: Company[];
  /** World's Fairs and Olympic Games. */
  fairs: Fairs;
  /** Every seat's score as each turn ended, oldest first. Secret until the match is over. */
  history: number[][];
  /** Everything needed to watch the match again. Secret until it is over. */
  story: Story;
  ending: Ending | null;
}

/**
 * Everything a player can do. Each one only edits that player's own plan for the open turn, apart from moves and
 * new cities, which may happen at once: see `turn/now.ts`.
 */
export type Action =
  | { type: 'research'; tech: TechId }
  /** Work towards a technology, or stop doing so. */
  | { type: 'goal'; tech: TechId | null }
  | { type: 'produce'; city: string; item: Item | null }
  /** Where a district should stand. Null leaves it to the city. */
  | { type: 'plot'; city: string; district: DistrictId; at: number | null }
  /** Everything the city should make after its current item. */
  | { type: 'queue'; city: string; items: Item[] }
  | { type: 'order'; unit: string; order: Order | null }
  /** Choose everyone in a general's army. An empty list sends them all their own way. */
  | { type: 'army'; general: string; units: string[] }
  /** Give a general and the whole army orders at once: march or attack, dig in, or forget their orders. */
  | { type: 'lead'; general: string; order: { do: 'move'; to: number } | { do: 'fortify' } | null }
  /** Let a unit work alone, or call it back. */
  | { type: 'automate'; unit: string; on: boolean }
  | { type: 'promote'; unit: string; perk: PerkId | null }
  | { type: 'buy'; city: string; on: boolean }
  | { type: 'specialists'; city: string; jobs: Jobs }
  | { type: 'trade'; city: string; to: string | null }
  /** Make a small town of a settlement, change its job or make it a full city. Null takes back this turn's choice. */
  | { type: 'role'; city: string; to: RoleId | 'city' | null }
  /** Protect land round this tile as a city's national park. Null takes back this turn's choice. */
  | { type: 'park'; city: string; at: number | null }
  /** Send a governor to a city, or take back this turn's choice. */
  | { type: 'appoint'; governor: GovernorId; city: string | null }
  | { type: 'declare-war'; seat: number; on: boolean }
  | { type: 'offer-peace'; seat: number; on: boolean }
  | { type: 'gift'; town: number; gold: number }
  /** Lend a town the luxury it asks for. */
  | { type: 'aid'; town: number; on: boolean }
  /** Without a country: take over a town as the turn ends, by its owner number, or null to think again. */
  | { type: 'lead-town'; town: number | 'any' | null }
  /** Leading a town: the country to stand by, or null for none. */
  | { type: 'befriend'; seat: number | null }
  /** Offer a deal, or take back one that was chosen this turn. */
  | { type: 'propose'; seat: number; deal: Deal | null }
  | { type: 'accept'; seat: number; on: boolean }
  | { type: 'end-pact'; seat: number; pact: Bond; on: boolean }
  | { type: 'embargo'; seat: number; on: boolean }
  | { type: 'statement'; seat: number; say: Say | null }
  | { type: 'vote'; seat: number | null }
  /** Vote for or against a proposal about rules, or null to stay out of it. */
  | { type: 'law-vote'; law: LawId; yes: boolean | null }
  /** Join those who stand up to a country, or leave again before they go to war. */
  | { type: 'coalition'; against: number; on: boolean }
  | { type: 'spy'; spy: string; to: { city: string; mission: MissionId } | 'home' | null }
  | { type: 'government'; government: GovernmentId | null }
  | { type: 'learn-policy'; policy: PolicyId }
  /** The policies to have in force. */
  | { type: 'policies'; active: PolicyId[] }
  | { type: 'belief'; belief: BeliefId }
  /** Send pilgrims to a city abroad, or keep them at home. */
  | { type: 'pilgrims'; city: string | null }
  | { type: 'person'; person: PersonId; use: PersonUse | null }
  | { type: 'display'; treasure: TreasureId; city: string | null }
  /** Take on one of the goals on offer, or put it back. It is settled when the turn ends. */
  | { type: 'aim'; aim: AimId | null }
  /** Choose who leads the country next. */
  | { type: 'heir'; ruler: RulerId }
  /** Choose a strength for this age, or put it back. It is settled when the turn ends. */
  | { type: 'focus'; focus: FocusId; on: boolean }
  /** Answer the dilemma that is open, or take the answer back. */
  | { type: 'answer'; dilemma: DilemmaId; answer: string | null }
  /** Give a part of all production to the event that is open, until it ends or this is changed. */
  | { type: 'give'; share: FairShare }
  /** Name a place this country found first, or null to leave its name as it is. */
  | { type: 'name'; place: string; name: string | null }
  /** Pay a raider camp, or take that back. `against` is a rival to bother, or null to be left alone. */
  | { type: 'pay-raiders'; camp: number; against: number | null; on: boolean }
  /** Hire a soldier for a while, or take back one chosen this turn. */
  | { type: 'hire'; city: string; unit: UnitTypeId; on: boolean }
  /** Keep a hired soldier for longer. */
  | { type: 'keep-hired'; unit: string; on: boolean }
  /** Close a city's gates while there is a plague, or open them again. */
  | { type: 'gates'; city: string; shut: boolean }
  /** Offer a people on the move a home, or take that back. */
  | { type: 'welcome'; unit: string; on: boolean }
  /** Found, move or close the company for a luxury, or null to take that back. */
  | {
      type: 'company';
      good: GoodId;
      want: { do: 'found' | 'move'; city: string } | { do: 'close' } | null;
    }
  /** Put a mark on the map for oneself or allies, or take it away. */
  | { type: 'pin'; at: number; pin: Omit<Pin, 'at'> | null }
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
  | 'no-moves'
  | 'too-poor'
  | 'no-routes'
  | 'no-room'
  | 'all-explored'
  | 'too-many-pins'
  | 'at-peace'
  | 'paid-off'
  | 'embargo'
  | 'law'
  | 'treaty';
export type ActionResult = { ok: true } | { ok: false; error: ActionError };

export interface ViewTile {
  t: TerrainId;
  h?: 1;
  f?: FeatureId;
  r?: ResourceId;
  rv?: number;
  n?: NaturalWonderId;
  i?: ImprovementId;
  o?: number;
  x?: number;
  vo?: VolcanoId;
  dr?: number;
  rs?: number;
  rd?: RoadGrade;
  q?: DistrictId;
  /** The district lies in ruins. On own tiles, the turns until it works again. */
  qw?: number;
  /** National park */
  pk?: 1;
  /** Under water */
  fl?: 1;
  camp?: 1;
  /** An abandoned settlement, which rewards the first to get here. */
  find?: 1;
  /** Own tiles only: the city that works it. */
  c?: string;
  /** Work in progress, on own tiles and where a unit of one's own stands. */
  w?: Work;
  /** Something is buried here: turns of digging left for this player. */
  dig?: number;
  /** In sight right now. Otherwise this is how the player remembers it. */
  v?: 1;
}
export interface ViewUnit {
  id: string;
  type: UnitTypeId;
  owner: number;
  at: number;
  hp: number;
  /** Everyone who sees a unit can tell what it is trained in. */
  perks: PerkId[];
  /** A raider from a camp this player has paid, so neither attacks the other. */
  truce?: true;
  /** A people looking for a home, which belongs to nobody. */
  folk?: ViewFolk;
  /** Own units only. */
  order?: Order | null;
  xp?: number;
  pick?: PerkId | null;
  auto?: true;
  /** Turns spent digging in. For others' units, only once the trenches are there to see. */
  dug?: number;
  until?: number;
  /** Generals only: who this is. Everyone who sees them can tell. */
  who?: GeneralId;
  /** Own units only: the general whose army it belongs to. */
  army?: string;
  /** Own units that have moved this turn: how much movement is left, in parts of a move. */
  left?: number;
}
export interface ViewCity extends CityGlimpse {
  at: number;
  /** Rival cities where one of your spies is at work. */
  spied?: SpyReport;
  /**
   * People in a hundred who follow the beliefs of other countries. In a city abroad, only those who follow
   * yours. `seat` is null for a country not met yet. Left out when there are none.
   */
  followers?: { seat: number | null; share: number }[];
  /** Set for a city abroad whose people want to join this player: how far they have come, in percent. */
  drawn?: number;
  /** Own cities only. */
  own?: {
    food: number;
    foodNeeded: number;
    yields: Yields;
    /** What its yields are raised by, in percent. All of it is added together first. */
    percent: Yields;
    surplus: number;
    /** Production that goes to a World's Fair or Olympic Games. It is already taken off `yields`. */
    given: number;
    /** Culture saved towards the next tile of land, and how much that takes. */
    culture: number;
    cultureNeeded: number;
    making: Item | null;
    queue: Item[];
    plots: Partial<Record<DistrictId, number>>;
    /** What the city cannot start yet, but could make once the rest of its list is done. */
    later: { item: Item; cost: number }[];
    stock: Partial<Record<Item, number>>;
    /** Turns that the city will still be ill without healers, and citizens lost so far. */
    ill?: { left: number; lost: number; helped: boolean };
    /** Whether its gates should be closed. `closed` tells whether they are. */
    shut?: true;
    /** The job of a small town, and what it sends to which city this turn. Null for a full city. */
    small: (Small & { sends: Goods | null; to: string | null }) | null;
    /** What comes in from small towns. Already part of its yields. */
    received: Goods;
    /** A foreign culture that is stronger here, and how close the city is to leaving. */
    drift: ViewDrift | null;
    /** What keeps it from becoming a small town. */
    obstacles: Obstacle[];
    /** Percentage added to production of each kind of thing, by its country and its governor. */
    helps: Record<'unit' | 'building' | 'wonder', number>;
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
    people: PersonId[];
    /** Treasures on display, and how many there is room for. */
    treasures: TreasureId[];
    room: number;
  };
}
export interface ViewPlayer {
  seat: number;
  kind: 'human' | 'bot';
  name: string;
  civ: CivId;
  /** Who leads the country now. */
  reign?: Reign;
  /** How strong it is in this era. Only in a match with realistic power. */
  power?: Might;
  alive: boolean;
  /** The town they lead since their country fell. Everyone hears of it. */
  leads?: TownId;
  /** The country that town stands by, if that is this player or one they have met. */
  friend?: number;
  /** Set for those this player has met who lead a town and cannot win. */
  outOfRace?: true;
  met: boolean;
  atWar: boolean;
  /** Has offered you peace and is waiting for an answer. */
  offersPeace: boolean;
  /** Only for players you have met, and yourself. */
  score?: number;
  government?: GovernmentId;
  age?: AgeKind;
  /** Only for players you have met: whom they are allied or at war with, among those you have met. */
  allies?: number[];
  wars?: number[];
  /** Treaties between you, and the turn each one ends if that is settled. */
  pacts?: { kind: Bond; until?: number }[];
  /** A deal they offer you, seen from their side. */
  proposal?: Deal;
  /** What the cities in that offer are called. You may never have seen them. */
  offered?: { id: string; name: string; size: number }[];
  /** The deal you offered them last turn. */
  sent?: Deal;
  /** What runs between you: `mine` is what you deliver. */
  flows?: { mine: boolean; gold?: number; resource?: ResourceId; until: number }[];
  /** How far they have come towards winning. */
  race?: Race;
  /** How far they are trusted, from 0 to 100, judged by what you know. For yourself and those you have met. */
  trust?: number;
  /** What you know they have done, and what it still adds to or takes from their trust. */
  deeds?: { to: number | null; what: DeedId; turn: number; points: number }[];
  /** What they said in public about you and others you know. */
  statements?: { on: number; say: Say; since: number; until: number }[];
  /** Whom they refuse to trade with. */
  embargoes?: number[];
  /** Its companies, for yourself and those you have met. All of this is news that spreads as a turn ends. */
  companies?: { good: GoodId; size: number; sole: boolean }[];
  /** Promises between you: `mine` are those you made. */
  vows?: { mine: boolean; what: VowKey; until: number }[];
  /** Good reasons you have to go to war with them, and what a war begun now would be remembered as. */
  reasons?: Reason[];
  warAs?: DeedId;
}
/** What everyone who has met a country can tell about its chances to win early. */
export interface Race {
  projects: ProjectId[];
  /** The turn whose end its Mars expedition lands on. */
  lands?: number;
  /** Other countries where its culture is the favourite. */
  favourites: number;
  /** Your renown there, and what it takes to be the favourite. Left out for yourself. */
  mine?: { have: number; need: number; gain: number };
  /** Its renown in your country, and what it takes. Left out for yourself. */
  theirs?: { have: number; need: number };
  /** Votes in the World Council. */
  votes: number;
}
/** A call to join forces, or a coalition, as far as this player has heard. */
export interface ViewCoalition extends Omit<Coalition, 'members'> {
  cityName?: string;
  /** Members this player has met, and themselves. */
  members: number[];
  /** How many more there are. */
  others: number;
  /** This player could join. */
  open: boolean;
}
export interface ViewSpy extends Omit<Spy, 'report'> {
  /** The city's name and place, as last known. */
  where?: { name: string; at: number };
}
/** A player's own feats, and what they can still bring. */
export interface ViewFeats {
  /** Technologies with a head start. */
  starts: TechId[];
  /** How far along the feat for every other technology is, for those not learned yet. */
  tasks: Partial<Record<TechId, number>>;
  /** Goals that can be chosen now: what the country has, and what each would take. */
  offer: { aim: AimId; have: number; to: number }[];
  /** The goal being worked on. Until the turn it was chosen on ends, `open` says it can still be changed. */
  aim: { aim: AimId; have: number; from: number; to: number; open: boolean } | null;
  /** The stage of the match those belong to, and the last turn that counts. */
  stage: number;
  ends: number;
  /** The turn on which goals are offered next, if there is one to come. */
  next: number | null;
}
/** What a player without a country can choose from. */
export interface ViewLead {
  /** Owner numbers of the towns they know that still rule themselves. */
  towns: number[];
  /** They know none, so they can only ask for any town at all. */
  any: boolean;
  /** False once they have ended the turn in which the match waited for their choice. */
  open: boolean;
}
/** A player's own fame in this era, and what it will bring. */
export interface ViewAges {
  /** Fame so far. Below `low` a dark age follows, and from `high` on a golden one. */
  fame: number;
  low: number;
  high: number;
  /** The last turn that counts, or null in the last era, when no other age follows. */
  ends: number | null;
  /** Great deeds of this era, oldest first. */
  glories: Glory[];
  /** Kinds of great deeds done at least once in the match. */
  done: GloryId[];
  /** Strengths that can be chosen now, how many, and those chosen this turn. */
  options: FocusId[];
  open: number;
  picks: FocusId[];
  past: AgeKind[];
}
/** World's Fairs and Olympic Games, as far as this player can tell. */
export interface ViewFairs {
  now: {
    fair: FairId;
    since: number;
    until: number;
    /** The player's own work, the part of production given, and what their cities make before giving any. */
    work: number;
    share: FairShare;
    production: number;
    /** Percentage added to their work, and what silver and bronze take. */
    help: number;
    marks: { silver: number; bronze: number };
    /** What countries they have met had given as the last turn ended. */
    others: { seat: number; work: number }[];
  } | null;
  /** The next event to begin, and its first turn. */
  next: { fair: FairId; since: number } | null;
  /** Past events, oldest first. Medals of countries not met yet have no seat, and nothing else of theirs is told. */
  past: { fair: FairId; turn: number; places: { seat?: number; work?: number; medal: FairMedal | null }[] }[];
}
/** An independent town this player has met. */
export interface ViewTown {
  id: TownId;
  owner: number;
  at: number;
  /** This player's own standing with it. What rivals have is only hinted at by `allyAt`. */
  standing: number;
  /** Standing this player needs to become or stay its ally. */
  allyAt: number;
  /** Its ally, if that is this player or a country they have met. */
  ally?: number;
  /** What it asks for. Whether others have done it is never told. */
  ask?: Wish & {
    until: number;
    done: boolean;
    /** Turns a soldier has kept watch, and turns it takes. */
    kept?: number;
    need?: number;
  };
  /** What this player lends it. */
  loan?: { resource: ResourceId; until: number };
  /** It remembers this player's help until then, and its goodwill fades half as fast. */
  grateful?: number;
  atWar: boolean;
  /** The first turn on which it would accept peace. */
  peaceFrom?: number;
}
/** A raider camp this player knows of, and their own bargains with it. */
export interface ViewCamp {
  at: number;
  /** Rivals it could be paid to bother, as far as this player can tell. */
  targets: number[];
  /** The last turn on which it leaves this player alone. */
  truce?: number;
  job?: { against: number; until: number };
}
/** A place with a name, as far as this player has explored it. */
export interface ViewPlace {
  id: string;
  kind: PlaceKind;
  tiles: number[];
  /** Left out when it was named by a country this player has not met. */
  name?: string;
  real?: true;
  /** Who found it first, if that is this player or a country they have met. */
  by?: number;
  /** The turn of that, or 0 if it was before anyone kept count. Left out with a finder not met yet. */
  found?: number;
  /** Names this player may still choose from. Only for whoever found it, until they have chosen. */
  options?: string[];
}
/** A mark on the map. `to` is only there on one's own. */
export interface ViewPin extends Omit<Pin, 'to'> {
  by: number;
  to?: number[];
}
export interface View {
  seat: number;
  turn: number;
  /** How many turns the match is expected to last. See `GameState`. */
  turnLimit: number;
  year: number;
  speed: SpeedId;
  world: World;
  /** Rules chosen with the match. */
  rules: MatchRules;
  /** What technologies need, if that was shuffled for this match. */
  tree: Tree;
  bots: Difficulty;
  grid: Grid;
  tiles: (ViewTile | null)[];
  units: ViewUnit[];
  cities: ViewCity[];
  players: ViewPlayer[];
  towns: ViewTown[];
  places: ViewPlace[];
  camps: ViewCamp[];
  pins: ViewPin[];
  /**
   * Disasters this player has been warned of, with only the tiles in sight right now. Null in a match
   * without them.
   */
  disasters: Omit<Coming, 'at'>[] | null;
  /** Null in a match without crises. */
  crises: ViewCrises | null;
  /** Null in a match without climate change. */
  climate: ViewClimate | null;
  you: {
    confirmed: boolean;
    gold: number;
    income: { gold: number; science: number; culture: number };
    techs: TechId[];
    era: number;
    score: ScoreParts;
    research: TechId | null;
    goal: TechId | null;
    progress: Partial<Record<TechId, number>>;
    /** Cost of each technology you could study now. */
    choices: { tech: TechId; cost: number }[];
    /** Trade routes planned, and how many are allowed. */
    routes: { used: number; limit: number };
    plan: Plan;
    /** Soldiers for rent, and how many are in this country's pay or on their way. */
    hire: { options: { unit: UnitTypeId; cost: number }[]; used: number };
    wonders: NaturalWonderId[];
    /** Improved sources of each luxury and strategic resource, after trade. */
    sources: Partial<Record<ResourceId, number>>;
    /** The part of them that could be sent abroad: from the country's own land, and not promised yet. */
    goods: Partial<Record<ResourceId, number>>;
    companies: {
      own: CompanyReport[];
      /** Luxuries in use at home that have no company yet, with all there is of them in the world. */
      open: { good: GoodId; sources: number; world: number }[];
      /** How many there will be as the turn ends, the most there can be, and the price of the next one. */
      used: number;
      room: number;
      cost: number;
    };
    spies: ViewSpy[];
    spiesAllowed: number;
    governors: Governor[];
    /** How many governors this country may have. */
    offices: number;
    /** Renown made each turn, before ties with each country. */
    renown: number;
    /** Strategic resources: units they can support, and units that use them. */
    supply: Partial<Record<ResourceId, { have: number; used: number }>>;
    /** The power its cities share, and the carbon it gives off. */
    grid: Grids;
    carbon: Carbon;
    society: Society & {
      /** What the next policy, belief and great person take, and what comes in each turn. */
      policyCost: number;
      beliefCost: number;
      personCost: number;
      faithIncome: number;
      /** Faith it takes to send pilgrims. */
      pilgrimCost: number;
      /** Cities abroad that share its beliefs and bring something for it. */
      sharedBy: number;
      pointsIncome: Record<PersonKind, number>;
      /** What could be chosen now. */
      governments: GovernmentId[];
      policyChoices: PolicyId[];
      beliefChoices: BeliefId[];
      /** Treasures with no place in any city. */
      storage: TreasureId[];
    };
    feats: ViewFeats;
    /** Null while they have a country or a town, and when there is no town left. */
    lead: ViewLead | null;
    /** Whether they lead a town and still hold it, so that it can stand by someone. */
    holdsTown: boolean;
    ages: ViewAges;
    fate: ViewFate;
    events: GameEvent[];
  };
  /** Wonders that exist. `seat` is left out for a country not met yet. */
  wonders: { id: WonderId; turn: number; seat?: number }[];
  wins: VictoryId[];
  /** Null in a match without the diplomatic victory. */
  council: {
    /** The next turn it votes on. */
    next: number | null;
    needed: number;
    leader: number | null;
    last: Council['last'];
  } | null;
  laws: Laws;
  coalitions: ViewCoalition[];
  fairs: ViewFairs;
  ending: Ending | null;
  /** Every seat's score turn by turn. Only sent once the match is over, like the story and the medals. */
  history?: number[][];
  story?: ViewStory;
  medals?: Award[];
  /** How each country answered history, by seat. */
  pasts?: Answered[][];
}
