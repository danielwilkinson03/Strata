import { CIVS, yearOf } from '@strata/engine';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Cue } from '../audio/cues.ts';
import { sound } from '../audio/sound.ts';
import { STORY } from '../audio/tracks.ts';
import { useSettings } from '../settings.ts';
import { yearText } from '../text.ts';
import { feel } from '../touch.ts';
import { useBack } from '../ui/back.ts';
import { Icon } from '../ui/Icon.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import {
  type Beat,
  type Board,
  beatAt,
  type Finished,
  pictureTimes,
  plan,
  scoresAt,
  turnAt,
} from './board.ts';
import { Painter } from './draw.ts';
import { canKeep, canShare, keep, type Picture, pictureOf, share } from './save.ts';
import { beatText, endingText, iconOf } from './words.ts';

const CUE: Partial<Record<Beat['moments'][number]['what'], Cue>> = {
  capital: 'founded',
  took: 'battle-steel',
  fallen: 'loss',
  return: 'triumph',
  war: 'war',
  peace: 'peace',
  era: 'era',
  wonder: 'built',
  nuke: 'battle-guns',
  project: 'built',
  coalition: 'peace',
  leader: 'peace',
};
/** How often the words and scores follow the picture, in milliseconds. */
const READ = 100;

/** Plays the whole match back in about a minute. */
export function StoryFilm({ film, onDone }: { film: Finished; onDone: () => void }) {
  const calm = useSettings().calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const board = useMemo(() => plan(film), [film]);
  const painter = useMemo(() => new Painter(film, board, calm), [film, board, calm]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef(0);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(!calm);
  const [saving, setSaving] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useBack(() => (saving ? setSaving(false) : onDone()));

  const draw = useCallback(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !c.width) return;
    painter.map(ctx, { x: 0, y: 0, w: c.width, h: c.height }, clock.current, c.width / c.clientWidth);
  }, [painter]);
  const jump = useCallback(
    (ms: number) => {
      clock.current = Math.max(0, Math.min(board.length, ms));
      setNow(clock.current);
      draw();
    },
    [board, draw],
  );

  useEffect(() => {
    const c = canvas.current!;
    const fit = () => {
      const sharp = Math.min(devicePixelRatio, 3);
      c.width = Math.round(c.clientWidth * sharp);
      c.height = Math.round(c.clientHeight * sharp);
      draw();
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(c);
    fit();
    return () => watcher.disconnect();
  }, [draw]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let before = performance.now();
    let told = Number.NEGATIVE_INFINITY;
    let last = beatAt(board, clock.current);
    const step = (at: number) => {
      // After a pause of the whole app, the film goes on where it was.
      clock.current = Math.min(board.length, clock.current + Math.min(100, Math.max(0, at - before)));
      before = at;
      draw();
      const beat = beatAt(board, clock.current);
      if (beat && beat !== last) {
        const cue = CUE[beat.moments[0]!.what];
        if (cue) sound.tap(cue);
        feel(beat.moments[0]!.what === 'nuke' ? 'boom' : 'hit');
      }
      if (at - told >= READ || beat !== last) {
        told = at;
        setNow(clock.current);
      }
      last = beat;
      if (clock.current < board.length) frame = requestAnimationFrame(step);
      else {
        setNow(clock.current);
        setPlaying(false);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, board, draw]);

  // The match's own music comes back when the film closes.
  useEffect(() => sound.interlude(STORY), []);
  useEffect(() => {
    const before = document.activeElement;
    button.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  const turn = Math.floor(turnAt(board, now));
  const over = now >= board.end;
  const beat = beatAt(board, now);
  const scores = scoresAt(film, turn);
  const most = Math.max(1, ...scores.map((s) => s.score ?? 0));
  const place = new Map(scores.map((s, i) => [s.seat, { ...s, i }]));
  const go = (to: 1 | -1) => {
    // Just after a moment starts, "previous" means the one before it.
    const stops = [0, ...board.beats.map((b) => b.from + 250), board.end + 250];
    const next = to > 0 ? stops.find((s) => s > now + 1) : stops.findLast((s) => s < now - 1_200);
    jump(next ?? (to > 0 ? board.length : 0));
  };
  return (
    <>
      <section
        className="story-film"
        role="dialog"
        aria-modal="true"
        aria-label="The story of the match"
        inert={saving}
      >
        <header>
          <div>
            <h2>{yearText(yearOf(turn, film.turnLimit))}</h2>
            <p>
              Turn {turn} of {film.turnLimit}
            </p>
          </div>
          <button type="button" className="icon" aria-label="Close" onClick={onDone}>
            ×
          </button>
        </header>
        <canvas
          ref={canvas}
          style={{ '--aspect': painter.aspect } as React.CSSProperties}
          role="img"
          aria-label={`Map of the world on turn ${turn}`}
        />
        <p className="caption" aria-live="polite">
          {over ? (
            <>
              <Icon name="country" /> {endingText(film)}
            </>
          ) : (
            beat && (
              <>
                <Icon name={iconOf(beat.moments[0]!)} /> {beatText(beat, film)}
              </>
            )
          )}
        </p>
        <ol className="race" style={{ '--rows': film.players.length } as React.CSSProperties}>
          {film.players.map((p) => {
            const { score, i } = place.get(p.seat)!;
            return (
              <li
                key={p.seat}
                data-you={p.seat === film.seat || undefined}
                style={{ '--row': i, '--main': CIVS[p.civ].colours[0] } as React.CSSProperties}
              >
                <i style={{ width: `${(100 * (score ?? 0)) / most}%` }} />
                <span>
                  <strong>{p.name}</strong> {CIVS[p.civ].name}
                </span>
                <b>{score ?? '–'}</b>
              </li>
            );
          })}
        </ol>
        <footer>
          <input
            type="range"
            min={0}
            max={Math.round(board.length)}
            step={100}
            value={Math.round(now)}
            aria-label="Place in the story"
            aria-valuetext={`Turn ${turn}`}
            onChange={(e) => jump(Number(e.target.value))}
          />
          <div className="controls">
            <button type="button" aria-label="Previous moment" onClick={() => go(-1)}>
              <Icon name="back" />
            </button>
            <button
              ref={button}
              type="button"
              className="gold"
              onClick={() => {
                if (!playing && clock.current >= board.length) jump(0);
                setPlaying(!playing);
              }}
            >
              {playing ? 'Pause' : now >= board.length ? 'Watch again' : 'Play'}
            </button>
            <button type="button" aria-label="Next moment" onClick={() => go(1)}>
              <Icon name="next" />
            </button>
          </div>
          <button
            type="button"
            className="big quiet"
            onClick={() => {
              setPlaying(false);
              setSaving(true);
            }}
          >
            Save as pictures
          </button>
        </footer>
      </section>
      {saving && <Pictures {...{ film, board, now }} onClose={() => setSaving(false)} />}
    </>
  );
}

/** Shows the pictures first, so that nobody saves or sends something they have not seen. */
function Pictures({
  film,
  board,
  now,
  onClose,
}: {
  film: Finished;
  board: Board;
  now: number;
  onClose: () => void;
}) {
  const [all, setAll] = useState(false);
  const [made, setMade] = useState<{ all: boolean; pictures: (Picture & { url: string })[] } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let gone = false;
    const urls: string[] = [];
    void (async () => {
      // A picture is drawn once, so the game's lettering has to be there first.
      await document.fonts.ready;
      const painter = new Painter(film, board);
      const pictures: (Picture & { url: string })[] = [];
      const times = all ? pictureTimes(board) : [now];
      for (const [i, ms] of times.entries()) {
        const turn = Math.floor(turnAt(board, ms));
        const name = `strata-${Date.now().toString(36)}-${i + 1}-turn-${turn}.jpg`;
        const picture = await pictureOf(painter.picture(ms), name);
        if (gone) return;
        const url = URL.createObjectURL(picture.file);
        urls.push(url);
        pictures.push({ ...picture, url });
      }
      setMade({ all, pictures });
    })().catch(() => !gone && setNote('The pictures could not be made. Try again.'));
    return () => {
      gone = true;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [film, board, now, all]);

  const ready = made?.all === all ? made.pictures : null;
  const run = async (what: () => Promise<string>, failed: string) => {
    setBusy(true);
    setNote('');
    try {
      setNote(await what());
    } catch {
      setNote(failed);
    }
    setBusy(false);
  };
  return (
    <Sheet
      title="Save as pictures"
      onClose={onClose}
      tall
      foot={
        <>
          {note && <p role="status">{note}</p>}
          <div className={canKeep && ready && canShare(ready) ? 'pair' : ''}>
            {canKeep && (
              <button
                type="button"
                className="big"
                disabled={!ready || busy}
                onClick={() => void run(() => keep(ready!), 'Saving did not work. Try sharing instead.')}
              >
                Save
              </button>
            )}
            {ready && canShare(ready) && (
              <button
                type="button"
                className={canKeep ? 'big quiet' : 'big'}
                disabled={busy}
                onClick={() =>
                  void run(() => share(ready).then(() => ''), 'Sharing did not work. Try again.')
                }
              >
                {canKeep ? 'Share' : 'Save or share'}
              </button>
            )}
          </div>
        </>
      }
    >
      <div className="actions">
        <button type="button" aria-pressed={!all} onClick={() => setAll(false)}>
          This moment
        </button>
        <button type="button" aria-pressed={all} onClick={() => setAll(true)}>
          The whole story
        </button>
      </div>
      {ready ? (
        <div className="pictures" data-many={ready.length > 1 || undefined}>
          {ready.map((p, i) => (
            <img key={p.url} src={p.url} alt={`${i + 1} of ${ready.length}`} />
          ))}
        </div>
      ) : (
        <p className="note">Drawing…</p>
      )}
    </Sheet>
  );
}
