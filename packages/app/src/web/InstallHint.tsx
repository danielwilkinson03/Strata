import { DOWNLOAD } from '../online/invite.ts';
import { IN_BROWSER, ON_HOME_SCREEN, ON_IPHONE } from './browser.ts';

/** Shown in a browser: how to make Strata an app on this phone. */
export function InstallHint() {
  if (!IN_BROWSER || ON_HOME_SCREEN) return null;
  if (ON_IPHONE)
    return (
      <div className="offer">
        <strong>Put Strata on your home screen</strong>
        <p>
          It then fills the screen, and can tell you when it is your turn. Tap the Share button (it may be
          behind the ••• button), then “Add to Home Screen”, then open Strata from its new icon.
        </p>
      </div>
    );
  if (/Android/.test(navigator.userAgent))
    return (
      <div className="offer">
        <p>
          On an Android phone, the app is better: <a href={DOWNLOAD}>get Strata for Android</a>.
        </p>
      </div>
    );
  return null;
}
