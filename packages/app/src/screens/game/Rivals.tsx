import { ageDef, CIVS, GOVERNMENTS, MANNERS, POWER_NAMES, RULERS, TOWNS, type View } from '@strata/engine';
import { useState } from 'react';
import type { EntryId } from '../../guide/book.ts';
import { effectText, reignText } from '../../guide/effects.ts';
import { lineOf } from '../../portraits/lines.ts';
import { momentOf, moodOf } from '../../portraits/mood.ts';
import { Portrait } from '../../portraits/Portrait.tsx';
import { bondName, plural } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet, Tabs } from '../../ui/Sheet.tsx';
import { Towns } from '../Towns.tsx';
import { Camps } from './Camps.tsx';
import { companyLine } from './Companies.tsx';
import { Council } from './Council.tsx';
import { Spies } from './Spies.tsx';
import { TrustRow, warCost } from './Standing.tsx';
import { isIdle, type Place, type RivalsTab, type Send, toDecide } from './shared.ts';
import { Winning } from './Winning.tsx';

export function Rivals({
  view,
  locked,
  send,
  first,
  go,
  ...place
}: Place & { view: View; locked: boolean; send: Send; first: RivalsTab; go: (at: number) => void }) {
  const [tab, setTab] = useState(first);
  const about = (id: EntryId) => place.open({ at: 'entry', id });
  const idle = view.you.spies.filter(isIdle).length;
  const asked = view.ending ? 0 : view.towns.filter((t) => t.ask && !t.ask.done).length;
  return (
    <Sheet
      {...place}
      title="Rivals"
      tall
      top={
        <Tabs
          label="Rivals"
          now={tab}
          onPick={setTab}
          tabs={[
            ['countries', 'Countries'],
            ['towns', asked ? `Others ${asked}` : 'Others'],
            ['spies', idle ? `Spies ${idle}` : 'Spies'],
            ['council', toDecide(view) ? `Council ${toDecide(view)}` : 'Council'],
            ['winning', 'Winning'],
          ]}
        />
      }
    >
      {tab === 'countries' && <Countries {...{ view, locked, send }} open={place.open} />}
      {tab === 'towns' && (
        <>
          {view.towns.length ? (
            <Towns view={view} locked={locked} send={send} explain={about} go={go} />
          ) : (
            <p className="note">You have not met any independent towns. Exploring may turn some up.</p>
          )}
          <Camps {...{ view, locked, send }} />
        </>
      )}
      {tab === 'spies' && <Spies {...{ view, locked, send, about }} />}
      {tab === 'council' && <Council {...{ view, locked, send, about }} />}
      {tab === 'winning' && <Winning {...{ view, about }} toCouncil={() => setTab('council')} />}
    </Sheet>
  );
}

/** Countries they have met too, by name. */
const names = (view: View, seats: readonly number[] = []): string =>
  seats.map((s) => (s === view.seat ? 'you' : view.players[s]!.name)).join(', ');

function Countries({
  view,
  locked,
  send,
  open,
}: {
  view: View;
  locked: boolean;
  send: Send;
  open: Place['open'];
}) {
  const { declare, peace } = view.you.plan;
  const known = view.players.filter((p) => p.score !== undefined);
  const best = Math.max(1, ...known.map((p) => p.score!));
  const order = [...view.players].sort(
    (a, b) =>
      Number(b.seat === view.seat) - Number(a.seat === view.seat) || (b.score ?? -1) - (a.score ?? -1),
  );
  return (
    <>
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
                : p.pacts?.some((x) => x.kind === 'alliance')
                  ? 'Your ally'
                  : 'At peace';
        const bonds = p.pacts?.filter((x) => x.kind !== 'alliance') ?? [];
        const bound = p.pacts?.some((x) => x.kind === 'alliance' || x.kind === 'truce');
        const accepted = view.you.plan.accept[p.seat] !== undefined;
        const asked = view.you.plan.deals[p.seat];
        return (
          <section key={p.seat} className="rival" data-out={!p.alive || undefined}>
            <header>
              <i className="flag" style={{ background: civ.colours[0], borderColor: civ.colours[1] }} />
              <div>
                <strong>{p.name}</strong>
                <span>
                  {p.leads ? `${TOWNS[p.leads].name}, once ${civ.name}` : civ.name}
                  {p.kind === 'bot' && ` · bot, ${MANNERS[RULERS[p.reign!.ruler].manner].name.toLowerCase()}`}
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
            {p.trust !== undefined && p.alive && (
              <TrustRow trust={p.trust} onOpen={() => open({ at: 'standing', seat: p.seat })} />
            )}
            {p.reign && p.alive && (
              <div className="ruled">
                <Portrait ruler={p.reign.ruler} mood={moodOf(view, p.seat)} />
                <div>
                  {p.kind === 'human' && <strong>{RULERS[p.reign.ruler].name}</strong>}
                  <p className="note">
                    {`${RULERS[p.reign.ruler].title}: ${reignText(p.reign.ruler, p.reign.stage)}.`}
                  </p>
                  {!you && p.met && !view.ending && (
                    <blockquote>“{lineOf(p.reign.ruler, momentOf(view, p.seat))}”</blockquote>
                  )}
                </div>
              </div>
            )}
            {p.power && p.alive && <p className="note">{POWER_NAMES[p.power.level]} in this era</p>}
            {p.government && p.alive && <p className="note">Government: {GOVERNMENTS[p.government].name}</p>}
            {p.leads && p.alive && !you && (
              <p className="note" data-tone={p.friend === view.seat ? 'good' : undefined}>
                {p.friend === view.seat
                  ? `${TOWNS[p.leads].name} stands by you. You get ${TOWNS[p.leads].gives} each turn, and ${TOWNS[p.leads].ally.name}: ${effectText(TOWNS[p.leads].ally.effects)}.`
                  : `Took over an independent town after ${civ.name} fell.${p.friend === undefined ? '' : ` It stands by ${view.players[p.friend]!.name}.`}`}
                {p.outOfRace && ' It cannot win the match.'}
              </p>
            )}
            {p.alive && !!p.companies?.length && <p className="note">{companyLine(p.companies)}</p>}
            {you && p.leads && p.alive && (
              <div className="actions">
                <button type="button" onClick={() => open({ at: 'lead' })}>
                  Your town
                </button>
              </div>
            )}
            {p.age && p.age !== 'steady' && p.alive && (
              <p className="note">
                In {p.age === 'renewal' ? 'an' : 'a'} {ageDef(p.age).name.toLowerCase()}
              </p>
            )}
            {bonds.length > 0 && (
              <p className="note">
                Between you:{' '}
                {bonds
                  .map(
                    (x) =>
                      bondName(x.kind).toLowerCase() +
                      (x.until === undefined ? '' : ` until turn ${x.until}`),
                  )
                  .join(', ')}
              </p>
            )}
            {!you && p.alive && !!p.allies?.length && (
              <p className="note">Allied with {names(view, p.allies)}</p>
            )}
            {!you && p.alive && !!p.wars?.length && <p className="note">At war with {names(view, p.wars)}</p>}
            {!you && p.alive && !!p.embargoes?.length && (
              <p className="note">Refuses to trade with {names(view, p.embargoes)}</p>
            )}
            {view.coalitions.some((c) => c.against === p.seat) && p.alive && (
              <p className="note">
                {you
                  ? 'Others are joining forces against you.'
                  : 'Countries are joining forces against them.'}{' '}
                See Council.
              </p>
            )}
            {p.proposal && p.alive && (
              <p data-tone="good">
                {accepted
                  ? 'You accepted their deal.'
                  : `${p.name} offers you a deal. It ends with this turn.`}
              </p>
            )}
            {asked && <p className="note">They will see your deal when this turn ends.</p>}
            {p.offersPeace && p.atWar && p.alive && !offered && (
              <p data-tone="good">{p.name} offers you peace.</p>
            )}
            {!you && p.met && p.alive && !view.ending && (
              <div className="actions">
                <button
                  type="button"
                  className={p.proposal && !accepted ? 'gold' : ''}
                  onClick={() => open({ at: 'talk', seat: p.seat })}
                >
                  {p.proposal && !accepted ? 'See their deal' : 'Treaties and trade'}
                </button>
                {p.atWar ? (
                  <button
                    type="button"
                    className={p.offersPeace && !offered ? 'gold' : ''}
                    disabled={locked}
                    onClick={() => send({ type: 'offer-peace', seat: p.seat, on: !offered })}
                  >
                    {offered ? 'Withdraw offer' : p.offersPeace ? 'Accept peace' : 'Offer peace'}
                  </button>
                ) : bound ? null : (
                  <button
                    type="button"
                    className={war ? '' : 'danger'}
                    disabled={locked}
                    onClick={() => send({ type: 'declare-war', seat: p.seat, on: !war })}
                  >
                    {war ? 'Cancel declaration' : 'Declare war'}
                  </button>
                )}
                <button type="button" onClick={() => open({ at: 'entry', id: `civ:${p.civ}` })}>
                  About {civ.name}
                </button>
              </div>
            )}
            {!you && p.kind === 'human' && (
              <div className="actions">
                <button type="button" onClick={() => open({ at: 'chat', to: p.seat })}>
                  Write to {p.name}
                </button>
              </div>
            )}
            {war && (
              <p className="note">
                War starts when this turn ends. They get one turn of warning. {warCost(view, p.seat)}
              </p>
            )}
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
    </>
  );
}
