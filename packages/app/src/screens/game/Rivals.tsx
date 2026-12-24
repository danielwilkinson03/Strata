import { CIVS, GOVERNMENTS, LEADERS, MANNERS, type View } from '@strata/engine';
import { plural } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { Towns } from '../Towns.tsx';
import type { Place, Send } from './shared.ts';

export function Rivals({
  view,
  locked,
  send,
  ...place
}: Place & { view: View; locked: boolean; send: Send }) {
  const { declare, peace } = view.you.plan;
  const known = view.players.filter((p) => p.score !== undefined);
  const best = Math.max(1, ...known.map((p) => p.score!));
  const order = [...view.players].sort(
    (a, b) =>
      Number(b.seat === view.seat) - Number(a.seat === view.seat) || (b.score ?? -1) - (a.score ?? -1),
  );
  return (
    <Sheet {...place} title="Rivals" tall>
      {order.map((p) => {
        const civ = CIVS[p.civ];
        const you = p.seat === view.seat;
        const war = declare.includes(p.seat);
        const offered = peace.includes(p.seat);
        const cities = view.cities.filter((c) => c.owner === p.seat).length;
        const standing = !p.alive
          ? 'Out of the match'
          : you
            ? 'You'
            : !p.met
              ? 'Not met yet'
              : p.atWar
                ? 'At war'
                : 'At peace';
        return (
          <section key={p.seat} className="rival" data-out={!p.alive || undefined}>
            <header>
              <i className="flag" style={{ background: civ.colours[0], borderColor: civ.colours[1] }} />
              <div>
                <strong>{p.name}</strong>
                <span>
                  {civ.name}
                  {p.kind === 'bot' && ` · bot, ${MANNERS[LEADERS[p.civ]].name.toLowerCase()}`}
                </span>
              </div>
              <em data-war={p.atWar || undefined}>
                {p.atWar && p.alive && <Icon name="strength" size={14} />}
                {standing}
              </em>
            </header>
            {p.score !== undefined && (
              <div className="score">
                <span>
                  Score {p.score}
                  {!you && cities > 0 && ` · ${plural(cities, 'known city', 'known cities')}`}
                </span>
                <i>
                  <i data-you={you || undefined} style={{ width: `${(p.score / best) * 100}%` }} />
                </i>
              </div>
            )}
            {p.government && p.alive && <p className="note">Government: {GOVERNMENTS[p.government].name}</p>}
            {p.offersPeace && p.atWar && p.alive && !offered && (
              <p data-tone="good">{p.name} offers you peace.</p>
            )}
            {!you && p.met && p.alive && !view.ending && (
              <div className="actions">
                {p.atWar ? (
                  <button
                    type="button"
                    className={p.offersPeace && !offered ? 'gold' : ''}
                    disabled={locked}
                    onClick={() => send({ type: 'offer-peace', seat: p.seat, on: !offered })}
                  >
                    {offered ? 'Withdraw offer' : p.offersPeace ? 'Accept peace' : 'Offer peace'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={war ? '' : 'danger'}
                    disabled={locked}
                    onClick={() => send({ type: 'declare-war', seat: p.seat, on: !war })}
                  >
                    {war ? 'Cancel declaration' : 'Declare war'}
                  </button>
                )}
                <button type="button" onClick={() => place.open({ at: 'entry', id: `civ:${p.civ}` })}>
                  About {civ.name}
                </button>
              </div>
            )}
            {war && <p className="note">War starts when this turn ends. They get one turn of warning.</p>}
            {offered && (
              <p className="note">
                {p.offersPeace
                  ? 'Peace starts when this turn ends.'
                  : 'They will see your offer when this turn ends.'}
              </p>
            )}
          </section>
        );
      })}
      <Towns view={view} locked={locked} send={send} explain={(id) => place.open({ at: 'entry', id })} />
    </Sheet>
  );
}
