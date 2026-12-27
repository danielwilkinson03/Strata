/**
 * Builds what one player may see. This is the only thing that ever leaves the server, and it starts from an
 * empty object: anything not added here on purpose stays secret.
 */
import { eraEnds, fameIn, focusOptions, lastAge, picksOpen } from './ages.ts';
import { buyPrice, chosenJobs, empireOf, makingIn, routeLimit, slotsOf } from './cities.ts';
import { carbonOf, climateFor } from './climate.ts';
import { coalitionsFor } from './coalitions.ts';
import { companiesOf, companyCount, companyRoom, companySize, openGoods, reportOf } from './companies.ts';
import { AIMS } from './content/aims.ts';
import { yearOf } from './content/eras.ts';
import { TASKS } from './content/feats.ts';
import { PERSON_KIND_IDS } from './content/people.ts';
import { roleDef } from './content/roles.ts';
import type { TechId } from './content/techs.ts';
import { resourceDef } from './content/terrain.ts';
import { TREASURE_IDS } from './content/treasures.ts';
import { WONDER_IDS } from './content/wonders.ts';
import { careFor, crisesFor, folkFor, isIll } from './crises.ts';
import { fateFor } from './dilemmas.ts';
import { type Deal, dealIncome, partnersOf, spiesAllowed } from './diplomacy.ts';
import { drawnTo, driftFor } from './drift.ts';
import { givenShare, helpFor, medalMarks, nextFair } from './fairs.ts';
import { aimTarget, featCounter, nextOffer, openTasks, stageEnd } from './feats.ts';
import { officesIn } from './governors.ts';
import { medalsOf } from './medals.ts';
import { pinsFor } from './pins.ts';
import { listOnly } from './queue.ts';
import { cityObstacles } from './roles.ts';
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
import { pilgrimCost } from './sharing.ts';
import {
  beliefCost,
  beliefOptions,
  DIG_TECH,
  governmentOptions,
  personCost,
  policyCost,
  policyOptions,
  treasureRoom,
  treasuresIn,
} from './society.ts';
import { deedPoints, deedsOf, hears, reasonsFor, trustOf, warDeed } from './standing.ts';
import { storyOf } from './story.ts';
import { inTrench } from './strength.ts';
import { goodsOf, sourcesOf, supplyOf } from './supply.ts';
import { cityReport, marketFor, pointsFrom, sold, upkeep } from './turn/economy.ts';
import { hireCost, hiredCount, hireOptions } from './turn/hire.ts';
import { movesLeft } from './turn/now.ts';
import { noHarvest } from './turn/society.ts';
import type {
  GameState,
  Race,
  View,
  ViewAges,
  ViewCity,
  ViewFairs,
  ViewFeats,
  ViewPlayer,
  ViewTile,
} from './types.ts';
import { veil } from './veil.ts';
import { isFavourite, nextCouncil, renownOf, renownTies, votesNeeded, votesOf } from './victory.ts';
import { seesUnit, visibleTo } from './vision.ts';
import { campsFor } from './world/bargains.ts';
import { leadFor } from './world/leads.ts';
import { calendarEra, inRace, ledTown } from './world/owners.ts';
import { placesFor } from './world/places.ts';
import { townsFor } from './world/towns.ts';
import { inTruce } from './world/truces.ts';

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
  if (tile.vo) out.vo = tile.vo;
  if (memory.dr) out.dr = memory.dr;
  if (memory.rs) out.rs = memory.rs;
  if (memory.rd) out.rd = memory.rd;
  if (memory.q) out.q = memory.q;
  if (memory.qw) out.qw = 1;
  if (memory.pk) out.pk = 1;
  if (memory.fl) out.fl = 1;
  if (memory.camp) out.camp = 1;
  if (memory.e) out.find = 1;
  if (memory.s && p.techs.includes(DIG_TECH)) out.dig = memory.s;
  if (tile.r) {
    const need = resourceDef(tile.r).revealedBy;
    if (!need || p.techs.includes(need)) out.r = tile.r;
  }
  return out;
}

/** How a player stands with another they have met. Everything here changes only as a turn ends. */
function relations(state: GameState, seat: number, other: number): Partial<ViewPlayer> {
  const p = state.players[seat]!;
  // Neither player learns of a country they have not met.
  const known = (list: number[]) => list.filter((s) => s === seat || p.met.includes(s));
  const between = (a: number, b: number) => [seat, other].includes(a) && [seat, other].includes(b);
  const sent = state.players[other]!.proposals[seat];
  const proposal = p.proposals[other];
  return {
    allies: known(partnersOf(state, other, 'alliance')),
    wars: known(
      state.players.map((o) => o.seat).filter((s) => atWar(state, other, s) && state.players[s]!.alive),
    ),
    pacts: state.pacts
      .filter((x) => between(...x.pair))
      .map(({ kind, until }) => ({ kind, ...(until === undefined ? {} : { until }) })),
    flows: state.flows
      .filter((f) => between(f.from, f.to))
      .map(({ from, gold, resource, until }) => ({
        mine: from === seat,
        ...(gold ? { gold } : {}),
        ...(resource ? { resource } : {}),
        until,
      })),
    vows: state.vows
      .filter((v) => between(v.by, v.to))
      .map(({ by, what, until }) => ({ mine: by === seat, what, until })),
    ...(atWar(state, seat, other)
      ? {}
      : { reasons: reasonsFor(state, seat, other), warAs: warDeed(state, seat, other) }),
    ...(proposal ? { proposal: structuredClone(proposal), offered: offeredBy(state, proposal) } : {}),
    ...(sent ? { sent: structuredClone(sent) } : {}),
  };
}

/** Naming the cities in an offer is part of making it, so this shows even those the player never found. */
const offeredBy = (state: GameState, deal: Deal): NonNullable<ViewPlayer['offered']> =>
  deal.give.cities.flatMap((id) => {
    const c = state.cities[id];
    return c ? [{ id, name: c.name, size: c.size }] : [];
  });

/** What a player knows of a country's reputation. All of it changes only as a turn ends. */
function standingOf(state: GameState, seat: number, other: number): Partial<ViewPlayer> {
  return {
    trust: trustOf(state, other, seat),
    deeds: deedsOf(state, other, seat).map((d) => ({
      to: d.to,
      what: d.what,
      turn: d.turn,
      points: Math.round(deedPoints(state, d)),
    })),
    statements: state.statements
      .filter((w) => w.by === other && hears(state, seat, other, w.on))
      .map(({ by: _, ...w }) => w),
    embargoes: state.embargoes
      .filter((e) => e.by === other && hears(state, seat, other, e.on))
      .map((e) => e.on),
  };
}

const companiesSeen = (state: GameState, seat: number): NonNullable<ViewPlayer['companies']> =>
  companiesOf(state, seat).map(({ good, grown, sole }) => ({
    good,
    size: companySize(grown, state.speed),
    sole: !!sole,
  }));

/** Whom the town that a player leads stands by. The one it helps always knows. */
function friendOf(state: GameState, seat: number, leader: number): { friend?: number } {
  const friend = state.players[leader]!.leads?.friend ?? null;
  const { met } = state.players[seat]!;
  const knows = (s: number) => s === seat || met.includes(s);
  return friend !== null && knows(leader) && knows(friend) ? { friend } : {};
}

/** How close a country is to winning early, as far as those who have met it can tell. */
function raceOf(state: GameState, seat: number, other: number): Race {
  const [me, them] = [state.players[seat]!, state.players[other]!];
  const rest = state.players.filter((o) => inRace(state, o.seat) && o.seat !== other);
  return {
    projects: [...them.projects],
    ...(them.ship ? { lands: them.ship.lands } : {}),
    favourites: rest.filter((o) => isFavourite(state, other, o.seat)).length,
    ...(seat === other
      ? {}
      : {
          mine: {
            have: Math.round(me.society.renown[other]!),
            need: Math.round(them.society.total),
            gain: Math.round(renownOf(state, seat) * (100 + renownTies(state, seat, other))) / 100,
          },
          theirs: { have: Math.round(them.society.renown[seat]!), need: Math.round(me.society.total) },
        }),
    votes: votesOf(state, other),
  };
}

/** Whose beliefs people in a city follow. Its ruler knows all of it, and others only who follows theirs. */
function followersIn(state: GameState, seat: number, id: string): NonNullable<ViewCity['followers']> {
  const city = state.cities[id];
  const { met } = state.players[seat]!;
  return Object.entries(city?.followers ?? {})
    .map(([by, share]) => ({ seat: Number(by), share: share! }))
    .filter((f) => f.seat === seat || city!.owner === seat)
    .sort((a, b) => b.share - a.share)
    .map((f) => ({ ...f, seat: f.seat === seat || met.includes(f.seat) ? f.seat : null }));
}

function featsFor(state: GameState, seat: number): ViewFeats {
  const p = state.players[seat]!;
  const { starts, stage, offer, aim } = p.feats;
  const count = featCounter(state, seat);
  return {
    starts: Object.keys(starts) as TechId[],
    tasks: Object.fromEntries(openTasks(p).map((t) => [t, count(TASKS[t]![0])])),
    offer: offer.map((id) => {
      const have = count(AIMS[id].feat);
      return { aim: id, have, to: aimTarget(id, stage, have, state.speed) };
    }),
    aim: aim && {
      aim: aim.id,
      have: count(AIMS[aim.id].feat),
      from: aim.from,
      to: aim.to,
      open: offer.length > 0,
    },
    stage: Math.max(0, stage),
    ends: stageEnd(Math.max(0, stage), state.turnLimit),
    next: nextOffer(p.feats, state.turn, state.turnLimit),
  };
}

function agesFor(state: GameState, seat: number): ViewAges {
  const { ages, society } = state.players[seat]!;
  const era = ages.era ?? calendarEra(state.turn, state.turnLimit);
  return {
    fame: fameIn(ages, era, state.turnLimit),
    low: ages.low,
    high: ages.high,
    ends: lastAge(era) ? null : eraEnds(era, state.turnLimit),
    glories: ages.glories
      .filter((g) => g.fame && calendarEra(g.turn, state.turnLimit) === era)
      .map((g) => ({ ...g })),
    // A city that was lost is noted without fame, and is no conquest.
    done: [
      ...new Set(
        ages.glories.filter((g) => g.fame || (g.id !== 'conquest' && g.id !== 'welcome')).map((g) => g.id),
      ),
    ],
    options: focusOptions(state, state.players[seat]!),
    open: picksOpen(society.age),
    picks: [...ages.picks],
    past: [...ages.past],
  };
}

/**
 * Work given shows to those who have met a country, as the last turn left it. How much anyone gives now is a
 * plan, and only they see it.
 */
function fairsFor(state: GameState, seat: number, production: number): ViewFairs {
  const p = state.players[seat]!;
  const { open, held } = state.fairs;
  const knows = (other: number) => other === seat || p.met.includes(other);
  const next = nextFair(state);
  return {
    now: open && {
      fair: open.fair,
      since: open.since,
      until: open.until,
      work: open.work[seat]!,
      share: givenShare(state, seat),
      production: Math.round(production * 10) / 10,
      help: helpFor(state, seat, open.fair),
      marks: medalMarks(open, seat),
      others: state.players
        .filter((o) => o.alive && p.met.includes(o.seat) && open.work[o.seat]! > 0)
        .map((o) => ({ seat: o.seat, work: open.work[o.seat]! })),
    },
    next: next && { fair: next.fair, since: next.since },
    past: held.map(({ fair, turn, places }) => ({
      fair,
      turn,
      places: places.flatMap(({ seat: who, work, medal }): ViewFairs['past'][number]['places'] =>
        knows(who) ? [{ seat: who, work, medal }] : medal ? [{ medal }] : [],
      ),
    })),
  };
}

export function viewFor(real: GameState, seat: number): View {
  const state = veil(real, seat);
  const p = state.players[seat]!;
  const seen = visibleTo(state, seat);
  const over = !!state.ending;
  const standing = new Set(Object.values(state.units).flatMap((u) => (u.owner === seat ? [u.at] : [])));
  const tiles = state.tiles.map((tile, i) => {
    const out = knownTile(state, seat, i);
    if (!out) return null;
    if (seen[i]) out.v = 1;
    if (tile.o === seat && tile.c) out.c = tile.c;
    // Only its own country knows how long the repairs will take.
    if (tile.o === seat && tile.qw) out.qw = tile.qw;
    // Workers may build roads and forts on land nobody owns.
    if (tile.w && (tile.o === seat || (tile.o === undefined && standing.has(i)))) out.w = { ...tile.w };
    return out;
  });

  const supply = supplyOf(state, seat);
  let gold = dealIncome(state, seat) - upkeep(state, seat);
  let science = 0;
  let production = 0;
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
    const {
      yields,
      percent,
      surplus,
      given,
      jobs,
      idle,
      happiness,
      faith: prayers,
      sends,
      received,
    } = cityReport(state, own, empire);
    const cost = own.making && itemCost(own.making, state.speed);
    gold += yields.gold + sold(own, yields.production);
    science += yields.science;
    production += yields.production + given;
    culture += yields.culture;
    faith += prayers;
    const made = pointsFrom(own, jobs, empire.society.people);
    for (const k of PERSON_KIND_IDS) points[k] = Math.round((points[k] + made[k]) * 100) / 100;
    cities.push({
      ...memory.city,
      at,
      own: {
        food: own.food,
        foodNeeded: foodNeeded(own.size, state.speed),
        yields,
        percent,
        surplus,
        given,
        culture: own.culture,
        cultureNeeded: cultureNeeded(own.claimed, state.speed, empire.society.borders),
        making: own.making,
        queue: [...own.queue],
        plots: { ...own.plots },
        later: listOnly(state, own).map((item) => ({ item, cost: itemCost(item, state.speed) })),
        stock: { ...own.stock },
        ...(isIll(own)
          ? { ill: { left: own.ill!.left, lost: own.ill!.lost, helped: careFor(state, own).length > 0 } }
          : {}),
        ...(own.shut ? { shut: true as const } : {}),
        small: own.small && {
          ...own.small,
          sends,
          to: (roleDef(own.small.role).sends && marketFor(state, own)?.id) ?? null,
        },
        received,
        drift: driftFor(state, own),
        obstacles: own.small ? [] : cityObstacles(state, own),
        helps: makingIn(state, own, empire.society.making),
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

  // As the last turn ended. What the owner chose since then is a secret.
  const reports = new Map(p.spies.flatMap((spy) => (spy.city && spy.report ? [[spy.city, spy.report]] : [])));
  for (const c of cities) {
    const report = reports.get(c.id);
    if (report) c.spied = structuredClone(report);
  }
  for (const c of cities) {
    const followers = followersIn(state, seat, c.id);
    if (followers.length) c.followers = followers;
    const drawn = drawnTo(state, seat, c.id);
    if (drawn !== null) c.drawn = drawn;
  }
  const next = nextCouncil(state);

  return {
    seat,
    turn: state.turn,
    turnLimit: state.turnLimit,
    year: yearOf(state.turn, state.turnLimit),
    speed: state.speed,
    world: { ...state.world },
    rules: { ...state.rules },
    tree: structuredClone(state.tree),
    bots: state.bots,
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
        ...(u.who ? { who: u.who } : {}),
        ...(u.folk ? { folk: folkFor(state, seat, u) } : {}),
        // Trenches are there for all to see. Someone who has only begun to dig in gives nothing away.
        ...(u.dug && (u.owner === seat || inTrench(u)) ? { dug: u.dug } : {}),
        ...(u.owner === seat
          ? {
              order: u.order && { ...u.order },
              xp: u.xp,
              pick: u.pick,
              ...(u.auto ? { auto: true as const } : {}),
              ...(u.until === undefined ? {} : { until: u.until }),
              ...(u.army ? { army: u.army } : {}),
              ...(u.went && !u.went.carried ? { left: movesLeft(u)! } : {}),
            }
          : inTruce(state, u, seat)
            ? { truce: true as const }
            : {}),
      })),
    cities,
    players: state.players.map((o) => {
      const met = o.seat === seat || p.met.includes(o.seat);
      return {
        seat: o.seat,
        kind: o.kind,
        name: o.name,
        civ: o.civ,
        ...(o.society.reigns.length ? { reign: { ...o.society.reigns.at(-1)! } } : {}),
        // It follows from the country and the calendar alone, so everyone can know it.
        ...(o.society.power ? { power: { ...o.society.power } } : {}),
        // Public to everyone: names, countries and who is still in the match.
        alive: o.alive,
        ...(o.leads ? { leads: o.leads.town } : {}),
        ...((met || over) && o.leads && !inRace(state, o.seat) ? { outOfRace: true as const } : {}),
        ...friendOf(state, seat, o.seat),
        met,
        atWar: atWar(state, seat, o.seat),
        offersPeace: p.offers[o.seat] !== undefined,
        ...(met || over
          ? { score: scoreOf(state, o), government: o.society.government, age: o.society.age.kind }
          : {}),
        ...(o.seat !== seat && p.met.includes(o.seat) ? relations(state, seat, o.seat) : {}),
        ...(met
          ? {
              race: raceOf(state, seat, o.seat),
              ...standingOf(state, seat, o.seat),
              companies: companiesSeen(state, o.seat),
            }
          : {}),
      };
    }),
    towns: townsFor(state, seat),
    places: placesFor(state, seat),
    camps: campsFor(state, seat),
    pins: pinsFor(state, seat),
    disasters:
      state.disasters &&
      state.disasters.coming.flatMap(({ kind, tiles, strikes }) => {
        const near = tiles.filter((i) => seen[i]);
        return near.length ? [{ kind, tiles: near, strikes }] : [];
      }),
    crises: crisesFor(state, seat),
    climate: climateFor(state, seat),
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
      goal: p.goal,
      progress: { ...p.progress },
      choices: studyOptions(p, state.tree).map((tech) => ({ tech, cost: researchCost(tech, state.speed) })),
      routes: {
        used: mine.filter((c) => c.trade !== null).length,
        limit: routeLimit(p.techs, mine, empire.society.routes),
      },
      plan: structuredClone(p.plan),
      hire: {
        options: hireOptions(state, seat).map((unit) => ({ unit, cost: hireCost(unit, state.speed) })),
        used: hiredCount(state, p),
      },
      wonders: [...p.wonders],
      sources: sourcesOf(state, seat),
      goods: goodsOf(state, seat),
      companies: {
        own: companiesOf(state, seat).map((c) => reportOf(state, c)),
        open: openGoods(state, seat),
        room: companyRoom(p.techs),
        ...companyCount(state, seat, p.plan.companies),
      },
      spies: p.spies.map(({ report: _, ...spy }) => {
        const place = spy.city ?? spy.held?.city;
        const at = place ? p.known.findIndex((k) => k && k.city?.id === place) : -1;
        const seen = p.known[at];
        return {
          ...structuredClone(spy),
          ...(seen && seen.city ? { where: { name: seen.city.name, at } } : {}),
        };
      }),
      spiesAllowed: spiesAllowed(p.techs),
      governors: p.governors.map((g) => ({ ...g })),
      offices: officesIn(eraOf(p.techs)),
      renown: renownOf(state, seat),
      society: {
        ...structuredClone(p.society),
        policyCost: policyCost(p.society.policies.length, state.speed),
        beliefCost: beliefCost(p.society.beliefs.length, state.speed),
        personCost: personCost(p.society.met, state.speed),
        faithIncome: faith,
        pilgrimCost: pilgrimCost(eraOf(p.techs), state.speed),
        sharedBy: empire.shared,
        pointsIncome: points,
        governments: governmentOptions(p.techs, p.society.government),
        policyChoices: policyOptions(p.techs, p.society.policies),
        beliefChoices: beliefOptions(p.society.beliefs),
        storage: TREASURE_IDS.filter((t) => {
          const held = state.treasures[t];
          return held?.owner === seat && !held.city;
        }),
      },
      feats: featsFor(state, seat),
      lead: leadFor(state, seat),
      holdsTown: ledTown(state, state.players[seat]!) !== null,
      ages: agesFor(state, seat),
      fate: fateFor(state, seat),
      supply,
      grid: structuredClone(empire.grid),
      carbon: carbonOf(state, seat, empire.grid),
      events: p.events.map((e) => ({ ...e })),
    },
    wonders: WONDER_IDS.flatMap((id) => {
      const built = state.wonders[id];
      if (!built) return [];
      const known = built.seat === seat || p.met.includes(built.seat);
      return [{ id, turn: built.turn, ...(known ? { seat: built.seat } : {}) }];
    }),
    wins: [...state.wins],
    council: state.wins.includes('diplomacy')
      ? {
          next,
          needed: votesNeeded(state),
          leader: state.council.leader,
          last: structuredClone(state.council.last),
        }
      : null,
    laws: structuredClone(state.laws),
    coalitions: coalitionsFor(state, seat),
    fairs: fairsFor(state, seat, production),
    ending: state.ending && { ...state.ending, scores: [...state.ending.scores] },
    ...(over
      ? {
          history: state.history.map((h) => [...h]),
          story: storyOf(state),
          medals: medalsOf(state),
          pasts: state.players.map((o) => structuredClone(o.fate.past)),
        }
      : {}),
  };
}
