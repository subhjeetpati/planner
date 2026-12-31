import { useEffect, useState } from 'react';
import { untilMidnight } from './dates';

/** The current moment. Moves on at local midnight, and whenever the app comes back to the front. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) setNow(new Date());
    };
    // At most an hour, so the greeting keeps up too.
    const timer = setTimeout(() => setNow(new Date()), Math.min(untilMidnight(now), 3_600_000) + 50);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [now]);
  return now;
}
