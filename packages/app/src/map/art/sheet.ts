/**
 * Development only: every sign on the map with its name, for looking at while drawing.
 * Open /icons.html. `?size=2` makes them larger, and `?civ=japan` uses the colours of one country.
 */
import { CIV_IDS, CIVS, type CivId, DISASTERS, type DisasterKind, RESOURCES, UNITS } from '@strata/engine';
import { Icons, type Picture, type Sign } from './index.ts';

const asked = new URLSearchParams(location.search);
const size = Number(asked.get('size') ?? 1);
const civ = asked.get('civ') as CivId | null;
const icons = new Icons(window.devicePixelRatio * size);

function show(signs: [string, Picture][]): void {
  const all = document.createElement('div');
  all.className = 'all';
  all.append(
    ...signs.map(([name, picture]) => {
      const box = document.createElement('figure');
      const across = icons.sizeOf(picture) * size;
      picture.style.width = picture.style.height = `${across}px`;
      const label = document.createElement('figcaption');
      label.textContent = name;
      box.append(picture, label);
      return box;
    }),
  );
  document.body.append(all);
}

show(
  Object.entries(UNITS).map(([id, unit], i) => {
    const [main, trim] = CIVS[civ ?? CIV_IDS[i % CIV_IDS.length]!].colours;
    return [unit.name, icons.flag(id, main, trim)];
  }),
);
show(Object.entries(RESOURCES).map(([id, r]) => [r.name, icons.resource(id)]));
show([
  ...(['camp', 'dig', 'works', 'wonder'] satisfies Sign[]).map((s): [string, Picture] => [s, icons.sign(s)]),
  ...Object.entries(DISASTERS).map(([id, d]): [string, Picture] => [
    d.name,
    icons.disaster(id as DisasterKind),
  ]),
]);
