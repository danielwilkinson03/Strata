/** How much of its production a bot gives to a World's Fair or Olympic Games. */
import { FAIR_SHARES } from '../content/fairs.ts';
import type { Mind } from './mind.ts';

/** Gives the least that still earns a good medal, and nothing while its cities are in danger. */
export function joinFair(m: Mind): void {
  const { now } = m.view.fairs;
  if (!now) return;
  const share = chooseShare(m, now);
  if (share !== now.share) m.add({ type: 'give', share });
}

function chooseShare(m: Mind, now: NonNullable<Mind['view']['fairs']['now']>): (typeof FAIR_SHARES)[number] {
  const { view, skill, manner } = m;
  // Production goes into soldiers first when a war is going on.
  if (m.atWar.size && m.foes.length > m.army.length) return 0;
  const left = now.until - view.turn + 1;
  const pace = (share: number) => (now.production * share * (100 + now.help)) / 10_000;
  const reaches = (goal: number) =>
    FAIR_SHARES.find(
      (share) => m.guess(now.work + pace(share) * left) >= goal * (skill.foresight ? 1.04 : 1),
    );

  const best = Math.max(0, ...now.others.map((o) => o.work));
  // What the leader may end up with, if it goes on as it has.
  const gone = view.turn - now.since;
  const toBeat = gone ? (best / gone) * (gone + left) * 1.05 : 0;
  const first = gone ? reaches(Math.max(now.marks.silver, toBeat)) : undefined;
  const tastes = (manner.tastes.culture ?? 1) + (manner.tastes.science ?? 1);
  // Half of everything is a lot to give for being first, so only those who care for glory do it.
  if (first !== undefined && (first <= 25 || (first === 50 && tastes > 2 && !m.atWar.size))) return first;
  const silver = reaches(now.marks.silver);
  if (silver !== undefined && silver <= 25) return silver;
  const bronze = reaches(now.marks.bronze);
  return bronze !== undefined && bronze <= 25 ? bronze : 0;
}
