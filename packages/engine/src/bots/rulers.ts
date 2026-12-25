/** How bots choose who leads their country next. */
import type { RulerId } from '../content/rulers.ts';
import { giftOf, heirsOf, nextSuccession, quarterOf } from '../rulers.ts';
import { heirNeeded } from '../society.ts';
import type { Mind } from './mind.ts';
import { countryValues } from './society.ts';

/** Waits until the succession is near, when it knows best what the country needs. */
export function chooseHeir(m: Mind): void {
  const { view, manner } = m;
  const next = nextSuccession(view.turn, view.turnLimit);
  if (next === null || !heirNeeded(view) || !m.myCities.length) return;
  const price = countryValues(m);
  const stage = quarterOf(next + 1, view.turnLimit);
  const value = (id: RulerId): number => {
    const { effects, prowess } = giftOf(id);
    const { attack = 0, home = 0 } = prowess?.[stage] ?? {};
    const force = attack * manner.army * (m.atWar.size ? 1 : 0.4) + home * manner.defence * 0.3;
    return price(effects[stage]!) + force * Math.sqrt(m.army.length);
  };
  const ranked = heirsOf(view.players[view.seat]!.civ, view.you.society.reigns)
    .map((id) => ({ id, v: m.guess(value(id)) }))
    .sort((a, b) => b.v - a.v);
  if (ranked[0]) m.add({ type: 'heir', ruler: ranked[0].id });
}
