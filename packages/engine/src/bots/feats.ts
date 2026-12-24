/** How bots use feats: which personal goal to take on, and what a head start is worth to them. */
import { AIMS, aimReward } from '../content/aims.ts';
import type { Feat } from '../content/feats.ts';
import { TECH_IDS, type TechId, techDef } from '../content/techs.ts';
import { headStart, taskOf } from '../feats.ts';
import type { View } from '../types.ts';
import { worth } from './cities.ts';
import type { Mind } from './mind.ts';
import { countryValues } from './society.ts';

/** Takes the goal that pays best for how likely it is, judged by how fast the country has come so far. */
export function chooseAim(m: Mind): void {
  const { feats } = m.view.you;
  if (feats.aim || !feats.offer.length || !m.myCities.length) return;
  const price = countryValues(m);
  const left = feats.ends - m.view.turn + 1;
  const ranked = feats.offer
    .map(({ aim, have, to }) => {
      const pace = (have + 1) / m.view.turn;
      const chance = Math.min(1, (pace * left) / Math.max(1, to - have));
      return { aim, v: m.guess((3 + price(aimReward(aim, feats.stage))) * (0.2 + chance)) };
    })
    .sort((a, b) => b.v - a.v);
  m.add({ type: 'aim', aim: ranked[0]!.aim });
}

/** Technologies near enough for a head start to matter soon, by the feat that brings it. */
function wantedTasks(view: View): Map<Feat, TechId[]> {
  const out = new Map<Feat, TechId[]>();
  for (const t of TECH_IDS) {
    const have = view.you.feats.tasks[t];
    if (have === undefined || techDef(t).era > view.you.era + 1) continue;
    const { feat, n } = taskOf(t, view.speed)!;
    // Only the last step is worth going out of the way for.
    if (have === n - 1) out.set(feat, [...(out.get(feat) ?? []), t]);
  }
  return out;
}

/** What finishing one more of something adds, in points of yield a turn over the time a bot looks ahead. */
export function featWorth(m: Mind): (feat: Feat) => number {
  const wanted = m.skill.foresight ? wantedTasks(m.view) : new Map<Feat, TechId[]>();
  const horizon = m.view.turnLimit * 0.22;
  const { aim } = m.view.you.feats;
  return (feat) => {
    const science = (wanted.get(feat) ?? []).reduce((sum, t) => sum + headStart(t, m.view.speed), 0);
    const goal = aim && AIMS[aim.aim].feat === feat ? 5 / Math.max(1, aim.to - aim.have) : 0;
    return worth(m, { science: science / horizon }) + goal;
  };
}
