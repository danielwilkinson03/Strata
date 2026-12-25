import {
  canResearch,
  ERAS,
  firstStep,
  HEAD_START,
  headStart,
  needsOf,
  pathTo,
  researchCost,
  TECHS,
  type TechId,
  type View,
} from '@strata/engine';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type EntryId, unlockedBy } from '../../guide/book.ts';
import { layoutTree } from '../../guide/tree.ts';
import { plural, taskText } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Progress, Sheet, Tabs } from '../../ui/Sheet.tsx';
import type { Book } from '../Book.tsx';
import { AskAdvisor } from './Advisor.tsx';
import { type Place, type Send, studyTime } from './shared.ts';

type State = 'known' | 'studying' | 'open' | 'later';
const stateOf = (view: View, tech: TechId): State =>
  view.you.techs.includes(tech)
    ? 'known'
    : view.you.research === tech
      ? 'studying'
      : view.you.choices.some((c) => c.tech === tech)
        ? 'open'
        : 'later';

const unlockText = (view: View, book: Book, tech: TechId): string => {
  const names = unlockedBy(tech, view.players[view.seat]!.civ, !!view.climate).map(
    (id) => book.get(id)?.name,
  );
  return names.length ? `Unlocks ${names.join(', ')}` : 'Leads to later discoveries';
};

export function Research({
  view,
  book,
  locked,
  send,
  ...place
}: Place & { view: View; book: Book; locked: boolean; send: Send }) {
  const { you } = view;
  const [tab, setTab] = useState<'now' | 'tree'>('now');
  return (
    <Sheet
      {...place}
      title="Research"
      tall
      top={
        <Tabs
          label="Research"
          now={tab}
          onPick={setTab}
          tabs={[
            ['now', 'Study next'],
            ['tree', 'Technology tree'],
          ]}
        />
      }
    >
      {tab === 'tree' ? (
        <Tree view={view} open={(id) => place.open({ at: 'entry', id })} />
      ) : (
        <>
          {you.goal && (
            <div className="goal">
              <p>
                <strong>Working towards {TECHS[you.goal].name}</strong>
                <span>{distanceTo(view, you.goal)} What it needs is studied by itself, step by step.</span>
              </p>
              <button type="button" disabled={locked} onClick={() => void send({ type: 'goal', tech: null })}>
                Stop
              </button>
            </div>
          )}
          {!you.goal && you.choices.length > 0 && (
            <p className="note">
              To plan further ahead, tap a technology in the tree and choose Work towards this.
            </p>
          )}
          {you.choices.length > 0 && (
            <AskAdvisor onAsk={() => place.open({ at: 'advisor', about: 'study' })} />
          )}
          {!you.choices.length && <p className="note empty">Your people have learned everything there is.</p>}
          {you.choices.map((c) => (
            <div key={c.tech} className="pick">
              <button
                type="button"
                className="row"
                aria-pressed={you.research === c.tech}
                disabled={locked}
                onClick={() => {
                  void send({ type: 'research', tech: c.tech });
                  place.onClose();
                }}
              >
                <strong>{TECHS[c.tech].name}</strong>
                <span>
                  {ERAS[TECHS[c.tech].era]!.name} · {studyTime(view, c.cost, you.progress[c.tech] ?? 0)}
                </span>
                <TaskLine view={view} tech={c.tech} />
                <em>{unlockText(view, book, c.tech)}</em>
              </button>
              <button
                type="button"
                className="icon"
                aria-label={`About ${TECHS[c.tech].name}`}
                onClick={() => place.open({ at: 'entry', id: `tech:${c.tech}` })}
              >
                <Icon name="info" />
              </button>
            </div>
          ))}
        </>
      )}
    </Sheet>
  );
}

/** What would give a head start on a technology, or that there is one already. */
function TaskLine({ view, tech }: { view: View; tech: TechId }) {
  if (view.you.feats.starts.includes(tech))
    return <span className="start">Head start earned: {HEAD_START * 100}% done</span>;
  const task = taskText(view, tech);
  return task && <span>For a head start: {task}</span>;
}

/** Sizes in rem, so the tree grows with the text. */
const W = 8.5;
const GAP = 2.25;
const H = 3.5;
const ROW = 4.25;
const TOP = 2.25;

const SPOKEN: Record<State, string> = {
  known: 'learned',
  studying: 'being studied',
  open: 'can be studied now',
  later: 'needs others first',
};

function Tree({ view, open }: { view: View; open: (id: EntryId) => void }) {
  const tree = useMemo(() => layoutTree(view.tree), [view.tree]);
  const box = useRef<HTMLDivElement>(null);
  const x = (col: number) => col * (W + GAP) + 0.5;
  const y = (row: number) => row * ROW + TOP;
  const { goal } = view.you;
  const way = new Set(goal ? pathTo(goal, view.you.techs, view.tree) : []);
  // Opens on what the player is working towards now.
  const focus = view.you.research ?? view.you.choices[0]?.tech ?? view.you.techs.at(-1);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the tree opens
  useEffect(() => {
    const node = box.current?.querySelector<HTMLElement>(`[data-tech="${focus}"]`);
    if (node && box.current)
      box.current.scrollLeft = node.offsetLeft - (box.current.clientWidth - node.offsetWidth) / 2;
  }, []);
  const width = x(tree.cols) - GAP + 0.5;
  const height = y(tree.rows);
  const lines = [...tree.spots.values()].flatMap((to) =>
    needsOf(to.tech, view.tree).map((need) => {
      const from = tree.spots.get(need)!;
      const [x1, y1, x2, y2] = [x(from.col) + W, y(from.row) + H / 2, x(to.col), y(to.row) + H / 2];
      const bend = Math.min((x2 - x1) / 2, 2);
      return {
        key: `${need}-${to.tech}`,
        lit: view.you.techs.includes(need),
        // Runs level first, then crosses in the gap just before what it leads to.
        d: `M${x1} ${y1}H${x2 - bend * 2}C${x2 - bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`,
      };
    }),
  );
  return (
    <div className="tree" ref={box}>
      <div style={{ width: `${width}rem`, height: `${height}rem` }}>
        {tree.eras.map((e) => (
          <div
            key={e.era}
            className="band"
            style={{ left: `${x(e.from) - GAP / 2}rem`, width: `${e.width * (W + GAP)}rem` }}
          >
            <h4>{ERAS[e.era]!.name}</h4>
          </div>
        ))}
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          {lines.map((l) => (
            <path key={l.key} d={l.d} data-lit={l.lit || undefined} />
          ))}
        </svg>
        {[...tree.spots.values()].map(({ tech, col, row }) => {
          const state = stateOf(view, tech);
          return (
            <button
              type="button"
              key={tech}
              data-tech={tech}
              data-state={state}
              data-way={way.has(tech) || undefined}
              aria-label={`${TECHS[tech].name}, ${SPOKEN[state]}${state !== 'known' && view.you.feats.starts.includes(tech) ? ', with a head start' : ''}${tech === goal ? ', your goal' : way.has(tech) ? ', on the way to your goal' : ''}`}
              style={{ left: `${x(col)}rem`, top: `${y(row)}rem`, width: `${W}rem`, height: `${H}rem` }}
              onClick={() => open(`tech:${tech}`)}
            >
              {TECHS[tech].name}
              {state !== 'known' && view.you.feats.starts.includes(tech) && <Icon name="up" size={14} />}
              {state === 'known' && <Icon name="done" size={14} />}
              {state === 'studying' && <Icon name="science" size={14} />}
              {tech === goal && state !== 'studying' && <Icon name="rivals" size={14} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** "3 technologies away: about 12 turns at your current pace." */
function distanceTo(view: View, tech: TechId): string {
  const { science } = view.you.income;
  const path = pathTo(tech, view.you.techs, view.tree);
  const { progress, feats } = view.you;
  // A head start counts from when the technology can be studied, and is already part of the work after that.
  const waiting = (t: TechId) => feats.starts.includes(t) && !canResearch(view.you.techs, t, view.tree);
  const total = path.reduce(
    (sum, t) =>
      sum + researchCost(t, view.speed) - (progress[t] ?? 0) - (waiting(t) ? headStart(t, view.speed) : 0),
    0,
  );
  const time =
    science > 0
      ? `about ${plural(Math.max(1, Math.ceil(total / science)), 'turn')} at your current pace`
      : 'starts with your first city';
  return path.length === 1
    ? `You can study this now: ${time}.`
    : `${plural(path.length, 'technology', 'technologies')} away: ${time}.`;
}

/** What a technology's encyclopedia page adds during a match: where you stand, and how to get there. */
export function studyPanel(
  view: View,
  tech: TechId,
  locked: boolean,
  send: Send,
  onDone: () => void,
): { extra: ReactNode; foot?: ReactNode } {
  const state = stateOf(view, tech);
  if (state === 'known') return { extra: <p className="status">Your people know this.</p> };
  const { goal, research, techs } = view.you;
  const cost = researchCost(tech, view.speed);
  const done = view.you.progress[tech] ?? 0;
  const standing =
    state === 'studying' ? (
      <Progress share={done / cost} note={studyTime(view, cost, done)} />
    ) : (
      <p className="status">{distanceTo(view, tech)}</p>
    );
  const extra = (
    <>
      {standing}
      <p className="note">
        <TaskLine view={view} tech={tech} />
      </p>
    </>
  );
  if (goal === tech)
    return {
      extra: (
        <>
          {extra}
          <p className="note">
            This is your goal.{research && research !== tech && ` Studying ${TECHS[research].name} now.`}
          </p>
        </>
      ),
      foot: (
        <button
          type="button"
          className="big"
          disabled={locked}
          onClick={() => void send({ type: 'goal', tech: null })}
        >
          Stop working towards this
        </button>
      ),
    };
  if (state === 'studying') return { extra };
  const path = pathTo(tech, techs, view.tree);
  // Something begun before the tree changed can be studied, even if it now needs more.
  const now = path.length === 1 || state === 'open';
  const step = research && path.includes(research) ? research : firstStep(tech, techs, view.speed, view.tree);
  return {
    extra: (
      <>
        {extra}
        {!now && step && <p className="note">Starts with {TECHS[step].name}.</p>}
      </>
    ),
    foot: (
      <button
        type="button"
        className="big"
        disabled={locked}
        onClick={() => {
          void send(now ? { type: 'research', tech } : { type: 'goal', tech });
          onDone();
        }}
      >
        {now ? 'Study this' : 'Work towards this'}
      </button>
    ),
  };
}
