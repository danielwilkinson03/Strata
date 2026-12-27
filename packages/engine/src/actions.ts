/**
 * Checks and applies what a player asks for. Requests come from an app that may have been altered, so
 * nothing is trusted: `parseAction` rebuilds each request from known parts, and `applyAction` checks it
 * against what that player may do and see. A rejected request changes nothing.
 */
import { focusOptions, picksOpen } from './ages.ts';
import { buyPrice, inRange, type Jobs, jobsFit, routeLimit, tradeRange } from './cities.ts';
import { callAgainst, canJoin, hearsCall } from './coalitions.ts';
import { FOCUSES, type FocusId } from './content/ages.ts';
import { AIMS, type AimId } from './content/aims.ts';
import { BELIEFS } from './content/beliefs.ts';
import { BUILDINGS } from './content/buildings.ts';
import { COMPANIES } from './content/companies.ts';
import { DILEMMAS, type DilemmaId } from './content/dilemmas.ts';
import { DISTRICT_IDS, DISTRICTS } from './content/districts.ts';
import { FAIR_SHARES, type FairShare } from './content/fairs.ts';
import { GOVERNMENTS, type GovernmentId } from './content/governments.ts';
import { GOVERNORS } from './content/governors.ts';
import { LAW_IDS, LAWS } from './content/laws.ts';
import { MISSIONS } from './content/missions.ts';
import { PACT_IDS, PACTS } from './content/pacts.ts';
import { PEOPLE } from './content/people.ts';
import { PERKS, type PerkId } from './content/perks.ts';
import { POLICIES, POLICY_IDS, type PolicyId } from './content/policies.ts';
import { bestRoad } from './content/roads.ts';
import { ROLES } from './content/roles.ts';
import { isRuler } from './content/rulers.ts';
import { SPECIALIST_IDS } from './content/specialists.ts';
import { TECHS, type TechId } from './content/techs.ts';
import { IMPROVEMENTS, type ImprovementId, RESOURCES, terrainDef } from './content/terrain.ts';
import { TREASURES } from './content/treasures.ts';
import { UNITS, type UnitTypeId } from './content/units.ts';
import { PROJECTS } from './content/victories.ts';
import { parseVow, type VowKey } from './content/vows.ts';
import { WONDERS } from './content/wonders.ts';
import { checkWelcome, underWay, welcomePrice } from './crises.ts';
import { answerPrice } from './dilemmas.ts';
import { allied, type Deal, MOST_CEDED, pactBetween, type Terms } from './diplomacy.ts';
import { canPlot, settlePlot } from './districts.ts';
import { aimTarget, featCounter } from './feats.ts';
import { armyOf } from './generals.ts';
import { disc, distance, inGrid } from './hex.ts';
import { lawOn } from './laws.ts';
import { cleanText, LONGEST_NOTE, PIN_KINDS, type PinKind, setPin } from './pins.ts';
import { fitsList, followList, LIST_LIMIT } from './queue.ts';
import type { Rng } from './rng.ts';
import { canPave } from './roads.ts';
import { heirsOf, nextSuccession } from './rulers.ts';
import {
  atWar,
  autoTask,
  CITY_SPACING,
  canImprove,
  canMake,
  canStudy,
  eraOf,
  firstStep,
  isAircraft,
  itemCost,
  mayBuild,
  pathTo,
} from './rules.ts';
import { mayVisit, pilgrimCost, pilgrimsReach } from './sharing.ts';
import {
  beliefOptions,
  effectsOf,
  governmentOptions,
  policyOptions,
  treasureRoom,
  treasuresIn,
} from './society.ts';
import { tradeOpen } from './standing.ts';
import { rangeOf } from './strength.ts';
import { supplyOf } from './supply.ts';
import { canRebase } from './turn/air.ts';
import { orderAuto } from './turn/auto.ts';
import { planCompany } from './turn/companies.ts';
import { checkAccept, checkProposal } from './turn/deals.ts';
import { leadArmy, setArmy } from './turn/generals.ts';
import { planHire, planStay } from './turn/hire.ts';
import { planPath } from './turn/movement.ts';
import { goNow, movesLeft } from './turn/now.ts';
import { planPark } from './turn/parks.ts';
import { canPillage, freeGold, perkChoices, supplyLeft, upgradeCost, upgradesFor } from './turn/service.ts';
import { missionFits } from './turn/spies.ts';
import { planGovernor, planRole } from './turn/towns.ts';
import {
  type Action,
  type ActionError,
  type ActionResult,
  type City,
  type GameState,
  type Item,
  type Order,
  type Player,
  SEATS,
  type Unit,
} from './types.ts';
import { veil } from './veil.ts';
import { nextCouncil } from './victory.ts';
import { seesUnit, visibleTo } from './vision.ts';
import { planAid } from './world/asks.ts';
import { planBargain } from './world/bargains.ts';
import { canDig } from './world/digs.ts';
import { planFriend, planLead } from './world/leads.ts';
import { allyEffects, inRace, isTown, townOf } from './world/owners.ts';
import { isPlaceName, planName } from './world/places.ts';
import { planTown } from './world/towns.ts';
import { inTruce, isPaidCamp } from './world/truces.ts';

const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{1,16}$/.test(v);
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e6;
const isKey = <T extends object>(table: T, v: unknown): v is keyof T & string =>
  typeof v === 'string' && Object.hasOwn(table, v);

function isItem(v: unknown): v is Item {
  if (typeof v !== 'string') return false;
  const [kind, id, extra] = v.split(':');
  return (
    extra === undefined &&
    ((kind === 'unit' && isKey(UNITS, id)) ||
      (kind === 'building' && isKey(BUILDINGS, id)) ||
      (kind === 'district' && isKey(DISTRICTS, id)) ||
      (kind === 'wonder' && isKey(WONDERS, id)) ||
      (kind === 'project' && isKey(PROJECTS, id)))
  );
}

function parseOrder(o: Record<string, unknown>): Order | null {
  switch (o.do) {
    case 'move':
    case 'shoot':
    case 'nuke':
    case 'road':
      return isCount(o.to) ? { do: o.do, to: o.to } : null;
    case 'improve':
      return isKey(IMPROVEMENTS, o.what) ? { do: 'improve', what: o.what as ImprovementId } : null;
    case 'upgrade':
      return isKey(UNITS, o.into) ? { do: 'upgrade', into: o.into as UnitTypeId } : null;
    case 'found':
    case 'dig':
    case 'fortify':
    case 'patrol':
    case 'pillage':
    case 'wait':
    case 'disband':
      return { do: o.do };
    default:
      return null;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** The most gold a deal may name. Far more than anyone ever has. */
const MOST_GOLD = 100_000;
function parseTerms(v: unknown): Terms | null {
  if (!isRecord(v)) return null;
  const { gold, income, resources, treasures, cities, vows } = v;
  if (!isCount(gold) || gold > MOST_GOLD || !isCount(income) || income > MOST_GOLD) return null;
  const list = <T extends object>(table: T, from: unknown): (keyof T & string)[] | null =>
    Array.isArray(from) &&
    from.length <= Object.keys(table).length &&
    new Set(from).size === from.length &&
    from.every((id) => isKey(table, id))
      ? [...from]
      : null;
  const [goods, works] = [list(RESOURCES, resources), list(TREASURES, treasures)];
  if (!goods || !works || !isSet(cities, MOST_CEDED, isId) || !isSet(vows, MOST_VOWS, isVow)) return null;
  return { gold, income, resources: goods, treasures: works, cities: [...cities], vows: [...vows] };
}
const MOST_VOWS = 12;
/** More soldiers than any general can lead. */
const MOST_LED = 12;
const isVow = (v: unknown): v is VowKey =>
  v === 'no-war' ||
  v === 'no-spies' ||
  Array.from({ length: SEATS }, (_, seat) => [`embargo:${seat}`, `elect:${seat}`])
    .flat()
    .includes(v as string) ||
  LAW_IDS.some((id) => v === `yes:${id}` || v === `no:${id}`);
const isSet = <T>(v: unknown, most: number, is: (x: unknown) => x is T): v is T[] =>
  Array.isArray(v) && v.length <= most && new Set(v).size === v.length && v.every(is);
function parseDeal(v: unknown): Deal | null {
  if (!isRecord(v) || !Array.isArray(v.pacts)) return null;
  const [give, take] = [parseTerms(v.give), parseTerms(v.take)];
  const pacts = PACT_IDS.filter((id) => (v.pacts as unknown[]).includes(id));
  return give && take && pacts.length === v.pacts.length ? { give, take, pacts } : null;
}

/** Turns an untrusted request into an action, or null if it is not a valid one. */
export function parseAction(a: unknown): Action | null {
  if (!isRecord(a)) return null;
  switch (a.type) {
    case 'research':
      return isKey(TECHS, a.tech) ? { type: 'research', tech: a.tech as TechId } : null;
    case 'goal':
      if (!(a.tech === null || isKey(TECHS, a.tech))) return null;
      return { type: 'goal', tech: a.tech as TechId | null };
    case 'produce': {
      if (!isId(a.city)) return null;
      if (a.item === null) return { type: 'produce', city: a.city, item: null };
      return isItem(a.item) ? { type: 'produce', city: a.city, item: a.item } : null;
    }
    case 'plot':
      if (!isId(a.city) || !isKey(DISTRICTS, a.district) || !(a.at === null || isCount(a.at))) return null;
      return { type: 'plot', city: a.city, district: a.district, at: a.at };
    case 'queue': {
      const { city, items } = a;
      if (!isId(city) || !Array.isArray(items) || items.length > LIST_LIMIT) return null;
      return items.every(isItem) ? { type: 'queue', city, items: [...items] } : null;
    }
    case 'order': {
      if (!isId(a.unit)) return null;
      if (a.order === null) return { type: 'order', unit: a.unit, order: null };
      const order = isRecord(a.order) ? parseOrder(a.order) : null;
      return order && { type: 'order', unit: a.unit, order };
    }
    case 'automate':
      return isId(a.unit) && typeof a.on === 'boolean' ? { type: 'automate', unit: a.unit, on: a.on } : null;
    case 'army': {
      const { general, units } = a;
      if (!isId(general) || !isSet(units, MOST_LED, isId)) return null;
      return { type: 'army', general, units: [...units] };
    }
    case 'lead': {
      if (!isId(a.general)) return null;
      if (a.order === null) return { type: 'lead', general: a.general, order: null };
      const order = isRecord(a.order) ? parseOrder(a.order) : null;
      return order?.do === 'move' || order?.do === 'fortify'
        ? { type: 'lead', general: a.general, order }
        : null;
    }
    case 'promote':
      if (!isId(a.unit) || !(a.perk === null || isKey(PERKS, a.perk))) return null;
      return { type: 'promote', unit: a.unit, perk: a.perk as PerkId | null };
    case 'buy':
      return isId(a.city) && typeof a.on === 'boolean' ? { type: 'buy', city: a.city, on: a.on } : null;
    case 'specialists': {
      if (!isId(a.city) || !isRecord(a.jobs)) return null;
      const jobs: Jobs = {};
      for (const k of SPECIALIST_IDS) {
        const n = Object.hasOwn(a.jobs, k) ? a.jobs[k] : 0;
        if (!isCount(n)) return null;
        if (n) jobs[k] = n;
      }
      return { type: 'specialists', city: a.city, jobs };
    }
    case 'trade':
      if (!isId(a.city) || !(a.to === null || isId(a.to))) return null;
      return { type: 'trade', city: a.city, to: a.to };
    case 'role':
      if (!isId(a.city) || !(a.to === null || a.to === 'city' || isKey(ROLES, a.to))) return null;
      return { type: 'role', city: a.city, to: a.to };
    case 'park':
      if (!isId(a.city) || !(a.at === null || isCount(a.at))) return null;
      return { type: 'park', city: a.city, at: a.at };
    case 'appoint':
      if (!isKey(GOVERNORS, a.governor) || !(a.city === null || isId(a.city))) return null;
      return { type: 'appoint', governor: a.governor, city: a.city };
    case 'declare-war':
    case 'offer-peace':
      return isCount(a.seat) && typeof a.on === 'boolean' ? { type: a.type, seat: a.seat, on: a.on } : null;
    case 'gift':
      return isCount(a.town) && isCount(a.gold) ? { type: 'gift', town: a.town, gold: a.gold } : null;
    case 'lead-town': {
      const { town } = a;
      return town === null || town === 'any' || isCount(town) ? { type: 'lead-town', town } : null;
    }
    case 'befriend':
      return a.seat === null || isCount(a.seat) ? { type: 'befriend', seat: a.seat } : null;
    case 'aid':
      return isCount(a.town) && typeof a.on === 'boolean' ? { type: 'aid', town: a.town, on: a.on } : null;
    case 'propose': {
      if (!isCount(a.seat)) return null;
      if (a.deal === null) return { type: 'propose', seat: a.seat, deal: null };
      const deal = parseDeal(a.deal);
      return deal && { type: 'propose', seat: a.seat, deal };
    }
    case 'embargo':
      return isCount(a.seat) && typeof a.on === 'boolean'
        ? { type: 'embargo', seat: a.seat, on: a.on }
        : null;
    case 'statement': {
      const { say } = a;
      return isCount(a.seat) && (say === 'praise' || say === 'condemn' || say === null)
        ? { type: 'statement', seat: a.seat, say }
        : null;
    }
    case 'accept':
      return isCount(a.seat) && typeof a.on === 'boolean' ? { type: 'accept', seat: a.seat, on: a.on } : null;
    case 'end-pact': {
      if (!isCount(a.seat) || typeof a.on !== 'boolean' || !isKey(PACTS, a.pact) || a.pact === 'peace')
        return null;
      return { type: 'end-pact', seat: a.seat, pact: a.pact, on: a.on };
    }
    case 'vote':
      return a.seat === null || isCount(a.seat) ? { type: 'vote', seat: a.seat } : null;
    case 'law-vote':
      if (!isKey(LAWS, a.law) || !(a.yes === null || typeof a.yes === 'boolean')) return null;
      return { type: 'law-vote', law: a.law, yes: a.yes };
    case 'coalition':
      return isCount(a.against) && typeof a.on === 'boolean'
        ? { type: 'coalition', against: a.against, on: a.on }
        : null;
    case 'spy': {
      if (!isId(a.spy)) return null;
      if (a.to === null || a.to === 'home') return { type: 'spy', spy: a.spy, to: a.to };
      if (!isRecord(a.to)) return null;
      const { city, mission } = a.to;
      return isId(city) && isKey(MISSIONS, mission)
        ? { type: 'spy', spy: a.spy, to: { city, mission } }
        : null;
    }
    case 'government':
      if (!(a.government === null || isKey(GOVERNMENTS, a.government))) return null;
      return { type: 'government', government: a.government as GovernmentId | null };
    case 'learn-policy':
      return isKey(POLICIES, a.policy) ? { type: 'learn-policy', policy: a.policy } : null;
    case 'policies': {
      if (!Array.isArray(a.active) || a.active.length > POLICY_IDS.length) return null;
      const active = a.active.filter((id): id is PolicyId => isKey(POLICIES, id));
      return new Set(active).size === a.active.length ? { type: 'policies', active } : null;
    }
    case 'belief':
      return isKey(BELIEFS, a.belief) ? { type: 'belief', belief: a.belief } : null;
    case 'pilgrims':
      return a.city === null || isId(a.city) ? { type: 'pilgrims', city: a.city } : null;
    case 'person': {
      if (!isKey(PEOPLE, a.person)) return null;
      const { person } = a;
      if (a.use === null) return { type: 'person', person, use: null };
      if (!isRecord(a.use)) return null;
      const { do: what, city } = a.use;
      if (what === 'settle' && isId(city)) return { type: 'person', person, use: { do: what, city } };
      if (what === 'gift' && (city === null || isId(city)))
        return { type: 'person', person, use: { do: what, city } };
      return null;
    }
    case 'display':
      if (!isKey(TREASURES, a.treasure) || !(a.city === null || isId(a.city))) return null;
      return { type: 'display', treasure: a.treasure, city: a.city };
    case 'aim':
      return a.aim === null || isKey(AIMS, a.aim) ? { type: 'aim', aim: a.aim as AimId | null } : null;
    case 'answer':
      if (!isKey(DILEMMAS, a.dilemma)) return null;
      return a.answer === null || isKey(DILEMMAS[a.dilemma as DilemmaId].answers, a.answer)
        ? { type: 'answer', dilemma: a.dilemma as DilemmaId, answer: a.answer }
        : null;
    case 'heir':
      return isRuler(a.ruler) ? { type: 'heir', ruler: a.ruler } : null;
    case 'focus':
      if (!isKey(FOCUSES, a.focus) || typeof a.on !== 'boolean') return null;
      return { type: 'focus', focus: a.focus as FocusId, on: a.on };
    case 'give':
      return FAIR_SHARES.includes(a.share as FairShare)
        ? { type: 'give', share: a.share as FairShare }
        : null;
    case 'name':
      if (!isId(a.place) || !(a.name === null || isPlaceName(a.name))) return null;
      return { type: 'name', place: a.place, name: a.name };
    case 'pay-raiders':
      if (!isCount(a.camp) || !(a.against === null || isCount(a.against)) || typeof a.on !== 'boolean')
        return null;
      return { type: 'pay-raiders', camp: a.camp, against: a.against, on: a.on };
    case 'hire':
      if (!isId(a.city) || !isKey(UNITS, a.unit) || typeof a.on !== 'boolean') return null;
      return { type: 'hire', city: a.city, unit: a.unit, on: a.on };
    case 'keep-hired':
      return isId(a.unit) && typeof a.on === 'boolean'
        ? { type: 'keep-hired', unit: a.unit, on: a.on }
        : null;
    case 'gates':
      return isId(a.city) && typeof a.shut === 'boolean'
        ? { type: 'gates', city: a.city, shut: a.shut }
        : null;
    case 'welcome':
      return isId(a.unit) && typeof a.on === 'boolean' ? { type: 'welcome', unit: a.unit, on: a.on } : null;
    case 'company': {
      const { good, want } = a;
      if (!isKey(COMPANIES, good)) return null;
      if (want === null) return { type: 'company', good, want };
      if (!isRecord(want)) return null;
      if (want.do === 'close') return { type: 'company', good, want: { do: 'close' } };
      return (want.do === 'found' || want.do === 'move') && isId(want.city)
        ? { type: 'company', good, want: { do: want.do, city: want.city } }
        : null;
    }
    case 'pin': {
      if (!isCount(a.at)) return null;
      if (a.pin === null) return { type: 'pin', at: a.at, pin: null };
      if (!isRecord(a.pin)) return null;
      const { kind, to } = a.pin;
      const note = cleanText(a.pin.note, LONGEST_NOTE);
      if (note === null || !PIN_KINDS.includes(kind as PinKind) || !isSet(to, SEATS, isCount)) return null;
      return { type: 'pin', at: a.at, pin: { kind: kind as PinKind, note, to: [...to] } };
    }
    case 'confirm':
      return { type: 'confirm' };
    default:
      return null;
  }
}

const no = (error: ActionError): ActionResult => ({ ok: false, error });
const OK: ActionResult = { ok: true };

/**
 * With `now`, moves and new cities happen at once where the rules allow it, as they do for real players. Without
 * it every order waits until the turn ends. Bots play like that: they always confirm last, so it comes to the same.
 */
export function applyAction(
  real: GameState,
  seat: number,
  turn: number,
  action: Action,
  now?: Rng,
): ActionResult {
  const p = real.players[seat];
  if (!p) return no('bad-request');
  if (real.ending) return no('match-over');
  if (turn !== real.turn) return no('wrong-turn');
  if (!p.alive) return applyFallen(real, p, action);
  if (p.confirmed) return no('already-confirmed');
  // Everything is judged by what this player may know. What others did this turn is not part of it.
  const state = veil(real, seat);

  switch (action.type) {
    case 'confirm':
      p.confirmed = true;
      return OK;
    case 'research':
      if (!canStudy(p, action.tech, state.tree)) return no('not-allowed');
      p.research = action.tech;
      return OK;
    case 'goal': {
      const { tech } = action;
      if (tech && p.techs.includes(tech)) return no('not-allowed');
      p.goal = tech;
      // Anything already being studied for this goal is as good a start as any.
      if (tech && !(p.research && pathTo(tech, p.techs, state.tree).includes(p.research)))
        p.research = firstStep(tech, p.techs, state.speed, state.tree) ?? p.research;
      return OK;
    }
    case 'aim': {
      const { feats } = p;
      const { aim } = action;
      // The offer is withdrawn when the turn ends, so a goal cannot be swapped once things have happened.
      if (aim ? !feats.offer.includes(aim) : !feats.offer.length) return no('not-allowed');
      const have = aim && featCounter(state, seat)(AIMS[aim].feat);
      feats.aim = aim && {
        id: aim,
        since: state.turn,
        from: have!,
        to: aimTarget(aim, feats.stage, have!, state.speed),
      };
      return OK;
    }
    case 'heir':
      if (nextSuccession(turn, state.turnLimit) === null) return no('not-allowed');
      if (!heirsOf(p.civ, p.society.reigns).includes(action.ruler)) return no('not-allowed');
      p.society.heir = action.ruler;
      return OK;
    case 'focus': {
      const { focus, on } = action;
      const { ages, society } = p;
      const others = ages.picks.filter((id) => id !== focus);
      if (!on) {
        // Once a turn has ended with it, a choice is no longer among these.
        if (others.length === ages.picks.length) return no('not-allowed');
        ages.picks = others;
        return OK;
      }
      if (!focusOptions(state, p).includes(focus)) return no('not-allowed');
      // With one place there is nothing to weigh up: the new choice replaces the old one.
      const open = picksOpen(society.age);
      if (open > 1 && others.length >= open) return no('no-room');
      ages.picks = open > 1 ? [...others, focus] : [focus];
      return OK;
    }
    case 'answer': {
      const { open } = p.fate;
      if (open?.id !== action.dilemma) return no('not-allowed');
      const cost = action.answer ? answerPrice(open.id, action.answer, open.era, state.speed) : 0;
      // What is set aside for another answer comes back first.
      if (cost > freeGold(p, ownUnits(state, seat), state.speed) + open.paid) return no('too-poor');
      p.gold = Math.round((p.gold + open.paid - cost) * 10) / 10;
      open.paid = cost;
      open.answer = action.answer;
      return OK;
    }
    case 'give':
      if (!state.fairs.open) return no('not-allowed');
      p.giving = action.share;
      return OK;
    case 'produce': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      if (action.item && !canMake(state, city, action.item)) return no('not-allowed');
      if (city.making !== action.item) refund(state, city);
      city.making = action.item;
      settlePlot(state, city);
      // What is being made now is no longer something for later.
      if (!action.item?.startsWith('unit:')) city.queue = city.queue.filter((i) => i !== action.item);
      return OK;
    }
    case 'plot': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      const { district, at } = action;
      if (city.small || (at !== null && !canPlot(state, city, district, at, p.techs)))
        return no('not-allowed');
      // One place holds one district, so the latest choice counts.
      for (const d of DISTRICT_IDS) if (city.plots[d] === at) delete city.plots[d];
      if (at === null) delete city.plots[district];
      else city.plots[district] = at;
      settlePlot(state, city);
      return OK;
    }
    case 'queue': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      if (!fitsList(state, city, action.items)) return no('not-allowed');
      city.queue = [...action.items];
      followList(state, city);
      return OK;
    }
    case 'buy': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      if (!action.on) {
        refund(state, city);
        return OK;
      }
      if (city.paid || !city.making || !canMake(state, city, city.making)) return no('not-allowed');
      const price = buyPrice(city.making, itemCost(city.making, state.speed), city.stock[city.making] ?? 0);
      if (price === null) return no('not-allowed');
      if (price > freeGold(p, ownUnits(state, seat), state.speed)) return no('too-poor');
      p.gold = Math.round((p.gold - price) * 10) / 10;
      city.paid = price;
      return OK;
    }
    case 'specialists': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      if (!jobsFit(city, action.jobs)) return no('not-allowed');
      city.specialists = { ...action.jobs };
      return OK;
    }
    case 'trade': {
      const city = state.cities[action.city];
      if (city?.owner !== seat) return no('not-yours');
      const error = action.to && checkTrade(state, city, action.to);
      if (error) return no(error);
      city.trade = action.to;
      return OK;
    }
    case 'role': {
      const error = planRole(state, p, action.city, action.to);
      return error ? no(error) : OK;
    }
    case 'park': {
      const error = planPark(state, p, action.city, action.at);
      return error ? no(error) : OK;
    }
    case 'appoint': {
      const error = planGovernor(state, p, action.governor, action.city);
      return error ? no(error) : OK;
    }
    case 'order': {
      const unit = state.units[action.unit];
      if (unit?.owner !== seat) return no('not-yours');
      const error = action.order && checkOrder(state, unit, action.order);
      if (error) return no(error);
      unit.order = action.order;
      delete unit.auto;
      if (now && action.order) goNow(real, seat, [unit], now);
      return OK;
    }
    case 'automate': {
      const unit = state.units[action.unit];
      if (unit?.owner !== seat) return no('not-yours');
      if (!action.on) {
        if (unit.auto) unit.order = null;
        delete unit.auto;
        return OK;
      }
      if (!autoTask(unit.type)) return no('not-allowed');
      if (unit.auto) return OK;
      const { order } = unit;
      unit.auto = true;
      if (!orderAuto(state, seat, [unit]).length) {
        delete unit.army;
        return OK;
      }
      delete unit.auto;
      unit.order = order;
      return no('all-explored');
    }
    case 'army': {
      const error = setArmy(state, seat, action.general, action.units);
      return error ? no(error) : OK;
    }
    case 'lead': {
      const error = leadArmy(state, seat, action.general, action.order);
      if (error) return no(error);
      const general = real.units[action.general]!;
      if (now) goNow(real, seat, [general, ...armyOf(ownUnits(real, seat), general)], now, action.order);
      return OK;
    }
    case 'promote': {
      const unit = state.units[action.unit];
      if (unit?.owner !== seat) return no('not-yours');
      if (action.perk && !perkChoices(unit).includes(action.perk)) return no('not-allowed');
      unit.pick = action.perk;
      return OK;
    }
    case 'government':
    case 'learn-policy':
    case 'policies':
    case 'belief':
    case 'pilgrims':
    case 'person':
    case 'display': {
      const error = planSociety(state, p, action);
      return error ? no(error) : OK;
    }
    case 'propose':
    case 'accept':
    case 'end-pact':
    case 'embargo':
    case 'statement':
    case 'vote':
    case 'law-vote':
    case 'coalition':
    case 'spy': {
      const error = planTalks(state, p, action);
      return error ? no(error) : OK;
    }
    case 'pay-raiders': {
      const error = planBargain(state, seat, action.camp, action.against, action.on);
      return error ? no(error) : OK;
    }
    case 'hire': {
      const error = planHire(state, seat, action);
      return error ? no(error) : OK;
    }
    case 'keep-hired': {
      const error = planStay(state, seat, action.unit, action.on);
      return error ? no(error) : OK;
    }
    case 'gates': {
      const c = state.cities[action.city];
      if (c?.owner !== seat) return no('not-yours');
      if (!action.shut) delete c.shut;
      else if (underWay(state, 'plague')) c.shut = true;
      else return no('not-allowed');
      return OK;
    }
    case 'welcome': {
      const { welcome } = p.plan;
      if (!action.on) {
        delete welcome[action.unit];
        return OK;
      }
      if (Object.hasOwn(welcome, action.unit)) return OK;
      const error = checkWelcome(state, seat, action.unit);
      if (error) return no(error);
      const gold = welcomePrice(state.crises!.now!.era, state.speed);
      if (freeGold(p, ownUnits(state, seat), state.speed) < gold) return no('too-poor');
      welcome[action.unit] = gold;
      return OK;
    }
    case 'company': {
      const error = planCompany(state, seat, action.good, action.want);
      return error ? no(error) : OK;
    }
    case 'pin': {
      const error = setPin(state, seat, action.at, action.pin);
      return error ? no(error) : OK;
    }
    case 'lead-town':
      return no('not-allowed');
    case 'befriend': {
      const error = planFriend(state, p, action);
      return error ? no(error) : OK;
    }
    case 'name':
      return planName(state, p, action.place, action.name) ? OK : no('not-allowed');
    case 'aid': {
      const error = planAid(state, seat, action.town, action.on);
      return error ? no(error) : OK;
    }
    case 'gift':
    case 'declare-war':
    case 'offer-peace': {
      if (action.type === 'gift' || isTown(action.seat)) {
        const error = planTown(state, seat, action);
        return error ? no(error) : OK;
      }
      const list = action.type === 'declare-war' ? p.plan.declare : p.plan.peace;
      const war = atWar(state, seat, action.seat);
      if (action.on) {
        // Whether a met rival is still in the match is public, so this reveals nothing new.
        if (!p.met.includes(action.seat) || !state.players[action.seat]?.alive) return no('not-allowed');
        if (war === (action.type === 'declare-war')) return no('not-allowed');
        const bound = (['truce', 'alliance'] as const).some((k) => pactBetween(state, seat, action.seat, k));
        if (action.type === 'declare-war' && bound) return no('treaty');
        if (!list.includes(action.seat)) list.push(action.seat);
      } else if (list.includes(action.seat)) list.splice(list.indexOf(action.seat), 1);
      return OK;
    }
  }
}

/**
 * Without a country, a player can only choose a town to lead. The match waits for that once, right after the
 * fall. Later they may still choose, until everyone else has ended the turn.
 */
function applyFallen(state: GameState, p: Player, action: Action): ActionResult {
  if (action.type === 'confirm') {
    if (!p.choosing) return no('eliminated');
    if (p.confirmed) return no('already-confirmed');
    p.confirmed = true;
    return OK;
  }
  if (action.type !== 'lead-town') return no('eliminated');
  if (p.choosing && p.confirmed) return no('already-confirmed');
  const error = planLead(state, p, action.town);
  return error ? no(error) : OK;
}

type TalkAction = Extract<
  Action,
  {
    type:
      | 'propose'
      | 'accept'
      | 'end-pact'
      | 'embargo'
      | 'statement'
      | 'vote'
      | 'law-vote'
      | 'coalition'
      | 'spy';
  }
>;

/** Deals, treaties, votes and spies. All of it stays secret until the turn ends. */
function planTalks(state: GameState, p: Player, action: TalkAction): ActionError | null {
  const { plan } = p;
  switch (action.type) {
    case 'propose': {
      const before = plan.deals[action.seat];
      delete plan.deals[action.seat];
      if (!action.deal) return null;
      const error = checkProposal(state, p.seat, action.seat, action.deal);
      if (!error) plan.deals[action.seat] = action.deal;
      else if (before) plan.deals[action.seat] = before;
      return error;
    }
    case 'accept': {
      if (!action.on) {
        delete plan.accept[action.seat];
        return null;
      }
      const error = checkAccept(state, p.seat, action.seat);
      if (error) return error;
      const { take } = p.proposals[action.seat]!;
      plan.accept[action.seat] = take.gold;
      // A vote chosen earlier this turn would break the promise at once, so the promise replaces it.
      for (const { law, kind } of take.vows.map(parseVow)) {
        if (law) delete plan.laws[law];
        if (kind === 'elect') plan.vote = null;
      }
      return null;
    }
    case 'end-pact': {
      const { seat, pact } = action;
      const others = plan.leave.filter((l) => l.seat !== seat || l.pact !== pact);
      if (action.on) {
        const found = pact !== 'truce' && pactBetween(state, p.seat, seat, pact);
        if (!found || found.until !== undefined) return 'not-allowed';
        others.push({ seat, pact });
      }
      plan.leave = others;
      return null;
    }
    case 'embargo':
    case 'statement': {
      const { seat } = action;
      if (!p.met.includes(seat) || !state.players[seat]?.alive) return 'not-allowed';
      if (action.type === 'statement') {
        if (action.say) plan.words[seat] = action.say;
        else delete plan.words[seat];
        return null;
      }
      const now = state.embargoes.some((e) => e.by === p.seat && e.on === seat);
      if (action.on === now) delete plan.embargo[seat];
      else if (action.on && allied(state, p.seat, seat)) return 'treaty';
      else plan.embargo[seat] = action.on;
      return null;
    }
    case 'vote': {
      const { seat } = action;
      if (seat !== null) {
        const known = seat === p.seat || p.met.includes(seat);
        if (nextCouncil(state) !== state.turn || !known || !inRace(state, seat)) return 'not-allowed';
      }
      plan.vote = seat;
      return null;
    }
    case 'law-vote': {
      const { agenda } = state.laws;
      if (agenda?.turn !== state.turn || !agenda.laws.includes(action.law)) return 'not-allowed';
      if (action.yes === null) delete plan.laws[action.law];
      else plan.laws[action.law] = action.yes;
      return null;
    }
    case 'coalition': {
      const { against, on } = action;
      const c = callAgainst(state, against);
      // One they have not heard of gets the same answer as one that does not exist.
      if (!c || c.formed || !hearsCall(state, p.seat, c)) return 'not-allowed';
      const now = c.members.includes(p.seat);
      if (on && !now && !canJoin(state, p.seat, c)) return against === p.seat ? 'not-allowed' : 'treaty';
      if (on === now) delete plan.join[against];
      else plan.join[against] = on;
      return null;
    }
    case 'spy': {
      const spy = p.spies.find((s) => s.id === action.spy);
      if (!spy) return 'not-yours';
      if (spy.held) return 'not-allowed';
      const { to } = action;
      if (to && to !== 'home') {
        // Judged by what the player last saw of the city, never by what is hidden.
        const seen = p.known.find((k) => k && k.city?.id === to.city);
        if (!seen || !seen.city || !missionFits(state, p.seat, to.mission, seen.city)) return 'not-allowed';
      }
      spy.next = to && (to === 'home' ? to : { ...to });
      return null;
    }
  }
}

type SocietyAction = Extract<
  Action,
  { type: 'government' | 'learn-policy' | 'policies' | 'belief' | 'pilgrims' | 'person' | 'display' }
>;

/** How the country is run. Everything but the place of a treasure waits until the turn ends. */
function planSociety(state: GameState, p: Player, action: SocietyAction): ActionError | null {
  const s = p.society;
  switch (action.type) {
    case 'government':
      if (action.government && !governmentOptions(p.techs, s.government).includes(action.government))
        return 'not-allowed';
      s.next = action.government;
      return null;
    case 'learn-policy':
      if (!policyOptions(p.techs, s.policies).includes(action.policy)) return 'not-allowed';
      s.goal = action.policy;
      return null;
    case 'policies':
      if (action.active.some((id) => !s.policies.includes(id))) return 'not-allowed';
      // Fewer than before is always fine, so a player moving to a smaller government can choose what to drop.
      if (
        action.active.length > GOVERNMENTS[s.next ?? s.government].slots &&
        !(action.active.length < s.chosen.length && action.active.every((id) => s.chosen.includes(id)))
      )
        return 'no-room';
      s.chosen = [...action.active];
      return null;
    case 'belief':
      if (!beliefOptions(s.beliefs).includes(action.belief)) return 'not-allowed';
      s.belief = action.belief;
      return null;
    case 'pilgrims': {
      const error = action.city && checkPilgrims(state, p, action.city);
      if (error) return error;
      p.plan.pilgrims = action.city;
      return null;
    }
    case 'person': {
      const guest = s.guests.find((g) => g.id === action.person);
      if (!guest) return 'not-yours';
      const { use } = action;
      const city = use?.city ? state.cities[use.city] : undefined;
      if (use?.city && city?.owner !== p.seat) return 'not-yours';
      // An engineer's work goes into something a city is making. Nobody else's gift needs a city.
      if (use?.do === 'gift' && (PEOPLE[guest.id].kind === 'engineer' ? !city?.making || city.paid : city))
        return 'not-allowed';
      guest.use = use && { ...use };
      return null;
    }
    case 'display': {
      const held = state.treasures[action.treasure];
      if (held?.owner !== p.seat) return 'not-yours';
      if (action.city !== null) {
        const city = state.cities[action.city];
        if (city?.owner !== p.seat) return 'not-yours';
        const full = treasuresIn(state, city.id).length >= treasureRoom(city);
        if (held.city !== city.id && full) return 'no-room';
      }
      held.city = action.city;
      return null;
    }
  }
}

const ownUnits = (state: GameState, seat: number): Unit[] =>
  Object.values(state.units).filter((u) => u.owner === seat);

/** Gives back gold paid for an item that will not be finished this turn after all. */
function refund(state: GameState, city: City): void {
  const p = state.players[city.owner]!;
  p.gold = Math.round((p.gold + (city.paid ?? 0)) * 10) / 10;
  delete city.paid;
}

/** Judged by what the player last saw of the city, never by what is hidden. */
function checkPilgrims(state: GameState, p: Player, to: string): ActionError | null {
  const at = p.known.findIndex((k) => k && k.city?.id === to);
  const seen = p.known[at];
  if (!seen || !seen.city || seen.city.owner === p.seat) return 'not-allowed';
  const { beliefs, faith } = p.society;
  if (!beliefs.length || faith < pilgrimCost(eraOf(p.techs), state.speed)) return 'not-allowed';
  if (!mayVisit(state, p.seat, seen.city.owner)) return 'not-allowed';
  const homes = Object.values(state.cities).flatMap((c) => (c.owner === p.seat ? [c.at] : []));
  return pilgrimsReach(state.grid, homes, at, p.techs) ? null : 'cannot-reach';
}

/** Judges the other city by what the player last saw of it, never by what is hidden. */
function checkTrade(state: GameState, from: City, to: string): ActionError | null {
  const p = state.players[from.owner]!;
  const at = p.known.findIndex((k) => k && k.city?.id === to);
  const seen = p.known[at];
  if (from.small) return 'not-allowed';
  if (!seen || !seen.city || to === from.id) return 'not-allowed';
  const { owner } = seen.city;
  if (!state.players[owner] && !townOf(state, owner)?.met.includes(p.seat)) return 'not-allowed';
  if (atWar(state, p.seat, owner)) return 'not-allowed';
  if (!tradeOpen(state, p.seat, owner)) return 'embargo';
  if (!inRange(state.grid, from.at, at, tradeRange(p.techs))) return 'cannot-reach';
  const cities = Object.values(state.cities).filter((c) => c.owner === p.seat);
  const used = cities.filter((c) => c.trade !== null && c.id !== from.id).length;
  const { routes } = effectsOf(p, state.turn, allyEffects(state, p.seat));
  return used < routeLimit(p.techs, cities, routes) ? null : 'no-routes';
}

/** Uses only what the player can see, so a refusal never gives away something hidden. */
export function checkOrder(state: GameState, u: Unit, order: Order, byLand = false): ActionError | null {
  const def = UNITS[u.type];
  const p = state.players[u.owner]!;
  const tile = state.tiles[u.at]!;
  // A longer way can go on next turn. Everything else takes some movement now.
  const tired = movesLeft(u) === 0;
  if (tired && !['move', 'road', 'wait', 'disband'].includes(order.do)) return 'no-moves';
  switch (order.do) {
    case 'move': {
      if (!inGrid(state.grid, order.to) || order.to === u.at) return 'cannot-reach';
      if (tired && isAircraft(u)) return 'no-moves';
      if (isAircraft(u)) return canRebase(state, u, order.to) ? null : 'cannot-reach';
      const known = p.known[order.to];
      const seen = visibleTo(state, u.owner);
      const owners = Object.values(state.units).filter(
        (o) => o.at === order.to && o.owner !== u.owner && seesUnit(state, u.owner, o, seen),
      );
      if (known && known.city && known.city.owner !== u.owner) {
        if (!atWar(state, u.owner, known.city.owner)) return 'at-peace';
        if (def.kind === 'civilian') return 'not-allowed';
      }
      if (owners.some((o) => !atWar(state, u.owner, o.owner))) return 'at-peace';
      if (owners.some((o) => o.folk)) return 'at-peace';
      if (owners.some((o) => inTruce(state, o, u.owner))) return 'paid-off';
      if (known && known.camp && isPaidCamp(state, order.to, u.owner)) return 'paid-off';
      if (owners.length && def.kind === 'civilian') return 'not-allowed';
      if (tired && (owners.length || (known && known.city && known.city.owner !== u.owner)))
        return 'no-moves';
      return planPath(state, u, order.to, seen, byLand)?.length ? null : 'cannot-reach';
    }
    case 'shoot': {
      if (!def.ranged) return 'not-allowed';
      if (!inGrid(state.grid, order.to) || distance(state.grid, u.at, order.to) > rangeOf(u))
        return 'cannot-reach';
      const seen = visibleTo(state, u.owner);
      if (!seen[order.to]) return 'no-target';
      const there = Object.values(state.units).filter((o) => o.at === order.to);
      if (there.some((o) => o.folk)) return 'at-peace';
      if (there.some((o) => inTruce(state, o, u.owner))) return 'paid-off';
      const enemy =
        Object.values(state.units).some(
          (o) =>
            o.at === order.to &&
            atWar(state, u.owner, o.owner) &&
            !isAircraft(o) &&
            seesUnit(state, u.owner, o, seen),
        ) || Object.values(state.cities).some((c) => c.at === order.to && atWar(state, u.owner, c.owner));
      return enemy ? null : 'no-target';
    }
    case 'found': {
      if (!def.can?.includes('found') || terrainDef(tile.t).water || tile.fl) return 'not-allowed';
      if (tile.o !== undefined && tile.o !== u.owner) return 'not-allowed';
      // A city the player has not discovered is not mentioned here. The order simply fails at turn end.
      const close = disc(state.grid, u.at, CITY_SPACING - 1).some((i) => {
        const k = p.known[i];
        return !!k && !!k.city;
      });
      return close ? 'not-allowed' : null;
    }
    case 'improve': {
      const inCity = Object.values(state.cities).some((c) => c.at === u.at);
      const fine =
        def.can?.includes('improve') &&
        mayBuild(tile, u.owner, order.what) &&
        !inCity &&
        canImprove(tile, order.what, p.techs);
      return fine ? null : 'not-allowed';
    }
    case 'road': {
      const grade = bestRoad(p.techs);
      if (!grade || !def.can?.includes('improve') || !inGrid(state.grid, order.to)) return 'not-allowed';
      if (order.to !== u.at) return checkOrder(state, u, { do: 'move', to: order.to }, true);
      const inCity = Object.values(state.cities).some((c) => c.at === u.at);
      return !inCity && canPave(tile, u.owner, grade) ? null : 'not-allowed';
    }
    case 'dig':
      // Someone standing here can see for themselves whether anything is still buried.
      return canDig(state, u) ? null : 'not-allowed';
    case 'nuke':
      return checkNuke(state, u, order.to);
    case 'fortify':
      return def.kind === 'military' || def.role === 'general' ? null : 'not-allowed';
    case 'patrol':
      return isAircraft(u) && def.guardsAir ? null : 'not-allowed';
    case 'pillage':
      return canPillage(state, u) ? null : 'not-allowed';
    case 'upgrade': {
      // Soldiers for rent look after their own arms.
      if (u.until !== undefined) return 'not-allowed';
      // Gold and resources already promised elsewhere this turn are spoken for.
      const others = ownUnits(state, u.owner).filter((o) => o !== u);
      const supply = supplyLeft(others, supplyOf(state, u.owner));
      const options = upgradesFor(
        { civ: p.civ, techs: p.techs, supply, onOwnLand: tile.o === u.owner },
        u.type,
      );
      if (!options.includes(order.into)) return 'not-allowed';
      const cost = upgradeCost(u.type, order.into, state.speed);
      return freeGold(p, others, state.speed) >= cost ? null : 'too-poor';
    }
    case 'wait':
    case 'disband':
      return null;
  }
}

/** A nuclear weapon needs an enemy in its blast, and may not touch anyone the player is at peace with. */
function checkNuke(state: GameState, u: Unit, to: number): ActionError | null {
  const { nuke } = UNITS[u.type];
  if (!nuke) return 'not-allowed';
  if (!state.rules.nukes) return 'not-allowed';
  if (lawOn(state, 'no-nukes')) return 'law';
  if (!inGrid(state.grid, to) || distance(state.grid, u.at, to) > nuke.range) return 'cannot-reach';
  const p = state.players[u.owner]!;
  if (!p.known[to]) return 'no-target';
  const seen = visibleTo(state, u.owner);
  const blast = new Set(disc(state.grid, to, nuke.blast));
  const owners = new Set<number>();
  for (const at of blast) {
    const k = p.known[at];
    if (k && k.o !== undefined) owners.add(k.o);
    if (k && k.city) owners.add(k.city.owner);
  }
  for (const o of Object.values(state.units))
    if (blast.has(o.at) && seesUnit(state, u.owner, o, seen)) owners.add(o.owner);
  owners.delete(u.owner);
  if ([...owners].some((o) => !atWar(state, u.owner, o))) return 'at-peace';
  return owners.size ? null : 'no-target';
}
