/**
 * The film of a finished wonder, as a function of time: where the camera is, how much of the wonder stands and what
 * hour it is. `MapView` draws it. It only shows a city the player owns, from what they were already sent.
 */
import type { Orbit } from './camera.ts';

/** When the last stone is laid, in milliseconds. The music in tools/audio breaks through at this moment. */
export const BUILT = 9200;
/** When the camera has come all the way round and rests. */
export const REST = 16_000;
/** How long the picture takes to fade in from black. */
export const VEIL = 450;
const BEGIN = 900;
/** How long the scaffold takes to come down. */
const CLEAR = 1500;
/** Where the camera ends up, a little to the side of the front. */
const LAST = 0.42;
const LOWEST = 0.44;
const STEEPEST = 0.95;

const ease = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
const share = (from: number, to: number, x: number): number =>
  Math.max(0, Math.min(1, (x - from) / (to - from)));

/** How much of the wonder stands, from 0 to 1. */
export const builtAt = (ms: number): number => share(BEGIN, BUILT - 250, ms);
/** How much of the scaffold stands, as a share of the wonder's height. It goes up first and comes down last. */
export function scaffoldAt(ms: number): number {
  const up = Math.min(1, share(BEGIN * 0.4, BUILT - 1200, ms) + 0.02);
  return up * (1 - ease(share(BUILT, BUILT + CLEAR, ms)));
}
/** The work goes on from dawn until a golden afternoon. See `lightAt` in sky.ts for what the hours mean. */
export const hourAt = (ms: number): number => 0.25 + 0.47 * ease(share(0, REST, ms) * 0.98);

export interface Stage {
  x: number;
  y: number;
  /** Height of the ground there, and of the wonder on it. */
  ground: number;
  tall: number;
  /** The least the camera has to look down, so that no mountain is in the way. */
  pitch: number;
  /** How far away the whole wonder fits the picture. */
  distance: number;
}

/** Finds a place for the camera from which nothing blocks the view. `spread` is half the width of the wonder. */
export function stageFor(
  at: { x: number; y: number },
  tall: number,
  spread: number,
  lens: { focal: number; width: number; height: number },
  heightAt: (x: number, y: number) => number,
): Stage {
  const wide = (spread * 2 * lens.focal) / (lens.width * 0.8);
  const high = ((tall + spread) * lens.focal) / (lens.height * 0.47);
  const distance = Math.max(wide, high, 20);
  const ground = Math.max(0, heightAt(at.x, at.y));
  let pitch = LOWEST;
  // Trees and houses near the wonder are lower than it is, so only the land itself can be in the way.
  for (let i = 0; i < 24; i++)
    for (let away = 9; away < distance * 1.3; away += 3) {
      const angle = (i / 24) * Math.PI * 2;
      const land = heightAt(at.x + Math.sin(angle) * away, at.y + Math.cos(angle) * away) + 3;
      pitch = Math.max(pitch, Math.atan2(land - ground, away));
    }
  return { ...at, ground, tall, distance, pitch: Math.min(STEEPEST, pitch) };
}

/** The camera at a moment of the film: once round the wonder, coming closer as it grows. */
export function orbitAt(stage: Stage, ms: number): Orbit {
  const t = share(0, REST, ms);
  const round = 1 - (1 - t) ** 1.8;
  const near = ease(share(0, BUILT, ms));
  return {
    x: stage.x,
    y: stage.y,
    height: stage.ground + stage.tall * (0.2 + 0.25 * near),
    distance: stage.distance * (1.35 - 0.35 * near),
    pitch: stage.pitch + 0.2 * (1 - near),
    yaw: LAST - Math.PI * 2 * (1 - round),
    middle: 0.4,
  };
}
/**
 * Whether a building comes between the camera and the wonder. `x` and `y` are its place seen from the wonder. Such
 * buildings fade away as the camera passes, and come back behind it.
 */
export function inTheWay(orbit: Orbit, x: number, y: number, tall: number): boolean {
  const [s, c] = [Math.sin(orbit.yaw), Math.cos(orbit.yaw)];
  const ahead = x * s + y * c;
  // It is no trouble when the camera looks over it.
  if (ahead < 1.2 || ahead * Math.tan(orbit.pitch) > tall + 1.5) return false;
  return Math.abs(x * c - y * s) < 3.8;
}

/** The farthest the camera ever gets, which decides how much land has to be there. */
export const widest = (stage: Stage): Orbit => ({ ...orbitAt(stage, 0), pitch: stage.pitch });
