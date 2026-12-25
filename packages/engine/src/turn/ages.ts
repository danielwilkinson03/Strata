/** Notes each country's great deeds as the turn ends, and begins a new age when the calendar reaches an era. */
import { type Ages, ageAfter, fameIn, fameNeeded, fameOf, type Glory, picksOpen, stepAt } from '../ages.ts';
import { tell } from '../combat.ts';
import { GLORIES, GLORY_IDS, type GloryId } from '../content/ages.ts';
import { featCounter } from '../feats.ts';
import { colOf } from '../hex.ts';
import type { GameEvent, GameState, Player } from '../types.ts';
import { calendarEra } from '../world/owners.ts';

type Done = readonly [id: GloryId, of: string];

/** The great deed that a piece of news stands for, if any. */
function gloryIn(e: GameEvent, seat: number): Done | null {
  switch (e.type) {
    case 'wonder-built':
      return e.seat === seat ? ['wonder', e.wonder] : null;
    case 'project':
      return e.seat === seat ? ['project', e.project] : null;
    case 'council':
      return e.leader === seat ? ['leader', ''] : null;
    case 'coalition':
      return e.mine && e.end === 'won' ? ['coalition', `${e.against}`] : null;
    case 'aim-reached':
      return ['goal', e.aim];
    case 'took-city':
      return ['conquest', e.city];
    case 'joined-city':
      return e.to === seat ? ['welcome', e.city] : null;
    case 'wonder':
      return ['landmark', e.wonder];
    case 'person':
      return ['person', e.person];
    case 'era':
      return ['era', `${e.era}`];
    case 'town-ally':
      return e.on ? ['ally', e.town] : null;
    case 'favourite':
      return e.by === seat && e.on ? ['favourite', `${e.of}`] : null;
    case 'place':
      return ['place', e.place];
    case 'camp-cleared':
      return ['camp', `${e.at}`];
    case 'treasure':
      return e.traded ? null : ['treasure', e.treasure];
    case 'pact':
      return ['pact', `${e.pact}:${e.seat}`];
    case 'crisis-over':
      return e.grade === 'well' ? ['crisis', `${e.era}`] : null;
    case 'spy-done':
      return ['mission', e.mission];
    default:
      return null;
  }
}

/** Whether the country knows something of the world at every longitude. */
function roundTheWorld(state: GameState, p: Player): boolean {
  const seen = new Set<number>();
  p.known.forEach((k, i) => {
    if (k) seen.add(colOf(state.grid, i));
  });
  return seen.size === state.grid.width;
}

/** Great deeds that show in what the country has, whether or not they were noted before. */
function standing(state: GameState, p: Player): Done[] {
  const out: Done[] = [];
  const count = featCounter(state, p.seat);
  for (const id of GLORY_IDS) {
    const { steps } = GLORIES[id];
    if (!steps) continue;
    const have = count(steps.feat);
    let before = 0;
    steps.at.forEach((_, i) => {
      // In a short match two steps can take the same number. Then the later one is left out.
      const need = stepAt(id, i, state.speed);
      if (have >= need && need > before) out.push([id, `${i}`]);
      before = need;
    });
  }
  if (p.met.length === state.players.length - 1) out.push(['everyone', '']);
  if (!p.ages.glories.some((g) => g.id === 'voyage') && roundTheWorld(state, p)) out.push(['voyage', '']);
  return out;
}

export function resolveAges(state: GameState): void {
  const next = calendarEra(state.turn + 1, state.turnLimit);
  for (const p of state.players) {
    if (!p.alive) continue;
    const { ages } = p;
    settlePicks(p, ages);
    if (ages.era === null) join(state, p, next);
    else {
      note(state, p);
      if (next > ages.era) begin(state, p, ages.era, next);
    }
  }
}

function settlePicks(p: Player, ages: Ages): void {
  const { age } = p.society;
  age.focus.push(...ages.picks.slice(0, picksOpen(age)));
  if (age.kind !== 'dark' && age.focus.length) ages.last = [...age.focus];
  ages.picks = [];
}

/** A match that began before there were ages. What was done until now is noted, but brings no fame. */
function join(state: GameState, p: Player, era: number): void {
  const known = p.events.flatMap((e) => {
    const done = gloryIn(e, p.seat);
    return done ? [done] : [];
  });
  for (const c of Object.values(state.cities))
    if (c.owner === p.seat) for (const w of c.wonders) known.push(['wonder', w]);
  for (const [id, of] of [...known, ...standing(state, p)])
    if (!has(p.ages.glories, id, of)) p.ages.glories.push({ id, of, turn: state.turn, fame: 0 });
  p.ages.era = era;
  p.society.age.era = era;
  // Part of the era has passed already, so it cannot end in a dark age.
  Object.assign(p.ages, fameNeeded(era, { kind: 'steady', fame: null, cities: citiesOf(state, p.seat) }), {
    low: 0,
  });
}

const has = (all: readonly Glory[], id: GloryId, of: string): boolean =>
  all.some((g) => g.id === id && g.of === of);
const citiesOf = (state: GameState, seat: number): number =>
  Object.values(state.cities).filter((c) => c.owner === seat).length;

function note(state: GameState, p: Player): void {
  const { glories } = p.ages;
  const news = p.events.flatMap((e) => {
    const done = e.turn === state.turn && gloryIn(e, p.seat);
    return done ? [done] : [];
  });
  // Taking back what was one's own is no great deed.
  for (const e of p.events) {
    if (e.type !== 'lost-city' && e.type !== 'ceded' && e.type !== 'joined-city') continue;
    if (e.turn !== state.turn || (e.type !== 'lost-city' && e.from !== p.seat)) continue;
    for (const id of ['conquest', 'welcome'] as const)
      if (!has(glories, id, e.city)) glories.push({ id, of: e.city, turn: state.turn, fame: 0 });
  }
  const fresh: Glory[] = [];
  for (const [id, of] of [...news, ...standing(state, p)]) {
    if (has(glories, id, of)) continue;
    const g = { id, of, turn: state.turn, fame: fameOf(id, glories, p.society.age.kind) };
    glories.push(g);
    fresh.push(g);
  }
  if (fresh.length)
    tell(state, p.seat, {
      type: 'glory',
      glories: fresh.map(({ id, of, fame }) => ({ id, of, fame })),
    } as never);
}

function begin(state: GameState, p: Player, old: number, era: number): void {
  const { ages, society } = p;
  const fame = fameIn(ages, old, state.turnLimit);
  const kind = ageAfter(fame, ages, society.age.kind);
  society.age = { kind, era, focus: [] };
  ages.past.push(kind);
  ages.era = era;
  Object.assign(ages, fameNeeded(era, { kind, fame, cities: citiesOf(state, p.seat) }));
  tell(state, p.seat, { type: 'age', seat: p.seat, kind, era } as never);
  // The whole world notices a golden or a dark age.
  if (kind !== 'steady')
    for (const o of state.players)
      if (o.alive && o.met.includes(p.seat))
        tell(state, o.seat, { type: 'age', seat: p.seat, kind, era } as never);
}
