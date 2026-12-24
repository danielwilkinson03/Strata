import { useEffect, useState } from 'react';
import { ON_IPHONE } from '../web/browser.ts';
import type { PhoneWidget, WidgetStatus } from './widget.ts';

/** Offers the home screen widget, until it is there. Shows nothing where there are no widgets. */
export function HomeScreen({ widget }: { widget: PhoneWidget }) {
  const [now, setNow] = useState<WidgetStatus | null>(null);
  const [byHand, setByHand] = useState(false);
  useEffect(() => {
    // The player may come back from putting it on their home screen.
    const look = () => void widget.status().then(setNow, () => {});
    look();
    window.addEventListener('focus', look);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.removeEventListener('focus', look);
      document.removeEventListener('visibilitychange', look);
    };
  }, [widget]);
  if (!now || now.placed) return null;
  return (
    <div className="offer">
      <p>See whose turn it is and the time left on your home screen, without opening Strata.</p>
      {now.canAdd && !byHand ? (
        <button
          type="button"
          className="big quiet"
          onClick={() =>
            void widget
              .add()
              .then(() => widget.status())
              .then(setNow, () => setByHand(true))
          }
        >
          Add the widget
        </button>
      ) : (
        <p className="note">
          {ON_IPHONE
            ? 'Hold a finger on an empty part of your home screen, tap Edit, then Add Widget, and choose Strata.'
            : 'Hold a finger on an empty part of your home screen, tap Widgets, and choose Strata.'}
        </p>
      )}
    </div>
  );
}
