/** Which settlements a bot keeps as small towns, and what they live from. */
import { ROLE_IDS, type RoleId, roleDef, TOWN_RATE } from '../content/roles.ts';
import { distance } from '../hex.ts';
import { cityPrice, roleGains } from '../roles.ts';
import type { ViewCity } from '../types.ts';
import { cityWorth, happinessWorth, worth } from './cities.ts';
import type { Mind } from './mind.ts';

/** What a city can still become is worth this much per turn at the start of a match, and nothing at its end. */
const PROMISE = 45;
/** Full cities a bot wants before it lets any settlement stay small. */
const ENOUGH = 4;

/** Rough value per turn of a small town with this job, next to the same place as a full city today. */
function townWorth(m: Mind, city: ViewCity, role: RoleId): number {
  const { view } = m;
  const { yields, surplus } = city.own!;
  const near = m.foeCities.some((c) => distance(view.grid, c.at, city.at) <= 8);
  const defence = (near ? 0.5 : 0.05) * m.manner.defence;
  const gains = roleGains(view, city, role, view.you.techs);
  const { sends, fort } = roleDef(role);
  const kept = worth(m, { production: 1 });
  const made = sends?.production
    ? // It all goes to one city, which soon has more than it can use well.
      (yields.production * 0.15 - gains.production * 0.6) * kept
    : yields.production * (worth(m, { gold: TOWN_RATE }) - kept);
  const food = sends?.food ? Math.max(0, surplus) * 0.15 : 0;
  return (
    cityWorth(m, city, gains, defence) +
    made +
    food +
    (fort ? view.you.era * 0.4 * (m.atWar.size ? 1 : 0.5) + (near ? 4 : 0) : 0)
  );
}

/** Returns the city that becomes a small town as this turn ends, if any does. */
export function runTowns(m: Mind): string | undefined {
  const { view, progress } = m;
  const { era } = view.you;
  const full = m.myCities.filter((c) => !c.own!.small);
  const pick = (c: ViewCity) =>
    ROLE_IDS.map((role) => ({ role, v: townWorth(m, c, role) })).sort((a, b) => b.v - a.v)[0]!;

  // A town that has grown up early in a match deserves more than one job.
  const price = cityPrice(era, view.speed);
  const grown = m.myCities.filter((c) => c.own!.small && c.size >= 7).sort((a, b) => b.size - a.size)[0];
  if (grown && progress < 0.55 && m.gold > price * 2.5) {
    m.add({ type: 'role', city: grown.id, to: 'city' });
    m.gold -= price;
  }

  if (full.length <= ENOUGH) return undefined;
  const crowded = m.myCities.length > 5 ? 0.25 : 0;
  // What everyone gains when one city fewer has to be kept happy.
  const relief = crowded * m.myCities.reduce((sum, c) => sum + happinessWorth(c), 0);
  const ready = full
    .filter((c) => !c.own!.obstacles.length)
    .map((c) => ({ c, ...pick(c) }))
    .map((x) => ({ ...x, v: m.guess(x.v + relief - PROMISE * (1 - progress)) }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)[0];
  if (ready) m.add({ type: 'role', city: ready.c.id, to: ready.role });
  return ready?.c.id;
}
