/** How bots answer when history asks for a decision. */
import type { DilemmaId } from '../content/dilemmas.ts';
import { answerDef, answerPrice, answersOf, type Gain, gainOf, twiceFor } from '../dilemmas.ts';
import { worth } from './cities.ts';
import type { Mind } from './mind.ts';
import { countryValues } from './society.ts';

/** What comes later may come too late, or find another country. */
const PATIENCE = 0.8;

/** What each answer is worth, as far as this bot can tell. `have` is how far it is with feats that matter. */
export function answerValues(
  m: Mind,
  id: DilemmaId,
  era: number,
  have: Readonly<Record<string, number>>,
): { answer: string; cost: number; value: number }[] {
  const { speed } = m.view;
  const price = countryValues(m);
  const towns = m.view.towns.length;
  const value = (g: Gain): number => {
    const { gold = 0, science = 0, culture = 0, faith = 0 } = g;
    return (
      worth(m, { gold, science, culture }) +
      faith +
      (g.towns ?? 0) * towns * 0.4 * m.manner.trade * m.pace * (1 + m.view.you.era) +
      (g.effects ? price(g.effects) * g.turns! : 0)
    );
  };
  return answersOf(id).map((answer) => {
    const def = answerDef(id, answer);
    const twice = twiceFor(def, speed);
    const doubled = !!twice && (have[answer] ?? 0) >= twice.n;
    const later = value(gainOf(def.later?.gives, era, speed, doubled)) * PATIENCE;
    return {
      answer,
      cost: answerPrice(id, answer, era, speed),
      value: value(gainOf(def.now, era, speed)) + later,
    };
  });
}

/** Never leaves it open, because waiting brings nothing. */
export function answerDilemma(m: Mind): void {
  const { open, have } = m.view.you.fate;
  if (!open || !m.myCities.length) return;
  const best = answerValues(m, open.id, open.era, have)
    .filter((a) => a.cost <= m.gold + open.paid)
    .map((a) => ({ ...a, value: m.guess(a.value) }))
    .sort((a, b) => b.value - a.value)[0];
  if (!best) return;
  m.add({ type: 'answer', dilemma: open.id, answer: best.answer });
  m.gold -= best.cost - open.paid;
}
