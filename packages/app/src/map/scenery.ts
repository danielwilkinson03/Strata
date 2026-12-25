/** Works out what stands on each tile: trees, fields, mines, houses and landmarks. */
import {
  colOf,
  type DistrictId,
  disc,
  ERAS,
  neighbourIn,
  type RoleId,
  riverBetween,
  rowOf,
  type View,
  type ViewCity,
  type ViewTile,
  type WonderId,
} from '@strata/engine';
import { Color } from 'three';
import type { Sign } from './art/index.ts';
import { tilePoint } from './geometry.ts';
import { type Copy, copyOf, hasModel } from './models.ts';
import { coloursOf } from './owners.ts';
import { besideRoads, gapToRoad, roadsAcross, SIDES } from './roads.ts';

export interface Item {
  model: string;
  copy: Copy;
}
/** Models put on tiles by hand. Only the gallery does so. */
export const extras = new Map<number, string>();
/** Fields other pieces of the plan add to tiles. Reading them this way means neither has to wait. */
type AnyTile = ViewTile & { x?: number };

/** Repeatable chance, so a wood looks the same on every phone and every turn. */
function chance(seed: number): () => number {
  let a = Math.imul(seed + 1, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const inHex = (x: number, y: number, size: number): boolean =>
  Math.abs(x) <= size * 0.866 && Math.abs(x) * 0.577 + Math.abs(y) <= size;

/** Trees and stones keep this far from the middle of a road. */
const VERGE = 1.9;
/** What people built moves this far to the side of a road, and gets this much smaller. */
const ASIDE = { by: 4.3, scale: 0.62 };

/** Drops things about a tile, not too close together. `clear` keeps the middle free for whoever stands there. */
function strew(random: () => number, count: number, gap: number, clear: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let tries = 0; out.length < count && tries < count * 14; tries++) {
    const x = (random() - 0.5) * 18;
    const y = (random() - 0.5) * 20;
    if (!inHex(x, y, 9.3) || Math.hypot(x, y) < clear) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < gap)) continue;
    out.push({ x, y });
  }
  return out;
}

const WOODS: Record<string, readonly [string, number][]> = {
  broadleaf: [
    ['nature/oak', 0.55],
    ['nature/beech', 0.35],
    ['nature/pine', 0.1],
  ],
  dry: [
    ['nature/olive', 0.6],
    ['nature/oak', 0.4],
  ],
  cold: [['nature/pine', 1]],
  snowy: [['nature/snow-pine', 1]],
  jungle: [
    ['nature/jungle', 0.6],
    ['nature/palm', 0.4],
  ],
};
function pick(from: readonly [string, number][], roll: number): string {
  for (const [name, share] of from) {
    roll -= share;
    if (roll <= 0) return name;
  }
  return from[0]![0];
}

/** Building styles, by the country that builds them. Countries not listed share the first. */
const STYLE: Partial<Record<string, string>> = {
  egypt: 'desert',
  mali: 'desert',
  persia: 'desert',
  ethiopia: 'desert',
  ottomans: 'desert',
  china: 'east-asian',
  japan: 'east-asian',
  korea: 'east-asian',
  maurya: 'south-asian',
  khmer: 'south-asian',
  inca: 'mesoamerican',
  maya: 'mesoamerican',
  aztec: 'mesoamerican',
  england: 'northern',
  france: 'northern',
  russia: 'northern',
  america: 'northern',
};
export const styleOf = (civ: string | undefined): string => {
  const style = (civ && STYLE[civ]) || 'mediterranean';
  return hasModel(`cities/${style}/house-a`) ? style : 'mediterranean';
};

/** The era the calendar has reached, which everyone can see. */
export const eraByYear = (year: number): number =>
  Math.max(
    0,
    ERAS.findLastIndex((e) => e.year <= year),
  );

const AGES = [
  { from: 6, name: 'new' },
  { from: 4, name: 'steam' },
  { from: 0, name: 'old' },
] as const;
/** Districts are rebuilt as the eras pass. */
const districtModel = (id: DistrictId, era: number): string =>
  `districts/${AGES.find((a) => era >= a.from)!.name}/${id}`;

/** What to mark with a sign: a place to dig, or anything that has no model. */
export function signFor(t: ViewTile): Sign | null {
  if (t.dig) return 'dig';
  if (t.camp && !hasModel('improvements/raider-camp')) return 'camp';
  if (t.find && !hasModel('improvements/ruins')) return 'works';
  if ((t.n && !hasModel(`natural/${t.n}`)) || (t.vo && !hasModel('natural/volcano'))) return 'wonder';
  // Builders are at work in a wrecked district.
  if (t.q && (t.qw || !hasModel(districtModel(t.q, 0)))) return 'works';
  return t.i && !hasModel(`improvements/${t.i}`) ? 'works' : null;
}

/** Whether this tile has the lodge of its city's park. */
const parkLodge = (view: View, i: number): boolean => {
  const mine = (t: ViewTile | null | undefined) => !!t?.pk && t.c === view.tiles[i]!.c;
  const roomy = (t: ViewTile) => t.t !== 'mountain' && !t.n && !t.vo && t.t !== 'coast' && t.t !== 'ocean';
  return !disc(view.grid, i, 2).some((n) => n < i && mine(view.tiles[n]) && roomy(view.tiles[n]!));
};

/** `dug` is set where soldiers have finished their trenches. */
export function itemsOnTile(view: View, i: number, city: boolean, dug = false): Item[] {
  const t = view.tiles[i] as AnyTile | null;
  if (!t) return [];
  const out: Item[] = [];
  const random = chance(i * 31 + 7);
  const at = tilePoint(view.grid, i);
  const across = roadsAcross(view, i);
  const put = (model: string, x = 0, y = 0, turn = 0, scale = 1, lift = 0) => {
    if (model.startsWith('nature/') && model !== 'nature/oasis' && gapToRoad(across, x, y) < VERGE) return;
    if (hasModel(model)) out.push({ model, copy: copyOf({ x: at.x + x, y: at.y + y, turn, scale, lift }) });
  };
  const roll = random();
  const sixth = (Math.floor(roll * 6) * Math.PI) / 3;
  // What people build never turns its back on the player.
  const front = ((Math.floor(roll * 3) - 1) * Math.PI) / 3;
  const built = !!t.i || !!t.pk || !!t.q || !!t.camp || !!t.find || dug;
  if (t.n) put(`natural/${t.n}`);
  if (t.vo) put('natural/volcano', 0, 0, front * 0.4);
  const extra = extras.get(i);
  if (extra) put(extra);
  // Each river crossing belongs to one of the two tiles, so that it gets one bridge.
  for (const d of [0, 1, 2]) {
    const n = neighbourIn(view.grid, i, d);
    if (!across[d] || n === undefined || !riverBetween(view.grid, i, n, t, view.tiles[n])) continue;
    const { x, y } = SIDES[d]!;
    put(
      across[d] === 2 ? 'improvements/rail-bridge' : 'improvements/bridge',
      x / 2,
      y / 2,
      Math.atan2(-y, x),
    );
  }
  if (city) return out;
  const side = besideRoads(across);
  /** Puts something in the middle of the tile, or beside the road that runs there. */
  const place = (model: string, turn: number) =>
    side === null
      ? put(model, 0, 0, turn)
      : put(model, Math.cos(side) * ASIDE.by, -Math.sin(side) * ASIDE.by, turn, ASIDE.scale);
  if (t.f && t.f !== 'marsh' && t.f !== 'oasis' && !t.x) {
    const cold = t.t === 'tundra' || t.t === 'snow';
    const kind =
      t.f === 'rainforest'
        ? 'jungle'
        : t.t === 'snow'
          ? 'snowy'
          : cold
            ? 'cold'
            : t.t === 'plains'
              ? 'dry'
              : 'broadleaf';
    for (const p of strew(random, built ? 9 : 24, 2.15, built ? 6 : 3.0))
      put(pick(WOODS[kind]!, random()), p.x, p.y, random() * 6.28, 0.85 + random() * 0.5);
  }
  if (t.f === 'marsh')
    for (const p of strew(random, 9, 2.6, built ? 6 : 2.5))
      put('nature/reeds', p.x, p.y, random() * 6.28, 0.8 + random() * 0.5);
  if (t.f === 'oasis') {
    if (!built) place('nature/oasis', sixth);
    for (const p of strew(random, 6, 2.4, built ? 7.1 : 5))
      put('nature/palm', p.x * 0.85, p.y * 0.85, random() * 6.28, 0.8 + random() * 0.4);
  }
  if (t.pk) {
    // One lodge for visitors, on the first tile with room for it. The others get a lookout, or a sign at the foot of a peak.
    const full = !!t.n || !!t.vo || t.t === 'mountain';
    if (t.t !== 'coast' && t.t !== 'ocean') {
      if (full) put('improvements/park-sign', front * 2.4, -7.2, front * 0.3);
      else place(parkLodge(view, i) ? 'improvements/park-lodge' : 'improvements/park-lookout', front * 0.5);
    }
  }
  if (dug) put('improvements/trenches', 0, 0, sixth);
  if (t.i) place(`improvements/${t.i}`, front);
  if (t.q) {
    const by =
      side === null
        ? { x: 0, y: 0, scale: 1 }
        : { x: Math.cos(side) * 2.6, y: -Math.sin(side) * 2.6, scale: 0.72 };
    const model = districtModel(t.q, t.o === view.seat ? view.you.era : eraByYear(view.year));
    const colours = coloursOf(view, t.o ?? view.seat).map((c) => new Color(c));
    // Soot covers the colours of a wrecked one, and builders are at work on it.
    const [main, trim] = t.qw ? [new Color('#3b3632'), new Color('#57504a')] : colours;
    if (hasModel(model))
      out.push({
        model,
        copy: copyOf({
          x: at.x + by.x,
          y: at.y + by.y,
          turn: front * 0.4,
          scale: by.scale,
          main: main!,
          trim: trim!,
        }),
      });
    if (t.qw && t.t !== 'coast')
      for (const [x, y] of [
        [-3, 2.4],
        [3.2, -1.6],
      ] as const)
        put('improvements/building-site', x, y, 0.4 * x, 1.3);
  }
  if (t.w) put('improvements/building-site', 3.5, 2, 0.4);
  if (t.camp) put('improvements/raider-camp', 0, 0, front);
  if (t.find && !t.i && !t.camp) put('improvements/ruins', 0, 0, front);
  // Loose stones and single trees keep open country from looking bare.
  if (!t.f && !t.n && !built && colOf(view.grid, i) >= 0) {
    const row = rowOf(view.grid, i);
    if (t.t !== 'ocean' && t.t !== 'coast' && t.t !== 'mountain') {
      const stones = t.h ? 5 : t.t === 'desert' || t.t === 'tundra' ? 3 : 1;
      for (const p of strew(random, Math.floor(random() * (stones + 1)), 3, 4))
        put('nature/rock', p.x, p.y, random() * 6.28, 0.35 + random() * 0.6);
      if ((t.t === 'grassland' || t.t === 'plains') && random() < 0.5)
        for (const p of strew(random, 1 + Math.floor(random() * 3), 2.6, 5.2))
          put(
            t.t === 'plains' ? 'nature/olive' : (row + i) % 2 ? 'nature/oak' : 'nature/beech',
            p.x,
            p.y,
            random() * 6.28,
            0.6 + random() * 0.35,
          );
    }
  }
  return out;
}

/** The landmarks there is room for: the newest four, and always the one being filmed. */
function landmarks(all: readonly WonderId[], star: WonderId | undefined): WonderId[] {
  const shown = all.slice(-4);
  if (star && all.includes(star) && !shown.includes(star)) shown[0] = star;
  return shown;
}

/** What stands in the middle of a small town. A fort town has a hall inside its walls. */
function heartOf(role: RoleId, era: number): string | null {
  const at = {
    farming: 'improvements/farm',
    mining: 'improvements/mine',
    trade: districtModel('market', era),
    college: districtModel('campus', era),
    holy: districtModel('sanctuary', era),
    fort: null,
  }[role];
  return at && hasModel(at) ? at : null;
}

/** Streets fill from the middle outwards as a city grows. Each era builds in its own way. */
export function itemsInCity(view: View, c: ViewCity, star?: WonderId): Item[] {
  const out: Item[] = [];
  const own = c.owner === view.seat;
  // A rival's era is not public, so their cities follow the calendar instead.
  const era = own ? view.you.era : eraByYear(view.year);
  const civ = view.players.find((p) => p.seat === c.owner)?.civ;
  const style = `cities/${styleOf(civ)}`;
  const [a, b] = coloursOf(view, c.owner);
  const [main, trim] = [new Color(a), new Color(b)];
  const at = tilePoint(view.grid, c.at);
  const put = (model: string, x: number, y: number, turn: number, scale = 1) => {
    if (hasModel(model))
      out.push({ model, copy: copyOf({ x: at.x + x, y: at.y + y, turn, scale, main, trim }) });
  };
  // Buildings of a later age look like the older ones until they have models.
  const later = (model: string, x: number, y: number, scale: number) =>
    hasModel(model) ? put(model, x, y, 0, scale) : put(`${style}/house-b`, x, y, 0, scale);
  const random = chance(c.at * 17 + 3);
  put('cities/square', 0, 0, 0);
  if (c.small) {
    // A small town gathers round whatever it lives from.
    const heart = heartOf(c.small, era);
    if (heart) put(heart, 0, 0, 0, heart.startsWith('districts/') ? 0.62 : 0.7);
    else put(`${style}/grand`, 0, -0.6, 0, 0.8);
  } // The seat of government makes room for landmarks.
  else if (c.wonders?.length) put(`${style}/grand`, 0, -0.25, 0, 0.88);
  else put(`${style}/grand`, 0, -0.6, 0, Math.min(1.12, 0.86 + c.size * 0.02));
  const wonders = c.wonders ?? [];
  const spots: { x: number; y: number }[] = [];
  const ring = (count: number, r: number, from: number) => {
    for (let i = 0; i < count; i++) {
      const angle = from + (i / count) * Math.PI * 2;
      spots.push({ x: Math.cos(angle) * r * 1.02, y: Math.sin(angle) * r * 0.98 });
    }
  };
  // Houses keep clear of the workplace in the middle of a small town.
  if (!c.small || c.small === 'fort') ring(8, 4.5, 0.3);
  ring(14, 7.0, 0.1);
  ring(18, 9.1, 0.2);
  // Landmarks stand close round the middle, inside the town walls. The first takes the front, where nothing hides it.
  const kept = landmarks(wonders, star).map((w, i) => {
    const place = [
      { x: 0, y: 4.55 },
      { x: -4.75, y: 0 },
      { x: 4.75, y: 0 },
      { x: 0, y: -4.9 },
    ][i]!;
    put(hasModel(`wonders/${w}`) ? `wonders/${w}` : `${style}/grand`, place.x, place.y, 0, 0.85);
    return place;
  });
  const walls = c.small === 'fort' || !!c.own?.buildings.some((x) => /wall|castle|ostrog/.test(x));
  const ringed = walls && (era < 5 || c.small === 'fort');
  if (ringed) put('cities/walls', 0, 0, 0);
  const count = Math.min(spots.length, 5 + Math.round(c.size * (c.small ? 1 : 1.9)));
  spots.slice(0, count).forEach((s, i) => {
    if (kept.some((k) => Math.abs(k.x - s.x) < 3.6 && Math.abs(k.y - s.y) < 3.5)) return;
    if (ringed && Math.hypot(s.x, s.y) > 8.2) return;
    const x = s.x + (random() - 0.5) * 0.7;
    const y = s.y + (random() - 0.5) * 0.7;
    const roll = random();
    const facing = Math.round((Math.atan2(-x, -y) + (random() - 0.5) * 0.4) / 0.3) * 0.3;
    const scale = 0.86 + roll * 0.3;
    // Old quarters stay while newer districts replace some of them.
    // A small town keeps its old houses.
    const modern = c.small ? 1 : random();
    if (era >= 8 && modern < 0.6)
      later(roll < 0.5 ? 'cities/future/tower-a' : 'cities/future/tower-b', x, y, scale);
    else if (era >= 7 && modern < 0.6)
      later(i < 10 ? 'cities/modern/tower-a' : 'cities/modern/block-a', x, y, scale);
    else if (era >= 5 && modern < 0.6)
      later(
        i < 5 ? 'cities/modern/tower-b' : roll < 0.5 ? 'cities/modern/block-a' : 'cities/modern/block-b',
        x,
        y,
        scale,
      );
    else if (era >= 4 && modern < 0.35)
      later(roll < 0.4 ? 'cities/industrial/factory' : 'cities/industrial/terrace', x, y, scale);
    else
      put(
        roll < 0.4 ? `${style}/house-a` : roll < 0.75 ? `${style}/house-b` : `${style}/house-c`,
        x,
        y,
        facing,
        scale,
      );
  });
  return out;
}
