/** War, peace and friendship with towns. A bot never asks whether a rival is a person: it treats all alike. */
import { UNITS } from '../content/units.ts';
import { distance } from '../hex.ts';
import type { ViewCity } from '../types.ts';
import { powerOfUnit } from './army.ts';
import type { Mind } from './mind.ts';

/**
 * How strong a rival's army seems. Only part of it is ever in sight, so the bot also reckons with a normal
 * garrison for every city it knows of, armed about as well as its own.
 */
function rivalPower(m: Mind, seat: number): number {
  const { view } = m;
  const seen = view.units.filter((u) => u.owner === seat && UNITS[u.type].domain === 'land');
  const inSight = seen.reduce((sum, u) => sum + powerOfUnit(u), 0);
  if (!m.skill.teamwork) return inSight;
  const typical = m.army.reduce((sum, u) => sum + UNITS[u.type].strength, 0) / Math.max(1, m.army.length);
  const cities = view.cities.filter((c) => c.owner === seat).length;
  // A country with a better score is probably better armed too.
  const mine = view.players[view.seat]!.score ?? 1;
  const edge = Math.max(0.7, Math.min(1.6, (view.players[seat]!.score ?? mine) / Math.max(1, mine)));
  return Math.max(inSight * 1.1, cities * 1.1 * typical * edge);
}

export function runDiplomacy(m: Mind, homes: ReadonlyMap<string, ViewCity>): void {
  const { view, rng, skill, manner, myCities, atWar } = m;
  const { grid } = view;
  const strike = m.army.filter((u) => !homes.has(u.id));
  const fit = strike.filter((u) => u.hp > 70);
  const power = m.army.reduce((sum, u) => sum + powerOfUnit(u), 0);
  const attack = fit.reduce((sum, u) => sum + powerOfUnit(u), 0);

  for (const p of view.players) {
    if (p.seat === view.seat || !p.alive || !p.met) continue;
    const theirs = rivalPower(m, p.seat);
    if (p.atWar) {
      const losing = power < theirs * 0.7 || strike.length < 2;
      const stuck = !m.foeCities.some((c) => c.owner === p.seat && myCities.some((o) => near(o, c, 14)));
      // Even a war that goes well ends one day, so nobody is at war for a whole match.
      const weary = rng() < 0.03 / (manner.war * m.pace);
      const wants = losing || stuck || weary;
      if (p.offersPeace ? wants || rng() < 0.2 / manner.war : wants && rng() < 0.3)
        m.add({ type: 'offer-peace', seat: p.seat, on: true });
      continue;
    }
    if (atWar.size || m.progress < 0.1 || m.progress > 0.96 || fit.length < 3) continue;
    const close = view.cities.some((c) => c.owner === p.seat && myCities.some((o) => near(o, c, 12)));
    if (!close || attack < theirs * 0.8 || power < theirs * 1.3) continue;
    const chance = (0.07 / m.pace ** 0.5) * manner.war * skill.daring * Math.min(2, power / (theirs * 1.3));
    if (rng() < chance) {
      m.add({ type: 'declare-war', seat: p.seat, on: true });
      break;
    }
  }

  function near(a: ViewCity, b: ViewCity, steps: number): boolean {
    return distance(grid, a.at, b.at) <= steps;
  }
}

/** Spare gold goes to the town that is closest to becoming a friend or an ally. */
export function courtTowns(m: Mind): void {
  const purse = m.gold - 40;
  const choice = m.view.towns
    .filter((t) => !t.atWar && t.standing < t.allyAt + 15)
    .sort((a, b) => a.allyAt - a.standing - (b.allyAt - b.standing))[0];
  if (!choice || purse < 25 || m.rng() > 0.3 * m.manner.trade * m.skill.spending) return;
  const gold = Math.min(100, Math.floor(purse / 2));
  m.add({ type: 'gift', town: choice.owner, gold });
  m.gold -= gold;
}
