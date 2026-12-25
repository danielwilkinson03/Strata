import type { CivId } from '@strata/engine';
import { useEffect } from 'react';
import { sound } from './sound.ts';
import { themeOf, VERSIONS, versionName } from './themes.ts';
import { useAsked, useVolumes } from './useSound.ts';

/** Buttons that play a country's tune as it sounds in each part of history. Closing the page brings back the music. */
export function Themes({ civ }: { civ: CivId }) {
  const asked = useAsked();
  const { music } = useVolumes();
  // biome-ignore lint/correctness/useExhaustiveDependencies: another country's page stops this one's tune
  useEffect(() => () => sound.listen(null), [civ]);
  return (
    <section>
      <h4>Hear its music</h4>
      <div className="links">
        {Array.from({ length: VERSIONS }, (_, i) => themeOf(civ, i + 1)).map((theme, i) => (
          <button
            type="button"
            key={theme}
            disabled={!music}
            aria-pressed={asked === theme}
            onClick={() => sound.listen(asked === theme ? null : theme)}
          >
            {versionName(i + 1)}
          </button>
        ))}
      </div>
      {!music && <p className="note">Music is off. You can turn it on in Settings.</p>}
    </section>
  );
}
