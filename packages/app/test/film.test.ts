import { type GameEvent, viewFor, type WonderId } from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { newMatch, playTo } from '../../engine/test/helpers.ts';
import { wondersSince } from '../src/guide/recap.ts';
import { BUILT, builtAt, inTheWay, orbitAt, REST, scaffoldAt, stageFor, widest } from '../src/map/film.ts';

const lens = { focal: 1909, width: 427, height: 952 };
const flat = stageFor({ x: 100, y: 80 }, 7, 2.5, lens, () => 1);
const moments = Array.from({ length: 161 }, (_, i) => i * 100);

describe('the film of a wonder', () => {
  it('builds it up without a step back, and has it whole when the music breaks through', () => {
    for (const ms of moments.slice(1)) expect(builtAt(ms)).toBeGreaterThanOrEqual(builtAt(ms - 100));
    expect(builtAt(0)).toBe(0);
    expect(builtAt(BUILT)).toBe(1);
    // The scaffold stays ahead of the work, and is gone at the end.
    for (const ms of moments.filter((m) => m < BUILT))
      expect(scaffoldAt(ms)).toBeGreaterThanOrEqual(builtAt(ms));
    expect(scaffoldAt(REST)).toBe(0);
  });
  it('goes once all the way round and comes to rest near the front', () => {
    const turns = moments.map((ms) => orbitAt(flat, ms).yaw);
    turns.slice(1).forEach((yaw, i) => {
      expect(yaw).toBeGreaterThanOrEqual(turns[i]!);
    });
    expect(turns.at(-1)! - turns[0]!).toBeCloseTo(Math.PI * 2);
    expect(Math.abs(turns.at(-1)!)).toBeLessThan(0.6);
  });
  it('keeps the camera above the land, however mountainous', () => {
    const peaks = (x: number, y: number) => (Math.hypot(x - 100, y - 80) > 14 ? 9 : 1);
    const stage = stageFor({ x: 100, y: 80 }, 3, 2.5, lens, peaks);
    expect(stage.pitch).toBeGreaterThan(flat.pitch);
    for (const ms of moments) {
      const o = orbitAt(stage, ms);
      expect(o.height + o.distance * Math.sin(o.pitch)).toBeGreaterThan(10);
      expect(o.pitch).toBeGreaterThanOrEqual(widest(stage).pitch);
      expect(o.distance).toBeLessThanOrEqual(widest(stage).distance);
    }
  });
  it('clears away only what stands between the camera and the wonder', () => {
    const front = { ...orbitAt(flat, REST), yaw: 0 };
    expect(inTheWay(front, 0, 5, 4)).toBe(true);
    expect(inTheWay(front, 0, -5, 4)).toBe(false);
    expect(inTheWay(front, 6, 5, 4)).toBe(false);
    expect(inTheWay({ ...front, yaw: Math.PI }, 0, -5, 4)).toBe(true);
  });
});

describe('which wonders are celebrated', () => {
  const built = (turn: number, wonder: WonderId, seat: number | null) =>
    ({ turn, type: 'wonder-built', wonder, seat }) as GameEvent;

  it("are the player's own since the last visit, and never a rival's", () => {
    const state = newMatch(5);
    playTo(state, 4);
    state.players[0]!.events = [
      built(1, 'stonehenge', 0),
      built(2, 'petra', 0),
      built(3, 'colosseum', 1),
      built(3, 'great-library', null),
      built(3, 'great-pyramid', 0),
    ];
    const view = viewFor(state, 0);
    expect(wondersSince(view, 2)).toEqual(['petra', 'great-pyramid']);
    expect(wondersSince(view, 4)).toEqual([]);
  });
});
