/** Development only: shows the map of a bot match without playing it. Open /gallery.html?turn=60&seat=0&zoom=1 */
import { createMatch, nextStep, runStep, seededRng, viewFor } from '@strata/engine';
import { MapView } from './MapView.ts';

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
map.show(view, {});
const home = view.cities.find((c) => c.own) ?? view.units[0]!;
map.centreOn(num('at', home.at));
map.zoomTo(num('zoom', 1));
Object.assign(window, { map, view, ready: true });
