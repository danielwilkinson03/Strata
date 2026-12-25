import {
  CIVS,
  type Deal,
  dealTurns,
  freeGold,
  isEmptyDeal,
  knowsPact,
  LAWS,
  lawOn,
  MOST_CEDED,
  noTerms,
  noticeTurns,
  PACT_IDS,
  PACTS,
  type PactDef,
  type PactId,
  parseVow,
  type ResourceId,
  RULERS,
  resourceDef,
  sameVote,
  type Terms,
  TREASURES,
  type TreasureId,
  techDef,
  tradeOpenIn,
  type View,
  VOWS,
  type VowKey,
} from '@strata/engine';
import { useState } from 'react';
import { lineOf } from '../../portraits/lines.ts';
import { momentOf, moodOf } from '../../portraits/mood.ts';
import { Portrait } from '../../portraits/Portrait.tsx';
import { bondName, lowerFirst, plural, vowName } from '../../text.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import type { Place, Send } from './shared.ts';

/** A city by name, also when it is one the player has never seen but was offered. */
const aboutVote = (v: VowKey): boolean => ['vote', 'elect'].includes(parseVow(v).kind);
const cityName = (view: View, seat: number, id: string): string =>
  view.cities.find((c) => c.id === id)?.name ??
  view.players[seat]!.offered?.find((c) => c.id === id)?.name ??
  'a lost city';

/** What one side hands over, in words. `seat` is the other country. */
function termsText(view: View, seat: number, t: Terms, turns: number): string {
  const lasting = `for ${plural(turns, 'turn')}`;
  return (
    [
      ...(t.gold ? [`${t.gold} gold`] : []),
      ...(t.income ? [`${t.income} gold a turn ${lasting}`] : []),
      ...t.resources.map((r) => `${resourceDef(r).name} ${lasting}`),
      ...t.treasures.map((id) => TREASURES[id].name),
      ...t.cities.map((id) => `the city of ${cityName(view, seat, id)}`),
      ...t.vows.map(
        (v) => `a promise: ${lowerFirst(vowName(view, v))}, ${aboutVote(v) ? 'until the vote' : lasting}`,
      ),
    ].join(', ') || 'nothing'
  );
}

/** A deal as this player sees it. */
const DealText = ({
  view,
  seat,
  get,
  give,
  pacts,
  turns,
}: {
  view: View;
  seat: number;
  get: Terms;
  give: Terms;
  pacts: PactId[];
  turns: number;
}) => (
  <dl className="parts terms">
    <div>
      <dt>You get</dt>
      <dd>{termsText(view, seat, get, turns)}</dd>
    </div>
    <div>
      <dt>You give</dt>
      <dd>{termsText(view, seat, give, turns)}</dd>
    </div>
    {pacts.length > 0 && (
      <div>
        <dt>You both agree</dt>
        <dd>{pacts.map((id) => PACTS[id].name).join(', ')}</dd>
      </div>
    )}
  </dl>
);

const stepFrom = (n: number): number => (n < 50 ? 10 : n < 200 ? 25 : n < 1000 ? 100 : 500);
const more = (n: number): number => n + stepFrom(n);
const less = (n: number): number => Math.max(0, n - stepFrom(Math.max(0, n - 1)));

function GoldRow(props: {
  name: string;
  note: string;
  value: number;
  most?: number;
  locked: boolean;
  set: (n: number) => void;
}) {
  const { name, note, value, most = 100_000, locked, set } = props;
  return (
    <div className="row stepper">
      <div>
        <strong>{name}</strong>
        <span>{note}</span>
      </div>
      <button
        type="button"
        aria-label={`Less: ${name}`}
        disabled={locked || value === 0}
        onClick={() => set(less(value))}
      >
        −
      </button>
      <output>{value}</output>
      <button
        type="button"
        aria-label={`More: ${name}`}
        disabled={locked || value >= most}
        onClick={() => set(Math.min(most, more(value)))}
      >
        +
      </button>
    </div>
  );
}

function Chips<T extends string>(props: {
  title: string;
  all: readonly T[];
  on: readonly T[];
  name: (id: T) => string;
  locked: boolean;
  set: (on: T[]) => void;
}) {
  const { title, all, on, name, locked, set } = props;
  if (!all.length) return null;
  return (
    <fieldset className="chips">
      <legend>{title}</legend>
      {all.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={on.includes(id)}
          disabled={locked}
          onClick={() => set(on.includes(id) ? on.filter((o) => o !== id) : [...on, id])}
        >
          {name(id)}
        </button>
      ))}
    </fieldset>
  );
}

/** Why a treaty cannot be part of a deal now, or null if it can. */
function whyNot(view: View, seat: number, id: PactId): string | null {
  const { tech, most }: PactDef = PACTS[id];
  const p = view.players[seat]!;
  const now = p.pacts?.find((x) => x.kind === id);
  if (now && now.until === undefined) return 'In force';
  if (id === 'alliance' && !tradeOpenIn(view, view.seat, seat)) return 'Not during an embargo';
  if (!knowsPact(view.you.techs, id)) return `Needs ${techDef(tech!).name}`;
  const count = view.players.filter((o) => o.pacts?.some((x) => x.kind === id)).length;
  if (most && !now && count >= most) return `You already have ${most}`;
  return null;
}

/** Everything between the player and one other country, and the offers they make each other. */
export function Talk({
  view,
  seat,
  locked,
  send,
  ...place
}: Place & { view: View; seat: number; locked: boolean; send: Send }) {
  const p = view.players[seat]!;
  const { you } = view;
  const turns = dealTurns(view.speed);
  const planned = you.plan.deals[seat];
  const peace: PactId[] = p.atWar ? ['peace'] : [];
  const fresh = (): Deal => ({ give: noTerms(), take: noTerms(), pacts: peace });
  const [deal, setDeal] = useState<Deal>(() => planned ?? fresh());
  const free = Math.max(
    0,
    Math.floor(
      freeGold(
        you,
        view.units.filter((u) => u.owner === view.seat),
        view.speed,
      ),
    ),
  );
  const accepted = you.plan.accept[seat] !== undefined;
  const shut = locked || !!planned || !p.alive;
  const change = (side: 'give' | 'take', part: Partial<Terms>) =>
    setDeal((d) => ({ ...d, [side]: { ...d[side], ...part } }));

  const goods = (Object.keys(you.goods) as ResourceId[]).filter((r) => (you.goods[r] ?? 0) > 0);
  const theirs = [...new Set(view.tiles.flatMap((t) => (t?.r && t.o === seat ? [t.r] : [])))].filter(
    (r) => resourceDef(r).kind !== 'food',
  );
  const treasures: TreasureId[] = [
    ...you.society.storage,
    ...view.cities.flatMap((c) => c.own?.treasures ?? []),
  ];
  const pacts = PACT_IDS.filter((id) => id !== 'peace');
  const trading = tradeOpenIn(view, view.seat, seat);
  // Cities change hands only to end a war, and nobody gives up a capital.
  const homes = view.cities.filter((c) => c.own && !c.capital);
  const nearest = view.cities.filter((c) => c.owner === seat && !c.capital);
  const most = Math.min(MOST_CEDED, view.cities.filter((c) => c.own).length - 1);
  const vows = (mine: boolean): VowKey[] => {
    const others = view.players.filter(
      (o) =>
        o.met &&
        o.alive &&
        o.seat !== view.seat &&
        o.seat !== seat &&
        !(mine ? o.pacts : undefined)?.some((x) => x.kind === 'alliance') &&
        !(mine ? false : p.allies?.includes(o.seat)),
    );
    const all: VowKey[] = ['no-war', 'no-spies', ...others.map((o) => `embargo:${o.seat}` as const)];
    return all.filter((v) => !p.vows?.some((x) => x.mine === mine && x.what === v));
  };
  /** Votes that can be promised. The offer is answered next turn, so a vote this turn is too soon. */
  const votes = (mine: boolean): VowKey[] => {
    const { agenda } = view.laws;
    const rules =
      agenda && agenda.turn > view.turn
        ? agenda.laws.flatMap((law): VowKey[] => [`yes:${law}`, `no:${law}`])
        : [];
    const next = view.council?.next ?? null;
    const lead = view.players.filter(
      (o) =>
        o.alive &&
        !o.outOfRace &&
        (o.seat === seat || (mine ? o.met && o.seat !== view.seat : o.seat === view.seat || o.met)),
    );
    const first = mine ? seat : view.seat;
    const leaders =
      next !== null && next > view.turn
        ? lead
            .sort((a, b) => Number(b.seat === first) - Number(a.seat === first))
            .map((o): VowKey => `elect:${o.seat}`)
        : [];
    // Nobody can promise the same vote to two sides.
    const taken = view.players.flatMap((o) =>
      (o.vows ?? [])
        .filter((x) => x.mine === mine && (mine || o.seat === seat))
        .map((x) => ({ ...x, to: o.seat })),
    );
    return [...rules, ...leaders].filter(
      (v) => !taken.some((x) => sameVote(x.what, v) && (x.what !== v || x.to === seat)),
    );
  };
  const voteName = (v: VowKey) => {
    const { law, yes } = parseVow(v);
    if (!law) return vowName(view, v);
    return `${yes ? 'Yes' : 'No'} to ${lawOn(view, law) ? 'ending: ' : ''}${lowerFirst(LAWS[law].name)}`;
  };
  /** Picking one side of a vote lets go of the other. */
  const oneSide = (now: readonly VowKey[], was: readonly VowKey[]) => {
    const added = now.filter((v) => !was.includes(v));
    return now.filter((v) => added.includes(v) || !added.some((a) => sameVote(a, v)));
  };
  const cityChip = (id: string) => {
    const c = view.cities.find((c) => c.id === id);
    return c ? `${c.name}, size ${c.size}` : 'a lost city';
  };
  const leaving = (kind: string) => you.plan.leave.some((l) => l.seat === seat && l.pact === kind);

  return (
    <Sheet
      {...place}
      title={p.name}
      tall
      foot={
        planned ? (
          <button
            type="button"
            className="big quiet"
            disabled={locked}
            onClick={() => send({ type: 'propose', seat, deal: null })}
          >
            Take back your offer
          </button>
        ) : (
          <button
            type="button"
            className="big"
            disabled={shut || isEmptyDeal(deal)}
            onClick={() => send({ type: 'propose', seat, deal })}
          >
            Offer this deal
          </button>
        )
      }
    >
      {p.reign && p.alive && (
        <div className="host">
          <Portrait ruler={p.reign.ruler} mood={moodOf(view, seat)} live />
          <div>
            {p.kind === 'human' && <strong>{RULERS[p.reign.ruler].name}</strong>}
            <blockquote>“{lineOf(p.reign.ruler, momentOf(view, seat, true))}”</blockquote>
          </div>
        </div>
      )}
      <p className="note">
        {CIVS[p.civ].name}
        {p.atWar && ', at war with you'}. Offers are seen when the turn ends, and answered during the next
        one.
      </p>

      {p.proposal && (
        <section className="rival">
          <strong>{p.name} offers you</strong>
          <DealText
            {...{ view, seat }}
            get={p.proposal.give}
            give={p.proposal.take}
            pacts={p.proposal.pacts}
            turns={turns}
          />
          <div className="actions">
            <button
              type="button"
              className={accepted ? '' : 'gold'}
              disabled={locked}
              onClick={() => send({ type: 'accept', seat, on: !accepted })}
            >
              {accepted ? 'Change your mind' : 'Accept'}
            </button>
          </div>
          <p className="note">
            {accepted
              ? 'The deal is carried out when this turn ends, if both sides can still keep it.'
              : 'To turn it down, do nothing. It runs out when this turn ends.'}
          </p>
        </section>
      )}
      {p.sent && (
        <section className="rival">
          <strong>You offered last turn</strong>
          <DealText
            {...{ view, seat }}
            get={p.sent.take}
            give={p.sent.give}
            pacts={p.sent.pacts}
            turns={turns}
          />
          <p className="note">They have until this turn ends to answer.</p>
        </section>
      )}

      {(!!p.pacts?.length || !!p.flows?.length || !!p.vows?.length) && <h4>Agreed between you</h4>}
      {p.pacts?.map(({ kind, until }) => (
        <div key={kind} className="row">
          <strong>{bondName(kind)}</strong>
          <span>{until === undefined ? 'Until one side ends it' : `Until turn ${until}`}</span>
          <em>{kind === 'truce' ? 'Neither of you can declare war on the other yet.' : PACTS[kind].blurb}</em>
          {kind !== 'truce' && until === undefined && (
            <div className="actions">
              <button
                type="button"
                disabled={locked}
                onClick={() => send({ type: 'end-pact', seat, pact: kind, on: !leaving(kind) })}
              >
                {leaving(kind)
                  ? 'Keep it after all'
                  : `End it, with ${plural(noticeTurns(view.speed), "turn's", "turns'")} notice`}
              </button>
            </div>
          )}
        </div>
      ))}
      {p.flows?.map((f) => (
        <div key={`${f.mine}${f.gold}${f.resource}${f.until}`} className="row">
          <strong>
            {f.mine ? 'You send' : 'You receive'}{' '}
            {f.gold ? `${f.gold} gold a turn` : resourceDef(f.resource!).name}
          </strong>
          <span>Until turn {f.until}</span>
        </div>
      ))}

      {p.vows?.map((v) => (
        <div key={`${v.mine}${v.what}`} className="row">
          <strong>
            {v.mine ? 'You promised' : 'They promised'}: {lowerFirst(vowName(view, v.what))}
          </strong>
          <span>Until turn {v.until}</span>
          <em>{VOWS[parseVow(v.what).kind].blurb}</em>
        </div>
      ))}

      <h4>{planned ? 'Your offer this turn' : 'Make an offer'}</h4>
      {planned ? (
        <DealText
          {...{ view, seat }}
          get={planned.take}
          give={planned.give}
          pacts={planned.pacts}
          turns={turns}
        />
      ) : (
        <>
          {p.atWar && (
            <p className="note">
              Any deal during a war also brings peace, and settles old scores between you.
            </p>
          )}
          {!trading && (
            <p className="note">There is an embargo between you, so no resources can be traded.</p>
          )}
          {pacts.map((id) => {
            const why = whyNot(view, seat, id);
            const on = deal.pacts.includes(id);
            return (
              <button
                key={id}
                type="button"
                className="row"
                aria-pressed={on}
                disabled={shut || !!why}
                onClick={() =>
                  setDeal((d) => ({
                    ...d,
                    pacts: on ? d.pacts.filter((x) => x !== id) : [...d.pacts, id],
                  }))
                }
              >
                <strong>{PACTS[id].name}</strong>
                {why && <span>{why}</span>}
                <em>{PACTS[id].blurb}</em>
              </button>
            );
          })}
          <h4>You give</h4>
          <GoldRow
            name="Gold"
            note={`${free} free to offer`}
            value={deal.give.gold}
            most={free}
            locked={shut}
            set={(gold) => change('give', { gold })}
          />
          <GoldRow
            name="Gold each turn"
            note={`For ${plural(turns, 'turn')}`}
            value={deal.give.income}
            most={Math.max(0, Math.floor(you.income.gold))}
            locked={shut}
            set={(income) => change('give', { income })}
          />
          <Chips
            title={`Resources, for ${plural(turns, 'turn')}`}
            all={trading ? goods : []}
            on={deal.give.resources}
            name={(r) => resourceDef(r).name}
            locked={shut}
            set={(resources) => change('give', { resources })}
          />
          <Chips
            title="Treasures, for good"
            all={treasures}
            on={deal.give.treasures}
            name={(id) => TREASURES[id].name}
            locked={shut}
            set={(t) => change('give', { treasures: t })}
          />
          {p.atWar && (
            <Chips
              title={`Cities, for good. At most ${most}, and never your capital`}
              all={most > 0 ? homes.map((c) => c.id) : []}
              on={deal.give.cities}
              name={cityChip}
              locked={shut}
              set={(cities) => cities.length <= most && change('give', { cities })}
            />
          )}
          <Chips
            title={`Promises, for ${plural(turns, 'turn')}`}
            all={vows(true)}
            on={deal.give.vows.filter((v) => !aboutVote(v))}
            name={(v) => vowName(view, v)}
            locked={shut}
            set={(vows) => change('give', { vows: [...vows, ...deal.give.vows.filter(aboutVote)] })}
          />
          <Chips
            title="Votes in the World Council"
            all={votes(true)}
            on={deal.give.vows.filter(aboutVote)}
            name={voteName}
            locked={shut}
            set={(on) =>
              change('give', {
                vows: [...deal.give.vows.filter((v) => !aboutVote(v)), ...oneSide(on, deal.give.vows)],
              })
            }
          />
          <h4>You ask for</h4>
          <GoldRow
            name="Their gold"
            note="All at once"
            value={deal.take.gold}
            locked={shut}
            set={(gold) => change('take', { gold })}
          />
          <GoldRow
            name="Their gold each turn"
            note={`For ${plural(turns, 'turn')}`}
            value={deal.take.income}
            locked={shut}
            set={(income) => change('take', { income })}
          />
          <Chips
            title={`Resources on their land, for ${plural(turns, 'turn')}`}
            all={trading ? theirs : []}
            on={deal.take.resources}
            name={(r) => resourceDef(r).name}
            locked={shut}
            set={(resources) => change('take', { resources })}
          />
          {p.atWar && (
            <Chips
              title={`Cities you know, for good. At most ${MOST_CEDED}`}
              all={nearest.map((c) => c.id)}
              on={deal.take.cities}
              name={cityChip}
              locked={shut}
              set={(cities) => cities.length <= MOST_CEDED && change('take', { cities })}
            />
          )}
          <Chips
            title={`Promises, for ${plural(turns, 'turn')}`}
            all={vows(false)}
            on={deal.take.vows.filter((v) => !aboutVote(v))}
            name={(v) => vowName(view, v)}
            locked={shut}
            set={(vows) => change('take', { vows: [...vows, ...deal.take.vows.filter(aboutVote)] })}
          />
          <Chips
            title="Their votes in the World Council"
            all={votes(false)}
            on={deal.take.vows.filter(aboutVote)}
            name={voteName}
            locked={shut}
            set={(on) =>
              change('take', {
                vows: [...deal.take.vows.filter((v) => !aboutVote(v)), ...oneSide(on, deal.take.vows)],
              })
            }
          />
          <p className="note">
            They may not have something you ask for. Then they cannot accept, and nothing changes hands.
          </p>
        </>
      )}
    </Sheet>
  );
}
