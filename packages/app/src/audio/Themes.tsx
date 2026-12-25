import type { CivId } from '@strata/engine';
import { useEffect, useState } from 'react';
import { sound } from './sound.ts';
import { themeOf, VERSIONS, versionName } from './themes.ts';
import { useVolumes } from './useSound.ts';

/** Buttons that play a country's tune as it sounds in each part of history. Closing the page brings back the music. */
export function Themes({ civ }: { civ: CivId }) {
  const [playing, setPlaying] = useState<number | null>(null);
  const { music } = useVolumes();
  useEffect(() => {
    if (playing === null) return;
    const theme = themeOf(civ, playing);
    return sound.interlude({ lead: theme, pieces: [theme] });
  }, [civ, playing]);
  return (
    <section>
      <h4>Hear its music</h4>
      <div className="links">
        {Array.from({ length: VERSIONS }, (_, i) => i + 1).map((version) => (
          <button
            type="button"
            key={version}
            disabled={!music}
            aria-pressed={playing === version}
            onClick={() => setPlaying(playing === version ? null : version)}
          >
            {versionName(version)}
          </button>
        ))}
      </div>
      {!music && <p className="note">Music is off. You can turn it on in Settings.</p>}
    </section>
  );
}
