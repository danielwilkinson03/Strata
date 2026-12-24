import { type View, WONDERS, type WonderId } from '@strata/engine';
import { useEffect, useRef, useState } from 'react';
import { sound } from '../../audio/sound.ts';
import { wonderEffects } from '../../guide/effects.ts';
import { BUILT } from '../../map/film.ts';
import type { FilmStep, MapView } from '../../map/MapView.ts';
import { feel } from '../../touch.ts';
import { useBack } from '../../ui/back.ts';

/** Films each finished wonder as it rises, then tells its true story. The map draws the picture. */
export function WonderFilm({
  map,
  view,
  ids,
  onDone,
  onFail,
}: {
  map: MapView;
  view: View;
  ids: readonly WonderId[];
  onDone: () => void;
  onFail: () => void;
}) {
  const [n, setN] = useState(0);
  const [step, setStep] = useState<'wait' | FilmStep>('wait');
  const film = useRef<{ skip: () => void; stop: () => void } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const failed = useRef(onFail);
  failed.current = onFail;
  const id = ids[n]!;
  const wonder = WONDERS[id];
  const city = view.cities.find((c) => c.owner === view.seat && c.wonders?.includes(id));

  useEffect(() => {
    let skipped = false;
    let shown: 'wait' | FilmStep = 'wait';
    let over = false;
    sound.readyFilm();
    const running = map.startFilm(id, (now) => {
      if (over) return;
      shown = now;
      if (now === 'failed') {
        sound.tap('triumph');
        feel('triumph');
        failed.current();
        return;
      }
      if (now === 'film') sound.playFilm(0);
      if (now === 'built') {
        // Without music, a finished wonder still gets its fanfare.
        if (!sound.getVolumes().music) sound.tap('triumph');
        else if (skipped) sound.playFilm(BUILT / 1000);
        feel('wonder');
      }
      setStep(now);
    });
    film.current = {
      ...running,
      skip: () => {
        // Before the film starts, this only hurries the battles along.
        skipped = shown === 'film';
        running.skip();
      },
    };
    return () => {
      over = true;
      running.stop();
      sound.endFilm();
      setStep('wait');
    };
  }, [map, id]);
  // Keyboards and screen readers start here, and go back to where they were afterwards.
  useEffect(() => {
    const before = document.activeElement;
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (step === 'film' || step === 'built') button.current?.focus({ preventScroll: true });
  }, [step]);

  const built = step === 'built';
  const next = () => {
    if (!built) film.current?.skip();
    else if (n + 1 < ids.length) setN(n + 1);
    else onDone();
  };
  useBack(next);
  return (
    // Until the film starts, a touch hurries the battles before it along.
    <div
      className="film"
      role="dialog"
      aria-modal="true"
      aria-label="You finished a world wonder"
      data-step={step}
      onPointerUp={() => (step === 'wait' ? film.current?.skip() : undefined)}
    >
      {(step === 'film' || built) && (
        <>
          <header>
            <p>{built ? 'World wonder completed' : city && `Rising in ${city.name}`}</p>
            <h2>{wonder.name}</h2>
          </header>
          <footer>
            {built && (
              <div className="story">
                <span>{wonder.place}</span>
                <p>{wonder.story}</p>
                <em>{wonderEffects(id)}</em>
              </div>
            )}
            <button ref={button} type="button" className={built ? 'big' : 'skip'} onClick={next}>
              {built ? 'Continue' : 'Skip'}
            </button>
          </footer>
        </>
      )}
    </div>
  );
}
