/** Small towns and governors: what a settlement lives from, and who looks after a country's best cities. */
import {
  cityPrice,
  GOVERNOR_IDS,
  type Governor,
  type GovernorId,
  governorDef,
  type Obstacle,
  RANK_TURNS,
  ROLE_IDS,
  ROLE_LAND,
  type RoleId,
  rankAt,
  rankOf,
  roleDef,
  roleGains,
  roleLand,
  roleTurns,
  SMALL_BUILDINGS,
  SMALL_SIZE,
  staysCity,
  travelTurns,
  type View,
  type ViewCity,
} from '@strata/engine';
import { useState } from 'react';
import { gainsText, postText, roleExtra } from '../../guide/effects.ts';
import { plural } from '../../text.ts';
import { Amount, Progress, Sheet, Yields } from '../../ui/Sheet.tsx';
import { spareGold } from './Camps.tsx';
import type { Place, Send } from './shared.ts';

type Own = NonNullable<ViewCity['own']>;
export type OwnCity = ViewCity & { own: Own };

const WHY_NOT: Record<Obstacle, string> = {
  capital: 'it is your capital',
  wonders: 'it has a world wonder',
  size: `it has more than ${SMALL_SIZE} citizens`,
  buildings: `it has more than ${SMALL_BUILDINGS} buildings`,
  districts: 'it has a district',
  last: 'your country needs at least one other full city',
};
export const whyNot = (own: Own): string => own.obstacles.map((o) => WHY_NOT[o]).join(' and ');

/** What a settlement will be once this turn ends, if its owner has chosen that. */
const planOf = (view: View, id: string) => view.you.plan.roles[id];
const townPrice = (view: View): number => cityPrice(view.you.era, view.speed);

/** "+3 science", for a job at this place. Goods that go elsewhere are counted as well. */
const jobText = (view: View, city: ViewCity, role: RoleId): string => {
  const g = roleGains(view, city, role, view.you.techs);
  const tidy = Object.fromEntries(Object.entries(g).map(([k, n]) => [k, Math.round(n * 10) / 10]));
  return [gainsText(tidy), ...roleExtra(role)].filter(Boolean).join(', ');
};
const sentText = (view: View, own: Own): string | null => {
  const { small } = own;
  const to = view.cities.find((c) => c.id === small?.to)?.name;
  if (!small?.sends || !to) return null;
  const goods = (['food', 'production'] as const).flatMap((k) =>
    small.sends![k] ? [`${small.sends![k]} ${k}`] : [],
  );
  return goods.length ? `Sends ${goods.join(' and ')} to ${to} each turn.` : null;
};

/** The middle of a small town's card, in place of what a city is making. */
export function TownCard({
  view,
  city,
  locked,
  send,
  onJob,
}: {
  view: View;
  city: OwnCity;
  locked: boolean;
  send: Send;
  onJob: () => void;
}) {
  const { own } = city;
  const { role, from } = own.small!;
  const plan = planOf(view, city.id);
  const price = townPrice(view);
  const learning = from - view.turn;
  return (
    <>
      <p className="numbers">
        <Amount icon="food" label="spare food" value={own.surplus > 0 ? `+${own.surplus}` : own.surplus} />
        <Yields of={{ ...own.yields, food: 0 }} />
      </p>
      <p className="status">
        <strong>{roleDef(role).name}.</strong>{' '}
        {learning > 0
          ? `Its people are learning the job, which takes ${plural(learning, 'more turn')}.`
          : (sentText(view, own) ?? roleDef(role).blurb)}
      </p>
      {plan && (
        <p className="status" data-tone="good">
          {plan.to === 'city'
            ? 'Becomes a full city when the turn ends.'
            : `Becomes a ${roleDef(plan.to).name.toLowerCase()} when the turn ends.`}
        </p>
      )}
      <div className="actions">
        <button type="button" disabled={locked} onClick={onJob}>
          Change its job
        </button>
        {plan?.to === 'city' ? (
          <button
            type="button"
            disabled={locked}
            onClick={() => send({ type: 'role', city: city.id, to: null })}
          >
            Stay a small town
          </button>
        ) : (
          <button
            type="button"
            className="gold"
            disabled={locked || spareGold(view) < price}
            onClick={() => send({ type: 'role', city: city.id, to: 'city' })}
          >
            Make it a city for {price} gold
          </button>
        )}
      </div>
    </>
  );
}

/** Choosing what a small town lives from. */
export function RoleSheet({
  view,
  city,
  locked,
  send,
  ...place
}: Place & { view: View; city: OwnCity; locked: boolean; send: Send }) {
  const { own } = city;
  const now = own.small?.role;
  const plan = planOf(view, city.id);
  const chosen = plan ? plan.to : now;
  const allowed = !!own.small || !own.obstacles.length;
  return (
    <Sheet
      {...place}
      title={own.small ? `What ${city.name} lives from` : `Make ${city.name} a small town`}
      tall
    >
      {allowed ? (
        <p className="note">
          A small town does one job and needs no care. It makes nothing else, and is easier to keep happy than
          a city. It starts {plural(roleTurns(view.speed), 'turn')} after this one, and can become a full city
          later for gold.
        </p>
      ) : (
        <p className="note">{`${city.name} cannot become a small town, because ${whyNot(own)}.`}</p>
      )}
      {allowed &&
        ROLE_IDS.map((id) => {
          const def = roleDef(id);
          const land = roleLand(view, city, id, view.you.techs);
          return (
            <button
              type="button"
              key={id}
              className="row"
              data-role={id}
              aria-pressed={chosen === id}
              disabled={locked}
              onClick={() => send({ type: 'role', city: city.id, to: chosen === id && plan ? null : id })}
            >
              <strong>{def.name}</strong>
              <span>{jobText(view, city, id)}</span>
              <em>
                {def.blurb}
                {land.length > 0 &&
                  ` Helped by ${land.map(({ by, n }) => plural(n, ROLE_LAND[by].one, ROLE_LAND[by].many)).join(' and ')}.`}
              </em>
            </button>
          );
        })}
      <div className="actions">
        {plan && (
          <button
            type="button"
            disabled={locked}
            onClick={() => send({ type: 'role', city: city.id, to: null })}
          >
            {own.small ? 'Leave it as it is' : 'Stay a full city'}
          </button>
        )}
        <button type="button" onClick={() => place.open({ at: 'entry', id: 'guide:small-towns' })}>
          About small towns
        </button>
      </div>
    </Sheet>
  );
}

// ---- Governors ----

const RANKS = ['new', 'experienced', 'renowned'] as const;
/** The city a governor is in charge of or on the way to. One they have just lost does not count. */
const seatOf = (view: View, g: Governor | undefined): ViewCity | undefined =>
  g && view.cities.find((c) => c.id === g.city && c.own && !c.own.small);
const planned = (view: View, id: GovernorId): ViewCity | undefined =>
  view.cities.find((c) => c.id === view.you.plan.governors[id]);
/** Who will be in charge of a city, counting this turn's choices. */
function chargeOf(view: View, city: string): GovernorId | undefined {
  const { governors, plan } = view.you;
  return (
    GOVERNOR_IDS.find((id) => plan.governors[id] === city) ??
    governors.find((g) => g.city === city && !plan.governors[g.id])?.id
  );
}
/** Governors a country could still appoint. */
const vacancies = (view: View): number => {
  const { governors, offices, plan } = view.you;
  const fresh = GOVERNOR_IDS.filter((id) => plan.governors[id] && !governors.some((g) => g.id === id));
  return offices - governors.length - fresh.length;
};
/** Whether a governor could be put to work, in a city that has none. */
export function governorNeeds(view: View): boolean {
  const { governors, plan } = view.you;
  const waiting = governors.some((g) => !seatOf(view, g) && !plan.governors[g.id]);
  if (!waiting && vacancies(view) <= 0) return false;
  return view.cities.some((c) => c.own && staysCity(c, view.you.plan.roles) && !chargeOf(view, c.id));
}

export const officesText = (view: View): string => {
  const { governors, offices } = view.you;
  return `${governors.filter((g) => seatOf(view, g)).length} of ${offices} in office`;
};

/** Who governs this city, for its overview. */
export function CityGovernor({ view, city, onOpen }: { view: View; city: OwnCity; onOpen: () => void }) {
  if (!view.you.offices || !staysCity(city, view.you.plan.roles)) return null;
  const id = chargeOf(view, city.id);
  const g = view.you.governors.find((o) => o.id === id);
  const coming = !!id && (view.you.plan.governors[id] === city.id || (!!g && g.from > view.turn));
  return (
    <>
      <h4>Governor</h4>
      <button type="button" className="row" onClick={onOpen}>
        <strong>{id ? governorDef(id).name : 'Nobody yet'}</strong>
        <em>
          {id
            ? `${postText(governorDef(id).ranks[rankOf(g?.served ?? 0, view.speed)]!)}${coming ? ', once they arrive' : ''}`
            : 'Tap to send one here'}
        </em>
      </button>
    </>
  );
}

/** Every governor, and where to send them. With a city, a tap sends them there at once. */
export function GovernorsSheet({
  view,
  city,
  locked,
  send,
  ...place
}: Place & { view: View; city?: ViewCity | undefined; locked: boolean; send: Send }) {
  const [open, setOpen] = useState<GovernorId | null>(null);
  const { offices } = view.you;
  const free = vacancies(view);
  const cities = view.cities.filter((c) => c.own && staysCity(c, view.you.plan.roles));
  const post = (governor: GovernorId, to: string | null) => {
    setOpen(null);
    void send({ type: 'appoint', governor, city: to });
  };
  return (
    <Sheet {...place} title={city ? `A governor for ${city.name}` : 'Governors'} tall>
      <p className="note">
        {offices === 0
          ? 'You can appoint your first governor in the Classical era.'
          : `You can have ${plural(offices, 'governor')}, and more in later eras. ${
              free > 0
                ? `You can appoint ${free}${free === offices ? '' : ' more'} now.`
                : 'All of them are appointed.'
            } They take office ${plural(travelTurns(view.speed), 'turn')} after they are sent, and get better with time.`}
      </p>
      {GOVERNOR_IDS.map((id) => {
        const g = view.you.governors.find((o) => o.id === id);
        const def = governorDef(id);
        const served = g?.served ?? 0;
        const rank = rankOf(served, view.speed);
        const now = seatOf(view, g);
        const next = planned(view, id);
        const may = offices > 0 && (!!g || !!next || free > 0);
        const away = g && now && g.from > view.turn ? plural(g.from - view.turn, 'turn') : null;
        const goal = rank + 1 < RANK_TURNS.length ? rankAt(rank + 1, view.speed) : null;
        return (
          <article key={id} className="row landmark" data-governor={id}>
            <strong>{def.name}</strong>
            <span>{g ? `${RANKS[rank]}${now ? ` · ${now.name}` : ' · at home'}` : def.blurb}</span>
            <em>{postText(def.ranks[rank]!)}</em>
            {g && goal !== null && (
              <div className="meters">
                <span>Next rank</span>
                <Progress share={served / goal} note={`${served} of ${goal} turns in office`} />
              </div>
            )}
            {next ? (
              <p data-tone="good">Leaves for {next.name} when the turn ends.</p>
            ) : (
              away && <p className="note">Takes office in {away}.</p>
            )}
            {open === id ? (
              <>
                <p className="note">To which city?</p>
                <div className="actions">
                  {cities
                    .filter((c) => c.id !== (next ?? now)?.id)
                    .map((c) => {
                      const other = chargeOf(view, c.id);
                      return (
                        <button key={c.id} type="button" disabled={locked} onClick={() => post(id, c.id)}>
                          {c.name}
                          {other && other !== id && `, in place of the ${governorDef(other).name}`}
                        </button>
                      );
                    })}
                  <button type="button" onClick={() => setOpen(null)}>
                    Back
                  </button>
                </div>
              </>
            ) : (
              <div className="actions">
                {next && (
                  <button type="button" disabled={locked} onClick={() => post(id, null)}>
                    Change plan
                  </button>
                )}
                {!next && may && (!city || city.id !== now?.id) && (
                  <button
                    type="button"
                    disabled={locked || !cities.length}
                    onClick={() => (city ? post(id, city.id) : setOpen(id))}
                  >
                    {city
                      ? `Send to ${city.name}`
                      : !g
                        ? 'Appoint'
                        : now
                          ? 'Send elsewhere'
                          : 'Send to a city'}
                  </button>
                )}
                <button type="button" onClick={() => place.open({ at: 'entry', id: `governor:${id}` })}>
                  About
                </button>
              </div>
            )}
          </article>
        );
      })}
    </Sheet>
  );
}
