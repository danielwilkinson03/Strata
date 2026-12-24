import {
  CIVS,
  nextProject,
  PROJECT_IDS,
  PROJECTS,
  RENOWN_TECH,
  RENOWN_WIN_TECH,
  techDef,
  VICTORIES,
  type View,
  type ViewPlayer,
} from '@strata/engine';
import type { ReactNode } from 'react';
import type { EntryId } from '../../guide/book.ts';
import { plural } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Progress } from '../../ui/Sheet.tsx';
import { type Send, turnsLeft, votesNow } from './shared.ts';

interface Shared {
  view: View;
  locked: boolean;
  send: Send;
  about: (id: EntryId) => void;
}

/** Every way to win this match, and how close everyone is. */
export function Winning(props: Shared) {
  const { view, about } = props;
  const { wins } = view;
  const known = view.players.filter((p) => p.score !== undefined && p.alive);
  const lead = [...known].sort((a, b) => b.score! - a.score!)[0];
  const part = (id: 'science' | 'culture' | 'diplomacy', body: ReactNode) =>
    wins.includes(id) && (
      <section className="rival">
        <Head name={VICTORIES[id].name} text={VICTORIES[id].blurb} go={() => about(`victory:${id}`)} />
        {body}
      </section>
    );
  // On a voting turn the vote is what the player came for.
  const council = part('diplomacy', <Council {...props} />);
  return (
    <>
      {votesNow(view) && council}
      {part('science', <Science view={view} />)}
      {part('culture', <Culture view={view} />)}
      {!votesNow(view) && council}
      <section className="rival">
        <Head
          name="Score"
          text={`If nobody wins another way, the highest score wins after turn ${view.turnLimit}. The last country standing also wins.`}
          go={() => about('guide:winning')}
        />
        {lead && (
          <p className="note">
            {lead.seat === view.seat ? 'You lead' : `${lead.name} leads`} among the countries you know, with{' '}
            {lead.score}.
          </p>
        )}
      </section>
    </>
  );
}

const Head = ({ name, text, go }: { name: string; text: string; go: () => void }) => (
  <>
    <header>
      <div>
        <strong>{name}</strong>
      </div>
      <button type="button" className="icon" aria-label={`About ${name}`} onClick={go}>
        <Icon name="info" />
      </button>
    </header>
    <p className="note">{text}</p>
  </>
);

const title = (view: View, p: ViewPlayer) => (p.seat === view.seat ? 'You' : p.name);

function Science({ view }: { view: View }) {
  const race = view.players[view.seat]!.race;
  const next = nextProject(race?.projects ?? []);
  return (
    <>
      <div className="meters">
        {view.players
          .filter((p) => p.race && p.alive)
          .map((p) => {
            const { projects, lands } = p.race!;
            return (
              <Bar
                key={p.seat}
                name={title(view, p)}
                share={projects.length / PROJECT_IDS.length}
                note={
                  lands !== undefined
                    ? `lands on turn ${lands}`
                    : `${projects.length} of ${plural(PROJECT_IDS.length, 'project')}`
                }
              />
            );
          })}
      </div>
      {next && (
        <p className="note">
          Your next step: {PROJECTS[next].name}.{' '}
          {view.you.techs.includes(PROJECTS[next].tech)
            ? 'Any of your cities can make it.'
            : `It needs ${techDef(PROJECTS[next].tech).name}.`}
        </p>
      )}
      {race?.lands !== undefined && (
        <p className="note">
          Your expedition is on its way. Hold the city that launched it until turn {race.lands} ends.
        </p>
      )}
    </>
  );
}

function Culture({ view }: { view: View }) {
  const others = view.players.filter((p) => p.seat !== view.seat && p.alive);
  const met = others.filter((p) => p.race?.mine);
  const threats = met.filter((p) => p.race!.theirs!.have > 0);
  const { renown, techs } = view.you;
  return (
    <>
      <p className="note">
        {techs.includes(RENOWN_TECH)
          ? `Your wonders, treasures on display and settled artists make ${Math.round(renown)} renown a turn. It has to grow past all the culture the other country ever made.`
          : `Your culture starts to travel once you know ${techDef(RENOWN_TECH).name}.`}
        {!techs.includes(RENOWN_WIN_TECH) &&
          ` You can only win this way once you know ${techDef(RENOWN_WIN_TECH).name}.`}
      </p>
      <h4>Your renown abroad</h4>
      <div className="meters">
        {others.map((p) => {
          const mine = p.race?.mine;
          return mine ? (
            <Bar
              key={p.seat}
              name={p.name}
              share={mine.have / Math.max(1, mine.need)}
              note={
                mine.have > 0 && mine.have >= mine.need
                  ? 'favourite'
                  : `${mine.have} of ${mine.need}${mine.gain > 0 ? `, +${Math.round(mine.gain)}` : ''}`
              }
            />
          ) : (
            <Bar key={p.seat} name={p.name} share={0} note="not met yet" />
          );
        })}
      </div>
      {threats.length > 0 && (
        <>
          <h4>Their renown in your country</h4>
          <div className="meters">
            {threats.map((p) => {
              const { have, need } = p.race!.theirs!;
              return (
                <Bar
                  key={p.seat}
                  name={p.name}
                  share={have / Math.max(1, need)}
                  note={have >= need ? 'favourite' : `${have} of ${need}`}
                />
              );
            })}
          </div>
          <p className="note">Making more culture of your own keeps them out.</p>
        </>
      )}
    </>
  );
}

function Council({ view, locked, send }: Shared) {
  const council = view.council!;
  const { vote } = view.you.plan;
  const voters = view.players.filter((p) => p.race?.votes !== undefined && p.alive);
  const name = (seat: number | null) =>
    seat === null ? 'nobody' : seat === view.seat ? 'you' : view.players[seat]!.name;
  return (
    <>
      {votesNow(view) ? (
        <>
          <p data-tone="good">The council votes when this turn ends. Who should lead it?</p>
          {voters.map((p) => (
            <button
              key={p.seat}
              type="button"
              className="row"
              aria-pressed={vote === p.seat}
              disabled={locked}
              onClick={() => send({ type: 'vote', seat: vote === p.seat ? null : p.seat })}
            >
              <strong>{title(view, p)}</strong>
              <span>{CIVS[p.civ].name}</span>
              {p.seat === council.leader && (
                <em>Leads now. Electing {p.seat === view.seat ? 'you' : 'them'} again ends the match.</em>
              )}
            </button>
          ))}
        </>
      ) : (
        <p className="note">
          {council.next === null
            ? 'The council does not vote again.'
            : `The council ${council.last ? 'next' : 'first'} votes on turn ${council.next}, ${turnsLeft(council.next, view.turn, 1)} from now.`}
          {council.leader !== null && ` It is led by ${name(council.leader)}.`}
        </p>
      )}
      <div className="meters">
        {voters.map((p) => (
          <Bar
            key={p.seat}
            name={title(view, p)}
            share={p.race!.votes! / council.needed}
            note={plural(p.race!.votes!, 'vote')}
          />
        ))}
      </div>
      <p className="note">
        It takes {plural(council.needed, 'vote')} to be elected. Every country has 2, and 2 more for each
        independent town it is allied with.
      </p>
      {council.last && (
        <details>
          <summary>How everyone voted on turn {council.last.turn}</summary>
          {council.last.votes.map((v) => (
            <p key={v.seat} className="note">
              {v.seat === view.seat ? 'You' : view.players[v.seat]!.name}: {plural(v.count, 'vote')} for{' '}
              {name(v.to)}
            </p>
          ))}
        </details>
      )}
    </>
  );
}

const Bar = (props: { name: string; share: number; note: string }) => (
  <>
    <span>{props.name}</span>
    <Progress share={props.share} note={props.note} />
  </>
);
