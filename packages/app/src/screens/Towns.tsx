import { type Action, ALLY, FRIEND, ownerLook, TOWNS, type View, type ViewTown } from '@strata/engine';
import { useState } from 'react';

const GIFTS = [25, 50, 100];

interface Props {
  view: View;
  locked: boolean;
  send: (a: Action) => Promise<boolean>;
}

/** The independent towns this player has met, and what can be done about each. */
export function Towns(props: Props) {
  const { towns } = props.view;
  if (!towns.length) return null;
  return (
    <>
      <h3>Independent towns</h3>
      {towns.map((t) => (
        <TownRow key={t.owner} town={t} {...props} />
      ))}
    </>
  );
}

function TownRow({ town, view, locked, send }: Props & { town: ViewTown }) {
  const [sure, setSure] = useState(false);
  const { declare, peace, gifts } = view.you.plan;
  const def = TOWNS[town.id];
  const gift = gifts[town.owner];
  const promised = Object.values(gifts).reduce((a, b) => a + b, 0);
  const war = declare.includes(town.owner);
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
    <div className="row">
      <strong>{def.name}</strong>
      <span>
        {relation} · standing {Math.floor(town.standing)}
      </span>
      <em>{def.story}</em>
      <em>
        Friends (standing {FRIEND}) gain {def.gives} each turn. Its ally gains more, and sees what the town
        sees.
        {!mine &&
          ` ${town.ally !== undefined ? `${ownerLook(view, town.ally).name} is its ally now. ` : ''}You need standing ${Math.max(town.allyAt, ALLY)} to become its ally.`}
      </em>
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
                GIFTS.map((gold) => (
                  <button
                    type="button"
                    key={gold}
                    className="gold"
                    disabled={locked || war || promised + gold > view.you.gold}
                    onClick={() => send({ type: 'gift', town: town.owner, gold })}
                  >
                    Give {gold} gold
                  </button>
                ))
              )}
              <button
                type="button"
                className={war ? '' : 'danger'}
                disabled={locked}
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
        </div>
      )}
      {gift ? <em>They receive your gift when this turn ends.</em> : null}
      {war && <em>War starts when this turn ends. You lose all standing with them.</em>}
    </div>
  );
}
