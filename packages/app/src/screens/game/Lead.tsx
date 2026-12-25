import { CIVS, COUNTRY_AGAIN, TOWNS, type TownId, type View } from '@strata/engine';
import { effectText } from '../../guide/effects.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import type { Place, Send } from './shared.ts';

type Props = Place & { view: View; busy: boolean; send: Send; onEnd: () => void; onLeave: () => void };

/** After a defeat: choosing a town to lead, and later, whom that town stands by. */
export function LeadSheet(props: Props) {
  return props.view.players[props.view.seat]!.alive ? <Friend {...props} /> : <Fallen {...props} />;
}

const giftText = (id: TownId): string =>
  `${TOWNS[id].gives} each turn, and ${TOWNS[id].ally.name}: ${effectText(TOWNS[id].ally.effects)}`;

function Fallen({ view, busy, send, onEnd, onLeave, ...place }: Props) {
  const { lead, plan, confirmed } = view.you;
  const picked = plan.lead !== null;
  const towns = view.towns.filter((t) => lead?.towns.includes(t.owner));
  const chosen = towns.find((t) => t.owner === plan.lead);
  /** With no other real player left, nothing keeps the match from running to its end. */
  const alone = !view.players.some((p) => p.seat !== view.seat && p.kind === 'human' && p.alive);
  const shut = busy || !lead?.open;
  return (
    <Sheet
      {...place}
      title="Your country has fallen"
      tall={!!lead}
      foot={
        <div className="pair">
          <button type="button" className="big quiet" onClick={lead ? place.onClose : onLeave}>
            {lead ? 'Look at the map' : 'Leave match'}
          </button>
          {lead && !confirmed ? (
            <button type="button" className="big" disabled={busy} onClick={onEnd}>
              {picked ? `Take over ${chosen ? TOWNS[chosen.id].name : 'a town'}` : 'Only watch'}
            </button>
          ) : (
            <button type="button" className="big" onClick={lead ? onLeave : place.onClose}>
              {lead ? 'Leave match' : 'Look at the map'}
            </button>
          )}
        </div>
      }
    >
      {!lead ? (
        <p className="lead">
          Your last city and settler are gone, and no independent town is left to lead. You can still watch.
        </p>
      ) : (
        <>
          <p className="lead">
            You do not have to stop here. Take over an independent town, and help or trouble whoever you like.
          </p>
          <p className="note">
            You play on by the usual rules, with that one town, its soldiers, a Worker and some gold. You keep
            what your people know and what you have seen. A town cannot make Settlers or win the match, but
            with {COUNTRY_AGAIN} cities you count as a country again.
          </p>
          {!lead.open && (
            <p className="note">You have ended this turn. You can choose a town again on the next one.</p>
          )}
          {lead.any && (
            <section className="rival">
              <strong>A town far away</strong>
              <p className="note">You know no town that still rules itself, so chance picks one for you.</p>
              <Pick
                on={plan.lead === 'any'}
                disabled={shut}
                name="it"
                set={(on) => send({ type: 'lead-town', town: on ? 'any' : null })}
              />
            </section>
          )}
          {towns.map((t) => (
            <section key={t.owner} className="rival">
              <header>
                <div>
                  <strong>{TOWNS[t.id].name}</strong>
                  {t.ally !== undefined && <span>Ally of {view.players[t.ally]!.name}</span>}
                </div>
                <button type="button" onClick={() => place.open({ at: 'entry', id: `town:${t.id}` })}>
                  About
                </button>
              </header>
              <p className="note">It can give one country {giftText(t.id)}.</p>
              <Pick
                on={plan.lead === t.owner}
                disabled={shut}
                name={TOWNS[t.id].name}
                set={(on) => send({ type: 'lead-town', town: on ? t.owner : null })}
              />
            </section>
          ))}
          {picked && (
            <p className="note">
              You take over when this turn ends. If somebody else wants the same town, chance decides.
            </p>
          )}
          {!picked && !confirmed && (
            <p className="note">
              {alone
                ? 'If you only watch, the bots play the match to its end at once.'
                : 'If you only watch now, you can still choose a town on a later turn.'}
            </p>
          )}
        </>
      )}
    </Sheet>
  );
}

const Pick = (props: { on: boolean; disabled: boolean; name: string; set: (on: boolean) => void }) => (
  <div className="actions">
    <button
      type="button"
      className={props.on ? '' : 'gold'}
      disabled={props.disabled}
      onClick={() => props.set(!props.on)}
    >
      {props.on ? 'Think again' : `Lead ${props.name}`}
    </button>
  </div>
);

function Friend({ view, busy, send, onEnd: _, onLeave: __, ...place }: Props) {
  const me = view.players[view.seat]!;
  const { plan, confirmed, holdsTown } = view.you;
  if (!me.leads) return null;
  const now = plan.friend === undefined ? (me.friend ?? null) : plan.friend;
  const others = view.players.filter((p) => p.seat !== view.seat && p.met && p.alive);
  const shut = busy || confirmed || !!view.ending;
  return (
    <Sheet {...place} title={`You lead ${TOWNS[me.leads].name}`} tall>
      <p className="lead">
        {me.outOfRace
          ? `Your town cannot win the match, but it can decide who does. With ${COUNTRY_AGAIN} cities you are a country again, and can win too.`
          : 'You are a country again, so you can win the match.'}
      </p>
      {!holdsTown ? (
        <p className="note">
          You have lost {TOWNS[me.leads].name}, so it cannot stand by anyone. Take it back to choose again.
        </p>
      ) : (
        <>
          <h4>Whom your town stands by</h4>
          <p className="note">
            That country gets {giftText(me.leads)}. It costs you nothing. If the two of you go to war, it
            stops.
          </p>
          {[null, ...others].map((p) => {
            const seat = p?.seat ?? null;
            const enemy = !!p && (p.atWar || plan.declare.includes(p.seat));
            return (
              <button
                key={seat ?? 'none'}
                type="button"
                className="row"
                aria-pressed={now === seat}
                disabled={shut || enemy}
                onClick={() => send({ type: 'befriend', seat })}
              >
                <strong>{p?.name ?? 'Nobody'}</strong>
                {p && <span>{p.leads ? TOWNS[p.leads].name : CIVS[p.civ].name}</span>}
                {enemy && <em>{p.atWar ? 'At war with you' : 'You are about to declare war'}</em>}
              </button>
            );
          })}
          {plan.friend !== undefined && <p className="note">This changes when the turn ends.</p>}
          {!others.length && (
            <p className="note">You have not met any other country yet. A Scout can go and look for them.</p>
          )}
        </>
      )}
    </Sheet>
  );
}
