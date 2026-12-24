import { ERAS, researchCost, TECHS, type TechId, techDef, type View } from '@strata/engine';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type EntryId, unlockedBy } from '../../guide/book.ts';
import { firstStep, layoutTree, pathTo } from '../../guide/tree.ts';
import { plural } from '../../text.ts';
import { Icon } from '../../ui/Icon.tsx';
import { Progress, Sheet, Tabs } from '../../ui/Sheet.tsx';
import type { Book } from '../Book.tsx';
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
  const names = unlockedBy(tech, view.players[view.seat]!.civ).map((id) => book.get(id)?.name);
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
  const tree = useMemo(() => layoutTree(), []);
  const box = useRef<HTMLDivElement>(null);
  const x = (col: number) => col * (W + GAP) + 0.5;
  const y = (row: number) => row * ROW + TOP;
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
    techDef(to.tech).needs.map((need) => {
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
              aria-label={`${TECHS[tech].name}, ${SPOKEN[state]}`}
              style={{ left: `${x(col)}rem`, top: `${y(row)}rem`, width: `${W}rem`, height: `${H}rem` }}
              onClick={() => open(`tech:${tech}`)}
            >
              {TECHS[tech].name}
              {state === 'known' && <Icon name="done" size={14} />}
              {state === 'studying' && <Icon name="science" size={14} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** What a technology's encyclopedia page adds during a match: where you stand, and what to study for it. */
export function studyPanel(
  view: View,
  tech: TechId,
  locked: boolean,
  send: Send,
  onDone: () => void,
): { extra: ReactNode; foot?: ReactNode } {
  const state = stateOf(view, tech);
  if (state === 'known') return { extra: <p className="status">Your people know this.</p> };
  const { science } = view.you.income;
  const left = (t: TechId) => researchCost(t, view.speed) - (view.you.progress[t] ?? 0);
  if (state === 'studying')
    return {
      extra: (
        <Progress
          share={(view.you.progress[tech] ?? 0) / researchCost(tech, view.speed)}
          note={studyTime(view, researchCost(tech, view.speed), view.you.progress[tech] ?? 0)}
        />
      ),
    };
  const path = pathTo(tech, view.you.techs);
  const { research } = view.you;
  // Anything already being studied for this goal is as good a start as any.
  const step = research && path.includes(research) ? research : firstStep(tech, view.you.techs, view.speed);
  const total = path.reduce((sum, t) => sum + left(t), 0);
  // Only one technology can be finished in a turn, however much science there is.
  const time =
    science > 0
      ? `about ${plural(Math.max(path.length, Math.ceil(total / science)), 'turn')} at your current pace`
      : 'starts with your first city';
  return {
    extra: (
      <p className="status">
        {path.length === 1
          ? `You can study this now: ${time}.`
          : `${plural(path.length, 'technology', 'technologies')} away: ${time}.`}
      </p>
    ),
    foot: step && (
      <button
        type="button"
        className="big"
        disabled={locked || view.you.research === step}
        onClick={() => {
          void send({ type: 'research', tech: step });
          onDone();
        }}
      >
        {step === tech
          ? 'Study this'
          : view.you.research === step
            ? `On the way: studying ${TECHS[step].name}`
            : `Study ${TECHS[step].name} first`}
      </button>
    ),
  };
}
