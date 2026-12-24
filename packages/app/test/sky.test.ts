import { describe, expect, it } from 'vitest';
import { lampAt, lightAt, NOON, Sky } from '../src/map/sky.ts';
import { cleanSettings } from '../src/settings.ts';

const HOURS = Array.from({ length: 400 }, (_, i) => i / 400);

describe('the sky over the map', () => {
  it('looks at noon exactly as the map does without a sky', () => {
    const noon = lightAt(0.5);
    expect(noon.from.distanceTo(NOON)).toBeLessThan(1e-9);
    expect(noon.colour.getHex()).toBe(0xffe2b8);
    expect(noon.strength).toBeCloseTo(4.6);
    expect([noon.sky, noon.night]).toEqual([1, 0]);
    expect(noon.tint.getHex()).toBe(0xffffff);
    expect(lampAt(noon.night, 7).r).toBe(0);
  });

  it('is night for less than a third of the day, and never too dark to play', () => {
    expect(HOURS.filter((h) => lightAt(h).night > 0.5).length / HOURS.length).toBeLessThan(1 / 3);
    for (const h of HOURS) {
      const light = lightAt(h);
      expect(light.sky).toBeGreaterThan(0.6);
      expect(light.from.y).toBeGreaterThan(0.35);
    }
    expect(lightAt(0).strength).toBeGreaterThan(1.5);
  });

  it('changes smoothly, and only swaps sun and moon while neither casts a shadow', () => {
    HOURS.forEach((h, i) => {
      const [a, b] = [lightAt(h), lightAt(HOURS[(i + 1) % HOURS.length]!)];
      expect(Math.abs(a.strength - b.strength)).toBeLessThan(0.35);
      expect(Math.abs(a.sky - b.sky)).toBeLessThan(0.02);
      if (a.from.distanceTo(b.from) > 0.1) expect(Math.min(a.strength, b.strength)).toBeLessThan(0.05);
    });
  });

  it('moves on a month each turn, gently, and stops moving', () => {
    const sky = new Sky();
    sky.setTurn(5, false);
    expect(sky.busy).toBe(false);
    const { year, wind } = sky;
    sky.setTurn(6, false);
    expect(sky.year).toBeCloseTo(year);
    let last = wind;
    for (let i = 0; i < 100; i++) {
      sky.advance(50);
      expect(sky.wind).toBeGreaterThanOrEqual(last);
      expect(sky.wind - last).toBeLessThan(5);
      last = sky.wind;
    }
    expect(sky.busy).toBe(false);
    expect(sky.year).toBeCloseTo(year + 1 / 12);
    // Without movement nothing passes by: the new month is simply there.
    sky.setTurn(7, true);
    expect(sky.busy).toBe(false);
    expect(sky.year).toBeCloseTo(year + 2 / 12);
  });

  it('is on unless a player switched it off, also for those who saved settings before it existed', () => {
    expect(cleanSettings({ light: true })).toMatchObject({ light: true, weather: true, night: true });
    expect(cleanSettings({ weather: false, night: false })).toMatchObject({ weather: false, night: false });
  });
});
