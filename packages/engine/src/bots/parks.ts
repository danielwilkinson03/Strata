/** Which land a bot protects as a national park. */
import { turnsAhead } from '../content/matchrules.ts';
import { PARK_RENOWN } from '../content/renown.ts';
import { parkGains, parkPlots, parkPrice } from '../parks.ts';
import { cityWorth, worth } from './cities.ts';
import type { Mind } from './mind.ts';

/** Turns within which the gold has to come back. */
const PATIENCE = 0.18;

export function openParks(m: Mind): void {
  const { view } = m;
  const left = turnsAhead(view);
  const patience = Math.min(left, view.turnLimit * PATIENCE);
  const options = m.myCities
    .flatMap((c) => {
      const best = parkPlots(view, c, view.you.techs)[0];
      if (!best) return [];
      const gains = parkGains(view, best.tiles, view.you.techs);
      const fame = view.wins.includes('culture') ? best.beauty * PARK_RENOWN * 2 : 0;
      const price = parkPrice(best.beauty, view.speed);
      const v = m.guess(cityWorth(m, c, gains, 0) + fame) * patience - price * worth(m, { gold: 1 });
      return v > 0 ? [{ city: c.id, at: best.at, price, v }] : [];
    })
    .sort((a, b) => b.v - a.v);
  for (const { city, at, price } of options) {
    // Some gold stays for whatever comes up.
    if (m.gold < price * 1.25) continue;
    m.add({ type: 'park', city, at });
    m.gold -= price;
  }
}
