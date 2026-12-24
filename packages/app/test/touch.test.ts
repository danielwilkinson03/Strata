import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changeSettings } from '../src/settings.ts';

const vibrate = vi.fn();
let now = 1000;
let touch: typeof import('../src/touch.ts');

beforeEach(async () => {
  vibrate.mockClear();
  now += 10_000;
  vi.stubGlobal('navigator', { vibrate });
  vi.stubGlobal('document', { hidden: false, documentElement: { style: {}, toggleAttribute: () => {} } });
  vi.stubGlobal('performance', { now: () => now });
  touch ??= await import('../src/touch.ts');
  changeSettings({ touch: 'all' });
});
afterEach(() => vi.unstubAllGlobals());

describe('vibration', () => {
  it('follows the setting', () => {
    touch.feel('order');
    touch.feel('war');
    expect(vibrate).toHaveBeenCalledTimes(2);
    now += 5000;
    changeSettings({ touch: 'big' });
    touch.feel('order');
    expect(vibrate).toHaveBeenCalledTimes(2);
    touch.feel('war');
    expect(vibrate).toHaveBeenCalledTimes(3);
    now += 5000;
    changeSettings({ touch: 'off' });
    touch.feel('war');
    expect(vibrate).toHaveBeenCalledTimes(3);
  });
  it('never piles up, and a touch never cuts a big moment short', () => {
    touch.feel('tap');
    touch.feel('order');
    expect(vibrate).toHaveBeenCalledTimes(1);
    now += 1000;
    touch.feel('triumph');
    now += 100;
    touch.feel('tap');
    expect(vibrate).toHaveBeenCalledTimes(2);
    now += 1000;
    touch.feel('tap');
    expect(vibrate).toHaveBeenCalledTimes(3);
  });
  it('gives a new turn one feeling, that of its most important news', () => {
    expect(touch.feelingFor([], true)).toBeNull();
    expect(touch.feelingFor(['new-turn'], true)).toBe('new-turn');
    expect(touch.feelingFor(['new-turn', 'learned'], true)).toBe('new-turn');
    expect(touch.feelingFor(['new-turn', 'war', 'founded'], true)).toBe('war');
    expect(touch.feelingFor(['order'], true)).toBe('order');
  });
  it('leaves battles to the map when it shows them', () => {
    expect(touch.feelingFor(['new-turn', 'battle-guns'], true)).toBe('new-turn');
    expect(touch.feelingFor(['new-turn', 'battle-guns'], false)).toBe('battle');
  });
});
