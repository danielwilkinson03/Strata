/** How bots deal with a plague, and with peoples on the move. */
import { disc, distance, neighbours } from '../hex.ts';
import type { ViewCity, ViewUnit } from '../types.ts';
import { isSeat } from '../world/owners.ts';
import { closest, type Mind } from './mind.ts';

/** Soldiers this near go and meet a people. */
const ESCORT_FROM = 4;
/** An enemy this near to a city keeps its guard at home. */
const FOE_NEAR = 5;
/** Cities less happy than this cannot take in more people. */
const TOO_UNHAPPY = -2;
/** How often a careless bot leaves a people to itself. */
const CARELESS = 0.4;

/** Closes the gates of cities that are ill, and of those whose trading partner is. Opens the rest. */
export function closeGates(m: Mind): void {
  if (!m.view.crises?.now) return;
  const byId = new Map(m.view.cities.map((c) => [c.id, c]));
  for (const c of m.myCities) {
    const own = c.own!;
    const partner = own.route ? byId.get(own.route) : undefined;
    const shut = (!!c.sick && m.skill.teamwork) || (!!partner?.sick && !partner.closed && m.skill.foresight);
    if (shut !== !!own.shut) m.add({ type: 'gates', city: c.id, shut });
  }
}

/** One group of Healers to each city, its own country's first. */
export function sendHealers(m: Mind): void {
  const healers = m.mine.filter((u) => u.type === 'healers' && m.free(u));
  if (!healers.length) return;
  const { grid, players } = m.view;
  const sick = m.view.cities.filter(
    (c) => c.sick && (c.own || (isSeat(c.owner) && players[c.owner]!.met && !m.atWar.has(c.owner))),
  );
  const cared = new Set<string>();
  const nextTo = (u: ViewUnit, c: ViewCity) => distance(grid, u.at, c.at) <= 1;
  const left: ViewUnit[] = [];
  // Whoever is at work stays.
  for (const u of healers) {
    const here = sick.find((c) => !cared.has(c.id) && nextTo(u, c));
    if (here) {
      cared.add(here.id);
      m.order(u, { do: 'wait' });
    } else left.push(u);
  }
  for (const own of [true, false])
    for (const c of sick) {
      if (!!c.own !== own || cared.has(c.id)) continue;
      const u = closest(m.view, left, c.at);
      if (!u) return;
      const there = [...(c.own ? [c.at] : []), ...neighbours(grid, c.at)]
        .filter((i) => m.canStand(u, i))
        .sort((a, b) => distance(grid, a, u.at) - distance(grid, b, u.at));
      if (!there.slice(0, 3).some((i) => m.sneak(u, i))) continue;
      cared.add(c.id);
      left.splice(left.indexOf(u), 1);
    }
  for (const u of left) m.order(u, { do: 'wait' });
}

/** Takes in whoever it can pay for, and sends a soldier to see the others safely on. */
export function welcomeFolk(m: Mind, homes: ReadonlyMap<string, ViewCity>): void {
  const { view } = m;
  const byId = new Map(view.cities.map((c) => [c.id, c]));
  for (const u of view.units) {
    const { folk } = u;
    if (!folk) continue;
    if (view.you.plan.welcome[u.id] !== undefined) continue;
    const host = folk.host ? byId.get(folk.host) : undefined;
    const able = host?.own && host.own.happiness.total >= TOO_UNHAPPY && m.gold >= folk.price;
    // A stand-in does not spend someone else's gold.
    if (able && m.mode === 'play' && (m.skill.teamwork || m.rng() > CARELESS)) {
      m.add({ type: 'welcome', unit: u.id, on: true });
      m.gold -= folk.price;
      continue;
    }
    if (!folk.host || !m.skill.teamwork) continue;
    escort(m, u, homes);
  }
}

function escort(m: Mind, folk: ViewUnit, homes: ReadonlyMap<string, ViewCity>): void {
  const { grid } = m.view;
  // The guard of a city only leaves it in quiet times.
  const spare = (s: ViewUnit) => {
    const home = homes.get(s.id);
    if (!home || distance(grid, s.at, folk.at) <= 1) return true;
    return !m.atWar.size && !m.foes.some((f) => distance(grid, f.at, home.at) <= FOE_NEAR);
  };
  const near = m.army.filter((s) => m.free(s) && distance(grid, s.at, folk.at) <= ESCORT_FROM && spare(s));
  const by = closest(m.view, near, folk.at);
  if (!by) return;
  if (distance(grid, by.at, folk.at) <= 1) m.dig(by);
  else
    disc(grid, folk.at, 1)
      .filter((i) => i !== folk.at && m.canStand(by, i))
      .sort((a, b) => distance(grid, a, by.at) - distance(grid, b, by.at))
      .some((i) => m.go(by, i));
}
