import {
  AGES,
  BELIEFS,
  COLLECTION,
  displayYields,
  GOVERNMENTS,
  type GovernmentId,
  governsAtOnce,
  isCollected,
  isSeat,
  MOST_BELIEFS,
  ownerLook,
  PEOPLE,
  PERSON_KIND_IDS,
  PERSON_KINDS,
  type PersonId,
  type PersonUse,
  PILGRIM_SHARE,
  POLICIES,
  type PolicyId,
  personGift,
  pilgrimGoals,
  SHARED_FROM,
  SHARED_GIFT,
  settlingTurns,
  shareIn,
  TREASURES,
  type TreasureId,
  type View,
  type ViewCity,
} from '@strata/engine';
import { type ReactNode, useState } from 'react';
import type { EntryId } from '../../guide/book.ts';
import { bonus, effectText, giftText, settleText } from '../../guide/effects.ts';
import { itemName, plural } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Progress, Sheet, Tabs } from '../../ui/Sheet.tsx';
import { type Place, type Send, type SocietyTab, turnsLeft } from './shared.ts';

interface Shared {
  view: View;
  locked: boolean;
  send: Send;
  about: (id: EntryId) => void;
}

/** How the country is run: government and policies, beliefs, great people and treasures. */
export function SocietySheet({
  view,
  locked,
  send,
  first,
  ...place
}: Place & { view: View; locked: boolean; send: Send; first: SocietyTab }) {
  const [tab, setTab] = useState(first);
  const s = view.you.society;
  const waiting = s.guests.filter((g) => !g.use).length;
  const shared: Shared = { view, locked, send, about: (id) => place.open({ at: 'entry', id }) };
  return (
    <Sheet
      {...place}
      title="Culture"
      tall
      top={
        <Tabs
          label="Culture"
          now={tab}
          onPick={setTab}
          tabs={[
            ['rule', 'Rule'],
            ['beliefs', 'Beliefs'],
            ['people', waiting ? `People ${waiting}` : 'People'],
            ['treasures', 'Treasures'],
          ]}
        />
      }
    >
      {tab === 'rule' && <Rule {...shared} />}
      {tab === 'beliefs' && <Beliefs {...shared} />}
      {tab === 'people' && <People {...shared} />}
      {tab === 'treasures' && <Treasures {...shared} />}
    </Sheet>
  );
}

/** Something to choose, with a button beside it that explains it. */
function Pick(props: {
  name: string;
  note?: ReactNode;
  effect: string;
  on?: boolean;
  disabled: boolean;
  pick: () => void;
  about: () => void;
}) {
  return (
    <div className="pick">
      <button
        type="button"
        className="row"
        aria-pressed={props.on ?? false}
        disabled={props.disabled}
        onClick={props.pick}
      >
        <strong>{props.name}</strong>
        {props.note && <span>{props.note}</span>}
        <em>{props.effect}</em>
      </button>
      <button type="button" className="icon" aria-label={`About ${props.name}`} onClick={props.about}>
        <Icon name="info" />
      </button>
    </div>
  );
}

function Rule({ view, locked, send, about }: Shared) {
  const s = view.you.society;
  const now = GOVERNMENTS[s.government];
  const { slots } = GOVERNMENTS[s.next ?? s.government];
  const wait = s.settled - view.turn;
  // With a single place, choosing another policy simply swaps them.
  const full = slots > 1 && s.chosen.length >= slots;
  const governments = s.governments.filter((g) => g !== s.next);
  const change = (government: GovernmentId | null) => send({ type: 'government', government });
  const toggle = (id: PolicyId) => {
    const active = s.chosen.includes(id)
      ? s.chosen.filter((p) => p !== id)
      : [...(slots === 1 ? [] : s.chosen), id];
    void send({ type: 'policies', active });
  };
  return (
    <>
      <h4>Your government</h4>
      <div className="pick">
        <div className="row">
          <strong>{now.name}</strong>
          <span>{plural(now.slots, 'policy', 'policies')} at once</span>
          <em>{effectText(now.effects) || 'No strengths of its own'}</em>
          {wait > 0 && <em>Settling in: its own strengths start in {plural(wait, 'turn')}</em>}
        </div>
        <button
          type="button"
          className="icon"
          aria-label={`About ${now.name}`}
          onClick={() => about(`government:${s.government}`)}
        >
          <Icon name="info" />
        </button>
      </div>
      {s.next && (
        <Pick
          name={GOVERNMENTS[s.next].name}
          note="Takes over when the turn ends. Tap to cancel"
          effect={effectText(GOVERNMENTS[s.next].effects)}
          on
          disabled={locked}
          pick={() => change(null)}
          about={() => about(`government:${s.next!}`)}
        />
      )}
      {governments.length > 0 && (
        <details>
          <summary>Change government ({governments.length})</summary>
          <p className="note">
            {governsAtOnce(view)
              ? 'On the first turn of this match you can change without waiting: a new government and its strengths start when the turn ends. Later on, strengths take a while.'
              : `A new government takes over when the turn ends. Its own strengths start ${plural(settlingTurns(view.speed), 'turn')} later. Your policies stay.`}
          </p>
          {[...governments].reverse().map((g) => (
            <Pick
              key={g}
              name={GOVERNMENTS[g].name}
              note={`${plural(GOVERNMENTS[g].slots, 'policy', 'policies')} at once`}
              effect={effectText(GOVERNMENTS[g].effects) || 'No strengths of its own'}
              disabled={locked}
              pick={() => change(g)}
              about={() => about(`government:${g}`)}
            />
          ))}
        </details>
      )}
      <h4>
        Policies in force: {Math.min(s.chosen.length, slots)} of {slots}
      </h4>
      {s.policies.length === 0 && <p className="note">You have not learned a policy yet.</p>}
      {s.chosen.length > slots && (
        <p className="note">
          {GOVERNMENTS[s.next ?? s.government].name} has room for {slots}. Switch off the ones you can do
          without, or the first {slots} below stay.
        </p>
      )}
      {s.policies.length > slots && (
        <p className="note">
          Tap to switch policies on and off. Changes take effect when the turn ends, and a place left empty is
          filled for you.
        </p>
      )}
      {[...s.policies]
        .sort((a, b) => Number(s.chosen.includes(b)) - Number(s.chosen.includes(a)))
        .map((id) => {
          const on = s.chosen.includes(id);
          const active = s.active.includes(id);
          return (
            <Pick
              key={id}
              name={POLICIES[id].name}
              note={
                on === active
                  ? on
                    ? 'In force'
                    : full
                      ? 'Switch another one off to use this'
                      : 'Not in force'
                  : on
                    ? 'Starts when the turn ends'
                    : 'Stops when the turn ends'
              }
              effect={effectText(POLICIES[id].effects)}
              on={on}
              disabled={locked || (!on && full)}
              pick={() => toggle(id)}
              about={() => about(`policy:${id}`)}
            />
          );
        })}
      <h4>Learn a policy</h4>
      <div className="meters">
        <span>Culture</span>
        <Progress
          share={s.culture / s.policyCost}
          note={
            s.culture >= s.policyCost && !s.goal
              ? 'enough for one now'
              : turnsLeft(s.policyCost, s.culture, view.you.income.culture)
          }
        />
      </div>
      <p className="note">
        {s.policyChoices.length
          ? 'Choose what to learn next. Culture is saved until you do, and nothing is lost by waiting.'
          : 'New technologies bring new policies. Your culture is saved until then.'}
      </p>
      {s.policyChoices.map((id) => (
        <Pick
          key={id}
          name={POLICIES[id].name}
          effect={effectText(POLICIES[id].effects)}
          on={s.goal === id}
          disabled={locked}
          pick={() => send({ type: 'learn-policy', policy: id })}
          about={() => about(`policy:${id}`)}
        />
      ))}
    </>
  );
}

function Beliefs({ view, locked, send, about }: Shared) {
  const s = view.you.society;
  const done = s.beliefs.length >= MOST_BELIEFS;
  return (
    <>
      <h4>
        What your people believe: {s.beliefs.length} of {MOST_BELIEFS}
      </h4>
      {s.beliefs.map((id) => (
        <div key={id} className="pick">
          <div className="row">
            <strong>{BELIEFS[id].name}</strong>
            <em>{effectText(BELIEFS[id].effects)}</em>
          </div>
          <button
            type="button"
            className="icon"
            aria-label={`About ${BELIEFS[id].name}`}
            onClick={() => about(`belief:${id}`)}
          >
            <Icon name="info" />
          </button>
        </div>
      ))}
      {done ? (
        <p className="note">
          Your people hold all the beliefs they can. Faith is now saved for pilgrims, and the rest adds to
          your culture.
        </p>
      ) : (
        <>
          <div className="meters">
            <span>Faith</span>
            <Progress
              share={s.faith / s.beliefCost}
              note={
                s.faith >= s.beliefCost && !s.belief
                  ? 'enough for one now'
                  : turnsLeft(s.beliefCost, s.faith, s.faithIncome)
              }
            />
          </div>
          <p className="note">
            {s.faithIncome > 0
              ? `Your cities bring in ${s.faithIncome} faith a turn. `
              : 'Faith comes from shrines, which need the Calendar, and later from temples and monasteries. '}
            A belief is kept for the whole match.
          </p>
          {s.beliefChoices.map((id) => (
            <Pick
              key={id}
              name={BELIEFS[id].name}
              effect={effectText(BELIEFS[id].effects)}
              on={s.belief === id}
              disabled={locked}
              pick={() => send({ type: 'belief', belief: id })}
              about={() => about(`belief:${id}`)}
            />
          ))}
        </>
      )}
      {s.beliefs.length > 0 && <Travels {...{ view, locked, send, about }} />}
    </>
  );
}

/** How the country's beliefs do abroad, and pilgrims to spread them. */
function Travels({ view, locked, send, about }: Shared) {
  const [picking, setPicking] = useState(false);
  const s = view.you.society;
  const { pilgrims } = view.you.plan;
  const abroad = view.cities
    .filter((c) => !c.own && shareIn(view, c) > 0)
    .sort((a, b) => shareIn(view, b) - shareIn(view, a));
  const goals = pilgrimGoals(view).sort((a, b) => shareIn(view, b) - shareIn(view, a));
  const able = s.faith >= s.pilgrimCost;
  const choose = (city: string | null) => {
    setPicking(false);
    void send({ type: 'pilgrims', city });
  };
  const place = (c: ViewCity) =>
    `${isSeat(c.owner) ? ownerLook(view, c.owner).name : 'Independent town'} · ${Math.round(shareIn(view, c))}%`;
  return (
    <>
      <h4>Cities abroad that share your beliefs: {s.sharedBy}</h4>
      <p className="note">
        A city shares them once {SHARED_FROM}% of its people do, and then brings you{' '}
        {bonus(SHARED_GIFT).join(' and ')} a turn. Traders win people over along your trade routes, and so do
        pilgrims. War and embargoes stop both.
      </p>
      {abroad.map((c) => (
        <div key={c.id} className="row">
          <strong>{c.name}</strong>
          <span>{place(c)}</span>
          <Progress
            share={shareIn(view, c) / 100}
            note={shareIn(view, c) >= SHARED_FROM ? 'shares them' : ''}
          />
        </div>
      ))}
      {pilgrims ? (
        <>
          <p data-tone="good">
            Pilgrims leave for {view.cities.find((c) => c.id === pilgrims)?.name ?? 'a lost city'} when the
            turn ends.
          </p>
          <div className="actions">
            <button type="button" disabled={locked} onClick={() => choose(null)}>
              Keep them at home
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="actions">
            <button
              type="button"
              disabled={locked || !able || !goals.length}
              aria-expanded={picking}
              onClick={() => setPicking(!picking)}
            >
              {picking ? 'Never mind' : `Send pilgrims for ${s.pilgrimCost} faith`}
            </button>
          </div>
          <p className="note">
            {!goals.length
              ? 'No city abroad is close enough and open to pilgrims.'
              : able
                ? `They win over ${PILGRIM_SHARE}% of the people in one city.${s.beliefChoices.length ? ' Your next belief then takes longer.' : ''}`
                : `You have ${Math.floor(s.faith)} faith.`}
          </p>
        </>
      )}
      {picking &&
        !pilgrims &&
        goals.map((c) => (
          <button key={c.id} type="button" className="row" disabled={locked} onClick={() => choose(c.id)}>
            <strong>{c.name}</strong>
            <span>{place(c)}</span>
          </button>
        ))}
      <button type="button" className="quietlink" onClick={() => about('guide:sharing')}>
        How beliefs travel
      </button>
    </>
  );
}

function People({ view, locked, send, about }: Shared) {
  const s = view.you.society;
  const settled = view.cities.flatMap((c) => c.own?.people.map((id) => ({ id, city: c.name })) ?? []);
  return (
    <>
      {s.guests.map((g) => (
        <Guest key={g.id} {...{ view, locked, send, about }} id={g.id} use={g.use} />
      ))}
      <h4>Your next great person</h4>
      <p className="note">
        People with jobs in your cities attract great people of the same kind. Won battles and military
        schools attract commanders. The first bar to fill brings someone, and then the next one takes longer.
      </p>
      <div className="meters">
        {PERSON_KIND_IDS.map((k) => (
          <Bar
            key={k}
            name={PERSON_KINDS[k].name}
            share={s.points[k] / s.personCost}
            note={
              s.pointsIncome[k] > 0 || s.points[k] >= s.personCost
                ? turnsLeft(s.personCost, s.points[k], s.pointsIncome[k])
                : `${Math.floor(s.points[k])} of ${s.personCost}`
            }
          />
        ))}
      </div>
      {settled.length > 0 && <h4>Settled in your cities</h4>}
      {settled.map(({ id, city }) => (
        <button key={id} type="button" className="row" onClick={() => about(`person:${id}`)}>
          <strong>{PEOPLE[id].name}</strong>
          <span>
            {PERSON_KINDS[PEOPLE[id].kind].name} in {city}
          </span>
          <em>{settleText(PEOPLE[id].kind)}</em>
        </button>
      ))}
    </>
  );
}

const Bar = (props: { name: string; share: number; note: string }) => (
  <>
    <span>{props.name}</span>
    <Progress share={props.share} note={props.note} />
  </>
);

/** A great person who is waiting to be told what to do. */
function Guest({ view, locked, send, about, id, use }: Shared & { id: PersonId; use: PersonUse | null }) {
  const [picking, setPicking] = useState<PersonUse['do'] | null>(null);
  const { name, kind, work } = PEOPLE[id];
  const cities = view.cities.filter((c) => c.own);
  const choose = (next: PersonUse | null) => {
    setPicking(null);
    void send({ type: 'person', person: id, use: next });
  };
  const gift = giftText(kind, personGift(kind, view.you.era, view.speed), work);
  const needsCity = kind === 'engineer';
  const fits = picking === 'gift' ? cities.filter((c) => c.own!.making && !c.own!.paid) : cities;
  const target = use && cities.find((c) => c.id === use.city)?.name;
  return (
    <article className="row landmark">
      <strong>{name}</strong>
      <span>Great {PERSON_KINDS[kind].name.toLowerCase()}</span>
      <p>{PEOPLE[id].story}</p>
      {use ? (
        <>
          <p data-tone="good">
            {use.do === 'settle'
              ? `Settles in ${target} when the turn ends.`
              : `${gift}${target ? `, in ${target},` : ''} when the turn ends.`}
          </p>
          <div className="actions">
            <button type="button" disabled={locked} onClick={() => choose(null)}>
              Change plan
            </button>
          </div>
        </>
      ) : picking ? (
        <>
          <p className="note">
            {fits.length ? 'In which city?' : 'None of your cities is making anything to help with.'}
          </p>
          <div className="actions">
            {fits.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={locked}
                onClick={() => choose({ do: picking, city: c.id })}
              >
                {c.name}
                {picking === 'gift' && c.own!.making && `: ${itemName(c.own!.making)}`}
              </button>
            ))}
            <button type="button" onClick={() => setPicking(null)}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="choices">
          <button
            type="button"
            className="row"
            disabled={locked || !cities.length}
            onClick={() => (needsCity ? setPicking('gift') : choose({ do: 'gift', city: null }))}
          >
            <strong>{work ? 'Create a masterpiece' : 'Help at once'}</strong>
            <em>{gift}</em>
          </button>
          <button
            type="button"
            className="row"
            disabled={locked || !cities.length}
            onClick={() => setPicking('settle')}
          >
            <strong>Settle in a city</strong>
            <em>{settleText(kind)}, for good</em>
          </button>
          <button type="button" className="quietlink" onClick={() => about(`person:${id}`)}>
            Read more
          </button>
        </div>
      )}
    </article>
  );
}

function Treasures({ view, locked, send, about }: Shared) {
  const [moving, setMoving] = useState<TreasureId | null>(null);
  const s = view.you.society;
  const cities = view.cities.filter((c) => c.own && (c.own.room > 0 || c.own.treasures.length));
  const extra = [
    ...s.active.map((id) => POLICIES[id].effects),
    ...s.beliefs.map((id) => BELIEFS[id].effects),
  ].reduce((sum, e) => sum + (e.treasures ?? 0), 0);
  const digs = view.tiles.filter((t) => t?.dig).length;
  const place = (city: string | null) => {
    void send({ type: 'display', treasure: moving!, city });
    setMoving(null);
  };
  const row = (id: TreasureId, together: readonly TreasureId[]) => (
    <div key={id}>
      <Pick
        name={TREASURES[id].name}
        note={`${AGES[TREASURES[id].age]}${isCollected(id, together) ? ' · part of a collection' : ''}`}
        effect={moving === id ? 'Choose where it goes' : 'Tap to move'}
        on={moving === id}
        disabled={locked}
        pick={() => setMoving(moving === id ? null : id)}
        about={() => about(`treasure:${id}`)}
      />
      {moving === id && (
        <div className="actions">
          {cities
            .filter((c) => !c.own!.treasures.includes(id))
            .map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={locked || c.own!.treasures.length >= c.own!.room}
                onClick={() => place(c.id)}
              >
                {c.name} ({c.own!.treasures.length}/{c.own!.room})
              </button>
            ))}
          {!s.storage.includes(id) && (
            <button type="button" disabled={locked} onClick={() => place(null)}>
              Storage
            </button>
          )}
        </div>
      )}
    </div>
  );
  return (
    <>
      <p className="note">
        {view.you.techs.includes('scientific-method')
          ? digs
            ? `You know of ${plural(digs, 'place')} where something lies buried. Look for the marks on the map and send a Worker.`
            : 'You know of no more places to dig. Exploring may turn up others.'
          : 'Learn the Scientific Method to find real artifacts in the ground. Great artists make masterpieces.'}{' '}
        {COLLECTION} treasures from the same age in one city form a collection and give half as much again.
      </p>
      {s.storage.length > 0 && (
        <>
          <h4>In storage: {s.storage.length}</h4>
          <p className="note">
            These give nothing until a city has room. Museums and art galleries make room, and free places are
            filled when the turn ends.
          </p>
          {s.storage.map((id) => row(id, []))}
        </>
      )}
      {cities.map((c) => {
        const { treasures, room } = c.own!;
        const gives = bonus(displayYields(treasures, extra)).join(', ');
        return (
          <section key={c.id}>
            <h4>
              {c.name}: {treasures.length} of {plural(room, 'place')}
              {gives && ` · ${gives}`}
            </h4>
            {treasures.map((id) => row(id, treasures))}
          </section>
        );
      })}
    </>
  );
}
