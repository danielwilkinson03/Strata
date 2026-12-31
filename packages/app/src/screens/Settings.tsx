import { useState } from 'react';
import { SoundSettings } from '../audio/SoundSettings.tsx';
import { saveTips } from '../guide/tips.ts';
import { NotificationSettings } from '../online/Notifications.tsx';
import { VERSION } from '../online/version.ts';
import { changeSettings, type Settings, useSettings } from '../settings.ts';
import { canVibrate, feel } from '../touch.ts';
import { Sheet } from '../ui/Sheet.tsx';

const SIZES = [
  ['normal', 'Normal'],
  ['large', 'Large'],
  ['largest', 'Largest'],
] as const;

const TOUCH = [
  ['all', 'Everything'],
  ['big', 'Big moments'],
  ['off', 'Off'],
] as const;

export function SettingsSheet(props: {
  onClose: () => void;
  onBack?: (() => void) | undefined;
  covered?: boolean;
  onTipsReset?: () => void;
}) {
  const now = useSettings();
  const [again, setAgain] = useState(false);
  const toggle = (key: Exclude<keyof Settings, 'text' | 'touch'>, name: string, about: string) => (
    <button
      type="button"
      role="switch"
      className="row switch"
      aria-checked={now[key]}
      onClick={() => changeSettings({ [key]: !now[key] } as Partial<Settings>)}
    >
      <span>
        <strong>{name}</strong>
        <em>{about}</em>
      </span>
      <i aria-hidden="true" />
    </button>
  );
  return (
    <Sheet
      title="Settings"
      onClose={props.onClose}
      onBack={props.onBack}
      covered={props.covered ?? false}
      tall
    >
      <h4>Reading</h4>
      <fieldset className="sizes">
        <legend>Text size</legend>
        {SIZES.map(([id, name]) => (
          <button
            type="button"
            key={id}
            aria-pressed={now.text === id}
            onClick={() => changeSettings({ text: id })}
          >
            {name}
          </button>
        ))}
      </fieldset>
      {toggle('contrast', 'Stronger contrast', 'Brighter text and clearer outlines')}
      {toggle('calm', 'Less movement', 'Panels and the map stay still, and turns are not played back')}
      <h4>Map</h4>
      {toggle('light', 'Lighter graphics', 'A simpler map that saves battery')}
      {toggle('weather', 'Weather and seasons', 'Clouds, rain and snow. Only for looks')}
      {toggle('night', 'Day and night', 'It gets dark, and cities light up')}
      {toggle('speed', 'Show map speed', 'Frames a second while the map moves. 50 or more is smooth')}
      <h4>Sound</h4>
      <SoundSettings />
      {canVibrate && (
        <>
          <h4>Vibration</h4>
          <fieldset className="sizes">
            <legend>When the phone vibrates</legend>
            {TOUCH.map(([id, name]) => (
              <button
                type="button"
                key={id}
                aria-pressed={now.touch === id}
                onClick={() => {
                  changeSettings({ touch: id });
                  if (id === 'big') feel('triumph');
                }}
              >
                {name}
              </button>
            ))}
          </fieldset>
        </>
      )}
      <h4>Playing</h4>
      {toggle('askEnd', 'Check before ending early', 'Asks first if something still needs a decision')}
      {toggle('tips', 'Tips', 'Short explanations the first time something comes up')}
      <button
        type="button"
        className="row"
        disabled={again}
        onClick={() => {
          saveTips([]);
          changeSettings({ tips: true });
          props.onTipsReset?.();
          setAgain(true);
        }}
      >
        <strong>{again ? 'Tips will show again' : 'Show all tips again'}</strong>
      </button>
      <NotificationSettings />
      <p className="note empty">
        Notification choices follow your account. All other settings are kept on this phone.
      </p>
      <p className="note empty">Strata {VERSION}</p>
    </Sheet>
  );
}
