/** Unhappy cities near a stronger culture move closer to leaving as the turn ends, and some of them go. */
import { empireOf } from '../cities.ts';
import { tell } from '../combat.ts';
import { CALM, DRIFT_STEPS } from '../content/drift.ts';
import { driftNeeded, mayLeave, tiesIfFree } from '../drift.ts';
import { type Rng, shuffle } from '../rng.ts';
import type { City, GameState } from '../types.ts';
import { cedeCity } from './capture.ts';
import { cityReport } from './economy.ts';

export function resolveDrift(state: GameState, rng: Rng): void {
  const need = driftNeeded(state.speed);
  const ready: City[] = [];
  for (const p of state.players) {
    if (!p.alive) continue;
    let empire: ReturnType<typeof empireOf> | undefined;
    for (const city of Object.values(state.cities)) {
      if (city.owner !== p.seat) continue;
      const step = () => {
        const ties = tiesIfFree(state, city);
        if (!ties || ties.pull <= ties.hold) return null;
        empire ??= empireOf(state, p.seat);
        const { mood } = cityReport(state, city, empire).happiness;
        return mood === 'unhappy' || mood === 'unrest' ? { to: ties.to, by: DRIFT_STEPS[mood] } : null;
      };
      const next = step();
      if (next) {
        const before = city.drift;
        const turned = !!before && before.to !== next.to;
        if (turned) news(state, city, before.to, 0, [before.to]);
        // Never gone to a country that has not been named first, however far along it was.
        const n = Math.min(turned ? need - 1 : need, (before?.n ?? 0) + next.by);
        city.drift = { to: next.to, n };
        if (n >= need) ready.push(city);
        else if (before?.to !== next.to || need - n <= next.by)
          news(state, city, next.to, Math.ceil((need - n) / next.by));
      } else if (city.drift) {
        city.drift.n -= CALM;
        if (city.drift.n > 0) continue;
        const { to } = city.drift;
        city.drift = null;
        news(state, city, to, 0);
      }
    }
  }
  // A country loses one city a turn at most, and each time the others are asked again whether they still can.
  const lost = new Set<number>();
  for (const city of shuffle(rng, ready)) {
    if (lost.has(city.owner) || !mayLeave(state, city)) continue;
    lost.add(city.owner);
    cedeCity(state, city, city.drift!.to, 'joined-city');
  }
}

/** Told to its owner, and to the country it looks to, if that has the city on its map. `turns` is 0 once it is calm. */
function news(state: GameState, city: City, to: number, turns: number, who = [city.owner, to]): void {
  for (const seat of who) {
    const { known, alive } = state.players[seat]!;
    if (!alive || !known[city.at]) continue;
    // How long it may take depends on its mood, which is for its owner alone.
    const own = seat === city.owner && turns ? { turns } : {};
    const { name, at, owner } = city;
    tell(state, seat, { type: 'drift', city: name, at, owner, to, on: turns > 0, ...own } as never);
  }
}
