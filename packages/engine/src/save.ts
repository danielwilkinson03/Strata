/**
 * Reading and writing saved matches.
 *
 * To change the saved format: raise SAVE_VERSION, add a step to MIGRATIONS that turns the previous version
 * into the new one, and add a saved match from the previous version to test/fixtures. Never edit an old
 * step or an old fixture, because real matches depend on them.
 */
import { adoptOwn } from './adopt.ts';
import { canMake } from './rules.ts';
import type { GameState } from './types.ts';

export const SAVE_VERSION = 35;

type Saved = Record<string, unknown> & { version: number };

/** MIGRATIONS[n] turns a version n match into version n + 1. */
export const MIGRATIONS: Record<number, (old: Saved) => Saved> = {
  // Scores from before this version were never kept, so the graph starts from the upgrade.
  1: (old) => ({ ...old, history: [] }),
  // Version 3 added map types, natural wonders, raider camps and independent towns. A match that is already
  // under way keeps its map and gets no towns. Raiders may still set up camp in land nobody has claimed.
  2: (old) => ({
    ...old,
    world: { type: 'continents', size: 'standard' },
    camps: [],
    towns: [],
    players: (old.players as { plan: object }[]).map((p) => ({
      ...p,
      plan: { ...p.plan, gifts: {} },
      wonders: [],
    })),
  }),
  // Wonders, specialists and trade routes.
  3: (old) => {
    const cities = old.cities as Record<string, object>;
    return {
      ...old,
      wonders: {},
      cities: Object.fromEntries(
        Object.entries(cities).map(([id, c]) => [
          id,
          { ...c, wonders: [], specialists: {}, trade: null, route: null },
        ]),
      ),
    };
  },
  // Units gained experience and promotions.
  4: (old) => {
    const units = old.units as Record<string, object>;
    return {
      ...old,
      units: Object.fromEntries(
        Object.entries(units).map(([id, u]) => [id, { ...u, xp: 0, perks: [], pick: null }]),
      ),
    };
  },
  // Governments, policies, beliefs, great people and treasures. Everyone starts from scratch, and artifacts
  // are buried when the next turn ends, because that needs chance.
  5: (old) => ({
    ...old,
    people: {},
    treasures: {},
    sites: null,
    players: (old.players as object[]).map((p) => ({
      ...p,
      society: {
        culture: 0,
        faith: 0,
        government: 'chiefdom',
        settled: 1,
        next: null,
        policies: [],
        active: [],
        chosen: [],
        goal: null,
        beliefs: [],
        belief: null,
        points: { scientist: 0, engineer: 0, merchant: 0, artist: 0, commander: 0 },
        met: 0,
        guests: [],
      },
    })),
    cities: Object.fromEntries(
      Object.entries(old.cities as Record<string, object>).map(([id, c]) => [id, { ...c, people: [] }]),
    ),
  }),
  // Bots play at a chosen level.
  6: (old) => ({ ...old, bots: 'normal' }),
  // Treaties, deals, spies and ways to win early. All of these start from nothing, except the culture a
  // country has made. That was never counted, so it is worked out from the land its cities have claimed.
  7: (old) => {
    const pace = { blitz: 1 / 3, quick: 160 / 300, standard: 1, epic: 1.5 }[old.speed as string] ?? 1;
    const made = [0, 0, 0, 0, 0];
    type OldCity = { owner: number; culture: number; claimed: number };
    for (const c of Object.values(old.cities as Record<string, OldCity>)) {
      if (made[c.owner] === undefined) continue;
      made[c.owner]! += c.culture;
      for (let n = 0; n < c.claimed; n++) made[c.owner]! += (12 + 9 * n ** 1.25) * pace;
    }
    return {
      ...old,
      wins: ['science', 'culture', 'diplomacy'],
      pacts: [],
      flows: [],
      council: { leader: null, last: null },
      players: (old.players as { seat: number; plan: object; society: object }[]).map((p) => ({
        ...p,
        plan: { ...p.plan, deals: {}, accept: {}, leave: [], pledged: 0, vote: null },
        proposals: {},
        spies: [],
        recruits: [],
        projects: [],
        ship: null,
        society: { ...p.society, total: Math.round(made[p.seat]!), renown: [0, 0, 0, 0, 0] },
      })),
    };
  },
  // Lists of what to make next, and a technology to work towards.
  8: (old) => ({
    ...old,
    players: (old.players as object[]).map((p) => ({ ...p, goal: null })),
    cities: Object.fromEntries(
      Object.entries(old.cities as Record<string, object>).map(([id, c]) => [id, { ...c, queue: [] }]),
    ),
  }),
  // Places get names when the next turn ends, because that needs chance. There are no abandoned settlements,
  // because the land around some countries is already explored and around others it is not.
  9: (old) => ({
    ...old,
    places: null,
    finds: [],
    players: (old.players as { plan: object }[]).map((p) => ({ ...p, plan: { ...p.plan, names: {} } })),
  }),
  // Cities and promises in deals, reputation, embargoes and public statements. Nobody has a past yet.
  10: (old) => {
    type OldDeal = { give: object; take: object };
    const deals = (list: Record<number, OldDeal>) =>
      Object.fromEntries(
        Object.entries(list).map(([seat, d]) => [
          seat,
          { ...d, give: { ...d.give, cities: [], vows: [] }, take: { ...d.take, cities: [], vows: [] } },
        ]),
      );
    type OldPlayer = { plan: { deals: Record<number, OldDeal> }; proposals: Record<number, OldDeal> };
    return {
      ...old,
      vows: [],
      deeds: [],
      embargoes: [],
      statements: [],
      players: (old.players as OldPlayer[]).map((p) => ({
        ...p,
        plan: { ...p.plan, deals: deals(p.plan.deals), words: {}, embargo: {} },
        proposals: deals(p.proposals),
      })),
    };
  },
  // Roads and railways. There are none yet: traders and Workers start laying them from the next turn on.
  11: (old) => old,
  // The World Council's votes on rules, and coalitions. A match past its middle joins in from the next vote.
  12: (old) => ({
    ...old,
    laws: { agenda: null, active: [], last: null },
    coalitions: [],
    players: (old.players as { plan: object }[]).map((p) => ({
      ...p,
      plan: { ...p.plan, join: {}, laws: {} },
    })),
  }),
  // Feats, head starts and personal goals. Everyone's record starts from the upgrade, and what they already
  // have counts when the next turn ends.
  13: (old) => ({
    ...old,
    players: (old.players as { society: object }[]).map((p) => ({
      ...p,
      society: { ...p.society, honours: [] },
      feats: { tally: {}, starts: {}, waiting: [], stage: -1, offer: [], aim: null },
    })),
  }),
  // Natural disasters. A match begun without them stays without.
  14: (old) => ({ ...old, disasters: null }),
  // Beliefs that travel, and spies who know which treasures a city shows. Nobody follows foreign beliefs yet.
  15: (old) => {
    type OldPlayer = { plan: object; spies: { report: object | null }[] };
    return {
      ...old,
      cities: Object.fromEntries(
        Object.entries(old.cities as Record<string, object>).map(([id, c]) => [id, { ...c, followers: {} }]),
      ),
      players: (old.players as OldPlayer[]).map((p) => ({
        ...p,
        plan: { ...p.plan, pilgrims: null },
        spies: p.spies.map((s) => ({ ...s, report: s.report && { ...s.report, treasures: [] } })),
      })),
    };
  },
  // Marks on the map.
  16: (old) => ({ ...old, players: (old.players as object[]).map((p) => ({ ...p, pins: [] })) }),
  // Bargains with raiders and soldiers for rent. Raiders already out join the nearest camp as the next turn ends.
  17: (old) => ({
    ...old,
    players: (old.players as { plan: object }[]).map((p) => ({
      ...p,
      plan: { ...p.plan, camps: {}, hire: [], stay: {} },
    })),
  }),
  // Trenches and forts. Nobody has any yet: soldiers who hold their ground start to dig when the turn ends.
  18: (old) => old,
  // The story of the match. It starts when the next turn ends, with the world as it is by then.
  19: (old) => ({ ...old, story: { frames: [], moments: [], era: null } }),
  // Independent towns ask for things. The first requests come a few turns apart.
  20: (old) => ({
    ...old,
    towns: (old.towns as object[]).map((t, n) => ({
      ...t,
      ask: null,
      asked: null,
      asksFrom: (old.turn as number) + 1 + n,
      helped: [0, 0, 0, 0, 0],
    })),
    players: (old.players as { plan: object }[]).map((p) => ({ ...p, plan: { ...p.plan, aid: [] } })),
  }),
  // Golden and dark ages. When the next turn ends, what countries have done so far is noted without fame, and
  // from then on they earn it.
  21: (old) => ({
    ...old,
    players: (old.players as { society: object }[]).map((p) => ({
      ...p,
      society: { ...p.society, age: { kind: 'steady', era: 0, focus: [] } },
      ages: { era: null, glories: [], low: 0, high: 0, picks: [], last: [], past: [] },
    })),
  }),
  // Rulers. Everyone goes on under the leader their country has had all along, until the next succession.
  22: (old) => {
    const first: Record<string, string> = {
      egypt: 'hatshepsut',
      rome: 'augustus',
      mali: 'mansa-musa',
      japan: 'tokugawa-ieyasu',
      inca: 'pachacuti',
      england: 'elizabeth-i',
      persia: 'cyrus',
      maurya: 'ashoka',
      greece: 'pericles',
      china: 'taizong',
      ethiopia: 'menelik-ii',
      ottomans: 'suleiman',
      france: 'louis-xiv',
      khmer: 'jayavarman-vii',
      maya: 'pakal',
      aztec: 'moctezuma-i',
      korea: 'sejong',
      russia: 'catherine',
      brazil: 'pedro-ii',
      america: 'lincoln',
    };
    const [turn, limit] = [old.turn as number, old.turnLimit as number];
    const stage = [1, 2, 3].filter((n) => Math.round((limit * n) / 4) < turn).length;
    return {
      ...old,
      players: (old.players as { civ: string; society: object }[]).map((p) => ({
        ...p,
        society: { ...p.society, reigns: [{ ruler: first[p.civ], stage, from: 1 }], heir: null },
      })),
    };
  },
  // City districts. No city has any yet.
  23: (old) => ({
    ...old,
    cities: Object.fromEntries(
      Object.entries(old.cities as Record<string, object>).map(([id, c]) => [id, { ...c, plots: {} }]),
    ),
  }),
  // World's Fairs and Olympic Games. Those already over are not made up for.
  24: (old) => ({
    ...old,
    fairs: { open: null, held: [] },
    players: (old.players as { society: object }[]).map((p) => ({
      ...p,
      society: { ...p.society, medals: [] },
      giving: 0,
    })),
  }),
  // Generals and armies. Nobody has any yet: cities can train a general from now on.
  25: (old) => old,
  // Players whose country has fallen can lead a town. Whoever fell before is not waited for, but may choose one.
  26: (old) => ({
    ...old,
    players: (old.players as { plan: object }[]).map((p) => ({
      ...p,
      leads: null,
      choosing: false,
      plan: { ...p.plan, lead: null },
    })),
  }),
  // Small towns and governors. Every settlement so far is a full city, and nobody has a governor yet.
  27: (old) => ({
    ...old,
    cities: Object.fromEntries(
      Object.entries(old.cities as Record<string, object>).map(([id, c]) => [id, { ...c, small: null }]),
    ),
    players: (old.players as { plan: object }[]).map((p) => ({
      ...p,
      governors: [],
      plan: { ...p.plan, roles: {}, governors: {} },
    })),
  }),
  // Moments from history that ask for a decision. A match under way joins in with the part it is in.
  28: (old) => ({
    ...old,
    players: (old.players as { society: object }[]).map((p) => ({
      ...p,
      society: { ...p.society, boons: [] },
      fate: { part: -1, open: null, coming: [], past: [] },
    })),
  }),
  // Power and climate change. A match begun without them stays without, because its countries were not built for it.
  29: (old) => ({ ...old, climate: null }),
  // Rules chosen with the match. One already under way keeps the usual ones.
  30: (old) => ({
    ...old,
    rules: { era: 0, nukes: true, raiders: false, shuffled: false, homes: false, power: false },
    tree: null,
    players: (old.players as { society: object }[]).map((p) => ({
      ...p,
      society: { ...p.society, power: null },
    })),
  }),
  // Companies. Nobody has founded any yet.
  31: (old) => ({
    ...old,
    companies: [],
    players: (old.players as { plan: object }[]).map((p) => ({ ...p, plan: { ...p.plan, companies: {} } })),
  }),
  // Cities that change sides, and national parks. No city is on its way out yet, and no land is protected.
  32: (old) => ({
    ...old,
    cities: Object.fromEntries(
      Object.entries(old.cities as Record<string, object>).map(([id, c]) => [id, { ...c, drift: null }]),
    ),
    players: (old.players as { plan: object; ages: { glories: { id: string; fame: number }[] } }[]).map(
      (p) => ({
        ...p,
        plan: { ...p.plan, parks: {} },
        // A city that once was theirs is no great deed when it comes back, whichever way it does.
        ages: {
          ...p.ages,
          glories: p.ages.glories.flatMap((g) =>
            g.id === 'conquest' && !g.fame ? [g, { ...g, id: 'welcome' }] : [g],
          ),
        },
      }),
    ),
  }),
  // Crises at the end of an era. A match begun without them stays without, like the one with disasters.
  33: (old) => ({
    ...old,
    crises: null,
    rules: { ...(old.rules as object), crises: false },
    players: (old.players as { plan: object }[]).map((p) => ({ ...p, plan: { ...p.plan, welcome: {} } })),
  }),
  // Moves and new cities that happen while the turn is open. Orders already given are still carried out as it ends.
  34: (old) => old,
};

/** Saved by a newer version of the game than this one. Nothing is wrong with it, so never replace it. */
export class NewerSave extends Error {
  constructor(version: number) {
    super(`This match was saved by a newer version of the game (${version})`);
  }
}

export const serialize = (state: GameState): string => JSON.stringify(state);

export function deserialize(json: string): GameState {
  let saved = JSON.parse(json) as Saved;
  if (!Number.isInteger(saved?.version)) throw new Error('This is not a saved match');
  if (saved.version > SAVE_VERSION) throw new NewerSave(saved.version);
  const upgraded = saved.version < SAVE_VERSION;
  while (saved.version < SAVE_VERSION) {
    const step = MIGRATIONS[saved.version];
    if (!step) throw new Error(`No way to upgrade a match from version ${saved.version}`);
    saved = { ...step(saved), version: saved.version + 1 };
  }
  const state = saved as unknown as GameState;
  adoptOwn(state);
  if (upgraded) dropImpossible(state);
  return state;
}

/** Rules change between versions. A city whose work is no longer allowed is cleared, so the player is asked again. Gold paid for it comes back. */
function dropImpossible(state: GameState): void {
  for (const c of Object.values(state.cities)) {
    if (!c.making || canMake(state, c, c.making)) continue;
    c.making = null;
    const p = state.players[c.owner];
    if (p && c.paid) p.gold += c.paid;
    delete c.paid;
  }
}
