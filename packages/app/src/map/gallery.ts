/** Development only: shows the map of a bot match without playing it. Open /gallery.html?turn=60&seat=0&zoom=1 */
import { createMatch, distance, nextStep, runStep, seededRng, viewFor } from '@strata/engine';
import { MapView } from './MapView.ts';
import { modelNames } from './models.ts';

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

const map = new MapView(document.getElementById('map')!, () => {});
const view = viewFor(state, seat);
if (params.has('rivers'))
  view.tiles.forEach((t, i) => {
    if (t && i % 9 < 3) Object.assign(t, { rv: 3 });
  });
const home = view.cities.find((c) => c.own) ?? view.units[0]!;
// Puts one of everything round the city, to look at new models without waiting for a match to build them.
if (params.has('sampler')) {
  const all = ['farm', 'mine', ...modelNames().filter((n) => n.startsWith('improvements/')).map((n) => n.slice(13))];
  const land = view.tiles
    .map((t, i) => ({ t, i }))
    .filter(({ t, i }) => t && !['ocean', 'coast', 'mountain'].includes(t.t) && i !== home.at)
    .sort((a, b) => distance(view.grid, a.i, home.at) - distance(view.grid, b.i, home.at));
  const kinds = [{ i: 'farm' }, { f: 'forest' }, { i: 'mine', h: 1 }, { f: 'rainforest' }, { f: 'forest', t: 'tundra' }, { f: 'oasis', t: 'desert' }, { f: 'marsh' }, ...all.map((i) => ({ i }))];
  kinds.forEach((k, n) => {
    const t = land[n]?.t;
    if (t) Object.assign(t, { i: undefined, f: undefined, h: undefined, w: undefined, v: 1 }, k);
  });
}
map.show(view, {});
map.centreOn(num('at', home.at));
map.zoomTo(num('zoom', 1));
Object.assign(window, { map, view, ready: true });
