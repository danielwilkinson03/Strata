import { useEffect, useState } from 'react';
import { IN_BROWSER } from '../web/browser.ts';
import { DOWNLOAD } from './invite.ts';
import { newerVersion } from './version.ts';

/** Downloads the newest app, or loads the newest page. */
export function GetNewest() {
  return (
    <button
      type="button"
      className="big"
      onClick={() => (IN_BROWSER ? location.reload() : window.open(DOWNLOAD, '_blank'))}
    >
      Get the newest version
    </button>
  );
}

/** Says that there is a newer version. Looks each time the main menu opens or the player comes back to it. */
export function UpdateNotice() {
  const [newest, setNewest] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    const look = () => {
      if (document.visibilityState !== 'visible') return;
      // Without a connection, what is already known stays on screen.
      void newerVersion().then((found) => !gone && found && setNewest(found));
    };
    look();
    document.addEventListener('visibilitychange', look);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  if (!newest) return null;
  return (
    <div className="offer update" role="status">
      <strong>Strata {newest} is out</strong>
      <p>
        {IN_BROWSER
          ? 'Your matches and settings stay as they are.'
          : 'Install it over this one. Your matches and settings stay as they are, so don’t uninstall Strata first.'}
      </p>
      <GetNewest />
    </div>
  );
}
