/**
 * Development only: shows the map of a bot match without playing it, and any model on it.
 * Open /gallery.html?turn=60&seat=0&zoom=1. art/README.md lists what else can go in the address.
 */
import {
  createMatch,
  DISASTERS,
  DISTRICT_IDS,
  type DisasterKind,
  disc,
  distance,
  neighbourIn,
  neighbours,
  nextStep,
  runStep,
  seededRng,
  type View,
  viewFor,
} from '@strata/engine';
import { type MapQuality, MapView } from './MapView.ts';
import { modelNames } from './models.ts';
import { extras } from './scenery.ts';

const params = new URLSearchParams(location.search);
const num = (key: string, or: number) => Number(params.get(key) ?? or);
const seat = num('seat', 0);
const rng = seededRng(num('seed', 12));
const state = createMatch({ speed: 'standard', seats: [] }, rng);
while (state.turn < num('turn', 60)) runStep(state, nextStep(state)!, rng);
if (params.has('all'))
  for (const p of state.players)
    if (p.seat !== seat)
      state.players[seat]!.known = p.known.map((k, i) => k || state.players[seat]!.known[i]!);

const view: View = viewFor(state, seat);
const home = view.cities.find((c) => c.own) ?? view.cities[0]!;
if (params.has('rivers'))
  view.tiles.forEach((t, i) => {
    if (t && i % 9 < 3) Object.assign(t, { rv: 3 });
  });
const at = num('at', home.at);
const land = view.tiles
  .map((t, i) => ({ t, i }))
  .filter(({ t, i }) => t && !['ocean', 'coast', 'mountain'].includes(t.t) && i !== home.at)
  .sort((a, b) => distance(view.grid, a.i, at) - distance(view.grid, b.i, at));

// Puts one of everything round the city, to see new models without waiting for a match to build them.
if (params.has('sampler')) {
  const built = modelNames()
    .filter((n) => n.startsWith('improvements/') && !/site|camp|ruins/.test(n))
    .map((n) => ({ i: n.slice(13) }));
  const wild = [
    { f: 'forest' },
    { f: 'rainforest' },
    { f: 'forest', t: 'tundra' },
    { f: 'oasis', t: 'desert' },
    { f: 'marsh' },
    { camp: 1 },
    { find: 1 },
    { f: 'forest', pk: 1 },
    { f: 'forest', pk: 1 },
    { t: 'mountain', pk: 1 },
    { w: { do: 'farm', left: 2 } },
  ];
  [...built, ...wild].forEach((k, n) => {
    const t = land[n]?.t;
    if (t)
      Object.assign(t, { i: undefined, f: undefined, h: undefined, w: undefined, pk: undefined, v: 1 }, k);
  });
}
// Every district of one age: `districts=0` for the first eras, 4 for the age of steam and 6 for modern times.
if (params.has('districts')) {
  view.you.era = num('districts', 0) as typeof view.you.era;
  const sea = view.tiles.findIndex(
    (t, i) =>
      t?.t === 'coast' &&
      distance(view.grid, i, at) < 8 &&
      neighbours(view.grid, i).some((n) => view.tiles[n]?.o === seat),
  );
  DISTRICT_IDS.forEach((q, n) => {
    const t = q === 'port' ? view.tiles[sea] : land[n]!.t;
    if (t) Object.assign(t, { q, i: undefined, f: undefined, h: undefined, w: undefined, o: seat, v: 1 });
    if (t && params.has('ruins') && n % 2) t.qw = 3;
  });
}
params
  .get('props')
  ?.split(',')
  .forEach((model, n) => {
    const spot = land[n * 2]!;
    Object.assign(spot.t!, { i: undefined, f: undefined, h: undefined, v: 1 });
    extras.set(spot.i, model);
  });
if (params.has('style') || params.has('era') || params.has('size')) {
  const civ = {
    desert: 'egypt',
    'east-asian': 'japan',
    'south-asian': 'maurya',
    mesoamerican: 'maya',
    northern: 'england',
  }[params.get('style') ?? ''];
  if (civ) Object.assign(view.players.find((p) => p.seat === home.owner)!, { civ });
  view.you.era = num('era', view.you.era) as typeof view.you.era;
  home.size = num('size', home.size);
}
// A small town with this job in place of the city: `role=mining`.
const role = params.get('role');
if (role) home.small = role as NonNullable<typeof home.small>;
const wonders = params.get('wonders');
if (wonders) home.wonders = wonders.split(',') as NonNullable<typeof home.wonders>;
if (params.has('walls')) home.own?.buildings.push('walls');
const unit = params.get('unit');
const civ = params.get('civ');
if (civ) Object.assign(view.players.find((p) => p.seat === view.units[0]!.owner)!, { civ });
if (unit) {
  view.units = view.units.slice(0, 1);
  Object.assign(view.units[0]!, { type: unit, at: land[0]!.i, hp: 100, order: undefined });
  const t = land[0]!.t!;
  Object.assign(t, { f: undefined, i: undefined, h: undefined, v: 1 });
}

// Warns of a disaster near the city. `play()` then lets it strike, and `woe=...&after` shows what it leaves.
const woe = params.get('woe') as DisasterKind | null;
let struck: View | null = null;
if (woe) {
  view.disasters = [];
  view.you.events = [];
  const spot = land[woe === 'hurricane' ? 6 : 10]!.i;
  const tiles = [...(woe === 'eruption' ? neighbours(view.grid, spot) : disc(view.grid, spot, 1))].filter(
    (i) => view.tiles[i],
  );
  for (const i of disc(view.grid, spot, 2)) if (view.tiles[i]) view.tiles[i].v = 1;
  if (woe === 'eruption') view.tiles[spot] = { t: 'mountain', vo: 'etna', v: 1 };
  if (woe === 'flood') for (const i of tiles) Object.assign(view.tiles[i]!, { rv: 9, h: undefined });
  struck = structuredClone(view);
  view.disasters = [{ kind: woe, tiles, strikes: view.turn + DISASTERS[woe].warning - 1 }];
  struck.turn += 1;
  struck.you.events = [
    { type: 'disaster', turn: view.turn, kind: woe, at: spot, tiles, hurt: 1, land: 2, soil: 2, cities: [] },
  ];
  tiles.forEach((i, n) => {
    const t = struck!.tiles[i]!;
    if (woe === 'drought') t.dr = 5;
    else if (DISASTERS[woe].soil && n % 2) t.rs = 2;
  });
}
// Roads (1) or railways (2) from the city in three directions, across whatever is in the way.
const rd = num('roads', 0);
if (rd)
  for (const d of [0, 2, 4])
    for (let i: number | undefined = home.at, n = 0; i !== undefined && n < 6; n++) {
      const t = view.tiles[i];
      if (!t || ['ocean', 'coast', 'mountain'].includes(t.t)) break;
      Object.assign(t, { rd: rd === 3 ? 1 + (d % 4) / 2 : rd });
      // A bend now and then.
      i = neighbourIn(view.grid, i, n % 3 === 2 ? (d + 1) % 6 : d);
    }

const map = new MapView(
  document.getElementById('map')!,
  () => {},
  null,
  (params.get('quality') ?? 'best') as MapQuality,
);
map.show(struck && params.has('after') ? struck : view, {});
map.centreOn(unit ? land[0]!.i : at);
map.zoomTo(num('zoom', unit ? 2.6 : 1));
map.pose = params.get('clip');
const fixed = (key: string) => (params.has(key) ? num(key, 0) : undefined);
map.holdSky({ hour: fixed('hour'), year: fixed('year'), wind: fixed('wind') });
map.setSky(!params.has('clear'), params.has('hour'));
// Plays turns until this player has a fight to see, and shows the last of them as the game would.
if (params.has('fight')) {
  let before = view;
  for (let tries = 0; tries < 250 && !state.ending; tries++) {
    const { turn } = state;
    while (state.turn === turn && !state.ending) runStep(state, nextStep(state)!, rng);
    const after = viewFor(state, seat);
    const fight = after.you.events.find((e) => e.type === 'fight' && e.turn === turn);
    if (fight) {
      map.show(before, {});
      Object.assign(window, { play: () => map.show(after, {}) });
      break;
    }
    before = after;
  }
}
if (struck && !params.has('after')) Object.assign(window, { play: () => map.show(struck, {}) });
// Films a wonder that the city has.
const film = params.get('film');
if (film) map.startFilm(film as NonNullable<typeof home.wonders>[number], (step) => console.log(step));
Object.assign(window, { map, view, ready: true });
