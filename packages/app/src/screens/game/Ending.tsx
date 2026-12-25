import {
  CIVS,
  firstTurn,
  isWhole,
  MEDALS,
  medalText,
  TOWNS,
  type VictoryId,
  type View,
} from '@strata/engine';
import { useState } from 'react';
import { finished } from '../../story/board.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { ScoreTable } from './Country.tsx';
import type { Place } from './shared.ts';

const HOW: Record<VictoryId, string> = {
  science: 'the Mars Expedition has landed.',
  culture: 'the favourite culture in every other country.',
  diplomacy: 'elected leader of the World Council twice in a row.',
};

export function EndingSheet({ view, onLeave, ...place }: Place & { view: View; onLeave: () => void }) {
  const ending = view.ending!;
  const winner = view.players[ending.winner]!;
  const me = view.players[view.seat]!;
  const won = ending.winner === view.seat;
  const history = view.history ?? [];
  const medals = view.medals ?? [];
  const film = finished(view);
  const [turn, setTurn] = useState(history.length - 1);
  const scores = history[turn] ?? ending.scores;
  // The final order stays put while looking back, so names do not jump around.
  const order = [...view.players].sort(
    (a, b) =>
      Number(b.seat === ending.winner) - Number(a.seat === ending.winner) ||
      Number(!!a.outOfRace) - Number(!!b.outOfRace) ||
      ending.scores[b.seat]! - ending.scores[a.seat]!,
  );
  const first = view.turn - history.length + 1;
  return (
    <Sheet
      {...place}
      title={won ? 'Victory' : 'The match is over'}
      tall
      foot={
        <div className="pair">
          <button type="button" className="big quiet" onClick={place.onClose}>
            Look at the map
          </button>
          <button type="button" className="big" onClick={onLeave}>
            Leave match
          </button>
        </div>
      }
    >
      <p className="lead">
        {won ? 'You' : `${winner.name} of ${CIVS[winner.civ].name}`}{' '}
        {ending.reason === 'time'
          ? `${won ? 'have' : 'has'} the highest score after turn ${view.turn}.`
          : ending.reason === 'conquest'
            ? `${won ? 'are' : 'is'} the last country standing.`
            : `${won ? 'have' : 'has'} won on turn ${view.turn}: ${HOW[ending.reason]}`}
      </p>
      {me.leads && me.friend === ending.winner && (
        <p className="lead">{TOWNS[me.leads].name}, your town, stood by the winner.</p>
      )}
      {film && (
        <button type="button" className="big watch" onClick={() => place.open({ at: 'story' })}>
          Watch the story
          <small>
            {isWhole(film.story, firstTurn(view.rules, view.turnLimit))
              ? 'The whole match in about a minute'
              : `The match from turn ${film.story.frames[0]!.t}, in about a minute`}
          </small>
        </button>
      )}
      {medals.length > 0 && (
        <>
          <h4>Medals</h4>
          {medals.map(({ medal, seat, value }) => {
            const p = view.players[seat]!;
            return (
              <div key={`${medal}${seat}`} className="medal" data-you={seat === view.seat || undefined}>
                <Icon name="medal" size={28} />
                <span>
                  <strong>{MEDALS[medal].name}</strong> {seat === view.seat ? 'You' : p.name}
                  <small>
                    {MEDALS[medal].blurb}. {medalText(medal, value)}.
                  </small>
                </span>
                <i style={{ background: CIVS[p.civ].colours[0] }} />
              </div>
            );
          })}
        </>
      )}
      {view.pasts?.some((p) => p.length) && (
        <button type="button" className="row" onClick={() => place.open({ at: 'moments' })}>
          <strong>Events from history</strong>
          <span>What every country decided</span>
        </button>
      )}
      {history.length > 1 && (
        <>
          <h4>Score over time</h4>
          <ScoreGraph view={view} history={history} first={first} turn={turn} onTurn={setTurn} />
        </>
      )}
      <h4>{turn >= history.length - 1 ? 'Final scores' : `Scores on turn ${first + turn}`}</h4>
      <ol className="ranks">
        {order.map((p) => (
          <li key={p.seat} data-you={p.seat === view.seat || undefined}>
            <i style={{ background: CIVS[p.civ].colours[0] }} />
            <span>
              <strong>{p.name}</strong> {CIVS[p.civ].name}
              {!p.alive ? ', fallen' : p.leads && `, leading ${TOWNS[p.leads].name}`}
            </span>
            <b>{scores[p.seat]}</b>
          </li>
        ))}
      </ol>
      <h4>Your score</h4>
      <ScoreTable parts={view.you.score} />
    </Sheet>
  );
}

const W = 360;
const H = 190;
const LEFT = 34;
const RIGHT = 104;
const FLOOR = H - 22;
const CEIL = 10;

/** One line per country. Drag across it to read the scores of any turn in the list below. */
function ScoreGraph(props: {
  view: View;
  history: number[][];
  first: number;
  turn: number;
  onTurn: (turn: number) => void;
}) {
  const { view, history, first, turn } = props;
  const last = history.length - 1;
  const top = Math.max(1, ...history.flat());
  const step = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000].find((s) => top / s <= 4) ?? 10_000;
  const x = (t: number) => LEFT + (t / last) * (W - LEFT - RIGHT);
  const y = (s: number) => FLOOR - (s / top) * (FLOOR - CEIL);
  const read = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * W;
    props.onTurn(Math.max(0, Math.min(last, Math.round(((at - LEFT) / (W - LEFT - RIGHT)) * last))));
  };
  // Names at the line ends, nudged apart where scores are close.
  const ends = view.players.map((p) => ({ p, at: y(history[last]![p.seat]!) })).sort((a, b) => a.at - b.at);
  let free = CEIL;
  for (const e of ends) {
    e.at = Math.max(free, e.at);
    free = e.at + 13;
  }
  const over = Math.max(0, free - 13 - FLOOR);
  for (const e of ends) e.at -= over;
  const mine = (seat: number) => Number(seat === view.seat);
  return (
    <svg
      className="graph"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Score of each country from turn ${first} to turn ${first + last}. The scores are listed below.`}
      onPointerDown={read}
      onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && read(e)}
    >
      {Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step).map((s) => (
        <g key={s}>
          <line x1={LEFT} x2={W - RIGHT} y1={y(s)} y2={y(s)} />
          <text x={LEFT - 6} y={y(s) + 4} textAnchor="end">
            {s}
          </text>
        </g>
      ))}
      <text x={LEFT} y={H - 6}>
        Turn {first}
      </text>
      <text x={W - RIGHT} y={H - 6} textAnchor="end">
        Turn {first + last}
      </text>
      <line className="cursor" x1={x(turn)} x2={x(turn)} y1={CEIL} y2={FLOOR} />
      {[...view.players]
        .sort((a, b) => mine(a.seat) - mine(b.seat))
        .map((p) => {
          const colour = CIVS[p.civ].colours[0];
          return (
            <g key={p.seat}>
              <polyline
                points={history.map((h, t) => `${x(t).toFixed(1)},${y(h[p.seat]!).toFixed(1)}`).join(' ')}
                stroke={colour}
                strokeWidth={p.seat === view.seat ? 3.5 : 2}
              />
              <circle cx={x(turn)} cy={y(history[turn]![p.seat]!)} r={4} fill={colour} />
            </g>
          );
        })}
      {ends.map(({ p, at }) => (
        <g key={p.seat}>
          <circle cx={W - RIGHT + 10} cy={at} r={3.5} fill={CIVS[p.civ].colours[0]} />
          <text x={W - RIGHT + 17} y={at + 4} className={p.seat === view.seat ? 'you' : ''}>
            {p.seat === view.seat ? 'You' : CIVS[p.civ].name}
          </text>
        </g>
      ))}
    </svg>
  );
}
