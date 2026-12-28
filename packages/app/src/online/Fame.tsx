import { CIVS, MAP_TYPES, MEDALS, type MedalId, medalText, SPEEDS, type VictoryId } from '@strata/engine';
import type { Hall, HallMatch, HallRecord } from '@strata/match';
import { useEffect, useState } from 'react';
import type { ClientError, OnlineClient } from '../client/client.ts';
import { ERRORS, listText, plural } from '../text.ts';
import { useBack } from '../ui/back.ts';
import { Icon } from '../ui/Icon.tsx';

/** What the friends made of all their matches: wins, favourite countries, medals and records. */
export function Fame({ client, onBack }: { client: OnlineClient; onBack: () => void }) {
  useBack(onBack);
  const [hall, setHall] = useState<Hall | null>(null);
  const [error, setError] = useState<ClientError | null>(null);
  const [tries, setTries] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another try asks again
  useEffect(() => {
    let gone = false;
    void client.fame().then((reply) => {
      if (gone) return;
      if (reply.ok) setHall(reply.hall);
      setError(reply.ok ? null : reply.error);
    });
    return () => {
      gone = true;
    };
  }, [client, tries]);
  return (
    <main className="home fame">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={onBack}>
          ‹
        </button>
        <h2>Hall of fame</h2>
      </header>
      {!hall && !error && <p>Loading…</p>}
      {error && (
        <>
          <p role="alert">{ERRORS[error]}</p>
          <button type="button" className="big" onClick={() => setTries(tries + 1)}>
            Try again
          </button>
        </>
      )}
      {hall?.total === 0 && (
        <p>Nobody has finished a match yet. The first one you finish together will be remembered here.</p>
      )}
      {!!hall?.friends.length && <h4>Friends</h4>}
      {hall?.friends.map((f, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: two friends may use the same name
        <div key={i} className="row">
          <strong>
            {f.name}
            {f.you && ' (you)'}
          </strong>
          <span>
            {plural(f.won, 'win')} in {plural(f.played, 'match', 'matches')}
            {f.favourite && `. Favourite country: ${CIVS[f.favourite.civ].name}`}
          </span>
          {f.medals.length > 0 && <Medals all={f.medals} />}
        </div>
      ))}
      {!!hall?.records.length && <h4>Records</h4>}
      {hall?.records.map((r) => (
        <div key={r.id} className="row">
          <strong>
            {r.id === 'score' ? 'Highest score' : r.id === 'early' ? 'Earliest victory' : MEDALS[r.id].record}
          </strong>
          <span>
            {recordText(r)},{' '}
            {listText(r.holders.map((h) => `${h.you ? 'you' : h.name} (${CIVS[h.civ].name})`))}
          </span>
        </div>
      ))}
      {!!hall?.matches.length && <h4>Matches</h4>}
      {hall?.matches.map((m) => (
        <Result key={`${m.at}${m.players[0]!.name}`} match={m} />
      ))}
      {hall && hall.total > hall.matches.length && (
        <p className="note">
          The newest {hall.matches.length} of {hall.total} matches are listed. All of them count.
        </p>
      )}
      {hall?.matches.some((m) => !m.counts) && (
        <p className="note">
          A match alone against bots or with realistic power is listed, but does not count for wins and
          records.
        </p>
      )}
    </main>
  );
}

function recordText({ id, value, speed, turnLimit, from }: HallRecord): string {
  if (id === 'score') return `${value} points`;
  const start = from ? ` that began on turn ${from}` : '';
  const match = `of a ${SPEEDS[speed].name} match${start}, which usually takes about ${turnLimit} turns`;
  if (id === 'early') return `Turn ${value} ${match}`;
  return `${medalText(id, value)}${MEDALS[id].turns ? `, ${match}` : ''}`;
}

const Medals = ({ all }: { all: { id: MedalId; times: number }[] }) => (
  <ul className="medals" aria-label="Medals">
    {all.map(({ id, times }) => (
      <li key={id}>
        <Icon name="medal" size={16} />
        {MEDALS[id].name}
        {times > 1 && ` ×${times}`}
      </li>
    ))}
  </ul>
);

const HOW: Record<VictoryId | 'time' | 'conquest', string> = {
  time: 'by score',
  conquest: 'by conquest',
  science: 'by reaching Mars',
  culture: 'by culture',
  diplomacy: 'by diplomacy',
};
function Result({ match: m }: { match: HallMatch }) {
  const [winner] = m.players;
  return (
    <details className="result">
      <summary>
        <strong>
          {winner!.name} ({CIVS[winner!.civ].name}) won {HOW[m.reason]}
        </strong>
        <span>
          {new Date(m.at).toLocaleDateString()}. {SPEEDS[m.speed].name}, {MAP_TYPES[m.world].name}, turn{' '}
          {m.turn}
          {m.from && `, begun on turn ${m.from}`}
          {m.power && ', realistic power'}
        </span>
      </summary>
      <ol className="ranks">
        {m.players.map((p, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two players may use the same name
          <li key={i} data-you={p.you || undefined}>
            <i style={{ background: CIVS[p.civ].colours[0] }} />
            <span>
              <strong>{p.name}</strong> {CIVS[p.civ].name}
              {p.bot ? ', bot' : p.left && ', left early'}
              {!p.alive && ', fallen'}
              {p.medals.length > 0 && <Medals all={p.medals.map(({ id }) => ({ id, times: 1 }))} />}
            </span>
            <b>{p.score}</b>
          </li>
        ))}
      </ol>
    </details>
  );
}
