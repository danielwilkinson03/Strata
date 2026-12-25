/** What a bot wants from the World Council's rules, and when it joins others against a threat. */
import { MOODS } from '../cities.ts';
import { LAW_NUMBERS, type LawId } from '../content/laws.ts';
import { resourceDef } from '../content/terrain.ts';
import { UNITS } from '../content/units.ts';
import { parseVow } from '../content/vows.ts';
import { distance } from '../hex.ts';
import { lawOn, lawScale } from '../laws.ts';
import type { ViewCoalition, ViewPlayer } from '../types.ts';
import { powerOfUnit } from './army.ts';
import { dislikes, nearlyWon } from './deals.ts';
import { rivalPower } from './diplomacy.ts';
import type { Mind } from './mind.ts';

/** Whether shorter working days would put a city in a better mood. */
const touched = (total: number): boolean =>
  Object.values(MOODS).some(({ from }) => total < from && total + LAW_NUMBERS.happiness >= from);

/** What a law is worth to this country in gold a turn, while it is in force. */
function worthOf(m: Mind, law: LawId): number {
  const { view, manner } = m;
  const { you } = view;
  const cities = m.myCities.length;
  const scale = lawScale(view);
  const N = LAW_NUMBERS;
  switch (law) {
    case 'free-trade': {
      const abroad = m.myCities.flatMap((c) => {
        const end = view.cities.find((o) => o.id === c.own!.route);
        return end && !end.own ? [(3 + end.size * 0.45) * (1 + you.era * 0.15)] : [];
      });
      // Rivals gain from it as well, so only those who trade more than most are really better off.
      return abroad.reduce((a, b) => a + b, 0) * (N.trade / 100) - 3 * scale * 0.5;
    }
    case 'luxury-tax': {
      const kinds = Object.entries(you.sources).filter(
        ([r, n]) => n > 0 && resourceDef(r as keyof typeof you.sources).kind === 'luxury',
      ).length;
      return cities * N.luxuryCulture * 0.8 - kinds * N.luxuryTax * scale - 2;
    }
    case 'arms-limits': {
      // Half as much again for every soldier, so whoever has the larger army pays more.
      const soldiers = m.army.length + m.ships.length + m.planes.length;
      const usual = 4 + cities * 1.5;
      return (usual - soldiers) * (1 + you.era * 0.5) * 0.4 - (manner.war - 1) * 8;
    }
    case 'free-towns':
      return view.towns.filter((t) => t.ally === view.seat).length * 5 * scale - (manner.war - 1) * 10 + 2;
    case 'relief': {
      const hungry = m.myCities.filter((c) => c.own!.surplus < 0).length;
      return hungry * 4 * scale + m.atWar.size * 4 * scale - N.reliefDues * scale;
    }
    case 'work-hours': {
      const sad = m.myCities.filter((c) => touched(c.own!.happiness.total)).length;
      const made = m.myCities.reduce((sum, c) => sum + c.own!.yields.production, 0);
      return sad * 3 * scale - (made * N.production) / 100;
    }
    case 'heritage': {
      const mine = m.myCities.reduce((sum, c) => sum + (c.wonders?.length ?? 0), 0);
      const all = view.wonders.length;
      // An average share of all wonders is no gain, because the others get as much.
      return (mine - all / 5) * (N.wonderCulture * 0.8 + N.wonderGold);
    }
    case 'open-science': {
      // It matters most to whoever makes the least.
      const share = (N.scienceGift * scale) / Math.max(10, you.income.science);
      return N.scienceGift * scale * Math.min(1.2, share * 3) - N.scienceDues * scale;
    }
    case 'carbon-tax': {
      const part = view.climate?.shares.find((s) => s.seat === view.seat)?.now ?? 0;
      if (!part) return view.climate ? 3 * scale : 0;
      // Whoever gives off more than a fifth of it all pays for the others.
      const all = (Math.max(0, you.carbon.net) * 100) / part;
      return ((all * N.carbon) / 5) * (1 - part / 20) * scale + 1;
    }
    case 'no-nukes': {
      const own = m.planes.filter((u) => UNITS[u.type].nuke).length;
      return 12 - own * 15 - (manner.war - 1) * 12;
    }
  }
}

/** How much a bot wants a proposal to pass, in gold a turn. Below zero, it would rather keep things as they are. */
export const wish = (m: Mind, law: LawId): number => worthOf(m, law) * (lawOn(m.view, law) ? -1 : 1);

/** What this country has promised to others, also in deals it has just accepted. */
export const promised = (m: Mind) =>
  [...m.view.players.flatMap((p) => (p.vows ?? []).filter((v) => v.mine).map((v) => v.what)), ...m.sold].map(
    parseVow,
  );

export function voteOnLaws(m: Mind): void {
  const { agenda } = m.view.laws;
  if (agenda?.turn !== m.view.turn) return;
  const word = promised(m);
  for (const law of agenda.laws) {
    // Not voting keeps a promise by itself.
    if (word.some((v) => v.law === law)) continue;
    const want = m.guess(wish(m, law));
    if (Math.abs(want) > 1) m.add({ type: 'law-vote', law, yes: want > 0 });
  }
}

/** The coalition this country is in against another, once it has formed. */
export const sworn = (m: Mind, seat: number): ViewCoalition | undefined =>
  m.view.coalitions.find((c) => c.against === seat && c.formed && c.members.includes(m.view.seat));

/** Signs up against a threat, if there is a fair chance and no friendship in the way. */
export function answerCalls(m: Mind): void {
  const { view, rng, manner } = m;
  for (const c of view.coalitions) {
    if (!c.open || c.members.includes(view.seat)) continue;
    const p = view.players[c.against]!;
    if (rng() < eager(m, c, p) * manner.war ** 0.3)
      m.add({ type: 'coalition', against: c.against, on: true });
  }
}

function eager(m: Mind, c: ViewCoalition, p: ViewPlayer): number {
  // Those already at war have only something to gain.
  if (p.atWar) return 0.9;
  if (p.vows?.some((v) => v.mine && v.what === 'no-war')) return 0;
  const power = m.army.reduce((sum, u) => sum + powerOfUnit(u), 0);
  const theirs = Math.max(1, rivalPower(m, c.against));
  const friends = c.members.length + c.others;
  // Everyone carries part of the war, so half a match for the threat is enough.
  if (power * (1 + friends * 0.6) < theirs * 0.8) return 0;
  const near = m.view.cities.some(
    (o) => o.owner === c.against && m.myCities.some((h) => distance(m.view.grid, h.at, o.at) <= 14),
  );
  // Far away it is somebody else's trouble, and one war at a time is plenty.
  let chance = near ? 0.35 : 0.06;
  if (m.atWar.size) chance *= 0.4;
  if (p.pacts?.length) chance *= 0.4;
  if (dislikes(m, p)) chance *= 1.5;
  if (nearlyWon(m, p)) chance *= 2;
  if (friends) chance *= 1.4;
  return chance;
}
