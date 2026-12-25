/** Strategic resources: what a country's mines and pastures can support, and what its units use. */
import { type ResourceId, resourceDef } from './content/terrain.ts';
import { UNITS, type UnitTypeId } from './content/units.ts';
import type { Flow } from './diplomacy.ts';
import type { City, GameState, Unit } from './types.ts';
import { isSeat } from './world/owners.ts';

/** Units that one improved source can keep going. */
export const UNITS_PER_SOURCE = 3;

export type Supply = Partial<Record<ResourceId, { have: number; used: number }>>;

export type Sources = Partial<Record<ResourceId, number>>;

/**
 * Luxury and strategic sources on a country's own land. One counts once it has the right improvement. Some,
 * such as pearls, need none. A city or district also works whatever strategic resource it stands on.
 */
export function ownSources(state: GameState, seat: number): Sources {
  const out: Sources = {};
  const techs = state.players[seat]?.techs ?? [];
  const cityTiles = new Set(Object.values(state.cities).map((c) => c.at));
  state.tiles.forEach((t, i) => {
    if (t.o !== seat || !t.r) return;
    const def = resourceDef(t.r);
    if (def.revealedBy && !techs.includes(def.revealedBy)) return;
    const counts =
      def.kind === 'strategic'
        ? (t.i !== undefined && t.i === def.improvement) || cityTiles.has(i) || (!!t.q && !t.fl)
        : def.kind === 'luxury' && t.i === def.improvement;
    if (counts) out[t.r] = (out[t.r] ?? 0) + 1;
  });
  return out;
}

/** What a country could still send abroad. What it receives itself cannot be passed on. */
export function goodsOf(state: GameState, seat: number): Sources {
  const out = ownSources(state, seat);
  for (const f of state.flows) if (f.from === seat && f.resource && out[f.resource]) out[f.resource]! -= 1;
  return out;
}

/** Deals come before loans to independent towns, so a favour never makes a country break its word. */
export const loansLast = (flows: readonly Flow[]): Flow[] => [
  ...flows.filter((f) => isSeat(f.to)),
  ...flows.filter((f) => !isSeat(f.to)),
];

/** What is left after sending sources abroad and receiving them. Nobody can send on what they do not have. */
export function sourcesOf(state: GameState, seat: number): Sources {
  const out = ownSources(state, seat);
  const goods = loansLast(state.flows.filter((f) => f.resource));
  if (!goods.some((f) => f.from === seat || f.to === seat)) return out;
  const left = new Map<number, Sources>();
  for (const { from, to, resource } of goods) {
    if (!left.has(from)) left.set(from, ownSources(state, from));
    const theirs = left.get(from)!;
    if (!theirs[resource!]) continue;
    theirs[resource!]! -= 1;
    if (from === seat) out[resource!]! -= 1;
    else if (to === seat) out[resource!] = (out[resource!] ?? 0) + 1;
  }
  return out;
}

/** What a country's strategic sources can support, and what its units use. */
export function supplyOf(state: GameState, seat: number): Supply {
  const out: Supply = {};
  const entry = (r: ResourceId) => {
    out[r] ??= { have: 0, used: 0 };
    return out[r];
  };
  for (const [r, n] of Object.entries(sourcesOf(state, seat)) as [ResourceId, number][])
    if (resourceDef(r).kind === 'strategic') entry(r).have = n * UNITS_PER_SOURCE;
  for (const u of Object.values(state.units)) {
    const { resource } = UNITS[u.type];
    if (u.owner === seat && resource && u.until === undefined) entry(resource).used += 1;
  }
  return out;
}

const makingUnit = (c: City): UnitTypeId | null =>
  c.making?.startsWith('unit:') ? (c.making.slice(5) as UnitTypeId) : null;

/** Whether a country could support one more unit of this type, counting those its other cities are making. */
export function canSupply(state: GameState, city: City, type: UnitTypeId, supply: Supply): boolean {
  const { resource } = UNITS[type];
  if (!resource) return true;
  const s = supply[resource];
  if (!s || s.used >= s.have) return false;
  // Asked for every unit in every city, so this is a plain loop.
  let coming = 0;
  for (const id in state.cities) {
    const c = state.cities[id]!;
    if (c.owner !== city.owner || c.id === city.id) continue;
    const unit = makingUnit(c);
    if (unit && UNITS[unit].resource === resource) coming++;
  }
  return s.used + coming < s.have;
}

/** Whether this unit's country no longer has enough of what it runs on. */
export function isShort(state: GameState, u: Unit): boolean {
  const { resource } = UNITS[u.type];
  // Raiders and independent towns have no economy to run short, and hired soldiers bring what they need.
  if (!resource || u.until !== undefined || !state.players[u.owner]) return false;
  const s = supplyOf(state, u.owner)[resource];
  return !!s && s.used > s.have;
}
