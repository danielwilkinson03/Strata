/** Steps towards winning before the last turn: space projects, renown and the World Council. */
import { tell } from '../combat.ts';
import type { ProjectId } from '../content/victories.ts';
import { parseVow } from '../content/vows.ts';
import { type Rng, shuffle } from '../rng.ts';
import type { City, GameState, Item } from '../types.ts';
import {
  canStartProject,
  councilTurns,
  flightTurns,
  isFavourite,
  renownOf,
  renownTies,
  votesNeeded,
  votesOf,
} from '../victory.ts';
import { inRace } from '../world/owners.ts';
import { keepWord } from './standing.ts';

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Finishes space projects. Two cities of one country may complete the same one together: only one counts. */
export function resolveProjects(
  state: GameState,
  finished: { city: City; project: ProjectId }[],
  rng: Rng,
): void {
  for (const { city, project } of shuffle(rng, finished)) {
    const p = state.players[city.owner]!;
    if (!canStartProject(state, p.seat, project)) continue;
    const item: Item = `project:${project}`;
    p.projects.push(project);
    for (const c of Object.values(state.cities)) {
      if (c.owner !== p.seat) continue;
      delete c.stock[item];
      if (c.making === item) c.making = null;
    }
    const lands = project === 'mars' ? state.turn + flightTurns(state.speed) : undefined;
    if (lands !== undefined) p.ship = { city: city.id, lands };
    for (const o of state.players)
      tell(state, o.seat, {
        type: 'project',
        project,
        seat: o === p || o.met.includes(p.seat) ? p.seat : null,
        ...(lands === undefined ? {} : { lands }),
        ...(o === p ? { city: city.name, at: city.at } : {}),
      } as never);
  }
}

/** An expedition is guided from the city that launched it. If that city falls, the way to Mars is lost. */
export function watchShips(state: GameState): void {
  for (const p of state.players) {
    if (!p.ship || state.cities[p.ship.city]?.owner === p.seat) continue;
    p.ship = null;
    p.projects = p.projects.filter((id) => id !== 'mars');
    for (const o of state.players)
      tell(state, o.seat, {
        type: 'ship-lost',
        seat: o === p || o.met.includes(p.seat) ? p.seat : null,
      } as never);
  }
}

/** `made` is the culture each country made this turn. It is what its people compare foreign culture with. */
export function resolveRenown(state: GameState, made: readonly number[]): void {
  const living = state.players.filter((p) => p.alive);
  const pairs = living.flatMap((p) =>
    p.met.filter((seat) => state.players[seat]!.alive).map((seat) => ({ p, seat })),
  );
  const before = pairs.map(({ p, seat }) => isFavourite(state, p.seat, seat));
  for (const p of living) p.society.total = round1(p.society.total + made[p.seat]!);
  for (const p of living) {
    const base = renownOf(state, p.seat);
    if (!base) continue;
    for (const seat of p.met)
      if (state.players[seat]!.alive)
        p.society.renown[seat] = round1(
          p.society.renown[seat]! + (base * (100 + renownTies(state, p.seat, seat))) / 100,
        );
  }
  if (!state.wins.includes('culture')) return;
  pairs.forEach(({ p, seat }, i) => {
    const on = isFavourite(state, p.seat, seat);
    if (on === before[i]) return;
    for (const s of [p.seat, seat]) tell(state, s, { type: 'favourite', by: p.seat, of: seat, on } as never);
  });
}

/** Counts the votes on a council turn. Returns the country that has been elected twice running, if any. */
export function resolveCouncil(state: GameState): number | null {
  if (!state.wins.includes('diplomacy') || !councilTurns(state.turnLimit).includes(state.turn)) return null;
  const votes = state.players
    .filter((p) => p.alive)
    .map((p) => {
      // Whoever promised a vote and chose nobody keeps the promise.
      const vow = state.vows.find((v) => v.by === p.seat && parseVow(v.what).kind === 'elect');
      const choice = p.plan.vote ?? (vow ? parseVow(vow.what).on! : null);
      const to = choice !== null && inRace(state, choice) ? choice : null;
      return { seat: p.seat, to, count: votesOf(state, p.seat) };
    });
  const needed = votesNeeded(state);
  const total = (seat: number) => votes.reduce((sum, v) => sum + (v.to === seat ? v.count : 0), 0);
  // More than half is needed, so there can never be two.
  const leader = state.players.find((p) => total(p.seat) >= needed)?.seat ?? null;
  const again = leader !== null && leader === state.council.leader;
  state.council = { leader, last: { turn: state.turn, votes, needed } };
  for (const p of state.players) tell(state, p.seat, { type: 'council', leader, again } as never);
  keepWord(state, (v) => {
    const { kind, on } = parseVow(v.what);
    // A promise about someone who has fallen since then cannot be kept or broken.
    if (kind !== 'elect' || !inRace(state, on!)) return null;
    return votes.find((x) => x.seat === v.by)?.to === on;
  });
  return again ? leader : null;
}
