import {
  isSeat,
  MISSION_IDS,
  MISSIONS,
  type MissionId,
  missionOdds,
  missionTurns,
  ownerLook,
  rescueInTime,
  SPY_TECHS,
  techDef,
  type View,
  type ViewCity,
  type ViewSpy,
} from '@strata/engine';
import { useState } from 'react';
import type { EntryId } from '../../guide/book.ts';
import { plural } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import type { Send } from './shared.ts';

interface Shared {
  view: View;
  locked: boolean;
  send: Send;
  about: (id: EntryId) => void;
}

/** Cities where a mission makes sense, as far as this player knows. The server checks it again. */
function placesFor(view: View, mission: MissionId): ViewCity[] {
  const { where } = MISSIONS[mission];
  if (where === 'home') return view.cities.filter((c) => c.own);
  if (where === 'town') {
    const open = new Set(view.towns.filter((t) => !t.atWar).map((t) => t.owner));
    return view.cities.filter((c) => open.has(c.owner));
  }
  if (mission === 'rescue') {
    const held = new Set(
      view.you.spies.filter((s) => rescueInTime(s, view.turn, view.speed)).map((s) => s.held!.city),
    );
    return view.cities.filter((c) => held.has(c.id));
  }
  const allies = new Set(
    view.players.filter((p) => p.pacts?.some((x) => x.kind === 'alliance')).map((p) => p.seat),
  );
  const places = view.cities.filter((c) => !c.own && isSeat(c.owner) && !allies.has(c.owner));
  if (mission !== 'heist') return places;
  // Cities known to show something first, and those known to be empty last.
  const shown = (c: ViewCity) => (c.spied ? c.spied.treasures.length || -1 : 0);
  return places.sort((a, b) => shown(b) - shown(a));
}

export function Spies(props: Shared) {
  const { view, about } = props;
  const { spies, spiesAllowed, techs } = view.you;
  const next = SPY_TECHS.find((t) => !techs.includes(t));
  return (
    <>
      <h4>
        Your spies: {spies.length} of {spiesAllowed}
      </h4>
      <p className="note">
        {spies.length < spiesAllowed && 'A new spy is on the way. '}
        {next ? `${techDef(next).name} brings you ${spiesAllowed ? 'another' : 'your first'} spy. ` : ''}
        Spies are never seen on the map. Everyone else only hears of the ones they catch.
      </p>
      {spies.map((spy, i) => (
        <SpyRow key={spy.id} {...props} spy={spy} number={i + 1} />
      ))}
      <button type="button" className="quietlink" onClick={() => about('guide:spies')}>
        How spies work
      </button>
    </>
  );
}

const SKILLS = ['New', 'Skilled', 'Expert'];

function SpyRow({ view, locked, send, about, spy, number }: Shared & { spy: ViewSpy; number: number }) {
  const [picking, setPicking] = useState<MissionId | 'mission' | null>(null);
  const city = (id: string) => view.cities.find((c) => c.id === id)?.name ?? 'a lost city';
  const order = (to: { city: string; mission: MissionId } | 'home' | null) => {
    setPicking(null);
    void send({ type: 'spy', spy: spy.id, to });
  };
  const left = spy.due === null ? null : Math.max(1, spy.due - view.turn + 1);
  const plan = !spy.next
    ? null
    : spy.next === 'home'
      ? 'Comes home when the turn ends'
      : `Sets out when the turn ends: ${MISSIONS[spy.next.mission].name.toLowerCase()}, ${city(spy.next.city)}`;
  const { next } = spy;
  const target = next && next !== 'home' ? view.cities.find((c) => c.id === next.city) : undefined;
  const promised = target && view.players[target.owner]?.vows?.some((v) => v.mine && v.what === 'no-spies');
  return (
    <section className="rival">
      <header>
        <Icon name="sight" />
        <div>
          <strong>
            {SKILLS[spy.skill]} spy {number}
          </strong>
          <span>
            {spy.held
              ? `Held in ${spy.where?.name ?? 'a lost city'} · ${plural(Math.max(1, spy.held.until - view.turn + 1), 'turn')} until someone new comes`
              : spy.mission
                ? `${MISSIONS[spy.mission].name} in ${spy.where?.name ?? 'a lost city'}${left ? ` · ${plural(left, 'turn')} left` : ''}`
                : 'At home, with nothing to do'}
          </span>
        </div>
      </header>
      {plan && <p data-tone="good">{plan}</p>}
      {promised && (
        <p data-tone="bad">
          You promised to send no spies there. If this one is caught, you have broken your word.
        </p>
      )}
      {spy.held && (
        <p className="note">
          {rescueInTime(spy, view.turn, view.speed)
            ? 'Caught at work. Another spy of yours can free them, with all they have learned. Otherwise someone new takes their place.'
            : 'Caught at work. It is too late to send someone to free them. Someone new will take their place.'}
        </p>
      )}
      {!spy.held && (
        <div className="actions">
          {spy.next ? (
            <button type="button" disabled={locked} onClick={() => order(null)}>
              Cancel
            </button>
          ) : (
            <>
              <button
                type="button"
                className={spy.city || picking ? '' : 'gold'}
                disabled={locked}
                aria-expanded={picking !== null}
                onClick={() => setPicking(picking ? null : 'mission')}
              >
                {picking ? 'Never mind' : spy.city ? 'New mission' : 'Choose a mission'}
              </button>
              {spy.city && (
                <button type="button" disabled={locked} onClick={() => order('home')}>
                  Call home
                </button>
              )}
            </>
          )}
        </div>
      )}
      {picking === 'mission' &&
        MISSION_IDS.map((id) => {
          const m = MISSIONS[id];
          const turns = missionTurns(id, view.speed);
          const places = placesFor(view, id).length;
          return (
            <div key={id} className="pick">
              <button type="button" className="row" disabled={!places} onClick={() => setPicking(id)}>
                <strong>{m.name}</strong>
                <span>
                  {!places
                    ? 'No city to do this in'
                    : turns === null
                      ? 'As long as you like'
                      : `${plural(turns, 'turn')} · ${missionOdds(id, spy.skill, false)}% chance`}
                </span>
                <em>{m.blurb}</em>
              </button>
              <button
                type="button"
                className="icon"
                aria-label={`About ${m.name}`}
                onClick={() => about(`mission:${id}`)}
              >
                <Icon name="info" />
              </button>
            </div>
          );
        })}
      {picking && picking !== 'mission' && (
        <>
          <h4>{MISSIONS[picking].name}: where?</h4>
          {placesFor(view, picking).map((c) => (
            <button
              key={c.id}
              type="button"
              className="row"
              disabled={locked || (spy.city === c.id && spy.mission === picking)}
              onClick={() => order({ city: c.id, mission: picking })}
            >
              <strong>{c.name}</strong>
              <span>
                {c.own ? 'Your city' : ownerLook(view, c.owner).name} · size {c.size}
                {picking === 'heist' &&
                  c.spied &&
                  ` · ${c.spied.treasures.length ? plural(c.spied.treasures.length, 'treasure') : 'no treasures'}`}
              </span>
            </button>
          ))}
        </>
      )}
    </section>
  );
}
