import { RULERS, type RulerId } from '@strata/engine';
import type { Mood } from './face.ts';
import { HEIGHT, paint, WIDTH } from './looks.ts';

/** Painted once and kept as a picture, because one portrait holds a few thousand shapes. */
const painted = new Map<string, string>();
/** Far more than are ever on screen together. */
const KEPT = 40;

function picture(ruler: RulerId, mood: Mood, shut: boolean): string {
  const key = `${ruler}:${mood}:${shut}`;
  const url =
    painted.get(key) ??
    URL.createObjectURL(new Blob([paint(ruler, mood, shut)], { type: 'image/svg+xml;charset=utf-8' }));
  painted.delete(key);
  painted.set(key, url);
  const [oldest, old] = painted.entries().next().value!;
  if (painted.size > KEPT) {
    painted.delete(oldest);
    URL.revokeObjectURL(old);
  }
  return url;
}

/**
 * A ruler's portrait. A `live` one breathes and blinks, which is only worth it where it is large. `silent` is for
 * places where the name stands next to it already.
 */
export function Portrait(props: { ruler: RulerId; mood?: Mood; live?: boolean; silent?: boolean }) {
  const { ruler, mood = 'calm', live, silent } = props;
  const size = { width: WIDTH, height: HEIGHT, draggable: false };
  return (
    <span className="portrait" data-live={live || undefined}>
      <img
        {...size}
        src={picture(ruler, mood, false)}
        alt={silent ? '' : `${RULERS[ruler].name}, looking ${mood}`}
      />
      {live && <img {...size} src={picture(ruler, mood, true)} alt="" />}
    </span>
  );
}
