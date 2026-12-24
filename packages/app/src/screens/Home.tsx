import { CIV_IDS, CIVS, type CivId, DEFAULT_WORLD, SPEEDS, type SpeedId, type World } from '@strata/engine';
import type { Summary } from '@strata/match';
import { useEffect, useState } from 'react';
import type { Client, Reply } from '../client/client.ts';
import { ERRORS } from '../text.ts';
import { WorldPicker } from './WorldPicker.tsx';

interface Props {
  practice: Client;
  online: Client | null;
  onOpen: (client: Client, id: string) => void;
}

export function Home({ practice, online, onOpen }: Props) {
  const [saved, setSaved] = useState<Summary[]>([]);
  const [matches, setMatches] = useState<Summary[]>([]);
  const [setup, setSetup] = useState<'practice' | 'create' | 'join' | null>(null);
  useEffect(() => {
    void practice.list().then(setSaved);
    void online?.list().then(setMatches, () => {});
  }, [practice, online]);

  if (setup) {
    const client = setup === 'practice' ? practice : online!;
    return (
      <Setup
        kind={setup}
        client={client}
        replaces={setup === 'practice' && saved.length > 0 && saved[0]!.status !== 'finished'}
        onDone={(id) => onOpen(client, id)}
        onBack={() => setSetup(null)}
      />
    );
  }
  return (
    <main className="home">
      <header>
        <h1>Strata</h1>
        <p>Lead a country from its first city to the stars.</p>
      </header>
      {matches.map((m) => (
        <button type="button" key={m.id} className="row" onClick={() => onOpen(online!, m.id)}>
          <strong>{m.players.join(', ')}</strong>
          <span>
            {m.status === 'lobby' ? 'Waiting to start' : m.yourMove ? 'Your move' : `Turn ${m.turn}`}
          </span>
        </button>
      ))}
      {saved[0] && (
        <button type="button" className="big" onClick={() => onOpen(practice, saved[0]!.id)}>
          Continue practice
          <small>
            {SPEEDS[saved[0].speed].name}, turn {saved[0].turn} of {saved[0].turnLimit}
          </small>
        </button>
      )}
      <button type="button" className={saved[0] ? 'big quiet' : 'big'} onClick={() => setSetup('practice')}>
        New practice match
        <small>You against four bots, saved on this phone</small>
      </button>
      <button type="button" className="big quiet" disabled={!online} onClick={() => setSetup('create')}>
        Play with friends
        <small>{online ? 'Start a match and share its code' : 'Opens once the game server is set up'}</small>
      </button>
      {online && (
        <button type="button" className="big quiet" onClick={() => setSetup('join')}>
          Join with a code
        </button>
      )}
    </main>
  );
}

function Setup(props: {
  kind: 'practice' | 'create' | 'join';
  client: Client;
  replaces: boolean;
  onDone: (id: string) => void;
  onBack: () => void;
}) {
  const { kind, client } = props;
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [speed, setSpeed] = useState<SpeedId>('standard');
  const [world, setWorld] = useState<World>(DEFAULT_WORLD);
  const [civ, setCiv] = useState<CivId | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setBusy(true);
    setError('');
    const options = { name: name.trim() || 'Player', civ };
    let reply: Reply =
      kind === 'join'
        ? await client.join(code.trim().toLowerCase(), options)
        : await client.create({ ...options, speed, world });
    if (reply.ok && kind === 'practice') reply = await client.start(reply.update.id);
    setBusy(false);
    if (reply.ok) props.onDone(reply.update.id);
    else setError(ERRORS[reply.error]);
  };

  return (
    <main className="home">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={props.onBack}>
          ‹
        </button>
        <h2>{kind === 'practice' ? 'Practice match' : kind === 'create' ? 'New match' : 'Join a match'}</h2>
      </header>
      {kind === 'join' && (
        <label>
          Match code
          <input
            value={code}
            maxLength={12}
            autoCapitalize="none"
            autoCorrect="off"
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
      )}
      <label>
        Your name
        <input value={name} maxLength={20} placeholder="Player" onChange={(e) => setName(e.target.value)} />
      </label>
      {kind !== 'join' && (
        <fieldset>
          <legend>Match speed</legend>
          {(Object.keys(SPEEDS) as SpeedId[]).map((s) => (
            <button
              type="button"
              key={s}
              className="row"
              aria-pressed={speed === s}
              onClick={() => setSpeed(s)}
            >
              <strong>
                {SPEEDS[s].name} · {SPEEDS[s].turns} turns
              </strong>
              <span>{SPEEDS[s].blurb}</span>
            </button>
          ))}
        </fieldset>
      )}
      {kind !== 'join' && <WorldPicker world={world} onChange={setWorld} />}
      <fieldset>
        <legend>Your country</legend>
        <div className="civs">
          <button type="button" className="civ" aria-pressed={civ === null} onClick={() => setCiv(null)}>
            <strong>Surprise me</strong>
          </button>
          {CIV_IDS.map((c) => (
            <button type="button" key={c} className="civ" aria-pressed={civ === c} onClick={() => setCiv(c)}>
              <i style={{ background: CIVS[c].colours[0], borderColor: CIVS[c].colours[1] }} />
              <strong>{CIVS[c].name}</strong>
              <span>{CIVS[c].leader}</span>
            </button>
          ))}
        </div>
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {props.replaces && <p className="note">This replaces your current practice match.</p>}
      <button type="button" className="big" disabled={busy || (kind === 'join' && !code.trim())} onClick={go}>
        {kind === 'practice' ? 'Start' : kind === 'create' ? 'Create match' : 'Join'}
      </button>
    </main>
  );
}
