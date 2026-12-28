import {
  CIV_IDS,
  CIVS,
  type CivId,
  DEFAULT_DIFFICULTY,
  DEFAULT_RULES,
  DEFAULT_WORLD,
  DIFFICULTIES,
  DIFFICULTY_IDS,
  type Difficulty,
  firstTurn,
  fitRules,
  foreseeable,
  foundersOf,
  type MatchRules,
  POWER,
  POWER_NAMES,
  RULERS,
  type RulerId,
  SPEEDS,
  type SpeedId,
  startQuarter,
  VICTORIES,
  VICTORY_IDS,
  type VictoryId,
  type World,
} from '@strata/engine';
import { Fragment, useState } from 'react';
import type { Client, Reply } from '../client/client.ts';
import { CODE_LENGTH, readCode } from '../online/invite.ts';
import { ERRORS, lengthText } from '../text.ts';
import { useBack } from '../ui/back.ts';
import { RulerRow } from './game/Rulers.tsx';
import { RulesPicker } from './RulesPicker.tsx';
import { Strengths } from './Strengths.tsx';
import { WorldPicker } from './WorldPicker.tsx';

const NAME = 'strata.name';

/** The form for a new practice match, a new online match, or joining one with a code. */
export function Setup(props: {
  kind: 'practice' | 'create' | 'join';
  client: Client;
  replaces?: boolean;
  /** Offered as the player's name until they choose one. */
  suggested?: string;
  onDone: (id: string) => void;
  onBack: () => void;
}) {
  const { kind, client } = props;
  useBack(props.onBack);
  const [name, setName] = useState(() => localStorage.getItem(NAME) ?? props.suggested ?? '');
  const [code, setCode] = useState('');
  const [world, setWorld] = useState<World>(DEFAULT_WORLD);
  const [speed, setSpeed] = useState<SpeedId>('standard');
  const [bots, setBots] = useState<Difficulty>(DEFAULT_DIFFICULTY);
  const [wins, setWins] = useState<VictoryId[]>(VICTORY_IDS);
  const [disasters, setDisasters] = useState(true);
  const [rules, setRules] = useState<MatchRules>(DEFAULT_RULES);
  const [civ, setCiv] = useState<CivId | null>(null);
  const [ruler, setRuler] = useState<RulerId | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  /** How many turns to expect, fewer if the match starts in a later era. */
  const turnsOf = (s: SpeedId) => SPEEDS[s].turns - firstTurn(rules, SPEEDS[s].turns) + 1;

  const go = async () => {
    setBusy(true);
    setError('');
    if (name.trim()) localStorage.setItem(NAME, name.trim());
    const options = { name: name.trim() || 'Player', civ, ruler };
    let reply: Reply =
      kind === 'join'
        ? await client.join(code, options)
        : await client.create({
            ...options,
            speed,
            world,
            bots,
            wins,
            disasters,
            rules: fitRules(rules, world),
          });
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
            placeholder="Paste the code or the whole message"
            autoCapitalize="none"
            autoCorrect="off"
            onChange={(e) => setCode(readCode(e.target.value))}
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
                {SPEEDS[s].name} · {foreseeable(wins) ? `about ${turnsOf(s)} turns` : 'as long as it takes'}
              </strong>
              <span>
                {SPEEDS[s].blurb}.{foreseeable(wins) && ` ${lengthText(turnsOf(s))}.`}
              </span>
            </button>
          ))}
        </fieldset>
      )}
      {kind !== 'join' && (
        <fieldset>
          <legend>Computer opponents</legend>
          {DIFFICULTY_IDS.map((d) => (
            <button
              type="button"
              key={d}
              className="row"
              aria-pressed={bots === d}
              onClick={() => setBots(d)}
            >
              <strong>{DIFFICULTIES[d].name}</strong>
              <span>{DIFFICULTIES[d].blurb}</span>
            </button>
          ))}
        </fieldset>
      )}
      {kind !== 'join' && (
        <fieldset>
          <legend>Ways to win</legend>
          {VICTORY_IDS.map((id) => (
            <button
              type="button"
              key={id}
              className="row"
              aria-pressed={wins.includes(id)}
              onClick={() => setWins(wins.includes(id) ? wins.filter((w) => w !== id) : [...wins, id])}
            >
              <strong>{VICTORIES[id].name}</strong>
              <span>{VICTORIES[id].blurb}</span>
            </button>
          ))}
          <p className="note">
            The last country standing always wins too. The match goes on until someone wins, however many
            turns it takes.
          </p>
          {!foreseeable(wins) && (
            <p className="note warning">
              With the science victory switched off, nobody can say how long a match takes. It can go on far
              longer than usual.
            </p>
          )}
        </fieldset>
      )}
      {kind !== 'join' && <WorldPicker world={world} onChange={setWorld} />}
      {kind !== 'join' && (
        <fieldset>
          <legend>Forces of nature</legend>
          <button
            type="button"
            className="row"
            aria-pressed={disasters}
            onClick={() => setDisasters(!disasters)}
          >
            <strong>Natural disasters</strong>
            <span>Floods, volcanoes, droughts and storms, always with a warning first</span>
          </button>
        </fieldset>
      )}
      {kind !== 'join' && (
        <RulesPicker rules={rules} world={world} turnLimit={SPEEDS[speed].turns} onChange={setRules} />
      )}
      <Countries
        chosen={civ}
        power={kind !== 'join' && fitRules(rules, world).power}
        stage={kind === 'join' ? 0 : startQuarter(rules, SPEEDS[speed].turns)}
        ruler={ruler}
        onChoose={(c, r) => {
          setCiv(c);
          setRuler(r);
        }}
      />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {props.replaces && <p className="note">This replaces your current practice match.</p>}
      <button
        type="button"
        className="big"
        disabled={busy || (kind === 'join' && code.length !== CODE_LENGTH)}
        onClick={go}
      >
        {kind === 'practice' ? 'Start' : kind === 'create' ? 'Create match' : 'Join'}
      </button>
    </main>
  );
}

export function Countries(props: {
  chosen: CivId | null;
  ruler: RulerId | null;
  taken?: CivId[];
  /** With realistic power, every country shows how strong it will be. */
  power?: boolean;
  /** The quarter of the match in which it starts, as a ruler's help grows with it. */
  stage?: number;
  onChoose: (civ: CivId | null, ruler: RulerId | null) => void;
}) {
  const { chosen, taken = [], onChoose } = props;
  const ruler = props.ruler ?? (chosen && foundersOf(chosen)[0]!);
  return (
    <fieldset>
      <legend>Your country</legend>
      {props.power && (
        <p className="note">
          The bars show how strong a country is in each era, from the ancient world to the future.
        </p>
      )}
      <div className="civs">
        <button
          type="button"
          className="civ"
          aria-pressed={chosen === null}
          onClick={() => onChoose(null, null)}
        >
          <strong>Surprise me</strong>
        </button>
        {CIV_IDS.map((c) => (
          <Fragment key={c}>
            <button
              type="button"
              className="civ"
              aria-pressed={chosen === c}
              disabled={taken.includes(c)}
              onClick={() => chosen !== c && onChoose(c, foundersOf(c)[0]!)}
            >
              <i style={{ background: CIVS[c].colours[0], borderColor: CIVS[c].colours[1] }} />
              <strong>{CIVS[c].name}</strong>
              <span>
                {taken.includes(c)
                  ? 'Taken'
                  : foundersOf(c)
                      .map((r) => RULERS[r].name)
                      .join(' or ')}
              </span>
              {props.power && <Rise civ={c} />}
            </button>
            {chosen === c && (
              <div className="chosen">
                <h3>Who leads first?</h3>
                {foundersOf(c).map((r) => (
                  <RulerRow
                    key={r}
                    ruler={r}
                    stage={props.stage ?? 0}
                    pressed={ruler === r}
                    onPick={() => onChoose(c, r)}
                  />
                ))}
                <p className="note">
                  About every quarter of the match a new ruler follows, and you choose who.
                </p>
                <h3>{CIVS[c].name}: strengths</h3>
                <Strengths civ={c} />
              </div>
            )}
          </Fragment>
        ))}
      </div>
    </fieldset>
  );
}

/** How strong a country is in each era, as a row of bars. */
const Rise = ({ civ }: { civ: CivId }) => (
  <span
    className="rise"
    role="img"
    aria-label={`Power in each era: ${POWER[civ].levels.map((n) => POWER_NAMES[n].toLowerCase()).join(', ')}`}
  >
    {POWER[civ].levels.map((level, era) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: an era is its position
      <b key={era} data-level={level} style={{ height: `${20 + level * 20}%` }} />
    ))}
  </span>
);
