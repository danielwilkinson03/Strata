/** Strategic resources: what a country's mines and pastures can support, and what its units use. */
import { IMPROVEMENTS, type ResourceId, resourceDef } from './content/terrain.ts';
import { UNITS, type UnitTypeId } from './content/units.ts';
import type { City, GameState, Unit } from './types.ts';

/** Units that one improved source can keep going. */
export const UNITS_PER_SOURCE = 3;

export type Supply = Partial<Record<ResourceId, { have: number; used: number }>>;

/** A source counts once the land is owned and has the right improvement, or has a city on it. */
export function supplyOf(state: GameState, seat: number): Supply {
  const out: Supply = {};
  const techs = state.players[seat]?.techs ?? [];
  const entry = (r: ResourceId) => {
    out[r] ??= { have: 0, used: 0 };
    return out[r];
  };
  const cityTiles = new Set(Object.values(state.cities).map((c) => c.at));
  state.tiles.forEach((t, i) => {
    if (t.o !== seat || !t.r) return;
    const def = resourceDef(t.r);
    if (def.kind !== 'strategic' || (def.revealedBy && !techs.includes(def.revealedBy))) return;
    const worked = t.i !== undefined && t.i === def.improvement && !!IMPROVEMENTS[t.i];
    if (worked || cityTiles.has(i)) entry(t.r).have += UNITS_PER_SOURCE;
  });
  for (const u of Object.values(state.units)) {
    const { resource } = UNITS[u.type];
    if (u.owner === seat && resource) entry(resource).used += 1;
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
  // Raiders and independent towns have no economy to run short.
  if (!resource || !state.players[u.owner]) return false;
  const s = supplyOf(state, u.owner)[resource];
  return !!s && s.used > s.have;
}
