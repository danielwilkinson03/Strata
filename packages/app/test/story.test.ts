import { createMatch, nextStep, runStep, seededRng, viewFor } from '@strata/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  type Board,
  beatAt,
  type Finished,
  finished,
  pictureTimes,
  plan,
  scoresAt,
  turnAt,
} from '../src/story/board.ts';
import { flight, homesOn, lookAt, nearer, placeOf, wholeWorld } from '../src/story/camera.ts';
import { beatText, endingText, momentText } from '../src/story/words.ts';

let film: Finished;
let board: Board;
beforeAll(() => {
  const rng = seededRng(33);
  const s = createMatch({ speed: 'blitz', seats: [] }, rng);
  expect(finished(viewFor(s, 0))).toBeNull();
  while (!s.ending) runStep(s, nextStep(s)!, rng);
  film = finished(viewFor(s, 0))!;
  board = plan(film);
  // Playing a whole match first takes a while on a busy computer.
}, 120_000);

describe('the film of a match', () => {
  it('takes about a minute at most, passes every turn once, and never goes back', () => {
    expect(board.length).toBeLessThanOrEqual(60_000);
    expect(board.length).toBeGreaterThan(30_000);
    let before = board.first;
    for (let ms = 0; ms <= board.length; ms += 50) {
      const turn = turnAt(board, ms);
      expect(turn).toBeGreaterThanOrEqual(before);
      before = turn;
    }
    expect(turnAt(board, 0)).toBe(1);
    expect(before).toBe(film.turn);
  });

  it('stops for moments of every country, with words for each', () => {
    const shown = board.beats.flatMap((b) => b.moments);
    for (const seat of new Set(film.story.moments.map((m) => m.seat)))
      expect(shown.some((m) => m.seat === seat)).toBe(true);
    for (const b of board.beats) {
      expect(turnAt(board, b.from + 10)).toBe(b.turn);
      expect(beatAt(board, b.from + 10)).toBe(b);
      expect(beatText(b, film)).not.toMatch(/undefined|NaN/);
    }
    for (const m of film.story.moments) expect(momentText(m, film)).not.toMatch(/undefined|NaN/);
    expect(endingText(film)).toMatch(/ wins /);
  });

  it('works for the shortest stories too', () => {
    for (const turn of [1, 2, 5]) {
      const short = { story: { ...film.story, frames: [{ t: 1 }], moments: [] }, turn };
      const b = plan(short);
      expect(turnAt(b, 0)).toBe(1);
      expect(turnAt(b, b.length)).toBe(turn);
      expect(pictureTimes(b)).toEqual([b.length]);
      const opening = plan({
        ...short,
        story: { ...short.story, moments: [{ turn: 1, seat: 0, what: 'capital', city: 'Ur', at: 5 }] },
      });
      for (let ms = 0; ms <= opening.length; ms += 100) expect(turnAt(opening, ms)).not.toBeNaN();
    }
  });

  it('shows the scores of the turn, and the winner first at the end', () => {
    expect(scoresAt(film, film.turn)[0]!.seat).toBe(film.ending.winner);
    const second = scoresAt(film, film.turn)[1]!.seat;
    const players = film.players.map((p) => (p.seat === second ? { ...p, outOfRace: true as const } : p));
    expect(scoresAt({ ...film, players }, film.turn)[4]!.seat).toBe(second);
    const [half] = [Math.floor(film.turn / 2)];
    const scores = scoresAt(film, half);
    expect(scores).toHaveLength(5);
    for (const { seat, score } of scores) expect(score).toBe(film.history[half - 1]![seat]);
    for (let i = 1; i < 5; i++) expect(scores[i]!.score).toBeLessThanOrEqual(scores[i - 1]!.score!);
    // A match from before scores were kept.
    expect(scoresAt({ ...film, history: film.history.slice(-3) }, 5).every((s) => s.score === null)).toBe(
      true,
    );
  });

  it('moves the camera smoothly, the short way round the globe', () => {
    const keys = flight(film.grid, film.story, board);
    for (let i = 1; i < keys.length; i++) {
      expect(keys[i]!.at).toBeGreaterThanOrEqual(keys[i - 1]!.at);
      expect(Math.abs(keys[i]!.look.x - keys[i - 1]!.look.x)).toBeLessThanOrEqual(film.grid.width / 2);
    }
    expect(lookAt(keys, 0)).toEqual(wholeWorld(film.grid, film.story));
    const end = lookAt(keys, board.length);
    expect(end.zoom).toBe(1);
    expect(nearer(film.grid, end.x, keys[0]!.look.x)).toBeCloseTo(keys[0]!.look.x);
    for (let ms = 50; ms <= board.length; ms += 50) {
      const [a, b] = [lookAt(keys, ms - 50), lookAt(keys, ms)];
      expect(Math.abs(b.x - a.x)).toBeLessThan(film.grid.width / 6);
      expect(b.zoom / a.zoom).toBeLessThan(1.3);
    }
  });

  it('points at a city the country still has', () => {
    const story = {
      frames: [
        { t: 1, c: [10, 0, 3, 20, 0, 2, 30, 0, 5] },
        { t: 5, c: [10, 1, 2] },
      ],
      moments: [{ turn: 1, seat: 0, what: 'capital' as const, city: 'Rome', at: 10 }],
    };
    expect(homesOn(4, story).get(0)).toBe(10);
    expect(homesOn(5, story).get(0)).toBe(30);
    expect(placeOf({ turn: 5, seat: 0, what: 'leader' }, story)).toBe(30);
    expect(placeOf({ turn: 5, seat: 3, what: 'leader' }, story)).toBeNull();
  });

  it('picks different moments for the pictures, in order, with the end last', () => {
    const times = pictureTimes(board);
    expect(times).toHaveLength(6);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(times.at(-1)).toBe(board.length);
    expect(new Set(times.slice(0, -1).map((ms) => beatAt(board, ms))).size).toBe(5);
  });
});
