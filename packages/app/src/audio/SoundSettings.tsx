import { sound, type Volumes } from './sound.ts';
import './sound.css';
import { useVolumes } from './useSound.ts';

const SLIDERS: [keyof Volumes, string][] = [
  ['music', 'Music'],
  ['effects', 'Sound effects'],
];

/** The volume controls. They work at once and are remembered on this phone. */
export function SoundSettings() {
  const volumes = useVolumes();
  return (
    <fieldset className="sound">
      <legend>Sound</legend>
      {SLIDERS.map(([key, name]) => {
        const percent = Math.round(volumes[key] * 100);
        return (
          <label key={key}>
            <span>
              {name}
              <b>{percent ? `${percent}%` : 'Off'}</b>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={percent}
              aria-valuetext={percent ? `${percent}%` : 'Off'}
              onChange={(e) => sound.setVolumes({ [key]: Number(e.target.value) / 100 })}
              onPointerUp={() => key === 'effects' && sound.play(['order'])}
            />
          </label>
        );
      })}
    </fieldset>
  );
}
