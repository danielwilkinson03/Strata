import {
  createMatch,
  distance,
  type GameEvent,
  seededRng,
  type View,
  type ViewCity,
  type ViewUnit,
  viewFor,
} from '@strata/engine';
import { describe, expect, it } from 'vitest';
import { momentOf, scenesBetween } from '../src/map/playback.ts';
import { roadsFor } from '../src/map/reach.ts';

/** The first player's view of a wide, empty plain. */
function plain(): View {
  const view = structuredClone(viewFor(createMatch({ speed: 'quick', seats: [] }, seededRng(3)), 0));
  view.tiles = view.tiles.map(() => ({ t: 'grassland', v: 1 }));
  view.units = [];
  view.cities = [];
  view.you.techs.push('roads');
  return view;
}
const START = 1000;
const unit = (type: ViewUnit['type'], owner: number, at: number): ViewUnit =>
  ({ id: `${type}${at}`, type, owner, at, hp: 100, order: null }) as ViewUnit;

describe('roads in the app', () => {
  it('finds out who attacked, however far a railway took them', () => {
    const fight = (rails: boolean) => {
      const before = plain();
      const foe = unit('warrior', 1, START + 7);
      before.units = [unit('warrior', 0, START), foe];
      before.players[1]!.atWar = true;
      if (rails) for (let i = 0; i <= 7; i++) before.tiles[START + i]!.rd = 2;
      const after = structuredClone(before);
      after.turn += 1;
      after.units[1]!.at = START + 1;
      after.you.events = [
        {
          turn: before.turn,
          type: 'fight',
          at: START,
          seat: 1,
          mine: 'warrior',
          theirs: 'warrior',
          dealt: 20,
          taken: 30,
        },
      ] as unknown as (GameEvent & { turn: number })[];
      return scenesBetween(momentOf(before), after).flatMap((s) => s.fights)[0]!.attacker;
    };
    expect(fight(true)).toEqual({ id: `warrior${START + 7}`, from: START + 1 });
    expect(fight(false)).toBeNull();
  });

  it('offers a Worker only the roads it could really build', () => {
    const view = plain();
    const worker = unit('worker', 0, START);
    const town = (id: string, at: number) => ({ id, name: id, at, owner: 0, own: {} }) as unknown as ViewCity;
    view.units = [worker];
    view.cities = [town('a', START), town('b', START + 6)];
    expect(roadsFor(view, worker).cities.map((c) => c.id)).toEqual(['b']);
    // A neighbour who has closed its borders holds all the land around the second city.
    view.tiles.forEach((t, i) => {
      const far = distance(view.grid, i, START + 6);
      if (far === 1 || far === 2) t!.o = 1;
    });
    expect(roadsFor(view, worker).cities).toEqual([]);
  });
});
