/** How the bot spends gold on others who fight: soldiers for rent, and raiders paid to go away or to go elsewhere. */
import { UNITS, type UnitTypeId } from '../content/units.ts';
import { distance } from '../hex.ts';
import { shuffle } from '../rng.ts';
import { hireCost, MOST_HIRED } from '../turn/hire.ts';
import type { ViewCity } from '../types.ts';
import { raiderPrice } from '../world/bargains.ts';
import { nearlyWon } from './deals.ts';
import { closest, type Mind } from './mind.ts';

const punch = (id: UnitTypeId): number => Math.max(UNITS[id].strength, UNITS[id].ranged?.strength ?? 0);

/** Rents soldiers when a city is about to be overrun, or to finish a war it can afford. */
export function hireSoldiers(m: Mind): void {
  const { view } = m;
  const { options } = view.you.hire;
  let { used } = view.you.hire;
  const strength = (list: typeof m.army, c: ViewCity, steps: number) =>
    list
      .filter((u) => UNITS[u.type].domain === 'land' && distance(view.grid, u.at, c.at) <= steps)
      .reduce((sum, u) => sum + UNITS[u.type].strength * (u.hp / 100), 0);
  const inDanger = m.myCities
    .map((c) => ({ c, gap: strength(m.foes, c, 4) - strength(m.army, c, 2) * 1.2 }))
    .filter((x) => x.gap > 0)
    .sort((a, b) => b.gap - a.gap);

  // Whoever is already here stays while there is still a fight, and costs nothing to bring in.
  for (const u of m.mine) {
    if (u.until === undefined || u.until > view.turn || (!m.atWar.size && !inDanger.length)) continue;
    const cost = hireCost(u.type, view.speed);
    if (u.hp < 50 || cost > m.gold * 0.6 || m.guess(1) < 0.7) continue;
    m.add({ type: 'keep-hired', unit: u.id, on: true });
    m.gold -= cost;
  }
  const hire = (c: ViewCity, budget: number): boolean => {
    const pick = options
      .filter((o) => o.cost <= budget)
      .map((o) => ({ ...o, v: m.guess(punch(o.unit) / o.cost ** 0.25) }))
      .sort((a, b) => b.v - a.v)[0];
    if (!pick || used >= MOST_HIRED) return false;
    m.add({ type: 'hire', city: c.id, unit: pick.unit, on: true });
    m.gold -= pick.cost;
    used++;
    return true;
  };
  for (const { c } of inDanger) hire(c, m.gold);
  // An attacker with plenty to spend adds to its army where the front is.
  const foe = m.foeCities[0] && closest(view, m.foeCities, m.myCities[0]?.at ?? 0);
  const front = foe && closest(view, m.myCities, foe.at);
  if (front && m.rng() < 0.25 * m.manner.war * m.skill.daring) hire(front, m.gold * 0.4);
}

/** Turns for which it remembers what raiders did. */
const SORE = 8;

/** Buys raiders off when there are too few soldiers to deal with them, or sends them to an enemy. */
export function bargainWithRaiders(m: Mind): void {
  const { view, rng, skill, manner } = m;
  if (!m.myCities.length) return;
  const near = (at: number) => Math.min(...m.myCities.map((c) => distance(view.grid, c.at, at)));
  const hurt = view.you.events.some(
    (e) =>
      e.turn > view.turn - SORE && (e.type === 'pillaged' || e.type === 'sacked' || e.type === 'plundered'),
  );
  const spare = m.army.length - m.myCities.length;
  const camps = shuffle(rng, view.camps);

  const quiet = raiderPrice(view, false);
  // One that has soldiers to spare clears the camp instead, and is paid for it.
  if (hurt && spare < 2 && m.gold > quiet * 1.5 && rng() < 0.5 * skill.spending * manner.trade ** 0.5) {
    const camp = camps
      .filter((c) => c.truce === undefined && !c.job && near(c.at) <= 10)
      .sort((a, b) => near(a.at) - near(b.at))[0];
    if (camp) {
      m.add({ type: 'pay-raiders', camp: camp.at, against: null, on: true });
      m.gold -= quiet;
      return;
    }
  }
  const job = raiderPrice(view, true);
  if (m.gold < job * 2.5 || view.camps.some((c) => c.job)) return;
  for (const camp of camps) {
    if (camp.job) continue;
    // In a random order, or the first seats would suffer more than the rest.
    const against = shuffle(rng, camp.targets).find((seat) => {
      const p = view.players[seat]!;
      return !m.talking.has(seat) && (p.atWar || nearlyWon(m, p));
    });
    if (against === undefined || rng() > 0.2 * skill.daring * Math.max(0.6, manner.war)) continue;
    m.add({ type: 'pay-raiders', camp: camp.at, against, on: true });
    m.gold -= job;
    return;
  }
}
