import {
  CALLS,
  CIVS,
  coalitionPrize,
  coalitionTurns,
  LAWS,
  type LawId,
  lawOn,
  type View,
  type ViewCoalition,
  type ViewPlayer,
} from '@strata/engine';
import type { EntryId } from '../../guide/book.ts';
import { lawPrice, listText, nameOf, plural, proposalName } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Bar } from './Bar.tsx';
import { lawsNow, promisedLeader, promiseOn, type Send, turnsLeft, votesNow } from './shared.ts';

interface Shared {
  view: View;
  locked: boolean;
  send: Send;
  about: (id: EntryId) => void;
}

/** Everything countries decide together: joining forces, rules for all, and who leads the council. */
export function Council(props: Shared) {
  const { view } = props;
  const leader = view.council && <Leader {...props} />;
  return (
    <>
      {view.coalitions.map((c) => (
        <Coalition key={c.against} pact={c} {...props} />
      ))}
      {votesNow(view) && leader}
      <Rules {...props} />
      {!votesNow(view) && leader}
      <Votes view={view} />
    </>
  );
}

const Head = ({ name, go }: { name: string; go: () => void }) => (
  <header>
    <div>
      <strong>{name}</strong>
    </div>
    <button type="button" className="icon" aria-label={`About ${name}`} onClick={go}>
      <Icon name="info" />
    </button>
  </header>
);

function Coalition({ pact: c, view, locked, send, about }: Shared & { pact: ViewCoalition }) {
  const them = view.players[c.against]!;
  const mine = c.members.includes(view.seat);
  const onMe = c.against === view.seat;
  const planned = view.you.plan.join[c.against];
  const joining = planned ?? mine;
  const who = [
    ...c.members.map((m) => nameOf(view, m)),
    ...(c.others ? [plural(c.others, 'country you have not met', 'countries you have not met')] : []),
  ];
  const title = `${c.formed ? 'Coalition' : 'Joining forces'} against ${onMe ? 'you' : them.name}`;
  return (
    <section className="rival">
      <Head name={title} go={() => about(`call:${c.why}`)} />
      <p className="note">
        {c.why === 'nuke'
          ? `${onMe ? 'You' : them.name} used a nuclear weapon.`
          : `${onMe ? 'You' : them.name} took ${c.cityName ?? 'a city'}, the capital of ${nameOf(view, c.victim!)}.`}{' '}
        {c.formed
          ? `The coalition has until turn ${c.until} ends to reach its aim.`
          : `Countries can sign up until turn ${c.until} ends. If at least two do, they all go to war together.`}
      </p>
      {!onMe && (
        <p className="note">
          The aim: {CALLS[c.why].aim}{' '}
          {(mine || c.open) &&
            `If it works, every member gets ${coalitionPrize(view)} gold and is trusted more.`}
        </p>
      )}
      <p className="note">
        {who.length
          ? `${c.formed ? 'Members' : 'Signed up'}: ${listText(who)}.`
          : 'Nobody has signed up yet.'}
      </p>
      {!c.formed && !onMe && (mine || c.open) && (
        <>
          <div className="actions">
            <button
              type="button"
              className={joining ? '' : 'gold'}
              disabled={locked}
              onClick={() => send({ type: 'coalition', against: c.against, on: !joining })}
            >
              {joining ? 'Do not join after all' : 'Join them'}
            </button>
          </div>
          <p className="note">
            {planned === false
              ? 'You step back when this turn ends.'
              : joining
                ? 'You are signed up. Everyone who knows you both hears of it when the turn ends.'
                : `This war costs you no trust. The coalition then has ${plural(coalitionTurns(view.speed), 'turn')}, and members can cross each other’s land.`}
          </p>
        </>
      )}
      {!c.formed && !onMe && !mine && !c.open && (
        <p className="note">Your treaty with {them.name} does not let you join.</p>
      )}
      {c.formed && mine && (
        <p className="note">If you make peace with {them.name} on your own, you leave the coalition.</p>
      )}
    </section>
  );
}

function Rules({ view, locked, send, about }: Shared) {
  const { agenda, active } = view.laws;
  const now = lawsNow(view);
  const { laws: chosen } = view.you.plan;
  return (
    <section className="rival">
      <Head name="Rules for everyone" go={() => about('guide:laws')} />
      {agenda ? (
        now.length ? (
          <p data-tone="good">The council votes on these rules when this turn ends.</p>
        ) : (
          <p className="note">
            The council votes on these rules on turn {agenda.turn}, {turnsLeft(agenda.turn, view.turn, 1)}{' '}
            from now. Until then you can bargain for votes, under Treaties and trade.
          </p>
        )
      ) : (
        <p className="note">
          {view.laws.last
            ? 'The council will vote on rules again. You hear well ahead what it will vote on.'
            : 'From the middle of the match, the council votes on rules that count for every country. You hear well ahead what it will vote on.'}
        </p>
      )}
      {agenda?.laws.map((law) => {
        const word = promiseOn(view, law);
        const vote = chosen[law];
        return (
          <div key={law} className="row">
            <strong>{proposalName(view, law)}</strong>
            {lawOn(view, law) ? (
              <em>This rule is in force now, as you can read below. Yes ends it, and no keeps it.</em>
            ) : (
              <Effect view={view} law={law} />
            )}
            {!!word.length && (
              <span>
                You promised {listText(word.map((w) => w.to))} to vote {word[0]!.yes ? 'yes' : 'no'}.
                {now.length > 0 && ' If you do not vote, your promise votes for you.'}
              </span>
            )}
            {now.length > 0 && (
              <div className="actions">
                {[true, false].map((yes) => (
                  <button
                    key={`${yes}`}
                    type="button"
                    aria-label={`${yes ? 'Yes' : 'No'}: ${proposalName(view, law)}`}
                    aria-pressed={vote === yes}
                    disabled={locked}
                    onClick={() => send({ type: 'law-vote', law, yes: vote === yes ? null : yes })}
                  >
                    {yes ? 'Yes' : 'No'}
                  </button>
                ))}
                <button type="button" onClick={() => about(`law:${law}`)}>
                  About this
                </button>
              </div>
            )}
            {vote !== undefined && word[0] && word[0].yes !== vote && (
              <p data-tone="bad">This breaks your promise, and everyone will remember.</p>
            )}
          </div>
        );
      })}
      {active.length > 0 && <h4>In force now</h4>}
      {active.map(({ law, since }) => (
        <button key={law} type="button" className="row" onClick={() => about(`law:${law}`)}>
          <strong>{LAWS[law].name}</strong>
          <Effect view={view} law={law} />
          <span>Since turn {since}</span>
        </button>
      ))}
      <LastVote view={view} />
    </section>
  );
}

function Effect({ view, law }: { view: View; law: LawId }) {
  const price = lawPrice(view, law);
  return (
    <em>
      {LAWS[law].blurb}
      {price && ` That is ${price} now.`}
    </em>
  );
}

function LastVote({ view }: { view: View }) {
  const { last } = view.laws;
  if (!last) return null;
  const side = (votes: (typeof last.results)[number]['votes'], yes: boolean | null) =>
    listText(votes.filter((v) => v.yes === yes).map((v) => `${nameOf(view, v.seat)} (${v.count})`)) ||
    'nobody';
  return (
    <details>
      <summary>How everyone voted on turn {last.turn}</summary>
      {last.results.map(({ law, repeal, passed, votes }) => (
        <p key={law} className="note">
          <strong>
            {repeal ? 'End: ' : ''}
            {LAWS[law].name}, {passed ? 'accepted' : 'rejected'}.
          </strong>{' '}
          Yes: {side(votes, true)}. No: {side(votes, false)}. Did not vote: {side(votes, null)}.
        </p>
      ))}
    </details>
  );
}

const title = (view: View, p: ViewPlayer) => (p.seat === view.seat ? 'You' : p.name);

function Leader({ view, locked, send, about }: Shared) {
  const council = view.council!;
  const { vote } = view.you.plan;
  const voters = view.players.filter((p) => p.race && p.alive);
  const name = (seat: number | null) => (seat === null ? 'nobody' : nameOf(view, seat));
  const word = promisedLeader(view);
  const bound = word[0]?.seat;
  return (
    <section className="rival">
      <Head name="Leader of the council" go={() => about('guide:council')} />
      {votesNow(view) ? (
        <>
          <p data-tone="good">The council votes when this turn ends. Who should lead it?</p>
          {voters
            .filter((p) => !p.outOfRace)
            .map((p) => (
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
            ? 'The council does not elect a leader again.'
            : `The council ${council.last ? 'next elects a leader' : 'elects its first leader'} on turn ${council.next}, ${turnsLeft(council.next, view.turn, 1)} from now. Being elected twice in a row wins the match.`}
          {council.leader !== null && ` It is led by ${name(council.leader)}.`}
        </p>
      )}
      {bound !== undefined && (
        <p data-tone={vote !== null && vote !== bound ? 'bad' : undefined} className="note">
          You promised {listText(word.map((w) => w.to))} to vote for {name(bound)}.
          {vote !== null && vote !== bound
            ? ' This vote breaks that promise.'
            : ' If you do not vote, your promise votes for you.'}
        </p>
      )}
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
    </section>
  );
}

function Votes({ view }: { view: View }) {
  const voters = view.players.filter((p) => p.race && p.alive);
  const all = voters.reduce((n, p) => n + p.race!.votes, 0);
  const needed = view.council?.needed;
  return (
    <section className="rival">
      <strong>Votes</strong>
      <div className="meters">
        {voters.map((p) => (
          <Bar
            key={p.seat}
            name={title(view, p)}
            share={p.race!.votes / (needed ?? all)}
            note={plural(p.race!.votes, 'vote')}
          />
        ))}
      </div>
      <p className="note">
        Every country has 2, 2 more for each independent town it is allied with, and 1 more for each gold
        medal from a World’s Fair or Olympic Games. A rule needs more votes for it than against it.
        {needed !== undefined && ` It takes ${plural(needed, 'vote')} to be elected leader.`}
      </p>
    </section>
  );
}
