import { type Action, ALLY, FRIEND, lawOn, ownerLook, TOWNS, type View, type ViewTown } from '@strata/engine';
import { useState } from 'react';
import type { EntryId } from '../guide/book.ts';

const GIFTS = [25, 50, 100];

interface Props {
  view: View;
  locked: boolean;
  send: (a: Action) => Promise<boolean>;
  explain: (id: EntryId) => void;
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

function TownRow({ town, view, locked, send, explain }: Props & { town: ViewTown }) {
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
