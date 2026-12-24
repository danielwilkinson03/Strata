import { describe, expect, it } from 'vitest';
import { shotOf } from '../src/map/shots.ts';

describe('shots', () => {
  it('flies arrows without smoke for every kind of bow and dart', () => {
    for (const type of ['archer', 'crossbowman', 'longbowman', 'atlatl-thrower', 'ballista-elephant'])
      expect(shotOf(type), type).toEqual({ kind: 'arrow', powder: false });
  });

  it('knows engines, guns, rockets and aircraft apart', () => {
    expect(shotOf('catapult')).toEqual({ kind: 'ball', powder: false });
    expect(shotOf('cannon')).toEqual({ kind: 'ball', powder: true });
    expect(shotOf('hwacha')).toEqual({ kind: 'volley', powder: true });
    expect(shotOf('rocket-artillery').kind).toBe('own');
    expect(shotOf('bomber').kind).toBe('own');
    expect(shotOf('')).toEqual({ kind: 'ball', powder: true });
  });
});
