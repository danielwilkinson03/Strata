/** What to study next: what a discovery opens up for this country, and where it leads. */
import { BUILDING_IDS, BUILDINGS, type BuildingId, isBuildingOf } from '../content/buildings.ts';
import { DISTRICT_IDS, type DistrictId, districtDef } from '../content/districts.ts';
import { GOVERNMENT_IDS, GOVERNMENTS, type GovernmentId } from '../content/governments.ts';
import { PARK_TECH } from '../content/parks.ts';
import { POLICIES, POLICY_IDS, type PolicyId } from '../content/policies.ts';
import { TECH_IDS, type TechId, techDef } from '../content/techs.ts';
import {
  IMPROVEMENTS,
  type ImprovementId,
  resourceDef,
  YIELD_KEYS,
  type Yields,
} from '../content/terrain.ts';
import { isUnitOf, UNIT_IDS, UNITS, type UnitTypeId } from '../content/units.ts';
import { WONDER_IDS, WONDERS, type WonderId } from '../content/wonders.ts';
import { DIG_TECH } from '../society.ts';
import { needsOf, type Tree } from '../techtree.ts';
import { RENOWN_TECH, RENOWN_WIN_TECH } from '../victory.ts';
import { worth } from './cities.ts';
import type { Mind } from './mind.ts';
import { countryValues } from './society.ts';

/** What each technology leads to. The ordinary tree is worked out only once. */
const leadsTo = (tree: Tree) =>
  new Map<TechId, TechId[]>(TECH_IDS.map((t) => [t, TECH_IDS.filter((x) => needsOf(x, tree).includes(t))]));
const USUAL = leadsTo(null);
const SOLDIERS = UNIT_IDS.filter((u) => UNITS[u].kind === 'military' && !UNITS[u].nuke);
const punch = (id: (typeof UNIT_IDS)[number]): number =>
  Math.max(UNITS[id].strength, UNITS[id].ranged?.strength ?? 0);

/** What makes a technology worth knowing. */
export type TechUse =
  | { for: 'building'; id: BuildingId }
  | { for: 'district'; id: DistrictId }
  | { for: 'wonder'; id: WonderId }
  | { for: 'soldier'; id: UnitTypeId }
  /** Land that waits for this improvement, or that already has it and gives more. */
  | { for: 'land' | 'better-land'; id: ImprovementId; tiles: number }
  | { for: 'policy'; id: PolicyId }
  | { for: 'government'; id: GovernmentId }
  | { for: 'digging' | 'renown' | 'parks' | 'sailing' | 'trade' };

/**
 * Rough value of knowing this, in points of yield a turn across the country. `note` is told of each use and
 * its part in that.
 */
export function techWorth(
  m: Mind,
  tech: TechId,
  price: ReturnType<typeof countryValues>,
  note?: (use: TechUse, value: number) => void,
): number {
  const { view, manner } = m;
  const { civ } = view.players[view.seat]!;
  const era = techDef(tech).era;
  const cities = Math.max(1, m.myCities.length);
  // Everything costs more in later eras and gives more, so values are compared within the bot's own era.
  const scale = 1 + view.you.era * 0.8;
  let v = 0;
  const add = (use: TechUse, value: number) => {
    v += value;
    note?.(use, value);
  };
  for (const id of BUILDING_IDS) {
    const b = BUILDINGS[id];
    if (b.tech !== tech || !isBuildingOf(civ, id) || (b.climate && !view.climate)) continue;
    const percent: Partial<Yields> = {};
    for (const k of YIELD_KEYS)
      if (b.percent?.[k]) percent[k] = (b.percent[k]! / 100) * (5 + view.you.era * 6);
    const share = b.coastal ? 0.5 : 1;
    add(
      { for: 'building', id },
      (worth(m, b.yields) +
        worth(m, percent) +
        (b.happiness ?? 0) * 5 +
        (b.routes ?? 0) * 6 * manner.trade +
        (b.defence ?? 0) * 0.12 * manner.defence +
        // One station serves several cities.
        (view.climate ? (b.power ?? 0) * 0.5 : 0) -
        b.upkeep) *
        share *
        cities,
    );
  }
  for (const id of DISTRICT_IDS) {
    const d = districtDef(id);
    if (d.tech !== tech) continue;
    const g = d.gains;
    // A usual place adds a point or two, and buildings add more later on.
    const place = d.main === 'faith' || d.main === 'defence' ? 1 : worth(m, { [d.main]: 1.5 });
    add(
      { for: 'district', id },
      (worth(m, g) + place + (g.happiness ?? 0) * 5 + (g.faith ?? 0) - d.upkeep) *
        (d.water ? 0.5 : 1) *
        cities *
        0.7,
    );
  }
  for (const id of WONDER_IDS)
    if (WONDERS[id].tech === tech) add({ for: 'wonder', id }, 7 * manner.wonders * scale);
  const best = Math.max(0, ...SOLDIERS.filter((u) => isUnitOf(civ, u) && known(m, UNITS[u].tech)).map(punch));
  for (const id of SOLDIERS) {
    if (UNITS[id].tech !== tech || !isUnitOf(civ, id)) continue;
    const gain = punch(id) / Math.max(10, best) - 1;
    const { resource, domain } = UNITS[id];
    const usable = resource && !view.you.supply[resource]?.have ? 0.3 : 1;
    const need = m.atWar.size ? 2 : 1;
    add(
      { for: 'soldier', id },
      Math.max(0.1, gain) * 9 * manner.army * need * usable * (domain === 'land' ? 1 : 0.35) * scale,
    );
  }
  for (const what of Object.keys(IMPROVEMENTS) as ImprovementId[]) {
    const def = IMPROVEMENTS[what];
    const spots = (tests: 'waiting' | 'built') =>
      view.tiles.filter(
        (t) =>
          t?.o === view.seat &&
          (tests === 'built' ? t.i === what : !t.i && !!t.r && resourceDef(t.r).improvement === what),
      ).length;
    // A fort is no reason to study anything.
    if (def.tech === tech && what !== 'fort') {
      const tiles = spots('waiting');
      add({ for: 'land', id: what, tiles }, 2 + tiles * 6);
    }
    if (def.later?.tech === tech) {
      const tiles = spots('built');
      add({ for: 'better-land', id: what, tiles }, tiles * worth(m, def.later.yields) * 0.6);
    }
  }
  // Culture learns only some policies, and only a few are in force at once.
  for (const id of POLICY_IDS)
    if (POLICIES[id].tech === tech) add({ for: 'policy', id }, price(POLICIES[id].effects) * 0.25);
  for (const id of GOVERNMENT_IDS) {
    const g = GOVERNMENTS[id];
    if (g.tech !== tech) continue;
    const now = GOVERNMENTS[view.you.society.government];
    const more = Math.max(0, g.slots - now.slots);
    add(
      { for: 'government', id },
      Math.max(0, price(g.effects) - price(now.effects, true)) * 0.7 + more * cities * 3,
    );
  }
  if (tech === DIG_TECH) add({ for: 'digging' }, 6 * scale);
  if (tech === RENOWN_TECH) add({ for: 'renown' }, 6 * scale);
  if (tech === PARK_TECH) add({ for: 'parks' }, 6 * scale);
  // The last step of a culture victory, for a country that is already admired abroad.
  if (tech === RENOWN_WIN_TECH && view.wins.includes('culture'))
    add({ for: 'renown' }, (view.players[view.seat]!.race?.favourites ?? 0) * 12 * scale);
  if (tech === 'sailing') add({ for: 'sailing' }, 5);
  if (tech === 'currency' || tech === 'compass' || tech === 'economics')
    add({ for: 'trade' }, 6 * manner.trade * scale);
  // Every discovery adds to the score, and older ones are cheap.
  return (v + 4) * (era < view.you.era ? 1.15 : 1);
}
const known = (m: Mind, tech: TechId | undefined): boolean => !tech || m.view.you.techs.includes(tech);

/** What could be studied now, best first. `next` is what makes it worth it if that is mostly where it leads. */
export function rankResearch(m: Mind): { tech: TechId; v: number; next: TechId | undefined }[] {
  const { you } = m.view;
  const price = countryValues(m);
  const memo = new Map<TechId, number>();
  const later = m.view.tree ? leadsTo(m.view.tree) : USUAL;
  const own = (t: TechId): number => {
    const v = memo.get(t) ?? techWorth(m, t, price);
    memo.set(t, v);
    return v;
  };
  const value = (t: TechId, depth: number): number => {
    if (!depth || !m.skill.foresight) return own(t);
    return own(t) + 0.45 * Math.max(0, ...ahead(t).map((x) => value(x, depth - 1)));
  };
  const ahead = (t: TechId) => later.get(t)!.filter((x) => !known(m, x));
  return you.choices
    .map(({ tech, cost }) => {
      const all = value(tech, 2);
      return {
        tech,
        v: m.guess(all) / Math.max(1, cost - (you.progress[tech] ?? 0)),
        next:
          all > own(tech) * 2
            ? ahead(tech)
                .map((x) => ({ x, v: value(x, 1) }))
                .sort((a, b) => b.v - a.v)[0]?.x
            : undefined,
      };
    })
    .sort((a, b) => b.v - a.v);
}

export function chooseResearch(m: Mind): void {
  const { you } = m.view;
  if (you.research || !you.choices.length) return;
  m.add({ type: 'research', tech: rankResearch(m)[0]!.tech });
}
