/** Map views: what to colour when the player asks to see one thing, worked out only from what they know. */
import {
  CITY_SPACING,
  type DistrictId,
  disc,
  distance,
  enemiesOf,
  holdsSea,
  hostOf,
  lowAt,
  parkAt,
  parkPlots,
  plotsFor,
  rangeOf,
  resourceDef,
  SEA_STEPS,
  siteValues,
  tradePartners,
  UNITS,
  type View,
  type ViewCity,
  type Yields,
} from '@strata/engine';
import { paidCamps, threatened } from './reach.ts';

export const LENS_IDS = ['resources', 'sites', 'danger', 'trade', 'sea'] as const;
export type LensId = (typeof LENS_IDS)[number];
/** Each colour on the map. The lightness differs too, and signs repeat what matters most. */
export const SHADES = {
  food: '#7ddb63',
  luxury: '#d98bff',
  strategic: '#ff9d3c',
  best: '#ffe45c',
  good: '#35c9a5',
  fair: '#2f7fd6',
  risk: '#ffb03a',
  peril: '#ff5a3c',
  deadly: '#c4123f',
  route: '#ffd44a',
  open: '#4fc3ff',
  partner: '#8ee06a',
  water: '#3f7bff',
} as const;
export type Shade = keyof typeof SHADES;
export const SHADE_IDS = Object.keys(SHADES) as Shade[];

export interface Lens {
  id: LensId | 'district' | 'park';
  tiles: ReadonlyMap<number, Shade>;
  /** Small signs over tiles. */
  labels: readonly { at: number; text: string }[];
  /** A city whose name would cover them. */
  unnamed?: string;
  /** Ways from one tile to another: running, or only a suggestion. */
  lines: readonly { from: number; to: number; running: boolean }[];
  /** What each colour in this view means. */
  key: readonly { shade: Shade; name: string }[];
  /** Said when there is nothing to show. */
  empty: string;
}

type Drawn = Pick<Lens, 'tiles'> & Partial<Pick<Lens, 'labels' | 'lines'>>;

function resources(view: View): Drawn {
  const cities = new Set(view.cities.map((c) => c.at));
  const tiles = new Map<number, Shade>();
  const labels: { at: number; text: string }[] = [];
  view.tiles.forEach((t, at) => {
    if (!t?.r) return;
    const { kind, improvement } = resourceDef(t.r);
    tiles.set(at, kind);
    if (t.o !== view.seat) return;
    // Some, such as pearls and fish, need no improvement.
    const used = !improvement || t.i === improvement;
    if (used || (kind === 'strategic' && cities.has(at))) labels.push({ at, text: '✓' });
  });
  return { tiles, labels };
}

/** How many of the very best places get a star. */
const MOST_STARS = 12;
/** Land worth less than this is left blank, as bots also leave it. */
const FAIR = 20;
function sites(view: View): Drawn {
  const all = [...siteValues(view)].filter(([, v]) => v > FAIR).sort((a, b) => b[1] - a[1]);
  // Measured against the best land known, leaving out the odd freak.
  const top = all[Math.floor(all.length * 0.02)]?.[1] ?? 0;
  const span = Math.max(1, top - FAIR);
  const tiles = new Map<number, Shade>(
    all.map(([at, v]) => {
      const share = (v - FAIR) / span;
      return [at, share > 0.8 ? 'best' : share > 0.5 ? 'good' : 'fair'];
    }),
  );
  const stars: number[] = [];
  for (const [at] of all) {
    if (stars.length >= MOST_STARS || tiles.get(at) !== 'best') break;
    // Two cities cannot stand closer than this, so one star is enough for the whole area.
    if (stars.every((s) => distance(view.grid, s, at) >= CITY_SPACING)) stars.push(at);
  }
  return { tiles, labels: stars.map((at) => ({ at, text: '★' })) };
}

/** How near a raider camp its raiders are to be expected. */
const CAMP_REACH = 3;
function danger(view: View): Drawn {
  const count = new Map<number, number>();
  const add = (tiles: Iterable<number>) => {
    for (const i of new Set(tiles)) if (view.tiles[i]) count.set(i, (count.get(i) ?? 0) + 1);
  };
  const enemies = enemiesOf(view);
  // Raiders who took this player's money leave it alone.
  const paid = paidCamps(view);
  for (const u of view.units) {
    const { kind, domain, nuke } = UNITS[u.type];
    if (!enemies.has(u.owner) || kind !== 'military' || nuke || u.truce) continue;
    const range = rangeOf(u);
    add([
      u.at,
      ...(domain === 'air' ? [] : threatened(view, u)),
      ...(range ? disc(view.grid, u.at, range) : []),
    ]);
  }
  view.tiles.forEach((t, i) => {
    if (t?.camp && !paid.has(i)) add(disc(view.grid, i, CAMP_REACH));
  });
  const tiles = new Map<number, Shade>();
  for (const [at, n] of count) tiles.set(at, n > 2 ? 'deadly' : n > 1 ? 'peril' : 'risk');
  const labels: { at: number; text: string }[] = [];
  view.tiles.forEach((t, at) => {
    if (!t?.x) return;
    tiles.set(at, 'deadly');
    labels.push({ at, text: '☢' });
  });
  // What stands in reach of an enemy matters most, so that gets a sign.
  const mine = new Set([
    ...view.units.filter((u) => u.owner === view.seat).map((u) => u.at),
    ...view.cities.filter((c) => c.own).map((c) => c.at),
  ]);
  for (const at of mine) if (tiles.has(at) && !view.tiles[at]?.x) labels.push({ at, text: '!' });
  return { tiles, labels };
}

const worth = (y: Partial<Yields>): number => Object.values(y).reduce((a, b) => a + b, 0);
function trade(view: View): Drawn {
  const tiles = new Map<number, Shade>();
  const lines: { from: number; to: number; running: boolean }[] = [];
  const labels = new Map<number, string>();
  const around = (c: ViewCity, shade: Shade) => {
    for (const i of disc(view.grid, c.at, 1)) if (view.tiles[i] && !tiles.has(i)) tiles.set(i, shade);
  };
  const { used, limit } = view.you.routes;
  const mine = view.cities.filter((c) => c.own);
  const partners = new Map<string, ViewCity>();
  const sends: ViewCity[] = [];
  const waits: ViewCity[] = [];
  for (const from of mine) {
    const options = tradePartners(view, from);
    const chosen = options.find((o) => o.city.id === from.own!.trade);
    if (chosen) {
      sends.push(from);
      partners.set(chosen.city.id, chosen.city);
      lines.push({ from: from.at, to: chosen.city.at, running: true });
      continue;
    }
    if (used >= limit || !options.length) continue;
    waits.push(from);
    for (const o of options) partners.set(o.city.id, o.city);
    const best = options.reduce((a, b) => (worth(b.yields) > worth(a.yields) ? b : a));
    lines.push({ from: from.at, to: best.city.at, running: false });
    labels.set(from.at, `+${Math.round(worth(best.yields))}`);
  }
  for (const c of sends) around(c, 'route');
  for (const c of waits) around(c, 'open');
  // A city of one's own that also sends a route keeps the colour for that.
  for (const c of partners.values()) around(c, 'partner');
  return { tiles, lines, labels: [...labels].map(([at, text]) => ({ at, text })) };
}

/** Low land by the step of the sea that takes it. Whether Sea Walls protect it is only known at home. */
function sea(view: View): Drawn {
  const tiles = new Map<number, Shade>();
  if (!view.climate) return { tiles };
  const walled = new Set(view.cities.flatMap((c) => (c.own && holdsSea(c.own) ? [c.id] : [])));
  const centres = new Set(view.cities.map((c) => c.at));
  const labels: { at: number; text: string }[] = [];
  view.tiles.forEach((t, at) => {
    if (!t || centres.has(at)) return;
    if (t.fl) tiles.set(at, 'water');
    else {
      const step = lowAt(view, at);
      if (!step) return;
      if (t.c && walled.has(t.c)) labels.push({ at, text: '✓' });
      else tiles.set(at, step === 1 ? 'deadly' : step === 2 ? 'peril' : 'risk');
    }
  });
  return { tiles, labels };
}

const LENSES: Record<LensId, { draw: (view: View) => Drawn; key: Lens['key']; empty: string }> = {
  resources: {
    draw: resources,
    key: [
      { shade: 'food', name: 'Food' },
      { shade: 'luxury', name: 'Luxury' },
      { shade: 'strategic', name: 'Strategic' },
    ],
    empty: 'You have not found any resources yet.',
  },
  sites: {
    draw: sites,
    key: [
      { shade: 'best', name: 'Best' },
      { shade: 'good', name: 'Good' },
      { shade: 'fair', name: 'Fair' },
    ],
    empty: 'You know of no free land that is good enough for a city.',
  },
  danger: {
    draw: danger,
    key: [
      { shade: 'risk', name: 'One enemy' },
      { shade: 'peril', name: 'Two' },
      { shade: 'deadly', name: 'More, or fallout' },
    ],
    empty: 'No enemy in sight can strike anywhere next turn.',
  },
  trade: {
    draw: trade,
    key: [
      { shade: 'route', name: 'Sends a route' },
      { shade: 'open', name: 'Could send one' },
      { shade: 'partner', name: 'Partner' },
    ],
    empty: 'None of your cities can send a trade route now.',
  },
  sea: {
    draw: sea,
    key: [
      { shade: 'water', name: 'Flooded' },
      { shade: 'deadly', name: `+${SEA_STEPS[0]} °C` },
      { shade: 'peril', name: `+${SEA_STEPS[1]} °C` },
      { shade: 'risk', name: `+${SEA_STEPS[2]} °C` },
    ],
    empty: 'You know of no low land beside the sea.',
  },
};

/** Where a city's next district could stand, what each place adds, and the one chosen. */
export function plotLens(view: View, city: ViewCity, id: DistrictId, chosen: number | undefined): Lens {
  const plots = plotsFor(view, hostOf(city), id, view.you.techs);
  const top = Math.max(1, ...plots.map((p) => p.bonus));
  return {
    id: 'district',
    tiles: new Map(
      plots.map((p) => [p.at, p.at === chosen ? 'best' : p.bonus >= top * 0.6 ? 'good' : 'fair']),
    ),
    labels: plots.map((p) => ({
      at: p.at,
      text: `${p.at === chosen ? '★ ' : ''}${p.bonus ? '+' : ''}${p.bonus}`,
    })),
    unnamed: city.id,
    lines: [],
    key: [],
    empty: '',
  };
}

/** Where a city's national park could be, how beautiful each would be, and all the land of the one chosen. */
export function parkLens(view: View, city: ViewCity, chosen: number | undefined): Lens {
  const { techs } = view.you;
  const plots = parkPlots(view, city, techs);
  const top = Math.max(1, ...plots.map((p) => p.beauty));
  const tiles = new Map<number, Shade>(plots.map((p) => [p.at, p.beauty >= top * 0.6 ? 'good' : 'fair']));
  const taken = chosen === undefined ? null : parkAt(view, city, chosen, techs);
  for (const i of taken ?? []) tiles.set(i, 'best');
  return {
    id: 'park',
    tiles,
    labels: plots.map((p) => ({ at: p.at, text: `${p.at === chosen ? '★ ' : ''}${p.beauty}` })),
    unnamed: city.id,
    lines: [],
    key: [],
    empty: '',
  };
}

export function lensOf(view: View, id: LensId): Lens & { id: LensId } {
  const { draw, key, empty } = LENSES[id];
  return { id, key, empty, labels: [], lines: [], ...draw(view) };
}
