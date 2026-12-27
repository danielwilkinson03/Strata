import { ERAS, type GameEvent, TECHS, UNITS, type UnitTypeId, type View } from '@strata/engine';

/** Every sound effect. When several belong to one new turn, the ones nearer the top are heard. */
export const CUES = [
  'victory',
  'defeat',
  'triumph',
  'loss',
  'era',
  'war',
  'peace',
  'founded',
  'battle-guns',
  'battle-steel',
  'warning',
  'learned',
  'met',
  'built',
  'new-turn',
  'end-turn',
  'order',
  'tap',
] as const;
export type Cue = (typeof CUES)[number];

/** More than this at once is noise. The news panel lists everything. */
const MOST = 2;

/** Units from this era on fight with gunpowder. */
const GUNPOWDER = ERAS.findIndex((e) => e.id === 'renaissance');

const usesGuns = (unit: UnitTypeId | null): boolean => {
  const tech = unit && UNITS[unit].tech;
  return !!tech && TECHS[tech].era >= GUNPOWDER;
};

function cueFor(e: GameEvent, seat: number): Cue | null {
  switch (e.type) {
    case 'took-city':
      return 'triumph';
    case 'lost-city':
      return 'loss';
    case 'lost-unit':
    case 'covered':
    case 'broke':
    case 'blocked':
    case 'found-failed':
    case 'wonder-missed':
    case 'trade-ended':
    case 'upgrade-failed':
    case 'no-supply':
    case 'lost-land':
    case 'deal-failed':
    case 'deal-broken':
    case 'spy-failed':
    case 'sacked':
    case 'pillaged':
    case 'plundered':
    case 'raid-refused':
    case 'hire-failed':
    case 'unpaid':
    case 'company-failed':
    case 'company-idle':
    case 'company-fled':
    case 'disaster-coming':
    case 'crisis-omen':
    case 'crisis':
    case 'sick':
    case 'folk-missed':
    case 'folk-stripped':
    case 'folk-risen':
    case 'sea-warning':
      return 'warning';
    case 'flooded':
      return e.dry ? null : 'loss';
    case 'disaster':
      return e.hurt || e.land || e.cities.length ? 'loss' : null;
    case 'nuke-loss':
      return 'loss';
    case 'nuke':
      return e.stopped ? 'warning' : 'battle-guns';
    case 'level':
    case 'upgraded':
    case 'road':
      return 'built';
    case 'wonder-built':
      return e.seat === seat ? 'triumph' : null;
    case 'eliminated':
      return e.seat === seat ? 'defeat' : null;
    case 'fight':
      return usesGuns(e.mine) || usesGuns(e.theirs) ? 'battle-guns' : 'battle-steel';
    case 'captured':
    case 'camp-cleared':
      return 'battle-steel';
    case 'peace-offer':
    case 'town-met':
    case 'town-asks':
      return 'met';
    case 'town-thanks':
    case 'healed':
    case 'folk-home':
    case 'folk-guided':
      return 'peace';
    case 'recovered':
      return e.lost ? null : 'learned';
    case 'crisis-over':
      return e.grade === 'well' ? 'triumph' : null;
    case 'town-ally':
      return e.on ? 'peace' : 'warning';
    case 'town-friend':
      return e.on ? 'peace' : 'warning';
    case 'lead-failed':
      return 'warning';
    case 'town-lead':
      return e.seat === seat ? 'triumph' : 'met';
    case 'wonder':
    case 'place':
    case 'find':
    case 'policy':
    case 'belief':
    case 'spy-free':
    case 'government':
    case 'head-start':
      return 'learned';
    case 'person':
    case 'treasure':
    case 'aim-reached':
      return 'triumph';
    case 'age':
      if (e.seat !== seat || e.kind === 'steady') return null;
      return e.kind === 'dark' ? 'loss' : 'triumph';
    case 'deal-offer':
      return 'met';
    case 'deal':
    case 'raid-deal':
      return 'peace';
    case 'hired':
    case 'park':
      return 'built';
    case 'drift':
      return e.owner === seat && e.on ? 'warning' : null;
    case 'company-grew':
      return 'built';
    case 'company':
      return e.seat === seat ? 'built' : null;
    case 'monopoly':
      return e.seat !== seat ? null : e.on ? 'triumph' : 'warning';
    case 'ally-war':
      return 'war';
    case 'joined-city':
    case 'ceded':
      return e.to === seat ? 'triumph' : 'loss';
    case 'promise':
      return e.kept ? null : 'warning';
    case 'pact-ending':
      return e.byMe ? null : 'warning';
    case 'sharing':
      return e.by !== seat ? null : e.on ? 'learned' : 'warning';
    case 'pilgrims':
      return e.arrived ? 'learned' : 'warning';
    case 'spied':
      return e.worked ? 'warning' : 'learned';
    case 'dilemma':
      return 'met';
    case 'dilemma-back':
    case 'spy-new':
    case 'spy-done':
      return 'learned';
    case 'project':
      return e.seat === seat ? 'triumph' : e.project === 'mars' ? 'warning' : null;
    case 'ship-lost':
      return e.seat === seat ? 'loss' : null;
    case 'favourite':
      return (e.by === seat) === e.on ? 'triumph' : 'warning';
    case 'power':
      return e.seat !== seat ? null : e.to > e.from ? 'triumph' : 'warning';
    case 'ruler':
      return e.seat === seat ? 'triumph' : null;
    case 'council':
      return e.leader === seat ? 'triumph' : e.leader === null ? null : 'warning';
    case 'fair-open':
      return 'met';
    case 'fair-over':
      return e.medal === 'gold' ? 'triumph' : e.medal ? 'learned' : null;
    case 'call':
      return 'warning';
    case 'law':
      return e.passed ? 'learned' : null;
    case 'joined':
      return e.on && e.against === seat ? 'warning' : null;
    case 'coalition':
      if (e.mine) return e.end === 'won' ? 'triumph' : e.end === 'failed' ? 'warning' : null;
      return e.against !== seat ? null : e.end === 'formed' || e.end === 'won' ? 'warning' : 'peace';
    case 'war':
    case 'peace':
    case 'era':
    case 'founded':
    case 'learned':
    case 'met':
    case 'built':
      return e.type;
    default:
      return null;
  }
}

const plans = (view: View): string =>
  JSON.stringify([
    view.you.research,
    view.you.goal,
    view.you.feats.aim?.aim,
    view.you.ages.picks,
    view.you.plan,
    view.fairs.now?.share,
    [view.you.society.next, view.you.society.goal, view.you.society.belief, view.you.society.chosen],
    view.you.society.heir,
    view.you.fate.open?.answer,
    view.you.plan.welcome,
    [view.you.society.guests, view.you.society.storage],
    view.units
      .filter((u) => u.owner === view.seat && (u.order || u.left !== undefined))
      .map((u) => [u.id, u.at, u.order, u.auto]),
    view.cities.map(
      (c) => c.own && [c.own.making, c.own.queue, c.own.paid, c.own.chosen, c.own.trade, c.own.shut],
    ),
  ]);

/**
 * What to play when a match changes on screen, in order. It only ever sees the player's own view, so a sound
 * can never give away something the player is not allowed to know. `filmed` leaves finished wonders to their film,
 * which has music of its own.
 */
export function cuesFor(before: View | null, after: View, filmed = false): Cue[] {
  if (!before) return [];
  if (after.ending) return before.ending ? [] : [after.ending.winner === after.seat ? 'victory' : 'defeat'];
  // Some things happen while a turn is open, and were heard then.
  const old = before.you.events.filter((e) => e.turn === before.turn).length;
  const heard = new Set(
    after.you.events
      .filter((e) => e.turn === before.turn)
      .slice(old)
      .filter((e) => !(filmed && e.type === 'wonder-built'))
      .flatMap((e) => cueFor(e, after.seat) ?? []),
  );
  if (after.turn !== before.turn) {
    return ['new-turn', ...CUES.filter((c) => heard.has(c)).slice(0, MOST)];
  }
  if (after.you.confirmed) return before.you.confirmed ? [] : ['end-turn'];
  if (heard.size) return CUES.filter((c) => heard.has(c)).slice(0, MOST);
  return plans(before) === plans(after) ? [] : ['order'];
}
