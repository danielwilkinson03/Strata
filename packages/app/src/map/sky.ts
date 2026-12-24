/**
 * What the sky looks like: the time of day, the season and how the clouds have drifted. It is for looks only and
 * changes nothing in the match. It is worked out from the turn and the calendar, which every player can see, so it
 * gives nothing away.
 */
import { Color, Vector3 } from 'three';

/** Where the sun stands at noon, and all day long when day and night are switched off. */
export const NOON = new Vector3(-0.66, 0.62, 0.3).normalize();
/** Seconds of play from one midnight to the next. */
const DAY = 360;
/** How far the hour, the year and the clouds move on when a turn ends. */
const TURN = { hour: 0.17, year: 1 / 12, wind: 95 };
/** How long that takes to show, in milliseconds. */
const PASSING = 3500;
const TAU = Math.PI * 2;

const smooth = (from: number, to: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const whole = (x: number): number => x - Math.floor(x);

export interface Light {
  /** Towards the sun by day and the moon by night. */
  from: Vector3;
  colour: Color;
  strength: number;
  /** How clearly shadows show, from 0 to 1. Nothing at the moment sun and moon change places. */
  shade: number;
  /** Light from the open sky, as a share of what there is at noon. */
  sky: number;
  skyColour: Color;
  /** What the sea and the clouds are tinted with. */
  tint: Color;
  /** 0 by day, 1 in the middle of the night. */
  night: number;
}
const SUNLIGHT = new Color(0xffe2b8);
const EVENING = new Color(0xff9c5a);
const MOONLIGHT = new Color(0x9dbcff);
const DAY_SKY = new Color(0xa9c8f0);
const NIGHT_SKY = new Color(0x7f9fe6);
const WHITE = new Color(1, 1, 1);
const DUSK_TINT = new Color(1, 0.74, 0.56);
const NIGHT_TINT = new Color(0.2, 0.28, 0.46);
const UP = new Vector3(0, 1, 0);

/** The light at an hour from 0 (midnight) to 1, where 0.5 is noon. Night takes a little under a third of the day. */
export function lightAt(hour: number): Light {
  const high = Math.cos(TAU * (hour - 0.5)) + 0.6;
  const day = smooth(-0.25, 0.25, high);
  const low = day * (1 - smooth(0.1, 0.75, high));
  const isDay = high > 0;
  const from = NOON.clone();
  if (isDay) {
    from.y -= 0.24 * low;
    from.normalize().applyAxisAngle(UP, -(whole(hour) - 0.5) * TAU * 0.3);
  } else from.applyAxisAngle(UP, -1.1);
  const shade = isDay ? smooth(0, 0.3, high) : smooth(0, 0.2, -high);
  return {
    from,
    colour: isDay ? SUNLIGHT.clone().lerp(EVENING, low) : MOONLIGHT.clone(),
    // Sun and moon change places while neither casts a shadow.
    strength: (isDay ? 4.6 : 1.7) * shade,
    shade,
    sky: 0.62 + 0.38 * day,
    skyColour: NIGHT_SKY.clone().lerp(DAY_SKY, day),
    tint: NIGHT_TINT.clone().lerp(WHITE.clone().lerp(DUSK_TINT, low), day),
    night: 1 - day,
  };
}

/** Lamps: small and orange while people burn wood and oil, then brighter and whiter. `era` follows the calendar. */
export function lampAt(night: number, era: number): Color {
  const electric = smooth(3.5, 6, era);
  return new Color(1, 0.46, 0.14).lerp(new Color(1, 0.76, 0.46), electric).multiplyScalar(
    // They come on at dusk, before it is quite dark.
    smooth(0.25, 0.8, night) * (1.5 + 1.3 * electric),
  );
}

export interface Hold {
  hour?: number | undefined;
  year?: number | undefined;
  wind?: number | undefined;
}

/** Keeps the time. The start of each turn is a little later in the day and one month later in the year. */
export class Sky {
  /** Seconds of play that have gone by, whichever map was open. */
  private static played = 0;
  private turn = 0;
  private shown = 0;
  private from = 0;
  private passed = PASSING;
  /** Fixes the sky, for pictures. Only the gallery does so. */
  hold: Hold = {};

  /** A new turn. The first one a map is given is simply there; later ones pass by. */
  setTurn(turn: number, atOnce: boolean): void {
    if (turn === this.turn) return;
    const first = this.turn === 0;
    this.from = this.shown;
    this.turn = turn;
    this.passed = 0;
    // Going back in time, or far ahead, is not something to watch.
    if (first || atOnce || Math.abs(turn - this.from) > 1.5) {
      this.passed = PASSING;
      this.shown = turn;
    }
  }
  /** Whether a turn is passing by. */
  get busy(): boolean {
    return this.passed < PASSING;
  }
  advance(ms: number): void {
    Sky.played += ms / 1000;
    if (!this.busy) return;
    this.passed = Math.min(PASSING, this.passed + ms);
    this.shown = this.from + (this.turn - this.from) * smooth(0, PASSING, this.passed);
  }

  /** 0 is midnight, 0.5 noon. */
  get hour(): number {
    return this.hold.hour ?? whole(0.36 + this.shown * TURN.hour + Sky.played / DAY);
  }
  /** 0 is midwinter in the north, 0.5 midsummer. A match starts in spring. */
  get year(): number {
    return this.hold.year ?? whole((2 + this.shown) * TURN.year);
  }
  /** How far the clouds have drifted, in world units. */
  get wind(): number {
    return this.hold.wind ?? this.shown * TURN.wind + Sky.played * 1.6;
  }
}
