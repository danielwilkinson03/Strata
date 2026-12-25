import {
  DEEDS,
  type DeedId,
  merchantRate,
  PRAISE_TRUST,
  promisesAtRisk,
  type Reason,
  type Say,
  START_TRUST,
  tradeOpenIn,
  trustLevel,
  type View,
  warningTurns,
} from '@strata/engine';
import { plural, signed } from '../../text.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import type { Place, Send } from './shared.ts';

const nameIn = (view: View, seat: number): string => (seat === view.seat ? 'you' : view.players[seat]!.name);

/** A good reason for war, to follow "because" or a colon. */
export function reasonText(view: View, seat: number, r: Reason): string {
  const { name } = view.players[seat]!;
  switch (r.why) {
    case 'winning':
      return `${name} is close to winning the match`;
    case 'defence':
      return `${name} attacked ${nameIn(view, r.whom!)} without a reason`;
    case 'broke-promise':
      return `${name} broke a promise to you`;
    case 'broke-deal':
      return `${name} did not keep up a deal with you`;
    case 'spy-caught':
      return `you caught a spy from ${name}`;
    case 'sent-raiders':
      return `${name} paid raiders to attack you`;
    case 'took-city':
      return `${name} took a city from you`;
    case 'nuke':
      return `${name} used a nuclear weapon`;
    default:
      return `${name} attacked you before`;
  }
}

/** What declaring war on a country now would do to the player's own reputation. */
export function warCost(view: View, seat: number): string {
  const p = view.players[seat]!;
  const how: DeedId = p.warAs ?? 'surprise-war';
  const points = Math.abs(DEEDS[how].trust);
  const broken = promisesAtRisk(view, seat)
    .map((other) => {
      const { name } = view.players[other]!;
      const joins = other === seat ? '' : `${name} is their ally and joins the war. `;
      return ` ${joins}You promised ${name} not to attack. Breaking that costs ${Math.abs(DEEDS['broke-promise'].trust)} more.`;
    })
    .join('');
  if (how === 'just-war')
    return `You have a good reason: ${reasonText(view, seat, p.reasons![0]!)}. This costs only ${points} trust.${broken}`;
  if (how === 'warned-war')
    return `You condemned them in public first, so this costs ${points} trust instead of ${Math.abs(DEEDS['surprise-war'].trust)}.${broken}`;
  return `You have no good reason, so this costs ${points} trust.${broken}`;
}

const deedText = (view: View, d: { to: number | null; what: DeedId }): string =>
  `${DEEDS[d.what].name}${d.to === null ? '' : ` (${d.to === view.seat ? 'you' : view.players[d.to]!.name})`}`;

/** The row that leads to a country's reputation. */
export const TrustRow = ({ trust, onOpen }: { trust: number; onOpen: () => void }) => (
  <button type="button" className="row trust" onClick={onOpen}>
    <strong>{trustLevel(trust)}</strong>
    <span>Trust {trust} of 100</span>
  </button>
);

/** What the world remembers of one country, and what the player can say and do about it in public. */
export function Standing({
  view,
  seat,
  locked,
  send,
  ...place
}: Place & { view: View; seat: number; locked: boolean; send: Send }) {
  const p = view.players[seat]!;
  const me = view.players[view.seat]!;
  const you = seat === view.seat;
  const trust = p.trust ?? 0;
  const { plan } = view.you;
  const said = me.statements?.find((w) => w.on === seat);
  const planned = plan.words[seat];
  const closed = !!me.embargoes?.includes(seat);
  const change = plan.embargo[seat];
  const ally = p.pacts?.some((x) => x.kind === 'alliance');
  const heard = view.players.flatMap((o) =>
    (o.statements ?? []).filter((w) => w.on === seat).map((w) => ({ ...w, by: o.seat })),
  );
  const refused = view.players.filter((o) => o.embargoes?.includes(seat));
  const bound = view.players.find((o) => o.vows?.some((v) => v.mine && v.what === `embargo:${seat}`));
  const rate = Math.round((merchantRate(trust) - 1) * 100);
  const speak = (say: Say) => send({ type: 'statement', seat, say: planned === say ? null : say });
  const open = !you && p.alive && !view.ending;
  return (
    <Sheet {...place} title={you ? 'Your reputation' : `Reputation of ${p.name}`} tall>
      <div className="score">
        <span>
          {trustLevel(trust)}: trust {trust} of 100
        </span>
        <i>
          <i data-you={you || undefined} style={{ width: `${trust}%` }} />
        </i>
      </div>
      <p className="note">
        {you
          ? `Everyone you have met can see this. ${rate === 0 ? 'Foreign trade pays you the normal amount' : `Foreign trade pays you ${Math.abs(rate)}% ${rate > 0 ? 'more' : 'less'}`}, and goodwill in towns fades ${rate > 0 ? 'more slowly' : rate < 0 ? 'faster' : 'at the normal speed'}.`
          : `This counts only what you have heard about. Everyone starts at ${START_TRUST}.`}
      </p>

      <h4>What people remember</h4>
      {!p.deeds?.length && <p className="note">Nothing yet, good or bad.</p>}
      {[...(p.deeds ?? [])].reverse().map((d) => (
        <div key={`${d.what}${d.to}${d.turn}`} className="row">
          <strong>{deedText(view, d)}</strong>
          <span>
            Turn {d.turn}
            {d.points !== 0 && ` · trust ${signed(d.points)}`}
          </span>
        </div>
      ))}
      {heard.map((w) => (
        <p key={w.by} className="note">
          {w.by === view.seat ? 'You' : view.players[w.by]!.name}{' '}
          {w.say === 'praise' ? 'praised' : 'condemned'} {you ? 'you' : 'them'} in public. It counts until
          turn {w.until}.
        </p>
      ))}
      {refused.map((o) => (
        <p key={o.seat} className="note">
          {o.seat === view.seat ? 'You refuse' : `${o.name} refuses`} to trade with {you ? 'you' : 'them'}.
        </p>
      ))}

      {open && (
        <>
          <h4>Say something in public</h4>
          <p className="note">
            Everyone who knows you both hears it when the turn ends. Praise adds {PRAISE_TRUST} to their
            trust, and condemning takes {PRAISE_TRUST} away. Condemn them{' '}
            {plural(warningTurns(view.speed), 'turn')} before a war and nobody can call it a surprise.
          </p>
          <div className="actions">
            {(['praise', 'condemn'] as const).map((say) => (
              <button
                key={say}
                type="button"
                aria-pressed={planned === say}
                className={planned === say ? 'gold' : ''}
                disabled={locked}
                onClick={() => speak(say)}
              >
                {say === 'praise' ? 'Praise' : 'Condemn'}
              </button>
            ))}
          </div>
          {planned ? (
            <p data-tone="good">
              You will {planned} them when this turn ends. Tap again if you change your mind.
            </p>
          ) : (
            said && <p className="note">Saying the same again makes it count for longer.</p>
          )}

          <h4>Embargo</h4>
          <p className="note">
            {ally
              ? 'You cannot refuse to trade with an ally.'
              : closed
                ? 'You refuse to trade with them. No trade routes or resources go between you.'
                : 'Stops trade routes and resources between you. If a deal for resources is still running, ending it early costs you trust.'}
          </p>
          {closed && bound && (
            <p data-tone="bad">
              You promised {bound.name} to keep this up. Lifting it now breaks that promise.
            </p>
          )}
          {!closed && !tradeOpenIn(view, view.seat, seat) && (
            <p className="note">They already refuse to trade with you.</p>
          )}
          <div className="actions">
            <button
              type="button"
              className={change === undefined ? '' : 'gold'}
              disabled={locked || ally}
              onClick={() => send({ type: 'embargo', seat, on: change === undefined ? !closed : closed })}
            >
              {change === undefined
                ? closed
                  ? 'Trade with them again'
                  : 'Stop all trade'
                : 'Change your mind'}
            </button>
          </div>
          {change !== undefined && (
            <p data-tone="good">
              {change ? 'Trade stops' : 'Trade is allowed again'} when this turn ends, and everyone who knows
              you both will hear of it.
            </p>
          )}

          {!p.atWar && (
            <>
              <h4>If you went to war</h4>
              <p className="note">{warCost(view, seat)}</p>
              {(p.reasons ?? []).slice(1).map((r) => (
                <p key={`${r.why}${r.whom}`} className="note">
                  Another good reason: {reasonText(view, seat, r)}.
                </p>
              ))}
            </>
          )}
        </>
      )}
      <button
        type="button"
        className="quietlink"
        onClick={() => place.open({ at: 'entry', id: 'guide:reputation' })}
      >
        How reputation works
      </button>
    </Sheet>
  );
}
