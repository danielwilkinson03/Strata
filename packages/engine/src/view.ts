/**
 * Builds what one player may see. This is the only thing that ever leaves the server, and it starts from an
 * empty object: anything not added here on purpose stays secret.
 */
import { buyPrice, chosenJobs, empireOf, routeLimit, slotsOf } from './cities.ts';
import { yearOf } from './content/eras.ts';
import { PERSON_KIND_IDS } from './content/people.ts';
import { resourceDef } from './content/terrain.ts';
import { TREASURE_IDS } from './content/treasures.ts';
import { WONDER_IDS } from './content/wonders.ts';
import {
  atWar,
  canMake,
  cultureNeeded,
  eraOf,
  foodNeeded,
  itemCost,
  makeable,
  researchCost,
  scoreOf,
  scoreParts,
  studyOptions,
} from './rules.ts';
import {
  beliefCost,
  beliefOptions,
  DIG_TECH,
  digTurns,
  faithOf,
  governmentOptions,
  personCost,
  policyCost,
  policyOptions,
  treasureRoom,
  treasuresIn,
} from './society.ts';
import { supplyOf } from './supply.ts';
import { cityReport, pointsFrom, upkeep, WEALTH_RATE } from './turn/economy.ts';
import { noHarvest } from './turn/society.ts';
import type { GameState, View, ViewCity, ViewTile } from './types.ts';
import { seesUnit, visibleTo } from './vision.ts';
import { townsFor } from './world/towns.ts';

/** A tile as the player knows it, or null if they have never seen it. */
export function knownTile(state: GameState, seat: number, i: number): ViewTile | null {
  const p = state.players[seat]!;
  const memory = p.known[i];
  if (!memory) return null;
  const tile = state.tiles[i]!;
  const out: ViewTile = { t: tile.t };
  if (tile.h) out.h = 1;
  if (tile.rv) out.rv = tile.rv;
  if (tile.n) out.n = tile.n;
  if (memory.f) out.f = memory.f;
  if (memory.i) out.i = memory.i;
  if (memory.o !== undefined) out.o = memory.o;
  if (memory.x) out.x = memory.x;
  if (memory.camp) out.camp = 1;
  if (memory.s && p.techs.includes(DIG_TECH)) out.dig = digTurns(state.speed);
  if (tile.r) {
    const need = resourceDef(tile.r).revealedBy;
    if (!need || p.techs.includes(need)) out.r = tile.r;
  }
  return out;
}

export function viewFor(state: GameState, seat: number): View {
  const p = state.players[seat]!;
  const seen = visibleTo(state, seat);
  const over = !!state.ending;
  const digs = new Map(state.sites?.map((s) => [s.at, s.work]));
  const tiles = state.tiles.map((tile, i) => {
    const out = knownTile(state, seat, i);
    if (!out) return null;
    if (seen[i]) out.v = 1;
    if (tile.o === seat) {
      if (tile.c) out.c = tile.c;
      if (tile.w) out.w = { ...tile.w };
    }
    if (out.dig) {
      const work = digs.get(i);
      if (work?.seat === seat) out.dig = work.left;
    }
    return out;
  });

  const supply = supplyOf(state, seat);
  let gold = -upkeep(state, seat);
  let science = 0;
  let culture = 0;
  let faith = 0;
  const points = noHarvest().points;
  const cities: ViewCity[] = [];
  const empire = empireOf(state, seat);
  const mine = Object.values(state.cities).filter((c) => c.owner === seat);
  p.known.forEach((memory, at) => {
    if (!memory || !memory.city) return;
    const own = state.cities[memory.city.id];
    if (own?.owner !== seat) {
      if (memory.city.owner !== seat) cities.push({ ...memory.city, at });
      return;
    }
    const { yields, surplus, jobs, idle, happiness } = cityReport(state, own, empire);
    const cost = own.making && itemCost(own.making, state.speed);
    gold += yields.gold + (own.making ? 0 : yields.production * WEALTH_RATE);
    science += yields.science;
    culture += yields.culture;
    faith += faithOf(own);
    const made = pointsFrom(own, jobs, empire.society.people);
    for (const k of PERSON_KIND_IDS) points[k] = Math.round((points[k] + made[k]) * 100) / 100;
    cities.push({
      ...memory.city,
      at,
      own: {
        food: own.food,
        foodNeeded: foodNeeded(own.size, state.speed),
        yields,
        surplus,
        culture: own.culture,
        cultureNeeded: cultureNeeded(own.claimed, state.speed),
        making: own.making,
        stock: { ...own.stock },
        buildings: [...own.buildings],
        options: makeable(state, own, supply).map((item) => ({ item, cost: itemCost(item, state.speed) })),
        happiness,
        slots: slotsOf(own),
        chosen: chosenJobs(own),
        specialists: jobs,
        idle,
        trade: own.trade,
        route: own.route,
        incoming: empire.incoming.get(own.id) ?? 0,
        price:
          own.making && cost && !own.paid && canMake(state, own, own.making, supply)
            ? buyPrice(own.making, cost, own.stock[own.making] ?? 0)
            : null,
        paid: own.paid ?? 0,
        people: [...own.people],
        treasures: treasuresIn(state, own.id),
        room: treasureRoom(own),
      },
    });
  });

  return {
    seat,
    turn: state.turn,
    turnLimit: state.turnLimit,
    year: yearOf(state.turn, state.turnLimit),
    speed: state.speed,
    world: { ...state.world },
    grid: { ...state.grid },
    tiles,
    units: Object.values(state.units)
      .filter((u) => seesUnit(state, seat, u, seen))
      .map((u) => ({
        id: u.id,
        type: u.type,
        owner: u.owner,
        at: u.at,
        hp: u.hp,
        perks: [...u.perks],
        ...(u.owner === seat ? { order: u.order && { ...u.order }, xp: u.xp, pick: u.pick } : {}),
      })),
    cities,
    players: state.players.map((o) => {
      const met = o.seat === seat || p.met.includes(o.seat);
      return {
        seat: o.seat,
        kind: o.kind,
        name: o.name,
        civ: o.civ,
        // Public to everyone: names, countries and who is still in the match.
        alive: o.alive,
        met,
        atWar: atWar(state, seat, o.seat),
        offersPeace: p.offers[o.seat] !== undefined,
        ...(met || over ? { score: scoreOf(state, o), government: o.society.government } : {}),
      };
    }),
    towns: townsFor(state, seat),
    you: {
      confirmed: p.confirmed,
      gold: p.gold,
      income: {
        gold: Math.round(gold * 10) / 10,
        science: Math.round(science * 10) / 10,
        culture: Math.round(culture * 10) / 10,
      },
      techs: [...p.techs],
      era: eraOf(p.techs),
      score: scoreParts(state, p),
      research: p.research,
      progress: { ...p.progress },
      choices: studyOptions(p).map((tech) => ({ tech, cost: researchCost(tech, state.speed) })),
      routes: {
        used: mine.filter((c) => c.trade !== null).length,
        limit: routeLimit(p.techs, mine, empire.society.routes),
      },
      plan: { declare: [...p.plan.declare], peace: [...p.plan.peace], gifts: { ...p.plan.gifts } },
      wonders: [...p.wonders],
      society: {
        ...structuredClone(p.society),
        policyCost: policyCost(p.society.policies.length, state.speed),
        beliefCost: beliefCost(p.society.beliefs.length, state.speed),
        personCost: personCost(p.society.met, state.speed),
        faithIncome: faith,
        pointsIncome: points,
        governments: governmentOptions(p.techs, p.society.government),
        policyChoices: policyOptions(p.techs, p.society.policies),
        beliefChoices: beliefOptions(p.society.beliefs),
        storage: TREASURE_IDS.filter((t) => {
          const held = state.treasures[t];
          return held?.owner === seat && !held.city;
        }),
      },
      making: { ...empire.society.making },
      supply,
      events: p.events.map((e) => ({ ...e })),
    },
    wonders: WONDER_IDS.flatMap((id) => {
      const built = state.wonders[id];
      if (!built) return [];
      const known = built.seat === seat || p.met.includes(built.seat);
      return [{ id, turn: built.turn, ...(known ? { seat: built.seat } : {}) }];
    }),
    ending: state.ending && { ...state.ending, scores: [...state.ending.scores] },
    ...(over ? { history: state.history.map((h) => [...h]) } : {}),
  };
}
