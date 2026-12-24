/**
 * Randomness is always passed in and never stored in a match. The server passes `secureRng`, so nobody can
 * work out future rolls from the public code. Tests pass `seededRng` to get repeatable matches.
 */
export type Rng = () => number;

export function secureRng(): Rng {
  const buffer = new Uint32Array(256);
  let at = buffer.length;
  return () => {
    if (at >= buffer.length) {
      crypto.getRandomValues(buffer);
      at = 0;
    }
    return buffer[at++]! / 2 ** 32;
  };
}

/** For tests and simulations only. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export const randomInt = (rng: Rng, below: number): number => Math.floor(rng() * below);

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Ids are random, not counted up, because a counter would reveal how much hidden rivals have built. */
export function randomId(rng: Rng, length = 9): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(rng, ALPHABET.length)];
  return out;
}
