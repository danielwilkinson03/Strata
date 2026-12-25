import {
  type Action,
  ALLY,
  ASK_THANKS,
  FRIEND,
  giftScale,
  giftWorth,
  lawOn,
  ownerLook,
  resourceDef,
  TOWNS,
  type View,
  type ViewTown,
} from '@strata/engine';
import { useState } from 'react';
import type { EntryId } from '../guide/book.ts';
import { effectText } from '../guide/effects.ts';
import { plural, wishText } from '../text.ts';

/** In the first era. They grow with the price of goodwill, so each is always worth about as much. */
const GIFTS = [25, 50, 100];

interface Props {
  view: View;
  locked: boolean;
  send: (a: Action) => Promise<boolean>;
  explain: (id: EntryId) => void;
  /** Shows a place on the map. */
  go: (at: number) => void;
}

/** The independent towns this player has met, and what can be done about each. */
export function Towns(props: Props) {
  const { towns } = props.view;
  if (!towns.length) return null;
  return (
    <>
      {towns.map((t) => (
        <TownRow key={t.owner} town={t} {...props} />
      ))}
    </>
  );
}

function TownRow({ town, view, locked, send, explain, go }: Props & { town: ViewTown }) {
  const [sure, setSure] = useState(false);
  const { declare, peace, gifts } = view.you.plan;
  const def = TOWNS[town.id];
  const { colours } = ownerLook(view, town.owner);
  const gift = gifts[town.owner];
  const promised = Object.values(gifts).reduce((a, b) => a + b, 0);
  const war = declare.includes(town.owner);
  const free = lawOn(view, 'free-towns');
  const offered = peace.includes(town.owner);
  const mine = town.ally === view.seat;
  const wait = (town.peaceFrom ?? 0) - view.turn;
  const relation = town.atWar
    ? 'At war with you'
    : mine
      ? 'Your ally'
      : town.standing >= FRIEND
        ? 'Your friend'
        : 'Neutral';
  return (
    <section className="rival">
      <header>
        <i className="flag" style={{ background: colours[0], borderColor: colours[1] }} />
        <div>
          <strong>{def.name}</strong>
          <span>Standing {Math.floor(town.standing)}</span>
        </div>
        <em data-war={town.atWar || undefined}>{relation}</em>
      </header>
      <p>
        Friends (standing {FRIEND}) gain {def.gives} each turn. Its ally gains more, and sees what the town
        sees.
        {!mine &&
          ` ${town.ally !== undefined ? `${ownerLook(view, town.ally).name} is its ally now. ` : ''}You need standing ${Math.max(town.allyAt, ALLY)} to become its ally.`}
      </p>
      <p>
        Only for its ally: <strong>{def.ally.name}</strong>. {effectText(def.ally.effects)}.
      </p>
      {!view.ending && <Request {...{ town, view, locked, send, go }} />}
      {town.loan && (
        <p className="note">
          You lend them {resourceDef(town.loan.resource).name.toLowerCase()} until turn {town.loan.until}.
        </p>
      )}
      {town.grateful && (
        <p className="note">
          They remember your help. Until turn {town.grateful}, your standing fades half as fast.
        </p>
      )}
      {!view.ending && (
        <div className="actions">
          {town.atWar ? (
            <button
              type="button"
              disabled={locked || (!offered && wait > 0)}
              onClick={() => send({ type: 'offer-peace', seat: town.owner, on: !offered })}
            >
              {offered ? 'Withdraw offer' : wait > 0 ? `Too angry for peace (${wait})` : 'Make peace'}
            </button>
          ) : (
            <>
              {gift ? (
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => send({ type: 'gift', town: town.owner, gold: 0 })}
                >
                  Cancel gift of {gift}
                </button>
              ) : (
                GIFTS.map((g) => Math.round((g * giftScale(view.turn, view.turnLimit)) / 5) * 5).map(
                  (gold) => (
                    <button
                      type="button"
                      key={gold}
                      className="gold"
                      disabled={locked || war || promised + gold > view.you.gold}
                      onClick={() => send({ type: 'gift', town: town.owner, gold })}
                    >
                      Give {gold} gold (+{Math.round(giftWorth(view, gold))})
                    </button>
                  ),
                )
              )}
              <button
                type="button"
                className={war ? '' : 'danger'}
                disabled={locked || (free && !war)}
                onClick={() => {
                  if (!war && !sure) return setSure(true);
                  setSure(false);
                  void send({ type: 'declare-war', seat: town.owner, on: !war });
                }}
              >
                {war ? 'Cancel declaration' : sure ? 'Tap again to declare war' : 'Declare war'}
              </button>
            </>
          )}
          <button type="button" onClick={() => explain(`town:${town.id}`)}>
            About {def.name}
          </button>
        </div>
      )}
      {free && !town.atWar && (
        <p className="note">The World Council does not allow war on independent towns.</p>
      )}
      {gift ? <p className="note">They receive your gift when this turn ends.</p> : null}
      {war && <p className="note">War starts when this turn ends. You lose all standing with them.</p>}
    </section>
  );
}

/** What the town asks for, how far along it is, and what can be done about it from here. */
function Request({ town, view, locked, send, go }: Omit<Props, 'explain'> & { town: ViewTown }) {
  const { ask } = town;
  if (!ask) return null;
  if (ask.done)
    return (
      <p className="note" data-tone="good">
        You did what they asked. They will ask for something else in a while.
      </p>
    );
  const sending = view.you.plan.aid.includes(town.owner);
  const war = view.you.plan.declare.includes(town.owner);
  const spare = ask.kind === 'goods' ? (view.you.goods[ask.resource] ?? 0) : 0;
  const good = ask.kind === 'goods' ? resourceDef(ask.resource).name.toLowerCase() : '';
  return (
    <div className="request">
      <h4>They ask for help</h4>
      <p>{wishText(ask, view.speed, view.players[view.seat]!.civ)}</p>
      <p className="note">
        {ask.need !== undefined && `Turns kept so far: ${ask.kept} of ${ask.need}. `}
        Worth {ASK_THANKS} standing. {plural(ask.until - view.turn + 1, 'turn')} left.
      </p>
      {ask.kind === 'goods' && !sending && spare === 0 && (
        <p className="note">You have no {good} of your own to lend.</p>
      )}
      {ask.kind === 'goods' && !sending && spare === 1 && (
        <p className="note">This is your only source, so your cities would do without it.</p>
      )}
      {sending && <p className="note">They receive it when this turn ends.</p>}
      <div className="actions">
        {ask.kind === 'goods' && (sending || spare > 0) && (
          <button
            type="button"
            className={sending ? '' : 'gold'}
            disabled={locked || (!sending && war)}
            onClick={() => send({ type: 'aid', town: town.owner, on: !sending })}
          >
            {sending ? 'Do not lend it' : `Lend ${good}`}
          </button>
        )}
        <button type="button" onClick={() => go(ask.kind === 'camp' ? ask.at : town.at)}>
          {ask.kind === 'camp' ? 'Show the camp' : 'Show the town'}
        </button>
      </div>
    </div>
  );
}
