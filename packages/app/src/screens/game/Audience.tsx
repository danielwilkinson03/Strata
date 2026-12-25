import { CIVS, RULERS, TOWNS, type View } from '@strata/engine';
import { useEffect, useRef } from 'react';
import { type Audience, said } from '../../portraits/mood.ts';
import { Portrait } from '../../portraits/Portrait.tsx';
import { newsFor } from '../../text.ts';
import { useBack } from '../../ui/back.ts';

/** A ruler steps forward, because the two countries met, went to war or made peace. */
export function AudienceMoment(props: {
  view: View;
  all: Audience[];
  covered: boolean;
  onNext: (talk?: boolean) => void;
}) {
  const { view, all, covered, onNext } = props;
  const now = all[0]!;
  const p = view.players[now.seat]!;
  const { mood, line } = said(now);
  const { name } = RULERS[now.ruler];
  const news = newsFor(now.event, view)?.text;
  const box = useRef<HTMLDivElement>(null);
  useBack(() => onNext());
  // Read aloud from the start for each ruler, also after coming back from the talks with the one before.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new ruler is a new screen
  useEffect(() => {
    if (!covered) box.current?.focus({ preventScroll: true });
  }, [now.seat, covered]);
  if (covered) return null;
  return (
    <div
      ref={box}
      key={now.seat}
      className="audience"
      data-mood={mood}
      role="dialog"
      aria-modal="true"
      aria-label={name}
      tabIndex={-1}
    >
      <p>{news}</p>
      <Portrait ruler={now.ruler} mood={mood} live />
      <h2>{name}</h2>
      <p className="note">{p.leads ? TOWNS[p.leads].name : CIVS[p.civ].name}</p>
      <blockquote>“{line}”</blockquote>
      <div className="answers">
        <button type="button" className="big" onClick={() => onNext()}>
          Continue
        </button>
        <button type="button" className="big quiet" onClick={() => onNext(true)}>
          Treaties and trade
        </button>
      </div>
    </div>
  );
}
