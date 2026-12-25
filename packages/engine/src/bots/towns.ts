/** How the bot wins over independent towns: by doing what they ask when it is no great trouble, and with spare gold. */
import { type BuildingId, plainBuilding } from '../content/buildings.ts';
import { disc, distance } from '../hex.ts';
import type { ViewTown, ViewUnit } from '../types.ts';
import { type AskKind, GUARD_NEAR } from '../world/asks.ts';
import { giftScale } from '../world/towns.ts';
import type { Mind } from './mind.ts';

type Asking<K extends AskKind> = ViewTown & { ask: Extract<NonNullable<ViewTown['ask']>, { kind: K }> };

/** Towns that still wait for this bot to do one kind of thing. A stand-in leaves that choice to the player. */
export const asking = <K extends AskKind>(m: Mind, kind: K): Asking<K>[] =>
  m.mode === 'play' || m.mode === 'advise'
    ? m.view.towns.filter((t): t is Asking<K> => t.ask?.kind === kind && !t.ask.done && !t.atWar)
    : [];

/** What a town's thanks are worth, next to what a building or a trade route makes each turn. */
export const favour = (m: Mind): number => 9 * m.manner.trade;

export const wantsBuilding = (m: Mind, id: BuildingId): boolean =>
  asking(m, 'building').some((t) => t.ask.building === plainBuilding(id));

/** Lends towns what they ask for, as long as its own people do not go without, or are happy enough. */
function lend(m: Mind): void {
  const goods = { ...m.view.you.goods };
  const content = m.myCities.every((c) => c.own!.happiness.total >= 2);
  for (const { owner, ask } of asking(m, 'goods')) {
    const have = goods[ask.resource] ?? 0;
    if (have < (content ? 1 : 2) || m.rng() > 0.5 * m.manner.trade) continue;
    m.add({ type: 'aid', town: owner, on: true });
    goods[ask.resource] = have - 1;
  }
}

/** Sends a soldier with nothing better to do to a town that wants one near. `posts` holds towns that have one. */
export function keepWatch(m: Mind, u: ViewUnit, posts: Set<number>): boolean {
  const { grid } = m.view;
  const far = (t: ViewTown) => distance(grid, t.at, u.at);
  const town = asking(m, 'guard')
    .filter((t) => !posts.has(t.owner) && far(t) <= 10)
    .sort((a, b) => far(a) - far(b))[0];
  if (!town || u.hp < 60) return false;
  if (far(town) > GUARD_NEAR) {
    const spot = disc(grid, town.at, GUARD_NEAR)
      .filter((i) => m.canStand(u, i) && !m.closed(u, i))
      .sort((a, b) => distance(grid, a, u.at) - distance(grid, b, u.at))[0];
    if (spot === undefined || !m.go(u, spot)) return false;
  } else m.dig(u);
  posts.add(town.owner);
  return true;
}

/** Spare gold goes to the town that is closest to becoming a friend or an ally. */
export function courtTowns(m: Mind): void {
  lend(m);
  const purse = m.gold - 40;
  const choice = m.view.towns
    .filter((t) => !t.atWar && t.standing < t.allyAt + 15)
    .sort((a, b) => a.allyAt - a.standing - (b.allyAt - b.standing))[0];
  if (!choice || purse < 25 || m.rng() > 0.3 * m.manner.trade * m.skill.spending) return;
  const gold = Math.min(Math.round(100 * giftScale(m.view.turn, m.view.turnLimit)), Math.floor(purse / 2));
  m.add({ type: 'gift', town: choice.owner, gold });
  m.gold -= gold;
}
