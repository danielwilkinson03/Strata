/** Every ruler and what they say, on one page, for looking at while drawing. It is not part of the app. */
import { CIVS, RULER_IDS, RULERS } from '@strata/engine';
import { MOODS } from './face.ts';
import { lineOf, MOMENTS } from './lines.ts';
import { paint } from './looks.ts';

const asked = [...new URLSearchParams(location.search).keys()];
const mood = MOODS.find((m) => asked.includes(m)) ?? 'calm';
const civs = asked.filter((a) => Object.hasOwn(CIVS, a));

document.querySelector('#all')!.append(
  ...RULER_IDS.filter((id) => !civs.length || civs.includes(RULERS[id].civ)).map((id) => {
    const box = document.createElement('figure');
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([paint(id, mood)], { type: 'image/svg+xml' }));
    const name = document.createElement('figcaption');
    name.textContent = `${RULERS[id].name}, ${CIVS[RULERS[id].civ].name}`;
    const lines = MOMENTS.map((m) => {
      const line = document.createElement('blockquote');
      line.textContent = lineOf(id, m);
      return line;
    });
    box.append(img, name, ...lines);
    return box;
  }),
);
