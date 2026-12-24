/** War, peace and friendship with towns. A bot never asks whether a rival is a person: it treats all alike. */
import { UNITS } from '../content/units.ts';
import { distance } from '../hex.ts';
import { shuffle } from '../rng.ts';
import { promisesAtRisk, START_TRUST } from '../standing.ts';
import type { ViewCity, ViewPlayer } from '../types.ts';
import { powerOfUnit } from './army.ts';
import { sworn } from './council.ts';
import { nearlyWon, peaceTerms } from './deals.ts';
import type { Mind } from './mind.ts';

/**
 * How strong a rival's army seems. Only part of it is ever in sight, so the bot also reckons with a normal
 * garrison for every city it knows of, armed about as well as its own.
 */
export function rivalPower(m: Mind, seat: number): number {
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

const near = (m: Mind, a: ViewCity, b: ViewCity, steps: number): boolean =>
  distance(m.view.grid, a.at, b.at) <= steps;

/** Whether a war is going badly, or going nowhere. */
export function wantsPeace(m: Mind, p: ViewPlayer): boolean {
  const power = m.army.reduce((sum, u) => sum + powerOfUnit(u), 0);
  const losing = power < rivalPower(m, p.seat) * 0.7;
  return losing || !m.foeCities.some((c) => c.owner === p.seat && m.myCities.some((o) => near(m, o, c, 14)));
}

/** How hard an enemy presses on this country's cities: 0 when nobody is near, up to 2 when all is nearly lost. */
export function pressure(m: Mind, p: ViewPlayer): number {
  const close = m.foes.filter(
    (u) =>
      u.owner === p.seat &&
      UNITS[u.type].kind === 'military' &&
      m.myCities.some((c) => distance(m.view.grid, c.at, u.at) <= 4),
  );
  if (!close.length) return 0;
  const power = m.army.reduce((sum, u) => sum + powerOfUnit(u), 0);
  return Math.min(2, close.reduce((sum, u) => sum + powerOfUnit(u), 0) / Math.max(1, power));
}

export function runDiplomacy(m: Mind, homes: ReadonlyMap<string, ViewCity>): void {
  const { view, rng, skill, manner, myCities, atWar } = m;
  const strike = m.army.filter((u) => !homes.has(u.id));
  const fit = strike.filter((u) => u.hp > 70);
  const power = m.army.reduce((sum, u) => sum + powerOfUnit(u), 0);
  const attack = fit.reduce((sum, u) => sum + powerOfUnit(u), 0);

  // In a random order: only one war starts at a time, so a fixed order would pick on the first seats.
  for (const p of shuffle(rng, view.players)) {
    if (p.seat === view.seat || !p.alive || !p.met) continue;
    const theirs = rivalPower(m, p.seat);
    if (p.atWar) {
      // They are already shaking hands, or thinking it over.
      if (m.talking.has(p.seat) || p.sent) continue;
      // Those who joined forces see it through, unless their own country is about to fall.
      if (sworn(m, p.seat) && pressure(m, p) < 0.8) continue;
      // Even a war that goes well ends one day, so nobody is at war for a whole match.
      const weary = rng() < 0.03 / (manner.war * m.pace);
      // Nobody makes peace with a city about to fall.
      const winning =
        power > theirs &&
        m.foeCities.some((c) => c.owner === p.seat && view.tiles[c.at]?.v && c.hp < c.maxHp * 0.4);
      const wants = !winning && (strike.length < 2 || wantsPeace(m, p) || weary);
      const tempted = !winning && rng() < 0.1 / (manner.war * m.pace ** 0.5);
      if (!p.offersPeace && !p.proposal) {
        // With an army at their gates, there is something to ask for.
        const gates = m.foeCities.some(
          (c) => c.owner === p.seat && strike.filter((u) => distance(view.grid, u.at, c.at) <= 4).length > 1,
        );
        const ahead = power > theirs * 1.5 && (weary || tempted || (gates && rng() < 0.2 / m.pace ** 0.5));
        if (ahead ? rng() < 0.7 : wants && pressure(m, p) > 0.4 && rng() < 0.3) {
          const deal = peaceTerms(m, p, ahead);
          m.add({ type: 'propose', seat: p.seat, deal });
          m.gold -= deal.give.gold;
          continue;
        }
      }
      if (p.offersPeace ? wants || tempted : wants && rng() < 0.3)
        m.add({ type: 'offer-peace', seat: p.seat, on: true });
      continue;
    }
    // A promise is kept, and nobody shakes hands and attacks in the same turn.
    const bound = p.pacts?.some((x) => x.kind === 'alliance' || x.kind === 'truce');
    const word = promisesAtRisk(view, p.seat).length > 0;
    if (bound || word || m.talking.has(p.seat)) continue;
    if (atWar.size || m.progress < 0.1 || m.progress > 0.96 || fit.length < 3) continue;
    const close = view.cities.some((c) => c.owner === p.seat && myCities.some((o) => near(m, o, c, 12)));
    if (!close || attack < theirs || power < theirs * 1.5) continue;
    // Treaties make war less likely. Someone about to win makes it more likely.
    // So does a good reason, or a rival nobody would stand up for.
    const mood =
      (p.pacts?.length ? 0.35 : 1) *
      (nearlyWon(m, p) ? 3 : 1) *
      (p.warAs === 'just-war' ? 1.8 : p.warAs === 'warned-war' ? 1.4 : 1.1) *
      ((p.trust ?? START_TRUST) < 25 ? 1.3 : 1);
    const chance =
      (0.11 / m.pace ** 0.5) * manner.war * skill.daring * Math.min(2, power / (theirs * 1.5)) * mood;
    if (rng() < chance) {
      m.add({ type: 'declare-war', seat: p.seat, on: true });
      break;
    }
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
