import {
  applyAction,
  createMatch,
  MOVE_PARTS,
  movesOf,
  nextStep,
  RAIDERS,
  runStep,
  seededRng,
  UNITS,
  type View,
  type ViewUnit,
  viewFor,
} from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { cuesFor } from '../src/audio/cues.ts';
import { asBegun, momentOf, sceneNow, scenesBetween } from '../src/map/playback.ts';
import { happensNow, obstacle, reachable } from '../src/map/reach.ts';
import { needsOrders } from '../src/screens/game/shared.ts';
import { instantNews } from '../src/text.ts';

const see = (state: Parameters<typeof viewFor>[0], seat = 0): View => structuredClone(viewFor(state, seat));

describe('orders that happen at once', () => {
  it('says beforehand what the server will do, on any map and at war', () => {
    const rng = seededRng(6);
    const state = createMatch({ speed: 'blitz', seats: [] }, rng);
    const seen = { now: 0, later: 0, refused: 0, far: 0 };
    while (state.turn < 50) {
      const { turn } = state;
      while (state.turn === turn) runStep(state, nextStep(state)!, rng);
      if (turn % 5) continue;
      const trial = structuredClone(state);
      for (const p of trial.players) p.confirmed = false;
      for (const seat of [0, 1, 2, 3, 4])
        for (const { id } of see(trial, seat).units.filter((u) => u.owner === seat)) {
          const view = see(trial, seat);
          const u = view.units.find((o) => o.id === id)!;
          const near = reachable(view, u);
          const to = [near[0], near.at(-1), u.at + 1, u.at + 5, u.at + view.grid.width * 2].flatMap((t) =>
            t !== undefined && t !== u.at && t >= 0 && t < view.tiles.length ? [t] : [],
          )[Math.floor(rng() * 5)];
          if (to === undefined) continue;
          const order = { do: 'move', to } as const;
          const problem = obstacle(view, u, order);
          const now = happensNow(view, u, order);
          const known = trial.players[seat]!.events.length;
          const reply = applyAction(trial, seat, trial.turn, { type: 'order', unit: id, order }, rng);
          const what = `${u.type} on ${u.at} to ${to}, turn ${turn}: ${JSON.stringify(reply)}, expected ${problem}`;
          expect(reply.ok, what).toBe(problem === null);
          if (!reply.ok) {
            seen.refused++;
            continue;
          }
          const real = trial.units[id]!;
          const told = trial.players[seat]!.events.slice(known).some((e) => e.type === 'blocked');
          if (!now) {
            expect(real, what).toMatchObject({ at: u.at, order });
            seen.later++;
          } else if (near.includes(to)) {
            if (!told) expect(real.at, what).toBe(to);
            seen.now++;
          } else {
            expect(real.at, what).not.toBe(to);
            seen.far++;
          }
        }
    }
    for (const n of Object.values(seen)) expect(n, JSON.stringify(seen)).toBeGreaterThan(2);
  });

  it('shows the unit walking and the new city, and never shows them again as the turn ends', () => {
    const rng = seededRng(4);
    const state = createMatch({ speed: 'blitz', seats: [{ kind: 'human', name: 'Ann' }] }, rng);
    const start = see(state);
    const act = (unit: ViewUnit, order: Parameters<typeof happensNow>[2]) =>
      applyAction(state, 0, 1, { type: 'order', unit: unit.id, order }, rng);

    const scout = start.units.find((u) => u.owner === 0 && UNITS[u.type].kind === 'military')!;
    const to = reachable(start, scout).at(-1)!;
    expect(act(scout, { do: 'move', to }).ok).toBe(true);
    const moved = see(state);
    expect(sceneNow(start, moved)!.moves).toEqual([
      expect.objectContaining({ id: scout.id, path: expect.arrayContaining([to]) }),
    ]);
    expect(moved.units.find((u) => u.id === scout.id)!.left).toBeLessThan(movesOf(scout) * MOVE_PARTS);
    expect(needsOrders(start).some((u) => u.id === scout.id)).toBe(true);
    expect(needsOrders(moved).some((u) => u.id === scout.id)).toBe(false);
    expect(sceneNow(moved, see(state))).toBeNull();

    const settler = moved.units.find((u) => u.owner === 0 && u.type === 'settler')!;
    expect(act(settler, { do: 'found' }).ok).toBe(true);
    const founded = see(state);
    const scene = sceneNow(moved, founded)!;
    expect(scene.founded).toEqual(founded.cities.filter((c) => c.own).map((c) => c.id));
    expect(scene.gone).toContainEqual({ id: settler.id, died: false });
    expect(cuesFor(moved, founded)).toContain('founded');

    applyAction(state, 0, 1, { type: 'confirm' });
    while (state.turn === 1) runStep(state, nextStep(state)!, rng);
    const after = see(state);
    const played = scenesBetween(momentOf(founded), after);
    expect(played.flatMap((s) => s.founded)).toEqual([]);
    expect(played.flatMap((s) => s.moves).some((m) => m.id === scout.id)).toBe(false);
    expect(cuesFor(founded, after)).not.toContain('founded');
    expect(sceneNow(founded, after)).toBeNull();

    // Watching the last turn again leaves out what the player has done since.
    const begun = momentOf(after);
    const u = after.units.find((x) => x.id === scout.id)!;
    const back = reachable(after, u)[0]!;
    expect(
      applyAction(state, 0, 2, { type: 'order', unit: u.id, order: { do: 'move', to: back } }, rng).ok,
    ).toBe(true);
    const later = asBegun(see(state), begun);
    expect(scenesBetween(momentOf(founded), later)).toEqual(scenesBetween(momentOf(founded), after));
  });

  it('lets a tired general send a fresh soldier at an enemy', () => {
    const state = createMatch({ speed: 'blitz', seats: [] }, seededRng(4));
    const view = see(state);
    const base = view.units.find((u) => u.owner === 0 && u.type === 'warrior')!;
    const g = { ...base, id: 'g', type: 'general' as const, left: 0 };
    const soldier = { ...base, id: 's', army: 'g' };
    const foe = { ...base, id: 'f', owner: RAIDERS, at: base.at + 1 };
    const order = { do: 'move', to: foe.at } as const;
    const withArmy = (left?: number) => ({
      ...view,
      units: [g, left === undefined ? soldier : { ...soldier, left }, foe],
    });
    expect(obstacle(withArmy(), g, order, true)).toBeNull();
    expect(obstacle(withArmy(0), g, order, true)).toBe('no-moves');
    expect(obstacle(withArmy(), g, order)).toBe('no-moves');
  });

  it('tells at once that the way was closed, and only then', () => {
    const state = createMatch({ speed: 'blitz', seats: [] }, seededRng(4));
    const before = see(state);
    state.players[0]!.events.push({ turn: 1, type: 'blocked', unit: 'scout', at: 5 });
    const after = see(state);
    expect(instantNews(before, after)).toContain('blocked');
    expect(instantNews(after, see(state))).toBeNull();
    expect(instantNews(before, { ...after, turn: 2 })).toBeNull();
  });
});
