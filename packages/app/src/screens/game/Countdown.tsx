import { useEffect, useState } from 'react';
import { COUNT_SECONDS_MS, timeLeft } from './shared.ts';

/** The time left in a turn. It redraws only itself, every second once seconds are shown. */
export function Countdown({ deadline }: { deadline: number }) {
  const [now, setNow] = useState(Date.now);
  // The last look at the clock can be from before this deadline was set.
  const left = deadline - Math.max(now, Date.now());
  const wait = left <= COUNT_SECONDS_MS ? 1000 : Math.min(20_000, left - COUNT_SECONDS_MS);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), wait);
    return () => clearInterval(timer);
  }, [wait]);
  return (
    <span className="countdown" data-soon={left < 60_000 || undefined}>
      {timeLeft(deadline, deadline - left)}
    </span>
  );
}
