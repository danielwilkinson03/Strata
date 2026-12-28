import {
  COUNTRY_AGAIN,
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
import { plural, toGoText } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Bar } from './Bar.tsx';

/** Every way to win this match, and how close everyone is. */
export function Winning({
  view,
  about,
  toCouncil,
}: {
  view: View;
  about: (id: EntryId) => void;
  toCouncil: () => void;
}) {
  const { wins } = view;
  const known = view.players.filter((p) => p.score !== undefined && p.alive && !p.outOfRace);
  const lead = [...known].sort((a, b) => b.score! - a.score!)[0];
  const part = (id: 'science' | 'culture' | 'diplomacy', body: ReactNode) =>
    wins.includes(id) && (
      <section className="rival">
        <Head name={VICTORIES[id].name} text={VICTORIES[id].blurb} go={() => about(`victory:${id}`)} />
        {body}
      </section>
    );
  return (
    <>
      {view.players[view.seat]!.outOfRace && (
        <p className="note">
          You lead a town, so you cannot win now. With {COUNTRY_AGAIN} cities you are a country again.
        </p>
      )}
      {part('science', <Science view={view} />)}
      {part('culture', <Culture view={view} />)}
      {part('diplomacy', <Elections view={view} toCouncil={toCouncil} />)}
      <section className="rival">
        <Head
          name="Conquest"
          text={`The last country standing always wins. The match goes on until someone has won. ${toGoText(view)}`}
          go={() => about('guide:winning')}
        />
        {lead && (
          <p className="note">
            {lead.seat === view.seat ? 'You lead' : `${lead.name} leads`} among the countries you know, with{' '}
            {lead.score} points. The score alone does not win.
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
          .filter((p) => p.race && p.alive && !p.outOfRace)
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
  const others = view.players.filter((p) => p.seat !== view.seat && p.alive && !p.outOfRace);
  const met = others.filter((p) => p.race?.mine);
  const threats = met.filter((p) => p.race!.theirs!.have > 0);
  const { renown, techs } = view.you;
  return (
    <>
      <p className="note">
        {techs.includes(RENOWN_TECH)
          ? `Your wonders, treasures on display, settled artists and national parks make ${Math.round(renown)} renown a turn. It has to grow past all the culture the other country ever made.`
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

function Elections({ view, toCouncil }: { view: View; toCouncil: () => void }) {
  const { next, needed, leader } = view.council!;
  return (
    <>
      <div className="meters">
        {view.players
          .filter((p) => p.race && p.alive && !p.outOfRace)
          .map((p) => (
            <Bar
              key={p.seat}
              name={title(view, p)}
              share={p.race!.votes / needed}
              note={`${p.race!.votes} of ${plural(needed, 'vote')}`}
            />
          ))}
      </div>
      <p className="note">
        {next === null
          ? 'The council does not elect a leader again.'
          : `The next election is on turn ${next}.`}
        {leader !== null &&
          ` ${leader === view.seat ? 'You lead' : `${view.players[leader]!.name} leads`} the council now.`}
      </p>
      <div className="actions">
        <button type="button" onClick={toCouncil}>
          Open the council
        </button>
      </div>
    </>
  );
}
