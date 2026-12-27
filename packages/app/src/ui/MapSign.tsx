import { useCallback } from 'react';
import { Icons } from '../map/art/index.ts';

/** For showing a unit that belongs to nobody in particular, in the look of the game's panels. */
const NOBODY = ['#3a2c30', '#f3ead7'] as const;
const icons = new Icons(3);

/** The very sign a unit or resource has on the map, so that people learn them by name. */
export function MapSign({
  of,
  colours: [main, trim] = NOBODY,
  size = 30,
}: {
  of: `unit:${string}` | `resource:${string}`;
  colours?: readonly [string, string];
  size?: number;
}) {
  const draw = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      const [kind, id] = of.split(':') as [string, string];
      const picture = kind === 'unit' ? icons.flag(id, main, trim) : icons.resource(id);
      canvas.width = canvas.height = picture.width;
      canvas.getContext('2d')!.drawImage(picture, 0, 0);
    },
    [of, main, trim],
  );
  return (
    <canvas ref={draw} className="mapsign" style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} />
  );
}
